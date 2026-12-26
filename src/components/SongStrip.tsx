import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Circle,
  MoreHorizontal,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { EdmSectionRecipe } from '../engine/edmRecipes';
import type { Snapshot, SongBlock } from '../types/studio';

export interface SongStripProps {
  snapshots: Snapshot[];
  activeSnapshotId: string | null;
  queuedSnapshotId: string | null;
  playMode: 'loop' | 'song';
  songBlocks: SongBlock[];
  activeSongBlockIndex: number;
  activeSongBlockBar: number;
  isPlaying: boolean;
  bpm: number;
  swing: number;
  songBouncing: boolean;
  onChangePlayMode: (mode: 'loop' | 'song') => void;
  onTriggerSnapshot: (snapshotId: string) => void;
  onCaptureSnapshot: () => void;
  onUpdateSnapshot: (snapshotId: string) => void;
  onRenameSnapshot: (snapshotId: string, name: string) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onCreateRecipeSnapshot: (recipe: EdmSectionRecipe) => void;
  onChangeSongBlocks: (blocks: SongBlock[]) => void;
  onBounceSong: () => void;
  onSwingChange: (swing: number) => void;
}

const BAR_CYCLE = [2, 4, 8, 16] as const;

const SWING_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: '0%' },
  { value: 0.1, label: '10%' },
  { value: 0.18, label: '18%' },
  { value: 0.25, label: '25%' },
  { value: 0.33, label: '33%' },
];

function cleanSectionName(raw: string): string {
  return raw.replace(/^\s*\d+\s*·\s*/, '').trim() || raw;
}

