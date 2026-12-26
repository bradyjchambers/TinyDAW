import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Circle,
  Copy,
  CopyPlus,
  GripVertical,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { EdmSectionRecipe } from '../engine/edmRecipes';
import {
  SECTION_PRESETS,
  SECTION_RECIPES,
  applySongTimelineDrop,
  cleanSectionName,
  type SongTimelineDrag,
} from '../engine/sectionPresets';
import type { Snapshot, SongBlock } from '../types/studio';
import { getStudioDragData, setStudioDragData } from '../utils/dragPayload';

export interface SongModeViewProps {
  snapshots: Snapshot[];
  activeSnapshotId: string | null;
  songBlocks: SongBlock[];
  activeSongBlockIndex: number;
  activeSongBlockBar: number;
  isPlaying: boolean;
  bpm: number;
  songBouncing: boolean;
  onTogglePlaySong: () => void;
  onBounceSong: () => void;
  onChangeSongBlocks: (blocks: SongBlock[]) => void;
  onCaptureSnapshot: (opts?: { name?: string; color?: string; addToSong?: boolean }) => void;
  onRenameSnapshot: (snapshotId: string, name: string, color?: string) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onCreateRecipeSnapshot: (recipe: EdmSectionRecipe, opts?: { name?: string; color?: string }) => void;
  onCreateVariationSnapshot: (sourceSnapshotId: string) => void;
  onEditSectionInMake: (snapshotId: string) => void;
  coachBanner?: React.ReactNode;
}

const BAR_CYCLE = [2, 4, 8, 16] as const;

