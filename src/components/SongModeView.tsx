import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Circle,
  Copy,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Save,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { EdmSectionRecipe } from '../engine/edmRecipes';
import type { Snapshot, SongBlock } from '../types/studio';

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
  onCaptureSnapshot: () => void;
  onCreateRecipeSnapshot: (recipe: EdmSectionRecipe) => void;
  onEditSectionInMake: (snapshotId: string) => void;
}

const BAR_CYCLE = [2, 4, 8, 16] as const;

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
  onCreateRecipeSnapshot,
  onEditSectionInMake,
}) => {
  const totalBars = songBlocks.reduce((acc, b) => acc + b.bars, 0);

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
              return (
                <div
                  key={sc.id}
                  className={`song-palette-item ${isActive ? 'is-active' : ''}`}
                  style={{ '--snapshot-color': sc.color } as React.CSSProperties}
                >
                  <div className="song-palette-item-info">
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
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      className="mini-btn"
                      onClick={() => appendBlock(sc.id, 4)}
                      title={`Add ${label} (4 bars) to timeline`}
                    >
                      <Plus size={11} />
                      <span>Add</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="song-palette-footer">
            <button
              type="button"
              className="mini-btn song-palette-save-btn"
              onClick={onCaptureSnapshot}
              title="Save current tracks as a new section"
            >
              <Save size={12} aria-hidden="true" />
              <span>Save New Section</span>
            </button>
            <div className="song-palette-recipes">
              <button
                type="button"
                className="mini-btn"
                onClick={() => onCreateRecipeSnapshot('breakdown')}
                title="Generate a quieter Breakdown section"
              >
                <Sparkles size={11} aria-hidden="true" />
                <span>+ Breakdown</span>
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => onCreateRecipeSnapshot('buildup')}
                title="Generate a rising Buildup section"
              >
                <Sparkles size={11} aria-hidden="true" />
                <span>+ Buildup</span>
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => onCreateRecipeSnapshot('dropPeak')}
                title="Generate a bright Peak Drop section"
              >
                <Sparkles size={11} aria-hidden="true" />
                <span>+ Drop Peak</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Proportional Timeline */}
        <div className="song-timeline-area">
          <div className="song-timeline-head">
            <span className="panel-title">SONG TIMELINE</span>
            <span className="muted-hint">
              Click a section name to edit its tracks in Make mode, or click its bar length to resize.
            </span>
          </div>

          <div className="song-timeline-track-wrap">
            <div className="song-timeline-track" role="list" aria-label="Proportional song timeline">
              {songBlocks.map((block, idx) => {
                const sc = snapshots.find((s) => s.id === block.snapshotId);
                if (!sc) return null;
                const label = cleanSectionName(sc.name);
                const startBar = barCursor;
                const endBar = barCursor + block.bars - 1;
                barCursor += block.bars;
                const isCurrent = isPlaying && activeSongBlockIndex === idx;
                const progressPct = isCurrent
                  ? Math.min(100, Math.max(0, ((activeSongBlockBar + 1) / block.bars) * 100))
                  : 0;

                return (
                  <div
                    key={block.id}
                    role="listitem"
                    className={`song-timeline-block ${isCurrent ? 'is-playing' : ''}`}
                    style={
                      {
                        '--snapshot-color': sc.color,
                        flexGrow: block.bars,
                      } as React.CSSProperties
                    }
                  >
                    {isCurrent && (
                      <div
                        className="song-timeline-progress"
                        style={{ width: `${progressPct}%` }}
                        aria-hidden="true"
                      />
                    )}

                    <div className="song-timeline-block-top">
                      <span className="song-timeline-range">
                        Bars {startBar}–{endBar}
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
            </div>
          </div>

          <div className="song-timeline-footer">
            <span>
              Total: <strong>{totalBars} bars</strong> · <strong>{formatDuration(totalBars, bpm)}</strong>
            </span>
            <span className="muted-hint">
              Block widths scale automatically to their bar length.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