function formatDuration(totalBars: number, bpm: number): string {
  const safeBpm = Math.max(40, Math.min(220, bpm || 120));
  const totalSec = Math.round((totalBars * 4 * 60) / safeBpm);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export const SongStrip: React.FC<SongStripProps> = ({
  snapshots,
  activeSnapshotId,
  queuedSnapshotId,
  playMode,
  songBlocks,
  activeSongBlockIndex,
  activeSongBlockBar,
  isPlaying,
  bpm,
  swing,
  songBouncing,
  onChangePlayMode,
  onTriggerSnapshot,
  onCaptureSnapshot,
  onUpdateSnapshot,
  onRenameSnapshot,
  onDeleteSnapshot,
  onCreateRecipeSnapshot,
  onChangeSongBlocks,
  onBounceSong,
  onSwingChange,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [recipeMenuOpen, setRecipeMenuOpen] = useState(false);
  const [blockMenuOpen, setBlockMenuOpen] = useState(false);
  const [editingSnapId, setEditingSnapId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const recipeRef = useRef<HTMLDivElement>(null);
  const blockRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!recipeMenuOpen && !blockMenuOpen && !editingSnapId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (recipeMenuOpen && recipeRef.current && !recipeRef.current.contains(target)) {
        setRecipeMenuOpen(false);
      }
      if (blockMenuOpen && blockRef.current && !blockRef.current.contains(target)) {
        setBlockMenuOpen(false);
      }
      if (editingSnapId && editRef.current && !editRef.current.contains(target)) {
        setEditingSnapId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRecipeMenuOpen(false);
        setBlockMenuOpen(false);
        setEditingSnapId(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [recipeMenuOpen, blockMenuOpen, editingSnapId]);

  const totalBars = songBlocks.reduce((acc, b) => acc + b.bars, 0);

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

  const appendBlock = (snapshotId: string) => {
    onChangeSongBlocks([
      ...songBlocks,
      { id: `blk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`, snapshotId, bars: 4 },
    ]);
    setBlockMenuOpen(false);
  };

  const swingValue = SWING_OPTIONS.reduce(
    (best, opt) =>
      Math.abs(opt.value - swing) < Math.abs(best.value - swing) ? opt : best,
    SWING_OPTIONS[0],
  ).value;

  return (
    <section
      className={`song-strip ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="Song Sections"
    >
      <div className="song-strip-left">
        <button
          type="button"
          className="mini-icon-btn song-strip-collapse"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand Song' : 'Collapse Song'}
          title={collapsed ? 'Expand Song' : 'Collapse Song'}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </button>

        <div className="segmented song-mode-switch" role="group" aria-label="Playback Mode">
          <button
            type="button"
            className={`seg-btn ${playMode === 'loop' ? 'active' : ''}`}
            aria-pressed={playMode === 'loop'}
            onClick={() => onChangePlayMode('loop')}
            title="Loop active section (switching sections queues on next bar)"
          >
            Loop
          </button>
          <button
            type="button"
            className={`seg-btn ${playMode === 'song' ? 'active' : ''}`}
            aria-pressed={playMode === 'song'}
            onClick={() => onChangePlayMode('song')}
            title="Play through arranged song blocks in sequence"
          >
            Song
          </button>
        </div>

        {collapsed && (
          <span className="song-strip-summary">
            {playMode === 'song'
              ? `${songBlocks.length} sections · ${totalBars}B (${formatDuration(totalBars, bpm)})`
              : `${snapshots.length} sections`}
          </span>
        )}
      </div>

      {!collapsed && (
        <div className="song-strip-center">
          {playMode === 'loop' ? (
            <>
              <div className="song-chips-row">
                {snapshots.slice(0, 6).map((sc, idx) => {
                  const isActive = activeSnapshotId === sc.id;
                  const isQueued = queuedSnapshotId === sc.id;
                  const isEditing = editingSnapId === sc.id;
                  const label = cleanSectionName(sc.name);

                  return (
                    <div
                      key={sc.id}
                      className={`song-section-chip-wrap ${isActive ? 'is-active' : ''} ${isQueued ? 'is-queued' : ''}`}
                      style={{ '--snapshot-color': sc.color } as React.CSSProperties}
                      ref={isEditing ? editRef : undefined}
                    >
                      <button
                        type="button"
                        className="song-section-chip"
                        onClick={() => onTriggerSnapshot(sc.id)}
                        title={`${sc.name} (Key ${idx + 1})${isPlaying ? ' — switches on next bar' : ''}`}
                      >
                        <span className="song-section-num">{idx + 1}</span>
                        <span className="song-section-name">{label}</span>
                        {isQueued && <span className="song-queued-tag">NEXT</span>}
                      </button>

                      {isActive && (
                        <button
                          type="button"
                          className="song-section-more-btn"
                          aria-label={`Manage ${label}`}
                          title="Rename, update, or delete section"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isEditing) {
                              setEditingSnapId(null);
                            } else {
                              setRenameDraft(label);
                              setEditingSnapId(sc.id);
                            }
                          }}
                        >
                          <MoreHorizontal size={12} />
                        </button>
                      )}

                      {isEditing && (
                        <div className="song-popover song-section-popover" role="dialog" aria-label={`Edit ${label}`}>
                          <div className="song-rename-row">
                            <input
                              id={`song-section-rename-${sc.id}`}
                              name={`song-section-rename-${sc.id}`}
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && renameDraft.trim()) {
                                  onRenameSnapshot(sc.id, renameDraft);
                                  setEditingSnapId(null);
                                }
                              }}
                              aria-label="Section name"
                            />
                            <button
                              type="button"
                              className="mini-btn accent"
                              onClick={() => {
                                if (renameDraft.trim()) onRenameSnapshot(sc.id, renameDraft);
                                setEditingSnapId(null);
                              }}
                            >
                              Save
                            </button>
                          </div>
                          <button
                            type="button"
                            className="song-popover-item"
                            onClick={() => {
                              onUpdateSnapshot(sc.id);
                              setEditingSnapId(null);
                            }}
                          >
                            <Save size={12} aria-hidden="true" />
                            <span>Update with current tracks</span>
                          </button>
                          {snapshots.length > 1 && (
                            <button
                              type="button"
                              className="song-popover-item is-danger"
                              onClick={() => {
                                onDeleteSnapshot(sc.id);
                                setEditingSnapId(null);
                              }}
                            >
                              <Trash2 size={12} aria-hidden="true" />
                              <span>Delete Section</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="song-add-wrap" ref={recipeRef}>
                <button
                  type="button"
                  className="mini-btn song-add-btn"
                  aria-haspopup="menu"
                  aria-expanded={recipeMenuOpen}
                  onClick={() => setRecipeMenuOpen((v) => !v)}
                  title="Save current mix or generate an EDM section recipe"
                >
                  <Plus size={12} />
                  <span>Section</span>
                  <ChevronDown size={11} aria-hidden="true" />
                </button>

                {recipeMenuOpen && (
                  <div className="song-popover song-recipe-popover" role="menu" aria-label="Add Section or EDM Recipe">
                    <button
                      type="button"
                      role="menuitem"
                      className="song-popover-item"
                      onClick={() => {
                        onCaptureSnapshot();
                        setRecipeMenuOpen(false);
                      }}
                    >
                      <Save size={12} aria-hidden="true" />
                      <span>Save Current Section</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="song-popover-item"
                      onClick={() => {
                        onCreateRecipeSnapshot('breakdown');
                        setRecipeMenuOpen(false);
                      }}
                    >
                      <Sparkles size={12} aria-hidden="true" />
                      <span className="song-recipe-text">
                        <strong>+ Breakdown</strong>
                        <small>Mute drums, soften bass, open space</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="song-popover-item"
                      onClick={() => {
                        onCreateRecipeSnapshot('buildup');
                        setRecipeMenuOpen(false);
                      }}
                    >
                      <Sparkles size={12} aria-hidden="true" />
                      <span className="song-recipe-text">
                        <strong>+ Buildup</strong>
                        <small>HPF sweep, snare roll &amp; riser</small>
                      </span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      className="song-popover-item"
                      onClick={() => {
                        onCreateRecipeSnapshot('dropPeak');
                        setRecipeMenuOpen(false);
                      }}
                    >
                      <Sparkles size={12} aria-hidden="true" />
                      <span className="song-recipe-text">
                        <strong>+ Drop Peak</strong>
                        <small>Full drums, bright synths &amp; pump</small>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="song-chips-row">
                {songBlocks.map((block, idx) => {
                  const sc = snapshots.find((s) => s.id === block.snapshotId);
                  if (!sc) return null;
                  const isCurrent = isPlaying && activeSongBlockIndex === idx;
                  const label = cleanSectionName(sc.name);

                  return (
                    <div
                      key={block.id}
                      className={`song-block-chip ${isCurrent ? 'is-playing' : ''}`}
                      style={{ '--snapshot-color': sc.color } as React.CSSProperties}
                    >
                      <span className="song-block-name" title={sc.name}>
                        {label}
                      </span>
                      <button
                        type="button"
                        className="song-block-bars"
                        onClick={() => cycleBlockBars(block.id)}
                        title="Click to cycle section length (2B → 4B → 8B → 16B)"
                      >
                        {isCurrent ? `B${activeSongBlockBar + 1}/${block.bars}` : `${block.bars}B`}
                      </button>
                      <span className="song-block-controls">
                        {idx > 0 && (
                          <button
                            type="button"
                            className="song-block-mini-btn"
                            onClick={() => moveBlock(idx, -1)}
                            aria-label={`Move ${label} left`}
                            title="Move left"
                          >
                            <ArrowLeft size={10} />
                          </button>
                        )}
                        {idx < songBlocks.length - 1 && (
                          <button
                            type="button"
                            className="song-block-mini-btn"
                            onClick={() => moveBlock(idx, 1)}
                            aria-label={`Move ${label} right`}
                            title="Move right"
                          >
                            <ArrowRight size={10} />
                          </button>
                        )}
                        {songBlocks.length > 1 && (
                          <button
                            type="button"
                            className="song-block-mini-btn"
                            onClick={() => removeBlock(block.id)}
                            aria-label={`Remove ${label} section`}
                            title="Remove section"
                          >
                            <X size={10} />
                          </button>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>

              <span className="song-total-pill" title="Total arranged song length">
                {totalBars}B · {formatDuration(totalBars, bpm)}
              </span>

              <div className="song-add-wrap" ref={blockRef}>
                <button
                  type="button"
                  className="mini-btn"
                  aria-haspopup="menu"
                  aria-expanded={blockMenuOpen}
                  onClick={() => setBlockMenuOpen((v) => !v)}
                  title="Append a section to the song"
                >
                  <Plus size={12} />
                  <span>Section</span>
                </button>
                {blockMenuOpen && (
                  <div className="song-popover" role="menu" aria-label="Append Section Block">
                    {snapshots.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        role="menuitem"
                        className="song-popover-item"
                        onClick={() => appendBlock(sc.id)}
                      >
                        <span className="song-dot" style={{ background: sc.color }} aria-hidden="true" />
                        <span>{cleanSectionName(sc.name)} (4B)</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                className={`mini-btn song-bounce-btn ${songBouncing ? 'is-bouncing' : 'accent'}`}
                onClick={onBounceSong}
                title="Play and record the full arranged song from start to end"
              >
                <Circle size={9} fill={songBouncing ? 'currentColor' : 'none'} />
                <span>{songBouncing ? 'Stop Bounce' : 'Bounce Song'}</span>
              </button>
            </>
          )}
        </div>
      )}

      <div className="song-strip-right">
        <label className="song-swing-control" title="Global Swing groove applied to off-beat 8ths">
          <span className="lcd-label">SWING</span>
          <select
            id="song-swing-select"
            name="song-swing-select"
            className="studio-select compact-select"
            value={swingValue}
            onChange={(e) => onSwingChange(Number(e.target.value))}
            aria-label="Global Swing Groove"
          >
            {SWING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </section>
  );
};
