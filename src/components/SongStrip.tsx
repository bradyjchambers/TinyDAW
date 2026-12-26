import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  CopyPlus,
  MoreHorizontal,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { EdmSectionRecipe } from '../engine/edmRecipes';
import {
  SECTION_PRESETS,
  SECTION_RECIPES,
  cleanSectionName,
} from '../engine/sectionPresets';
import type { Snapshot } from '../types/studio';

export interface SongStripProps {
  snapshots: Snapshot[];
  activeSnapshotId: string | null;
  queuedSnapshotId: string | null;
  isPlaying: boolean;
  swing: number;
  onTriggerSnapshot: (snapshotId: string) => void;
  onCaptureSnapshot: (opts?: { name?: string; color?: string }) => void;
  onUpdateSnapshot: (snapshotId: string) => void;
  onRenameSnapshot: (snapshotId: string, name: string, color?: string) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onCreateRecipeSnapshot: (recipe: EdmSectionRecipe, opts?: { name?: string; color?: string }) => void;
  onCreateVariationSnapshot: (sourceSnapshotId: string) => void;
  onSwingChange: (swing: number) => void;
}

const SWING_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: '0%' },
  { value: 0.1, label: '10%' },
  { value: 0.18, label: '18%' },
  { value: 0.25, label: '25%' },
  { value: 0.33, label: '33%' },
];

/**
 * Pure Section picker for Make mode: switches between saved Sections
 * (Intro, Verse, Chorus…) without changing meaning. Full arrangement lives in Song mode.
 */
export const SongStrip: React.FC<SongStripProps> = ({
  snapshots,
  activeSnapshotId,
  queuedSnapshotId,
  isPlaying,
  swing,
  onTriggerSnapshot,
  onCaptureSnapshot,
  onUpdateSnapshot,
  onRenameSnapshot,
  onDeleteSnapshot,
  onCreateRecipeSnapshot,
  onCreateVariationSnapshot,
  onSwingChange,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [recipeMenuOpen, setRecipeMenuOpen] = useState(false);
  const [editingSnapId, setEditingSnapId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const recipeRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!recipeMenuOpen && !editingSnapId) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (recipeMenuOpen && recipeRef.current && !recipeRef.current.contains(target)) {
        setRecipeMenuOpen(false);
      }
      if (editingSnapId && editRef.current && !editRef.current.contains(target)) {
        setEditingSnapId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setRecipeMenuOpen(false);
        setEditingSnapId(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [recipeMenuOpen, editingSnapId]);

  const swingValue = SWING_OPTIONS.reduce(
    (best, opt) =>
      Math.abs(opt.value - swing) < Math.abs(best.value - swing) ? opt : best,
    SWING_OPTIONS[0],
  ).value;

  const activeSnap = snapshots.find((s) => s.id === activeSnapshotId) ?? null;
  const activeLabel = activeSnap ? cleanSectionName(activeSnap.name) : null;

  return (
    <section
      className={`song-strip ${collapsed ? 'is-collapsed' : ''}`}
      aria-label="Sections"
    >
      <div className="song-strip-left">
        <button
          type="button"
          className="mini-icon-btn song-strip-collapse"
          onClick={() => setCollapsed((v) => !v)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand Sections' : 'Collapse Sections'}
          title={collapsed ? 'Expand Sections' : 'Collapse Sections'}
        >
          {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
        </button>

        <span className="panel-title">SECTIONS</span>

        {collapsed && (
          <span className="song-strip-summary">
            {snapshots.length} {snapshots.length === 1 ? 'section' : 'sections'}
          </span>
        )}
      </div>

      {!collapsed && (
        <div className="song-strip-center">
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
                      title="Rename, make a variation, update, or delete section"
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

                      <div className="song-popover-presets">
                        <span className="song-popover-label">Quick labels</span>
                        <div className="song-preset-grid">
                          {SECTION_PRESETS.map((preset) => (
                            <button
                              key={preset.id}
                              type="button"
                              className="song-preset-pill"
                              style={{ '--snapshot-color': preset.color } as React.CSSProperties}
                              onClick={() => {
                                onRenameSnapshot(sc.id, preset.name, preset.color);
                                setEditingSnapId(null);
                              }}
                            >
                              {preset.name}
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="song-popover-item"
                        onClick={() => {
                          onCreateVariationSnapshot(sc.id);
                          setEditingSnapId(null);
                        }}
                      >
                        <CopyPlus size={12} aria-hidden="true" />
                        <span>Make a variation</span>
                      </button>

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
              title="Save current tracks as a new section, make a variation, or try a quick idea"
            >
              <Plus size={12} />
              <span>Section</span>
              <ChevronDown size={11} aria-hidden="true" />
            </button>

            {recipeMenuOpen && (
              <div className="song-popover song-recipe-popover" role="menu" aria-label="Add Section">
                <div className="song-popover-presets">
                  <span className="song-popover-label">Save current as</span>
                  <div className="song-preset-grid">
                    {SECTION_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        role="menuitem"
                        className="song-preset-pill"
                        style={{ '--snapshot-color': preset.color } as React.CSSProperties}
                        onClick={() => {
                          onCaptureSnapshot({ name: preset.name, color: preset.color });
                          setRecipeMenuOpen(false);
                        }}
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>

                {activeSnap && activeLabel && (
                  <button
                    type="button"
                    role="menuitem"
                    className="song-popover-item"
                    onClick={() => {
                      onCreateVariationSnapshot(activeSnap.id);
                      setRecipeMenuOpen(false);
                    }}
                  >
                    <CopyPlus size={12} aria-hidden="true" />
                    <span className="song-recipe-text">
                      <strong>Make a variation of {activeLabel}</strong>
                      <small>Drum fill &amp; groove twist</small>
                    </span>
                  </button>
                )}

                <div className="song-popover-divider" aria-hidden="true" />

                {SECTION_RECIPES.map((rec) => (
                  <button
                    key={rec.recipe}
                    type="button"
                    role="menuitem"
                    className="song-popover-item"
                    onClick={() => {
                      onCreateRecipeSnapshot(rec.recipe, {
                        name: rec.sectionName,
                        color: rec.color,
                      });
                      setRecipeMenuOpen(false);
                    }}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    <span className="song-recipe-text">
                      <strong>+ {rec.label}</strong>
                      <small>{rec.description}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="song-strip-right">
        <label className="song-swing-control" title="Swing groove applied to off-beat notes">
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
