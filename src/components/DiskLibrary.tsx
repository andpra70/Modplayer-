import { Download, Heart, Search, Upload, X } from 'lucide-react';
import { HOUSE_SUBGENRES } from '../tracker/houseCatalog';
import type { HouseSubgenre, TrackCatalogEntry } from '../tracker/types';

export type LibraryFilter = HouseSubgenre | 'Tutti' | 'Preferiti' | 'Caricati';

interface DiskLibraryProps {
  tracks: TrackCatalogEntry[];
  customTracks: TrackCatalogEntry[];
  activeTrackId: number | string;
  playing: boolean;
  favorites: number[];
  filter: LibraryFilter;
  search: string;
  onFilterChange: (f: LibraryFilter) => void;
  onSearchChange: (q: string) => void;
  onSelectTrack: (track: TrackCatalogEntry) => void;
  onToggleFavorite: (id: number) => void;
  onDownloadMod: (track: TrackCatalogEntry) => void;
  onTriggerUpload: () => void;
}

export function DiskLibrary({
  tracks,
  customTracks,
  activeTrackId,
  playing,
  favorites,
  filter,
  search,
  onFilterChange,
  onSearchChange,
  onSelectTrack,
  onToggleFavorite,
  onDownloadMod,
  onTriggerUpload,
}: DiskLibraryProps) {
  const query = search.trim().toLowerCase();

  const sourceList =
    filter === 'Caricati'
      ? customTracks
      : filter === 'Preferiti'
        ? tracks.filter((t) => favorites.includes(t.id))
        : filter === 'Tutti'
          ? [...customTracks, ...tracks]
          : tracks.filter((t) => t.subgenre === filter);

  const filtered = query
    ? sourceList.filter(
        (t) =>
          t.displayTitle.toLowerCase().includes(query) ||
          t.artist.toLowerCase().includes(query) ||
          t.city.toLowerCase().includes(query) ||
          t.subgenre.toLowerCase().includes(query) ||
          t.code.toLowerCase().includes(query)
      )
    : sourceList;

  const filterOptions: LibraryFilter[] = [
    ...HOUSE_SUBGENRES,
    'Preferiti',
    'Caricati',
  ];

  return (
    <section className="amiga-panel p-2 flex flex-col gap-2">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-pixel text-xs tracking-wide text-[var(--amiga-ink)] whitespace-nowrap">
            Disk DF0: Archivio House 88
          </h2>
          <span className="text-[11px] opacity-80 tabular-nums whitespace-nowrap">
            · {filtered.length} / {tracks.length + customTracks.length} moduli
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial sm:w-[270px]">
          <div className="relative flex-1">
            <Search
              size={13}
              className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--amiga-crt-text)] opacity-60 pointer-events-none"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cerca titolo, artista, città..."
              className="amiga-input w-full pl-7 pr-7 py-1 text-xs placeholder:opacity-50"
            />
            {search && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Cancella ricerca"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--amiga-crt-text)] opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onTriggerUpload}
            className="amiga-btn px-2.5 py-1 text-[11px] font-pixel flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Upload size={12} />
            Carica
          </button>
        </div>
      </div>

      {/* Sub-genre Filter Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto pb-0.5 amiga-scroll">
        {filterOptions.map((opt) => {
          const active = filter === opt;
          const count =
            opt === 'Preferiti'
              ? favorites.length
              : opt === 'Caricati'
                ? customTracks.length
                : opt === 'Tutti'
                  ? tracks.length + customTracks.length
                  : null;
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onFilterChange(opt)}
              className={`px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                active ? 'amiga-btn amiga-btn-active font-bold text-[var(--amiga-accent)]' : 'amiga-btn'
              }`}
              style={
                active
                  ? {
                      background: 'var(--amiga-screen)',
                      color: 'var(--amiga-accent)',
                    }
                  : undefined
              }
            >
              {opt}
              {count !== null && <span className="ml-1 opacity-70 tabular-nums">({count})</span>}
            </button>
          );
        })}
      </div>

      {/* Directory Listing Table */}
      <div className="amiga-inset crt-scanlines max-h-[380px] overflow-auto amiga-scroll text-xs text-[var(--amiga-crt-text)]">
        {/* Column Headers */}
        <div className="grid grid-cols-[44px_minmax(150px,1.4fr)_minmax(120px,1fr)_108px_52px_68px] gap-2 px-2.5 py-1.5 bg-[var(--amiga-screen-alt)] border-b border-white/20 font-pixel text-[10px] text-[var(--amiga-accent)] sticky top-0 z-10">
          <span>N°</span>
          <span>Brano</span>
          <span className="hidden sm:block">Artista · Città</span>
          <span className="hidden md:block">Stile</span>
          <span className="text-right">BPM</span>
          <span className="text-right">Azioni</span>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 px-4 text-center opacity-70">
            {filter === 'Caricati' ? (
              <div className="flex flex-col items-center gap-2">
                <span>Nessun file .MOD o .XM caricato dal computer.</span>
                <button
                  type="button"
                  onClick={onTriggerUpload}
                  className="amiga-btn px-3 py-1.5 text-xs font-pixel"
                >
                  Apri file .MOD / .XM
                </button>
              </div>
            ) : filter === 'Preferiti' ? (
              <span>Nessun brano nei preferiti. Clicca sul cuore accanto a un brano per salvarlo.</span>
            ) : (
              <span>Nessun brano trovato per “{search}”.</span>
            )}
          </div>
        ) : (
          filtered.map((track) => {
            const isSelected = track.id === activeTrackId || track.code === activeTrackId;
            const isFav = !track.isCustom && favorites.includes(track.id);

            return (
              <div
                key={track.isCustom ? track.code : track.id}
                onClick={() => onSelectTrack(track)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectTrack(track);
                  }
                }}
                className={`grid grid-cols-[44px_minmax(150px,1.4fr)_minmax(120px,1fr)_108px_52px_68px] gap-2 px-2.5 py-1.5 items-center border-b border-white/[0.06] cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[var(--amiga-row-active)] text-white font-semibold'
                    : 'hover:bg-white/[0.07]'
                }`}
              >
                <span className="tabular-nums text-[11px] flex items-center gap-1">
                  {isSelected ? (
                    <span className="text-[var(--amiga-warn)] font-bold">{playing ? '►' : '•'}</span>
                  ) : (
                    <span className="opacity-45">
                      {track.isCustom ? track.format || 'XM' : String(track.id).padStart(3, '0')}
                    </span>
                  )}
                </span>

                <div className="min-w-0">
                  <div className="truncate">{track.displayTitle}</div>
                  <div className="text-[10px] opacity-60 truncate sm:hidden">
                    {track.artist} · {track.subgenre}
                  </div>
                </div>

                <div className="hidden sm:block truncate opacity-80 text-[11px]">
                  {track.artist}
                  {track.city ? ` · ${track.city}` : ''}
                </div>

                <div className="hidden md:block truncate text-[11px] text-[var(--amiga-accent-3)]">
                  {track.isCustom ? `${track.format || 'MOD'} locale` : track.subgenre}
                </div>

                <span className="text-right tabular-nums text-[11px] text-[var(--amiga-accent-2)]">
                  {track.bpm}
                </span>

                <div
                  className="flex items-center justify-end gap-1.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  {!track.isCustom && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(track.id)}
                      title={isFav ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                      aria-label={isFav ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                      className={`p-1 hover:bg-white/10 cursor-pointer ${
                        isFav ? 'text-[#ff6688]' : 'opacity-45 hover:opacity-100'
                      }`}
                    >
                      <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDownloadMod(track)}
                    title="Esporta file .MOD / .XM originale"
                    aria-label="Scarica modulo"
                    className="p-1 opacity-65 hover:opacity-100 hover:bg-white/10 cursor-pointer text-[var(--amiga-warn)]"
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