function formatDuration(totalBars: number, bpm: number): string {
  const safeBpm = Math.max(40, Math.min(220, bpm || 120));
  const totalSec = Math.round((totalBars * 4 * 60) / safeBpm);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function resolveDragFromEvent(
  e: React.DragEvent<HTMLElement>,
  fallback: SongTimelineDrag | null,
): SongTimelineDrag | null {
  if (fallback) return fallback;
  const payload = getStudioDragData(e);
  if (!payload) return null;
  if (payload.kind === 'song-section') {
    return { kind: 'section', snapshotId: payload.snapshotId };
  }
  if (payload.kind === 'song-block') {
    return { kind: 'block', blockId: payload.blockId, fromIndex: payload.fromIndex };
  }
  return null;
}

export const SongModeView: React.FC<SongModeViewProps> = ({
  snapshots,
  activeSnapshotId,
  songBlocks,
  activeSongBlockIndex,
  activeSongBlockBar,
  isPlaying,
  bpm,
  songBouncing,
  onTogglePlaySong,
  onBounceSong,
  onChangeSongBlocks,
  onCaptureSnapshot,
  onRenameSnapshot,
  onDeleteSnapshot,
  onCreateRecipeSnapshot,
  onCreateVariationSnapshot,
  onEditSectionInMake,
  coachBanner,
}) => {
  const [activeDrag, setActiveDrag] = useState<SongTimelineDrag | null>(null);
  const [dropIndicator, setDropIndicator] = useState<{ index: number } | null>(null);
  const activeDragRef = useRef<SongTimelineDrag | null>(null);

  const totalBars = songBlocks.reduce((acc, b) => acc + b.bars, 0);

  const clearDragState = () => {
    activeDragRef.current = null;
    setActiveDrag(null);
    setDropIndicator(null);
  };

  const commitDrop = (e: React.DragEvent<HTMLElement>, insertIndex: number) => {
    e.preventDefault();
    e.stopPropagation();
    const drag = resolveDragFromEvent(e, activeDragRef.current);
    clearDragState();
    if (!drag) return;
    const next = applySongTimelineDrop(songBlocks, drag, insertIndex);
    if (next !== songBlocks) {
      onChangeSongBlocks(next);
    }
  };

  const appendBlock = (snapshotId: string, bars = 4) => {
    onChangeSongBlocks([
      ...songBlocks,
      {
        id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        snapshotId,
        bars,
      },
    ]);
  };

  const duplicateBlock = (index: number) => {
    const src = songBlocks[index];
    if (!src) return;
    const copy: SongBlock = {
      id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      snapshotId: src.snapshotId,
      bars: src.bars,
    };
    const next = songBlocks.slice();
    next.splice(index + 1, 0, copy);
    onChangeSongBlocks(next);
  };

  const cycleBlockBars = (blockId: string) => {
    onChangeSongBlocks(
      songBlocks.map((b) => {
        if (b.id !== blockId) return b;
        const idx = BAR_CYCLE.indexOf(b.bars as (typeof BAR_CYCLE)[number]);
        const nextBars = idx >= 0 ? BAR_CYCLE[(idx + 1) % BAR_CYCLE.length] : 4;
        return { ...b, bars: nextBars };
      }),
    );
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= songBlocks.length) return;
    const next = songBlocks.slice();
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    onChangeSongBlocks(next);
  };

  const removeBlock = (blockId: string) => {
    if (songBlocks.length <= 1) return;
    onChangeSongBlocks(songBlocks.filter((b) => b.id !== blockId));
  };

  const showEndDropZone = songBlocks.length <= 4 || activeDrag !== null;
  let barCursor = 1;

  return (
    <section className="song-mode-shell" aria-label="Song Arrangement">
      <div className="song-mode-header">
        <div className="song-mode-header-left">
          <span className="song-mode-badge">
            <ListMusic size={13} aria-hidden="true" />
            <span>SONG</span>
          </span>
          <h2 className="song-mode-title">
            {songBlocks.length} {songBlocks.length === 1 ? 'section' : 'sections'} · {totalBars} bars · {formatDuration(totalBars, bpm)} at {bpm} BPM
          </h2>
        </div>

        <div className="song-mode-header-actions">
          <button
            type="button"
            className={`transport-play-btn ${isPlaying ? 'playing' : ''}`}
            onClick={onTogglePlaySong}
            title="Play or stop the full arranged song"
          >
            {isPlaying ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            <span>{isPlaying ? 'STOP SONG' : 'PLAY SONG'}</span>
          </button>

          <button
            type="button"
            className={`mini-btn song-bounce-btn ${songBouncing ? 'is-bouncing' : ''}`}
            onClick={onBounceSong}
            title="Play and record the full song to a .webm audio file"
          >
            <Circle size={9} fill={songBouncing ? 'currentColor' : 'none'} />
            <span>{songBouncing ? 'Stop Export' : 'Export Song (.webm)'}</span>
          </button>
        </div>
      </div>

      {coachBanner}

      <div className="song-mode-workspace">
        {/* Left Section Palette */}
        <aside className="song-palette" aria-label="Saved Sections">
          <div className="song-palette-head">
            <span className="panel-title">SECTIONS</span>
            <span className="frame-count-badge">{snapshots.length}</span>
          </div>

          <div className="song-palette-list">
            {snapshots.map((sc, idx) => {
              const label = cleanSectionName(sc.name);
              const isActive = activeSnapshotId === sc.id;
              const isDragging =
                activeDrag?.kind === 'section' && activeDrag.snapshotId === sc.id;
              return (
                <div
                  key={sc.id}
                  draggable
                  className={`song-palette-item ${isActive ? 'is-active' : ''} ${isDragging ? 'is-dragging' : ''}`}
                  style={{ '--snapshot-color': sc.color } as React.CSSProperties}
                  title={`Drag ${label} onto the timeline, or click + Add`}
                  onDragStart={(e) => {
                    const drag: SongTimelineDrag = { kind: 'section', snapshotId: sc.id };
                    activeDragRef.current = drag;
                    setActiveDrag(drag);
                    setStudioDragData(e, { kind: 'song-section', snapshotId: sc.id });
                  }}
                  onDragEnd={clearDragState}
                >
                  <div className="song-palette-item-info">
                    <GripVertical size={12} className="song-drag-grip" aria-hidden="true" />
                    <span className="song-palette-num">{idx + 1}</span>
                    <span className="song-palette-name" title={sc.name}>
                      {label}
                    </span>
                  </div>
                  <div className="song-palette-item-actions">
                    <button
                      type="button"
                      className="mini-icon-btn"
                      onClick={() => onEditSectionInMake(sc.id)}
                      title={`Open ${label} in Make mode`}
                      aria-label={`Edit ${label} in Make mode`}
                    >
                      <Pencil size={11} />
                    </button>
                    <button
                      type="button"
                      className="mini-icon-btn"
                      onClick={() => onCreateVariationSnapshot(sc.id)}
                      title="Make a variation (creates a sibling with a drum fill & groove twist)"
                      aria-label={`Make a variation of ${label}`}
                    >
                      <CopyPlus size={11} />
                    </button>
                    <button
                      type="button"
                      className="mini-btn song-palette-add-btn"
                      onClick={() => appendBlock(sc.id, 4)}
                      title={`Add ${label} (4 bars) to timeline`}
                      aria-label={`Add ${label} to timeline`}
                    >
                      <Plus size={11} />
                      <span>Add</span>
                    </button>
                    {snapshots.length > 1 && (
                      <button
                        type="button"
                        className="mini-icon-btn danger"
                        onClick={() => onDeleteSnapshot(sc.id)}
                        title={`Delete ${label}`}
                        aria-label={`Delete ${label}`}
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="song-palette-footer">
            <div className="song-palette-group">
              <span className="song-palette-group-label">Save current as</span>
              <div className="song-preset-grid" role="group" aria-label="Save current tracks as a preset section">
                {SECTION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className="song-preset-pill"
                    style={{ '--snapshot-color': preset.color } as React.CSSProperties}
                    onClick={() =>
                      onCaptureSnapshot({
                        name: preset.name,
                        color: preset.color,
                        addToSong: false,
                      })
                    }
                    title={`Save current tracks as ${preset.name}`}
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="song-palette-group">
              <span className="song-palette-group-label">Quick ideas</span>
              <div className="song-palette-recipes">
                {SECTION_RECIPES.map((rec) => (
                  <button
                    key={rec.recipe}
                    type="button"
                    className="mini-btn"
                    onClick={() =>
                      onCreateRecipeSnapshot(rec.recipe, {
                        name: rec.sectionName,
                        color: rec.color,
                      })
                    }
                    title={rec.description}
                  >
                    <Sparkles size={11} aria-hidden="true" />
                    <span>+ {rec.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {activeSnapshotId && (
              <div className="song-palette-group">
                <button
                  type="button"
                  className="mini-btn song-palette-relabel-hint"
                  onClick={() => {
                    const active = snapshots.find((s) => s.id === activeSnapshotId);
                    if (!active) return;
                    const idx = SECTION_PRESETS.findIndex(
                      (p) => p.name.toLowerCase() === cleanSectionName(active.name).toLowerCase(),
                    );
                    const nextPreset = SECTION_PRESETS[(idx + 1) % SECTION_PRESETS.length];
                    onRenameSnapshot(active.id, nextPreset.name, nextPreset.color);
                  }}
                  title="Cycle the active section through Intro, Verse, Chorus, Bridge, Drop, and Outro"
                >
                  <span>Relabel active section</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Proportional Timeline */}
        <div className="song-timeline-area">
          <div className="song-timeline-head">
            <span className="panel-title">SONG TIMELINE</span>
            <span className="song-flow-steps" aria-label="How to build a song">
              <span><strong>1.</strong> Save a section</span>
              <span aria-hidden="true">→</span>
              <span><strong>2.</strong> Drag into timeline</span>
              <span aria-hidden="true">→</span>
              <span><strong>3.</strong> Press Play Song</span>
            </span>
          </div>

          <div
            className="song-timeline-track-wrap"
            onDragOver={(e) => {
              e.preventDefault();
              if (e.target === e.currentTarget) {
                setDropIndicator({ index: songBlocks.length });
              }
            }}
            onDrop={(e) => commitDrop(e, dropIndicator?.index ?? songBlocks.length)}
          >
            <div
              className="song-timeline-track"
              role="list"
              aria-label="Proportional song timeline"
              onDragOver={(e) => {
                e.preventDefault();
                if (e.target === e.currentTarget) {
                  setDropIndicator({ index: songBlocks.length });
                }
              }}
              onDrop={(e) => commitDrop(e, dropIndicator?.index ?? songBlocks.length)}
            >
              {songBlocks.map((block, idx) => {
                const sc = snapshots.find((s) => s.id === block.snapshotId);
                if (!sc) return null;
                const label = cleanSectionName(sc.name);
                const startBar = barCursor;
                const endBar = barCursor + block.bars - 1;
                barCursor += block.bars;
                const isCurrent = isPlaying && activeSongBlockIndex === idx;
                const isDragging =
                  activeDrag?.kind === 'block' && activeDrag.blockId === block.id;
                const isDropBefore = dropIndicator?.index === idx && activeDrag !== null;
                const isDropAfter =
                  idx === songBlocks.length - 1 &&
                  !showEndDropZone &&
                  dropIndicator?.index === songBlocks.length &&
                  activeDrag !== null;
                const progressPct = isCurrent
                  ? Math.min(100, Math.max(0, ((activeSongBlockBar + 1) / block.bars) * 100))
                  : 0;

                return (
                  <div
                    key={block.id}
                    role="listitem"
                    draggable
                    className={`song-timeline-block ${isCurrent ? 'is-playing' : ''} ${isDragging ? 'is-dragging' : ''} ${isDropBefore ? 'is-drop-before' : ''} ${isDropAfter ? 'is-drop-after' : ''}`}
                    style={
                      {
                        '--snapshot-color': sc.color,
                        flexGrow: block.bars,
                      } as React.CSSProperties
                    }
                    onDragStart={(e) => {
                      const drag: SongTimelineDrag = {
                        kind: 'block',
                        blockId: block.id,
                        fromIndex: idx,
                      };
                      activeDragRef.current = drag;
                      setActiveDrag(drag);
                      setStudioDragData(e, {
                        kind: 'song-block',
                        blockId: block.id,
                        fromIndex: idx,
                      });
                    }}
                    onDragEnd={clearDragState}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const after = e.clientX > rect.left + rect.width / 2;
                      setDropIndicator({ index: after ? idx + 1 : idx });
                    }}
                    onDrop={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const after = e.clientX > rect.left + rect.width / 2;
                      commitDrop(e, after ? idx + 1 : idx);
                    }}
                  >
                    {isCurrent && (
                      <div
                        className="song-timeline-progress"
                        style={{ width: `${progressPct}%` }}
                        aria-hidden="true"
                      />
                    )}

                    <div className="song-timeline-block-top">
                      <span className="song-timeline-range-wrap">
                        <GripVertical size={11} className="song-drag-grip" aria-hidden="true" />
                        <span className="song-timeline-range">
                          Bars {startBar}–{endBar}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="song-block-bars"
                        onClick={() => cycleBlockBars(block.id)}
                        title="Click to cycle length (2B → 4B → 8B → 16B)"
                      >
                        {isCurrent ? `B${activeSongBlockBar + 1}/${block.bars}` : `${block.bars}B`}
                      </button>
                    </div>

                    <button
                      type="button"
                      className="song-timeline-block-name"
                      onClick={() => onEditSectionInMake(sc.id)}
                      title={`Click to open ${label} in Make mode`}
                    >
                      {label}
                    </button>

                    <div className="song-timeline-block-actions">
                      <button
                        type="button"
                        className="mini-icon-btn"
                        disabled={idx === 0}
                        onClick={() => moveBlock(idx, -1)}
                        aria-label={`Move ${label} left`}
                        title="Move left"
                      >
                        <ArrowLeft size={11} />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        disabled={idx === songBlocks.length - 1}
                        onClick={() => moveBlock(idx, 1)}
                        aria-label={`Move ${label} right`}
                        title="Move right"
                      >
                        <ArrowRight size={11} />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn"
                        onClick={() => duplicateBlock(idx)}
                        aria-label={`Duplicate ${label}`}
                        title="Duplicate section in song"
                      >
                        <Copy size={11} />
                      </button>
                      <button
                        type="button"
                        className="mini-icon-btn danger"
                        disabled={songBlocks.length <= 1}
                        onClick={() => removeBlock(block.id)}
                        aria-label={`Remove ${label} from song`}
                        title="Remove from song"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {showEndDropZone && (
                <div
                  className={`song-timeline-drop-zone ${
                    activeDrag !== null && dropIndicator?.index === songBlocks.length
                      ? 'is-drag-over'
                      : ''
                  }`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setDropIndicator({ index: songBlocks.length });
                  }}
                  onDrop={(e) => commitDrop(e, songBlocks.length)}
                  aria-label="Drop a section here to append it"
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>Drop section here</span>
                </div>
              )}
            </div>
          </div>

          <div className="song-timeline-footer">
            <span>
              Total: <strong>{totalBars} bars</strong> · <strong>{formatDuration(totalBars, bpm)}</strong>
            </span>
            <span className="muted-hint">
              Drag sections in to add, drag blocks to reorder, or click a name to edit in Make mode.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
