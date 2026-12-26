import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Strict host allowlist for upstream ModArchive endpoints
const MODARCHIVE_SEARCH_BASE = 'https://modarchive.org/index.php';
const MODARCHIVE_DOWNLOAD_BASE = 'https://api.modarchive.org/downloads.php';
const USER_AGENT = 'AmigaModPlayer88/1.0 (+modplayer-web)';
const MAX_MODULE_BYTES = 12 * 1024 * 1024; // 12 MB safety cap
const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_DOWNLOAD_CACHE = 16;

interface ModArchiveSearchItem {
  id: string;
  format: 'MOD' | 'XM';
  fileName: string;
  title: string;
}

interface CachedSearch {
  expiresAt: number;
  items: ModArchiveSearchItem[];
}

interface CachedModule {
  buffer: Buffer;
  contentType: string;
  fileName: string;
}

const searchCache = new Map<string, CachedSearch>();
const downloadCache = new Map<string, CachedModule>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : '';
    });
}

function sanitizeFileName(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/[\r\n\t/\\]/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .slice(0, 80);
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return cleaned;
}

function parseModArchiveSearchHtml(html: string): ModArchiveSearchItem[] {
  const regex =
    /downloads\.php\?moduleid=(\d+)#([^"]+)"[^>]*>.*?<span class="format-icon">([^<]+)<\/span>.*?<span class="module-listing">(.*?)<\/span>/gis;
  const items: ModArchiveSearchItem[] = [];
  const seen = new Set<string>();

  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    const id = match[1];
    if (!/^\d{1,9}$/.test(id) || seen.has(id)) continue;

    const formatRaw = match[3].trim().toUpperCase();
    if (formatRaw !== 'MOD' && formatRaw !== 'XM') continue;

    const fileName = decodeHtmlEntities(match[2]).trim().slice(0, 120);
    const titleRaw = match[4].replace(/<[^>]+>/g, '');
    const title = decodeHtmlEntities(titleRaw).trim().slice(0, 120) || fileName;

    seen.add(id);
    items.push({
      id,
      format: formatRaw,
      fileName,
      title,
    });

    if (items.length >= 40) break;
  }

  return items;
}

function isLikelyHtmlError(buf: Buffer): boolean {
  const head = buf.subarray(0, 64).toString('utf8').trimStart();
  return (
    head.startsWith('<!DOCTYPE') ||
    head.startsWith('<html') ||
    head.startsWith('Invalid ID Error') ||
    head.startsWith('Error:')
  );
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');

  // Search ModArchive strictly for playable .MOD and .XM files
  app.get('/api/modarchive/search', async (req, res) => {
    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (rawQ.length < 2 || rawQ.length > 64) {
      res.status(400).json({ error: 'Inserisci almeno 2 caratteri (max 64) per la ricerca.' });
      return;
    }

    const cacheKey = rawQ.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ query: rawQ, results: cached.items });
      return;
    }

    try {
      const upstream = new URL(MODARCHIVE_SEARCH_BASE);
      upstream.searchParams.set('request', 'search');
      upstream.searchParams.set('query', rawQ);
      upstream.searchParams.set('submit', 'Find');
      upstream.searchParams.set('search_type', 'filename_or_songtitle');

      const response = await fetch(upstream.toString(), {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(12000),
      });

      if (!response.ok) {
        res.status(502).json({ error: `ModArchive ha risposto con errore HTTP ${response.status}.` });
        return;
      }

      const html = await response.text();
      const items = parseModArchiveSearchHtml(html);

      if (searchCache.size > 80) {
        const oldestKey = searchCache.keys().next().value;
        if (oldestKey) searchCache.delete(oldestKey);
      }
      searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, items });

      res.json({ query: rawQ, results: items });
    } catch {
      res.status(502).json({ error: 'Impossibile contattare ModArchive al momento.' });
    }
  });

  // Download a single verified binary .MOD / .XM module by numeric ModArchive ID
  app.get('/api/modarchive/download/:id', async (req, res) => {
    const id = req.params.id;
    if (!/^\d{1,9}$/.test(id)) {
      res.status(400).json({ error: 'ID modulo non valido.' });
      return;
    }

    const requestedName =
      typeof req.query.name === 'string' ? sanitizeFileName(req.query.name, `mod_${id}.mod`) : `mod_${id}.mod`;

    const cached = downloadCache.get(id);
    if (cached) {
      res.setHeader('Content-Type', cached.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${sanitizeFileName(requestedName, cached.fileName)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(cached.buffer);
      return;
    }

    try {
      const upstream = new URL(MODARCHIVE_DOWNLOAD_BASE);
      upstream.searchParams.set('moduleid', id);

      const response = await fetch(upstream.toString(), {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(15000),
      });

      if (!response.ok) {
        res.status(502).json({ error: `Errore nel download da ModArchive (HTTP ${response.status}).` });
        return;
      }

      const contentLenHeader = Number(response.headers.get('content-length') || '0');
      if (contentLenHeader > MAX_MODULE_BYTES) {
        res.status(413).json({ error: 'File modulo troppo grande (limite 12 MB).' });
        return;
      }

      const arrBuf = await response.arrayBuffer();
      if (arrBuf.byteLength > MAX_MODULE_BYTES || arrBuf.byteLength < 600) {
        res.status(422).json({ error: 'Il modulo restituito non è un file .MOD o .XM valido.' });
        return;
      }

      const buffer = Buffer.from(arrBuf);
      if (isLikelyHtmlError(buffer)) {
        res.status(404).json({ error: 'Modulo non trovato su ModArchive.' });
        return;
      }

      // Extract upstream filename from Content-Disposition if available
      const disp = response.headers.get('content-disposition') || '';
      const nameMatch = disp.match(/filename="?([^";\r\n]+)"?/i);
      const safeName = sanitizeFileName(nameMatch ? nameMatch[1] : requestedName, `mod_${id}.mod`);

      if (downloadCache.size >= MAX_DOWNLOAD_CACHE) {
        const oldestKey = downloadCache.keys().next().value;
        if (oldestKey) downloadCache.delete(oldestKey);
      }
      downloadCache.set(id, {
        buffer,
        contentType: 'application/octet-stream',
        fileName: safeName,
      });

      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buffer);
    } catch {
      res.status(502).json({ error: 'Download interrotto o timeout verso ModArchive.' });
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Amiga ModPlayer 88 server listening on port ${PORT}`);
  });
}

void startServer();
