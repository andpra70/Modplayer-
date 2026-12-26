import { useState, type FormEvent } from 'react';
import { Download, Loader2, Play, Search, X } from 'lucide-react';
import {
  FEATURED_MODARCHIVE_TRACKS,
  type ArchiveCategory,
  type ModArchiveTrack,
} from '../tracker/modArchiveCatalog';
import type { ModuleFormat } from '../tracker/types';

interface RemoteSearchItem {
  id: string;
  format: ModuleFormat;
  fileName: string;
  title: string;
}

interface ModArchivePanelProps {
  loadingId: string | null;
  activeArchiveId: string | null;
  playing: boolean;
  onPlayTrack: (track: {
    id: string;
    title: string;
    artist: string;
    fileName: string;
    format: ModuleFormat;
  }) => void;
  onDownloadTrack: (track: { id: string; fileName: string }) => void;
}

type PanelFilter = 'Tutti' | ArchiveCategory | 'Risultati';

const QUICK_QUERIES = ['depeche mode', 'new order', 'kraftwerk', 'jarre', 'house'];

export function ModArchivePanel({
  loadingId,
  activeArchiveId,
  playing,
  onPlayTrack,
  onDownloadTrack,
}: ModArchivePanelProps) {
  const [filter, setFilter] = useState<PanelFilter>('Tutti');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [lastSearchedTerm, setLastSearchedTerm] = useState<string | null>(null);
  const [remoteResults, setRemoteResults] = useState<RemoteSearchItem[]>([]);

  const executeSearch = async (rawTerm: string) => {
    const term = rawTerm.trim();
    if (term.length < 2) {
      setSearchError('Inserisci almeno 2 caratteri per cercare su ModArchive.');
      return;
    }

    setSearching(true);
    setSearchError(null);
    setQuery(term);
    try {
      const resp = await fetch(`/api/modarchive/search?q=${encodeURIComponent(term)}`);
      const data = (await resp.json()) as {
        results?: RemoteSearchItem[];
        error?: string;
      };
      if (!resp.ok) {
        setSearchError(data.error || 'Errore durante la ricerca online.');
        return;
      }
      setRemoteResults(data.results ?? []);
      setLastSearchedTerm(term);
      setFilter('Risultati');
    } catch {
      setSearchError('Impossibile contattare il server di ricerca ModArchive.');
    } finally {
      setSearching(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeSearch(query);
  };

  const displayedCurated: ModArchiveTrack[] =
    filter === 'Tutti'
      ? FEATURED_MODARCHIVE_TRACKS
      : filter === 'Risultati'
        ? []
        : FEATURED_MODARCHIVE_TRACKS.filter((t) => t.category === filter);

  const filterTabs: PanelFilter[] = [
    'Tutti',
    'Depeche Mode',
    'Synthpop 80',
    'House & Dance',
    ...(lastSearchedTerm ? (['Risultati'] as const) : []),
  ];

  return (
    <section className="amiga-panel p-2 flex flex-col gap-2">
      {/* Header & Search Form */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-pixel text-xs tracking-wide text-[var(--amiga-ink)] whitespace-nowrap">
            The Mod Archive (.MOD / .XM)
          </h2>
          <span className="text-[11px] opacity-80 tabular-nums whitespace-nowrap">
            · {FEATURED_MODARCHIVE_TRACKS.length} classici verificati
          </span>
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 flex-1 sm:flex-initial sm:w-[330px]">
          <div className="relative flex-1">
            <Search
              size={13}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--amiga-crt-text)] opacity-60 pointer-events-none"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cerca su ModArchive (es. depeche)..."
              className="amiga-input w-full pl-7 pr-7 py-1 text-xs placeholder:opacity-50"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--amiga-crt-text)] opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={searching}
            className="amiga-btn px-2.5 py-1 text-[11px] font-pixel flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            {searching ? <Loader2 size={12} className="animate-spin" /> : <Search size={12} />}
            Cerca
          </button>
        </form>
      </div>

      {/* Category Filter Tabs + Quick Online Queries */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 amiga-scroll">
          {filterTabs.map((opt) => {
            const active = filter === opt;
            const label =
              opt === 'Risultati' && lastSearchedTerm
                ? `Risultati (${remoteResults.length})`
                : opt === 'Tutti'
                  ? `Tutti (${FEATURED_MODARCHIVE_TRACKS.length})`
                  : opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 amiga-btn ${
                  active ? 'amiga-btn-active font-bold' : ''
                }`}
                style={
                  active
                    ? { background: 'var(--amiga-screen)', color: 'var(--amiga-accent)' }
                    : undefined
                }
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 text-[10px] flex-wrap">
          <span className="opacity-70 mr-0.5">Ricerca rapida:</span>
          {QUICK_QUERIES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void executeSearch(q)}
              className="underline hover:text-[var(--amiga-accent)] px-1 cursor-pointer whitespace-nowrap"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {searchError && (
        <div className="amiga-inset px-3 py-1.5 text-xs text-[#ff8888]">{searchError}</div>
      )}

      {/* Archive Track Table */}
      <div className="amiga-inset crt-scanlines max-h-[380px] overflow-auto amiga-scroll text-xs text-[var(--amiga-crt-text)]">
        <div className="grid grid-cols-[54px_minmax(150px,1.5fr)_minmax(110px,1fr)_56px_74px] gap-2 px-2.5 py-1.5 bg-[var(--amiga-screen-alt)] border-b border-white/20 font-pixel text-[10px] text-[var(--amiga-accent)] sticky top-0 z-10">
          <span>ID</span>
          <span>Brano / File</span>
          <span className="hidden sm:block">Artista / Note</span>
          <span className="text-center">Fmt</span>
          <span className="text-right">Azioni</span>
        </div>

        {filter === 'Risultati' ? (
          remoteResults.length === 0 ? (
            <div className="py-12 px-4 text-center opacity-70">
              Nessun file .MOD o .XM trovato su ModArchive per “{lastSearchedTerm}”.
            </div>
          ) : (
            remoteResults.map((item) => {
              const isSelected = activeArchiveId === item.id;
              const isLoading = loadingId === item.id;
              return (
                <div
                  key={item.id}
                  onClick={() =>
                    !isLoading &&
                    onPlayTrack({
                      id: item.id,
                      title: item.title || item.fileName,
                      artist: `ModArchive #${item.id}`,
                      fileName: item.fileName,
                      format: item.format,
                    })
                  }
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                      e.preventDefault();
                      onPlayTrack({
                        id: item.id,
                        title: item.title || item.fileName,
                        artist: `ModArchive #${item.id}`,
                        fileName: item.fileName,
                        format: item.format,
                      });
                    }
                  }}
                  className={`grid grid-cols-[54px_minmax(150px,1.5fr)_minmax(110px,1fr)_56px_74px] gap-2 px-2.5 py-1.5 items-center border-b border-white/[0.06] cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[var(--amiga-row-active)] text-white font-semibold'
                      : 'hover:bg-white/[0.07]'
                  }`}
                >
                  <span className="tabular-nums text-[10px] opacity-65">{item.id}</span>
                  <div className="min-w-0">
                    <div className="truncate">{item.title}</div>
                    <div className="text-[10px] opacity-55 truncate">{item.fileName}</div>
                  </div>
                  <div className="hidden sm:block truncate text-[11px] opacity-75">
                    modarchive.org
                  </div>
                  <span className="text-center font-pixel text-[10px] text-[var(--amiga-accent-3)]">
                    {item.format}
                  </span>
                  <div
                    className="flex items-center justify-end gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() =>
                        onPlayTrack({
                          id: item.id,
                          title: item.title || item.fileName,
                          artist: `ModArchive #${item.id}`,
                          fileName: item.fileName,
                          format: item.format,
                        })
                      }
                      title="Scarica e riproduci nel player Amiga"
                      aria-label="Riproduci modulo"
                      className="p-1 hover:bg-white/10 cursor-pointer text-[var(--amiga-accent-2)]"
                    >
                      {isLoading ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Play size={13} fill={isSelected && playing ? 'currentColor' : 'none'} />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadTrack({ id: item.id, fileName: item.fileName })}
                      title="Scarica file originale sul computer"
                      aria-label="Scarica file"
                      className="p-1 opacity-70 hover:opacity-100 hover:bg-white/10 cursor-pointer text-[var(--amiga-warn)]"
                    >
                      <Download size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )
        ) : (
          displayedCurated.map((item) => {
            const isSelected = activeArchiveId === item.id;
            const isLoading = loadingId === item.id;
            return (
              <div
                key={item.id}
                onClick={() =>
                  !isLoading &&
                  onPlayTrack({
                    id: item.id,
                    title: item.title,
                    artist: item.artist,
                    fileName: item.fileName,
                    format: item.format,
                  })
                }
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
                    e.preventDefault();
                    onPlayTrack({
                      id: item.id,
                      title: item.title,
                      artist: item.artist,
                      fileName: item.fileName,
                      format: item.format,
                    });
                  }
                }}
                className={`grid grid-cols-[54px_minmax(150px,1.5fr)_minmax(110px,1fr)_56px_74px] gap-2 px-2.5 py-1.5 items-center border-b border-white/[0.06] cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[var(--amiga-row-active)] text-white font-semibold'
                    : 'hover:bg-white/[0.07]'
                }`}
              >
                <span className="tabular-nums text-[10px] opacity-65">
                  {isSelected ? (
                    <span className="text-[var(--amiga-warn)] font-bold">{playing ? '►' : '•'}</span>
                  ) : (
                    item.id
                  )}
                </span>
                <div className="min-w-0">
                  <div className="truncate">{item.title}</div>
                  <div className="text-[10px] opacity-55 truncate">{item.fileName}</div>
                </div>
                <div className="hidden sm:block truncate text-[11px] opacity-80">
                  {item.artist}
                  {item.note ? ` · ${item.note}` : ''}
                </div>
                <span className="text-center font-pixel text-[10px] text-[var(--amiga-accent-3)]">
                  {item.format}
                </span>
                <div
                  className="flex items-center justify-end gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      onPlayTrack({
                        id: item.id,
                        title: item.title,
                        artist: item.artist,
                        fileName: item.fileName,
                        format: item.format,
                      })
                    }
                    title="Scarica e riproduci da ModArchive"
                    aria-label="Riproduci modulo"
                    className="p-1 hover:bg-white/10 cursor-pointer text-[var(--amiga-accent-2)]"
                  >
                    {isLoading ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Play size={13} fill={isSelected && playing ? 'currentColor' : 'none'} />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadTrack({ id: item.id, fileName: item.fileName })}
                    title="Scarica file originale .MOD / .XM"
                    aria-label="Scarica file"
                    className="p-1 opacity-70 hover:opacity-100 hover:bg-white/10 cursor-pointer text-[var(--amiga-warn)]"
                  >
                    <Download size={13} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
