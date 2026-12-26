import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  Upload,
} from 'lucide-react';
import { ChannelScopes } from './components/ChannelScopes';
import { DiskLibrary, type LibraryFilter } from './components/DiskLibrary';
import { ModArchivePanel } from './components/ModArchivePanel';
import { PatternView } from './components/PatternView';
import { SpectrumBar } from './components/SpectrumBar';
import { HOUSE_CATALOG } from './tracker/houseCatalog';
import { buildHouseMod, buildHouseModBuffer } from './tracker/houseModBuilder';
import { formatHex, parseMod } from './tracker/modParser';
import { AmigaTrackerEngine } from './tracker/trackerEngine';
import type {
  AmigaTheme,
  ModuleData,
  ModuleFormat,
  TrackerSnapshot,
  TrackCatalogEntry,
} from './tracker/types';
import { parseXm } from './tracker/xmParser';

const FAV_STORAGE_KEY = 'amiga_modplayer88_favorites';
const THEME_STORAGE_KEY = 'amiga_modplayer88_theme';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export default function App() {
  const engineRef = useRef<AmigaTrackerEngine | null>(null);
  const customModulesRef = useRef<Map<string, ModuleData>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [theme, setTheme] = useState<AmigaTheme>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as AmigaTheme | null;
      return saved === 'workbench' || saved === 'amber' ? saved : 'protracker';
    } catch {
      return 'protracker';
    }
  });

  const [favorites, setFavorites] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as number[]) : [1, 2, 19, 20, 37, 77];
    } catch {
      return [1, 2, 19, 20, 37, 77];
    }
  });

  const [customTracks, setCustomTracks] = useState<TrackCatalogEntry[]>([]);
  const [activeTrack, setActiveTrack] = useState<TrackCatalogEntry>(HOUSE_CATALOG[0]);
  const [currentMod, setCurrentMod] = useState<ModuleData>(() => buildHouseMod(HOUSE_CATALOG[0]));
  const [snapshot, setSnapshot] = useState<TrackerSnapshot>({
    playing: false,
    paused: false,
    position: 0,
    patternIndex: 0,
    row: 0,
    tick: 0,
    speed: 6,
    bpm: HOUSE_CATALOG[0].bpm,
    songLength: 11,
    patternRows: 64,
    elapsedSeconds: 0,
    ledFilter: true,
    stereoSeparation: 0.72,
    masterVolume: 0.8,
    channels: [],
  });

  const [filter, setFilter] = useState<LibraryFilter>('Tutti');
  const [search, setSearch] = useState('');
  const [libraryTab, setLibraryTab] = useState<'house' | 'modarchive'>('modarchive');
  const [archiveLoadingId, setArchiveLoadingId] = useState<string | null>(null);
  const [activeArchiveId, setActiveArchiveId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'pattern' | 'samples'>('pattern');
  const [shuffle, setShuffle] = useState(false);
  const [loopSong, setLoopSong] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Apply theme attribute to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  const loadTrackEntry = useCallback(
    (track: TrackCatalogEntry, autoPlay: boolean) => {
      const engine = engineRef.current;
      if (!engine) return;

      let mod: ModuleData | undefined;
      if (track.isCustom) {
        mod = customModulesRef.current.get(track.code);
      } else {
        mod = buildHouseMod(track);
      }
      if (!mod) {
        showNotice('Impossibile trovare il modulo selezionato.');
        return;
      }

      setActiveTrack(track);
      setActiveArchiveId(null);
      setCurrentMod(mod);
      engine.loadModule(mod);
      if (autoPlay) {
        engine.play();
      }
      setSnapshot(engine.getSnapshot());
    },
    [showNotice]
  );

  // Fetch & play real .MOD / .XM directly from ModArchive proxy
  const handlePlayModArchive = useCallback(
    async (item: {
      id: string;
      title: string;
      artist: string;
      fileName: string;
      format: ModuleFormat;
    }) => {
      setArchiveLoadingId(item.id);
      try {
        const resp = await fetch(
          `/api/modarchive/download/${encodeURIComponent(item.id)}?name=${encodeURIComponent(item.fileName)}`
        );
        if (!resp.ok) {
          const errData = (await resp.json().catch(() => ({}))) as { error?: string };
          showNotice(errData.error || 'Impossibile scaricare questo modulo da ModArchive.');
          return;
        }
        const buffer = await resp.arrayBuffer();
        const headerStr = new TextDecoder('ascii').decode(
          new Uint8Array(buffer, 0, Math.min(17, buffer.byteLength))
        );
        const isXm = item.format === 'XM' || item.fileName.toLowerCase().endsWith('.xm') || headerStr.startsWith('Extended Module');
        const parsed = isXm ? parseXm(buffer, item.fileName) : parseMod(buffer, item.fileName);

        const code = `MA-${item.id}`;
        customModulesRef.current.set(code, parsed);

        const entry: TrackCatalogEntry = {
          id: Number(item.id) || Date.now(),
          code,
          title: (item.title || parsed.title).slice(0, 20).toUpperCase(),
          displayTitle: item.title || parsed.title || item.fileName,
          artist: `${item.artist} · ModArchive`,
          year: 1988,
          city: `${parsed.numChannels} CH`,
          subgenre: 'Chicago House',
          bpm: parsed.defaultBpm,
          keyRoot: 24,
          scale: 'minor',
          drumStyle: 0,
          bassStyle: 0,
          chordStyle: 0,
          leadStyle: 0,
          acidResonance: 0,
          swing: 0,
          lengthBars: parsed.songLength,
          seed: 0,
          description: `Modulo reale ${parsed.format} (${parsed.signature}) scaricato da ModArchive (#${item.id}).`,
          isCustom: true,
          format: parsed.format,
          fileName: item.fileName,
        };

        setCustomTracks((prev) => [entry, ...prev.filter((p) => p.code !== code)]);
        setActiveTrack(entry);
        setActiveArchiveId(item.id);
        setCurrentMod(parsed);
        engineRef.current?.loadModule(parsed);
        engineRef.current?.play();
        showNotice(`In riproduzione da ModArchive: ${entry.displayTitle} (${parsed.format}, ${parsed.numChannels} CH)`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Errore nella lettura del modulo.';
        showNotice(`Errore ModArchive: ${msg}`);
      } finally {
        setArchiveLoadingId(null);
      }
    },
    [showNotice]
  );

  // Save original binary .MOD / .XM from ModArchive directly to disk
  const handleDownloadModArchive = useCallback(
    async (item: { id: string; fileName: string }) => {
      try {
        const resp = await fetch(
          `/api/modarchive/download/${encodeURIComponent(item.id)}?name=${encodeURIComponent(item.fileName)}`
        );
        if (!resp.ok) {
          showNotice('Impossibile scaricare il file da ModArchive.');
          return;
        }
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = item.fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showNotice(`Scaricato ${item.fileName}`);
      } catch {
        showNotice('Download fallito.');
      }
    },
    [showNotice]
  );

  const handleNextTrack = useCallback(() => {
    const all = [...customTracks, ...HOUSE_CATALOG];
    if (all.length === 0) return;
    if (shuffle) {
      const rand = all[Math.floor(Math.random() * all.length)];
      loadTrackEntry(rand, true);
      return;
    }
    const idx = all.findIndex((t) =>
      activeTrack.isCustom ? t.code === activeTrack.code : t.id === activeTrack.id && !t.isCustom
    );
    const next = all[(idx + 1) % all.length];
    loadTrackEntry(next, true);
  }, [activeTrack, customTracks, loadTrackEntry, shuffle]);

  const handlePrevTrack = useCallback(() => {
    const all = [...customTracks, ...HOUSE_CATALOG];
    if (all.length === 0) return;
    const idx = all.findIndex((t) =>
      activeTrack.isCustom ? t.code === activeTrack.code : t.id === activeTrack.id && !t.isCustom
    );
    const prev = all[(idx - 1 + all.length) % all.length];
    loadTrackEntry(prev, true);
  }, [activeTrack, customTracks, loadTrackEntry]);

  // Initialize Amiga Tracker Engine once
  useEffect(() => {
    const engine = new AmigaTrackerEngine();
    engineRef.current = engine;
    const initialMod = buildHouseMod(HOUSE_CATALOG[0]);
    engine.loadModule(initialMod);
    setCurrentMod(initialMod);
    setSnapshot(engine.getSnapshot());

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Wire song end callback to auto-advance when loopSong is false
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setLoopSong(loopSong);
    engine.setOnSongEnd(loopSong ? undefined : () => handleNextTrack());
  }, [loopSong, handleNextTrack]);

  // 30-45fps UI snapshot poll for razor-sharp oscilloscopes & pattern scrolling
  useEffect(() => {
    let rafId = 0;
    const update = () => {
      if (engineRef.current) {
        setSnapshot(engineRef.current.getSnapshot());
      }
      rafId = requestAnimationFrame(update);
    };
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Load real user-supplied .MOD or .XM files
  const handleFileLoad = useCallback(
    async (file: File) => {
      try {
        const lower = file.name.toLowerCase();
        const buffer = await file.arrayBuffer();
        const headerStr = new TextDecoder('ascii').decode(new Uint8Array(buffer, 0, Math.min(17, buffer.byteLength)));
        const isXm = lower.endsWith('.xm') || headerStr.startsWith('Extended Module');

        const parsed = isXm ? parseXm(buffer, file.name) : parseMod(buffer, file.name);
        const code = `USR-${String(Date.now()).slice(-4)}`;
        customModulesRef.current.set(code, parsed);

        const entry: TrackCatalogEntry = {
          id: Date.now(),
          code,
          title: parsed.title.slice(0, 20).toUpperCase(),
          displayTitle: parsed.title || file.name,
          artist: `File locale (${parsed.numChannels} CH)`,
          year: new Date().getFullYear(),
          city: '',
          subgenre: 'Chicago House',
          bpm: parsed.defaultBpm,
          keyRoot: 24,
          scale: 'minor',
          drumStyle: 0,
          bassStyle: 0,
          chordStyle: 0,
          leadStyle: 0,
          acidResonance: 0,
          swing: 0,
          lengthBars: parsed.songLength,
          seed: 0,
          description: `Modulo ${parsed.format} (${parsed.signature}) caricato dal computer.`,
          isCustom: true,
          format: parsed.format,
          fileName: file.name,
        };

        setCustomTracks((prev) => [entry, ...prev]);
        setActiveTrack(entry);
        setCurrentMod(parsed);
        engineRef.current?.loadModule(parsed);
        engineRef.current?.play();
        setFilter('Caricati');
        showNotice(`Caricato ${parsed.format}: ${parsed.title} (${parsed.numChannels} canali)`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Formato file non supportato.';
        showNotice(`Errore caricamento: ${msg}`);
      }
    },
    [showNotice]
  );

  // Download genuine binary .MOD / .XM file
  const handleDownloadMod = useCallback(
    (track: TrackCatalogEntry) => {
      try {
        let buffer: ArrayBuffer | undefined;
        let fileName = track.fileName || `${track.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.mod`;

        if (track.isCustom) {
          const mod = customModulesRef.current.get(track.code);
          buffer = mod?.rawBuffer;
          fileName = mod?.fileName || fileName;
        } else {
          buffer = buildHouseModBuffer(track);
        }

        if (!buffer) return;
        const blob = new Blob([buffer], { type: 'application/octet-stream' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showNotice(`Esportato ${fileName}`);
      } catch {
        showNotice('Impossibile esportare il file modulo.');
      }
    },
    [showNotice]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const engine = engineRef.current;
      if (!engine) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!snapshot.playing) engine.play();
        else engine.pause();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleNextTrack();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handlePrevTrack();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        engine.prevPosition();
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        engine.nextPosition();
      } else if (e.key.toLowerCase() === 'l') {
        engine.setLedFilter(!snapshot.ledFilter);
      } else if (['1', '2', '3', '4', '5', '6', '7', '8'].includes(e.key)) {
        const ch = Number(e.key) - 1;
        engine.toggleChannelMute(ch);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNextTrack, handlePrevTrack, snapshot.ledFilter, snapshot.playing]);

  const toggleFavorite = (id: number) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePlay = () => engineRef.current?.play();
  const handlePause = () => engineRef.current?.pause();
  const handleStop = () => engineRef.current?.stop();

  const handleToggleLed = () => {
    engineRef.current?.setLedFilter(!snapshot.ledFilter);
  };

  const mutedChannels = snapshot.channels.map((c) => c.muted);
  const fileSizeKb = Math.max(1, Math.round(currentMod.sourceByteLength / 1024));

  return (
    <div
      className="min-h-screen w-full py-3 px-2 sm:px-4 md:py-5 flex flex-col items-center"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) void handleFileLoad(f);
      }}
    >
      {/* Hidden File Picker for .MOD & .XM */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".mod,.xm,.MOD,.XM"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFileLoad(f);
          e.target.value = '';
        }}
      />

      {/* Drag & Drop Overlay */}
      {isDragging && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-6 pointer-events-none">
          <div className="amiga-panel p-6 text-center max-w-md w-full">
            <p className="font-pixel text-sm mb-2">Rilascia il file .MOD o .XM</p>
            <p className="text-xs opacity-85">
              Riproduzione diretta tramite motore Amiga Paula e FastTracker II.
            </p>
          </div>
        </div>
      )}

      {/* Main Amiga ProTracker Desktop Window */}
      <main className="w-full max-w-[1160px] flex flex-col gap-3">
        {/* Authentic Amiga Workbench Window Frame */}
        <section className="amiga-panel p-2 flex flex-col gap-2">
          {/* Classic Workbench Title Bar */}
          <header className="flex items-center gap-2 select-none border-b-2 border-[var(--amiga-bezel-lo)] pb-1.5">
            <div
              className="w-5 h-5 amiga-btn flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <span className="w-2.5 h-2.5 bg-[var(--amiga-ink)] block" />
            </div>

            <h1 className="font-pixel text-xs sm:text-sm tracking-wide text-[var(--amiga-ink)] whitespace-nowrap shrink-0">
              Amiga ModPlayer 88
            </h1>

            <div className="flex-1 h-3.5 amiga-title-stripes min-w-[20px]" aria-hidden="true" />

            {/* Theme Switcher */}
            <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Tema retro">
              {(
                [
                  { id: 'protracker', label: 'PT2.3' },
                  { id: 'workbench', label: 'WB1.3' },
                  { id: 'amber', label: 'CRT' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTheme(t.id)}
                  className={`amiga-btn px-2 py-0.5 font-pixel text-[10px] leading-tight whitespace-nowrap ${
                    theme === t.id ? 'amiga-btn-active text-[var(--amiga-accent)]' : ''
                  }`}
                  style={
                    theme === t.id
                      ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                      : undefined
                  }
                >
                  {t.label}
                </button>
              ))}
            </div>
          </header>

          {/* Subtle Toast Notice */}
          {notice && (
            <div className="amiga-inset px-3 py-1.5 text-xs text-[var(--amiga-warn)] font-medium">
              {notice}
            </div>
          )}

          {/* Top ProTracker Deck: Module Readout + Hex Counter Matrix + Transport */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(280px,1.25fr)_minmax(240px,1fr)_auto] gap-2 items-stretch">
            {/* Module LCD Readout */}
            <div className="amiga-inset crt-scanlines p-2.5 flex flex-col justify-between gap-1.5 text-[var(--amiga-crt-text)] min-h-[104px]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-pixel text-sm sm:text-base text-[var(--amiga-accent)] truncate">
                    {activeTrack.displayTitle}
                  </div>
                  <div className="text-xs opacity-90 truncate">
                    {activeTrack.artist}
                    {activeTrack.city ? ` · ${activeTrack.city}` : ''}
                    {!activeTrack.isCustom ? ` · ${activeTrack.subgenre}` : ''}
                  </div>
                </div>
                <span className="font-pixel text-sm text-[var(--amiga-accent-2)] tabular-nums shrink-0">
                  {formatClock(snapshot.elapsedSeconds)}
                </span>
              </div>

              <div className="text-[11px] opacity-75 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                <span>
                  {currentMod.format} ({currentMod.signature})
                </span>
                <span aria-hidden="true">·</span>
                <span>{currentMod.numChannels} CH</span>
                <span aria-hidden="true">·</span>
                <span>{fileSizeKb} KB</span>
                <span aria-hidden="true">·</span>
                <span>{currentMod.patterns.length} PAT</span>
              </div>

              {!activeTrack.isCustom && (
                <div className="text-[11px] opacity-65 truncate">{activeTrack.description}</div>
              )}
            </div>

            {/* Classic ProTracker Hex Counters */}
            <div className="amiga-bezel-mid p-2 grid grid-cols-3 gap-1.5 content-center">
              {/* POS */}
              <div className="amiga-inset px-2 py-1 flex items-center justify-between gap-1 text-[var(--amiga-crt-text)]">
                <div className="flex flex-col">
                  <span className="text-[9px] font-pixel text-[var(--amiga-accent)]">POS</span>
                  <span className="text-sm font-bold tabular-nums leading-tight">
                    {formatHex(snapshot.position, 2)}/{formatHex(Math.max(0, snapshot.songLength - 1), 2)}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.prevPosition()}
                    aria-label="Posizione precedente"
                    className="amiga-btn px-1 py-0 text-[9px] leading-none h-3.5"
                  >
                    ▲
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.nextPosition()}
                    aria-label="Posizione successiva"
                    className="amiga-btn px-1 py-0 text-[9px] leading-none h-3.5"
                  >
                    ▼
                  </button>
                </div>
              </div>

              {/* PAT */}
              <div className="amiga-inset px-2 py-1 flex flex-col justify-center text-[var(--amiga-crt-text)]">
                <span className="text-[9px] font-pixel text-[var(--amiga-accent)]">PAT</span>
                <span className="text-sm font-bold tabular-nums leading-tight">
                  {formatHex(snapshot.patternIndex, 2)}
                </span>
              </div>

              {/* ROW */}
              <div className="amiga-inset px-2 py-1 flex flex-col justify-center text-[var(--amiga-crt-text)]">
                <span className="text-[9px] font-pixel text-[var(--amiga-accent)]">ROW</span>
                <span className="text-sm font-bold tabular-nums leading-tight text-[var(--amiga-accent-3)]">
                  {formatHex(snapshot.row, 2)}
                </span>
              </div>

              {/* BPM */}
              <div className="amiga-inset px-2 py-1 flex items-center justify-between gap-1 text-[var(--amiga-crt-text)]">
                <div className="flex flex-col">
                  <span className="text-[9px] font-pixel text-[var(--amiga-accent)]">BPM</span>
                  <span className="text-sm font-bold tabular-nums leading-tight text-[var(--amiga-accent-2)]">
                    {snapshot.bpm}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setBpm(snapshot.bpm + 2)}
                    aria-label="Aumenta BPM"
                    className="amiga-btn px-1 py-0 text-[9px] leading-none h-3.5"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.setBpm(snapshot.bpm - 2)}
                    aria-label="Riduci BPM"
                    className="amiga-btn px-1 py-0 text-[9px] leading-none h-3.5"
                  >
                    -
                  </button>
                </div>
              </div>

              {/* SPD */}
              <div className="amiga-inset px-2 py-1 flex flex-col justify-center text-[var(--amiga-crt-text)]">
                <span className="text-[9px] font-pixel text-[var(--amiga-accent)]">SPD</span>
                <span className="text-sm font-bold tabular-nums leading-tight">
                  {formatHex(snapshot.speed, 2)}
                </span>
              </div>

              {/* CHN */}
              <div className="amiga-inset px-2 py-1 flex flex-col justify-center text-[var(--amiga-crt-text)]">
                <span className="text-[9px] font-pixel text-[var(--amiga-accent)]">MODE</span>
                <span className="text-xs font-bold tabular-nums leading-tight truncate">
                  {snapshot.playing ? (snapshot.paused ? 'PAUSE' : 'PLAY') : 'STOP'}
                </span>
              </div>
            </div>

            {/* Hardware Transport Buttons */}
            <div className="amiga-bezel-mid p-2 flex flex-col justify-between gap-1.5 min-w-[260px]">
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={handlePrevTrack}
                  title="Brano precedente (←)"
                  aria-label="Brano precedente"
                  className="amiga-btn py-2 flex items-center justify-center"
                >
                  <SkipBack size={15} />
                </button>
                <button
                  type="button"
                  onClick={handlePlay}
                  title="Riproduci (Spazio)"
                  aria-label="Play"
                  className={`amiga-btn py-2 flex items-center justify-center ${
                    snapshot.playing && !snapshot.paused ? 'amiga-btn-active' : ''
                  }`}
                  style={
                    snapshot.playing && !snapshot.paused
                      ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent-2)' }
                      : undefined
                  }
                >
                  <Play size={16} fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={handlePause}
                  title="Pausa (Spazio)"
                  aria-label="Pausa"
                  className={`amiga-btn py-2 flex items-center justify-center ${
                    snapshot.paused ? 'amiga-btn-active' : ''
                  }`}
                  style={
                    snapshot.paused
                      ? { background: 'var(--amiga-screen)', color: 'var(--amiga-warn)' }
                      : undefined
                  }
                >
                  <Pause size={15} />
                </button>
                <button
                  type="button"
                  onClick={handleStop}
                  title="Stop"
                  aria-label="Stop"
                  className="amiga-btn py-2 flex items-center justify-center"
                >
                  <Square size={14} fill="currentColor" />
                </button>
                <button
                  type="button"
                  onClick={handleNextTrack}
                  title="Brano successivo (→)"
                  aria-label="Brano successivo"
                  className="amiga-btn py-2 flex items-center justify-center"
                >
                  <SkipForward size={15} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1">
                <button
                  type="button"
                  onClick={() => setShuffle((s) => !s)}
                  title="Riproduzione casuale"
                  className={`amiga-btn py-1.5 px-1 text-[10px] font-pixel flex items-center justify-center gap-1 ${
                    shuffle ? 'amiga-btn-active' : ''
                  }`}
                  style={
                    shuffle
                      ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                      : undefined
                  }
                >
                  <Shuffle size={11} />
                  RND
                </button>
                <button
                  type="button"
                  onClick={() => setLoopSong((l) => !l)}
                  title="Ripeti brano"
                  className={`amiga-btn py-1.5 px-1 text-[10px] font-pixel flex items-center justify-center gap-1 ${
                    loopSong ? 'amiga-btn-active' : ''
                  }`}
                  style={
                    loopSong
                      ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent-2)' }
                      : undefined
                  }
                >
                  <Repeat size={11} />
                  LOOP
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Carica file .MOD o .XM dal computer"
                  className="amiga-btn py-1.5 px-1 text-[10px] font-pixel flex items-center justify-center gap-1"
                >
                  <Upload size={11} />
                  LOAD
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadMod(activeTrack)}
                  title="Scarica come file .MOD binario"
                  className="amiga-btn py-1.5 px-1 text-[10px] font-pixel flex items-center justify-center gap-1"
                >
                  <Download size={11} />
                  SAVE
                </button>
              </div>
            </div>
          </div>

          {/* Audio Controls Strip: A500 LED Filter + Stereo Sep + Volume + Spectrum */}
          <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_1fr_minmax(190px,240px)] gap-2 items-center amiga-bezel-mid p-2">
            {/* Classic Amiga 500 Power LED Low-Pass Filter */}
            <button
              type="button"
              onClick={handleToggleLed}
              title="Attiva/Disattiva filtro analogico passa-basso Amiga 500 (~3.6 kHz) [tasto L]"
              className={`amiga-btn px-3 py-2 flex items-center gap-2 font-pixel text-[10px] whitespace-nowrap ${
                snapshot.ledFilter ? 'amiga-btn-active' : ''
              }`}
              style={
                snapshot.ledFilter
                  ? { background: 'var(--amiga-screen)', color: 'var(--amiga-crt-text)' }
                  : undefined
              }
            >
              <span
                className="w-2.5 h-2.5 border border-black/60 inline-block"
                style={{
                  backgroundColor: snapshot.ledFilter ? '#ff3322' : '#3a1a18',
                  boxShadow: snapshot.ledFilter ? '0 0 6px #ff4422' : 'none',
                }}
              />
              A500 LED: {snapshot.ledFilter ? 'ON' : 'OFF'}
            </button>

            {/* Stereo Separation */}
            <label className="flex flex-col gap-1 px-1 text-[10px] font-pixel text-[var(--amiga-ink)]">
              <div className="flex justify-between">
                <span>Stereo L-R-R-L</span>
                <span className="tabular-nums">{Math.round(snapshot.stereoSeparation * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(snapshot.stereoSeparation * 100)}
                onChange={(e) => engineRef.current?.setStereoSeparation(Number(e.target.value) / 100)}
                className="amiga-range w-full"
              />
            </label>

            {/* Master Volume */}
            <label className="flex flex-col gap-1 px-1 text-[10px] font-pixel text-[var(--amiga-ink)]">
              <div className="flex justify-between">
                <span>Volume</span>
                <span className="tabular-nums">{Math.round(snapshot.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(snapshot.masterVolume * 100)}
                onChange={(e) => engineRef.current?.setMasterVolume(Number(e.target.value) / 100)}
                className="amiga-range w-full"
              />
            </label>

            {/* Live FFT Spectrum */}
            <SpectrumBar
              analyser={engineRef.current?.getAnalyser() ?? null}
              playing={snapshot.playing}
              paused={snapshot.paused}
              theme={theme}
            />
          </div>

          {/* Real-time Multi-Channel Amiga CRT Oscilloscopes */}
          <ChannelScopes
            channels={snapshot.channels}
            theme={theme}
            onToggleMute={(ch) => engineRef.current?.toggleChannelMute(ch)}
            onSolo={(ch) => engineRef.current?.soloChannel(ch)}
          />

          {/* Pattern / Samples Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewMode('pattern')}
                className={`amiga-btn px-3 py-1 text-[11px] font-pixel ${
                  viewMode === 'pattern' ? 'amiga-btn-active' : ''
                }`}
                style={
                  viewMode === 'pattern'
                    ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                    : undefined
                }
              >
                Pattern Hex
              </button>
              <button
                type="button"
                onClick={() => setViewMode('samples')}
                className={`amiga-btn px-3 py-1 text-[11px] font-pixel ${
                  viewMode === 'samples' ? 'amiga-btn-active' : ''
                }`}
                style={
                  viewMode === 'samples'
                    ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                    : undefined
                }
              >
                Campioni ({currentMod.samples.filter((s) => s.length > 0).length})
              </button>
            </div>

            {/* Song Position Order Bar */}
            <div className="flex items-center gap-1.5 text-[11px] tabular-nums">
              <button
                type="button"
                onClick={() => engineRef.current?.prevPosition()}
                className="amiga-btn p-1"
                aria-label="Pattern precedente"
              >
                <ChevronLeft size={13} />
              </button>
              <span className="font-pixel text-[10px]">
                Pos {snapshot.position + 1}/{snapshot.songLength}
              </span>
              <button
                type="button"
                onClick={() => engineRef.current?.nextPosition()}
                className="amiga-btn p-1"
                aria-label="Pattern successivo"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>

          {/* Centered Scrolling ProTracker Pattern Matrix / Sample Inspector */}
          <PatternView
            mod={currentMod}
            patternIndex={snapshot.patternIndex}
            currentRow={snapshot.row}
            mutedChannels={mutedChannels}
            onToggleMute={(ch) => engineRef.current?.toggleChannelMute(ch)}
            viewMode={viewMode}
          />
        </section>

        {/* Library Mode Switcher: ModArchive Real Classics vs 100 House 88 Archive */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLibraryTab('modarchive')}
            className={`amiga-btn px-3 py-1.5 font-pixel text-[11px] whitespace-nowrap ${
              libraryTab === 'modarchive' ? 'amiga-btn-active' : ''
            }`}
            style={
              libraryTab === 'modarchive'
                ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                : undefined
            }
          >
            ModArchive · Classici (.MOD/.XM)
          </button>
          <button
            type="button"
            onClick={() => setLibraryTab('house')}
            className={`amiga-btn px-3 py-1.5 font-pixel text-[11px] whitespace-nowrap ${
              libraryTab === 'house' ? 'amiga-btn-active' : ''
            }`}
            style={
              libraryTab === 'house'
                ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                : undefined
            }
          >
            Disk DF0 · 100 Brani House 88
          </button>
        </div>

        {libraryTab === 'modarchive' ? (
          <ModArchivePanel
            loadingId={archiveLoadingId}
            activeArchiveId={activeArchiveId}
            playing={snapshot.playing && !snapshot.paused}
            onPlayTrack={(item) => void handlePlayModArchive(item)}
            onDownloadTrack={(item) => void handleDownloadModArchive(item)}
          />
        ) : (
          <DiskLibrary
            tracks={HOUSE_CATALOG}
            customTracks={customTracks}
            activeTrackId={activeTrack.isCustom ? activeTrack.code : activeTrack.id}
            playing={snapshot.playing && !snapshot.paused}
            favorites={favorites}
            filter={filter}
            search={search}
            onFilterChange={setFilter}
            onSearchChange={setSearch}
            onSelectTrack={(track) => loadTrackEntry(track, true)}
            onToggleFavorite={toggleFavorite}
            onDownloadMod={handleDownloadMod}
            onTriggerUpload={() => fileInputRef.current?.click()}
          />
        )}

        {/* Quiet Hardware Hints Footer */}
        <footer className="text-center text-[11px] text-white/75 px-2 pb-2">
          Trascina qualsiasi file .MOD o .XM nella finestra · Spazio Play/Pausa · ←/→ Cambia brano · 1–4 Mute canali · L Filtro LED Amiga 500
        </footer>
      </main>
    </div>
  );
}
