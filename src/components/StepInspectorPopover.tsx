import React, { useEffect, useState } from 'react';
import { Eraser, Trash2, X } from 'lucide-react';
import { DRUM_HITS } from '../data/soundCatalog';
import { auditionFrame } from '../engine/auditionHelper';
import { isLaneRole, resolveEffectiveKey } from '../engine/frameHelpers';
import {
  expandChordSymbol,
  getDiatonicChords,
  resolveScaleDegreeLabel,
  resolveScaleDegreeStrudelNote,
} from '../engine/musicTheory';
import type { Cell, Frame, Lane, ProjectKey } from '../types/studio';

export interface StepInspectorPopoverProps {
  frame: Frame;
  selectedLane: Lane | undefined;
  selectedCell: Cell;
  selectedCellIndex: number;
  projectKey: ProjectKey;
  onClose: () => void;
  onUpdateCell: (updater: (c: Cell) => Cell) => void;
  onDeleteCell: () => void;
}

const CHROMATIC_NOTES = ['c', 'db', 'd', 'eb', 'e', 'f', 'gb', 'g', 'ab', 'a', 'bb', 'b'];

const TEXTURE_SOURCE_PADS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'pink', label: 'Pink' },
  { id: 'white', label: 'White' },
  { id: 'brown', label: 'Brown' },
  { id: 'crackle', label: 'Crackle' },
];

export const StepInspectorPopover: React.FC<StepInspectorPopoverProps> = ({
  frame,
  selectedLane,
  selectedCell,
  selectedCellIndex,
  projectKey,
  onClose,
  onUpdateCell,
  onDeleteCell,
}) => {
  const selectedNotesKey = selectedCell.notes.join(',');
  const [notesDraft, setNotesDraft] = useState(selectedNotesKey);

  useEffect(() => {
    setNotesDraft(selectedNotesKey);
  }, [selectedCell.id, selectedNotesKey]);

  const laneMode = isLaneRole(frame.role);
  const resolvedKey = resolveEffectiveKey(frame.key, projectKey);
  const effectiveKey = resolvedKey ?? projectKey;
  const octave = frame.octave ?? frame.params.noteOctave;
  const diatonicChords = getDiatonicChords(effectiveKey.root, effectiveKey.scale);

  const auditionToken = (val: string) => {
    if (val === '~') return;
    const bankId =
      laneMode && selectedLane?.bank !== undefined
        ? selectedLane.bank
        : (frame.source.bank ?? (laneMode ? frame.params.bank : ''));

    if (frame.role === 'sampler') {
      const sliceCount = Math.max(1, Math.round(frame.sampler?.sliceCount ?? 8));
      const parsed = /^\d+$/.test(val.trim()) ? parseInt(val.trim(), 10) : 0;
      const sliceIndex = ((parsed % sliceCount) + sliceCount) % sliceCount;
      void auditionFrame(frame, { sliceIndex, sliceCount });
      return;
    }

    if (frame.role === 'texture') {
      void auditionFrame(frame, { sound: val });
      return;
    }

    if (laneMode || frame.pitchInput === 'none') {
      void auditionFrame(
        frame,
        {
          sound: val,
          ...(bankId ? { bank: bankId } : {}),
          lane: laneMode ? selectedLane : undefined,
        },
        0.32,
      );
      return;
    }

    if (frame.pitchInput === 'degrees') {
      const deg = Number(val);
      if (Number.isFinite(deg)) {
        const note = resolveScaleDegreeStrudelNote(deg, effectiveKey.root, effectiveKey.scale, octave);
        void auditionFrame(frame, { note }, 0.35);
      }
      return;
    }

    if (frame.pitchInput === 'chords') {
      const expanded = expandChordSymbol(val, octave).replace(/^\[|\]$/g, '');
      const notes = expanded
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean);
      if (notes.length > 0) {
        void auditionFrame(frame, { notes }, 0.55);
      }
      return;
    }

    void auditionFrame(frame, { note: val }, 0.35);
  };

  const applyQuickToken = (val: string) => {
    auditionToken(val);
    onUpdateCell((c) => ({
      ...c,
      notes: val === '~' ? [] : [val],
      active: val !== '~',
    }));
  };

  const currentPrimary = selectedCell.notes.length === 1 ? selectedCell.notes[0] : '';

  return (
    <div
      className="step-inspector-bar"
      role="region"
      aria-label={`Step ${selectedCellIndex + 1} Inspector for ${frame.name}`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="step-inspector-bar-head">
        <span className="panel-title">
          STEP #{selectedCellIndex + 1} · {frame.name}
        </span>
        <div className="inspector-head-actions">
          <button
            type="button"
            className={`mini-pill ${selectedCell.active ? 'active' : ''}`}
            onClick={() =>
              onUpdateCell((c) => {
                const fallbackNote = laneMode
                  ? [selectedLane?.sound || 'bd']
                  : frame.role === 'sampler'
                    ? ['0']
                    : frame.role === 'texture'
                      ? [frame.source.sound || frame.params.sound || 'pink']
                      : frame.pitchInput === 'chords'
                        ? ['Cm7']
                        : frame.pitchInput === 'degrees'
                          ? ['0']
                          : frame.pitchInput === 'notes'
                            ? [`c${octave}`]
                            : [frame.source.sound || 'bd'];
                return {
                  ...c,
                  notes: c.notes.length === 0 ? fallbackNote : c.notes,
                  active: !c.active,
                };
              })
            }
            title="Toggle this step Active vs Muted (~)"
          >
            {selectedCell.active ? 'ON' : 'MUTED'}
          </button>
          <button
            type="button"
            className="mini-icon-btn"
            onClick={() =>
              onUpdateCell((c) => ({
                id: c.id,
                notes: [],
                length: 1,
                active: false,
              }))
            }
            title="Clear step back to empty rest (~)"
            aria-label="Clear step"
          >
            <Eraser size={12} />
          </button>
          <button
            type="button"
            className="mini-icon-btn danger"
            onClick={onDeleteCell}
            title="Remove step slot from track"
            aria-label="Delete step slot"
          >
            <Trash2 size={12} />
          </button>
          <button
            type="button"
            className="mini-icon-btn"
            onClick={onClose}
            title="Close Step Inspector (Esc)"
            aria-label="Close Step Inspector"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      <div className="step-inspector-bar-body">
        {/* Left: Quick-pick pitch / hit / chord / slice chips */}
        <div className="step-quick-picks" role="group" aria-label="Quick pick step value">
          {laneMode &&
            DRUM_HITS.map((hit) => (
              <button
                key={hit.id}
                type="button"
                className={`mini-pill step-pick-chip ${selectedCell.active && currentPrimary === hit.id ? 'active' : ''}`}
                onClick={() => applyQuickToken(hit.id)}
                title={`Set step to ${hit.label} (${hit.id})`}
              >
                {hit.shortLabel}
              </button>
            ))}

          {frame.role === 'sampler' &&
            Array.from(
              { length: Math.min(16, Math.max(1, Math.round(frame.sampler?.sliceCount ?? 8))) },
              (_, idx) => {
                const tok = String(idx);
                return (
                  <button
                    key={tok}
                    type="button"
                    className={`mini-pill step-pick-chip ${selectedCell.active && currentPrimary === tok ? 'active' : ''}`}
                    onClick={() => applyQuickToken(tok)}
                    title={`Set step to Slice ${idx}`}
                  >
                    SL {idx}
                  </button>
                );
              },
            )}

          {frame.role === 'texture' &&
            TEXTURE_SOURCE_PADS.map((src) => (
              <button
                key={src.id}
                type="button"
                className={`mini-pill step-pick-chip ${selectedCell.active && currentPrimary === src.id ? 'active' : ''}`}
                onClick={() => applyQuickToken(src.id)}
              >
                {src.label}
              </button>
            ))}

          {frame.role !== 'custom' &&
            frame.pitchInput === 'degrees' &&
            [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((deg) => {
              const label = resolveScaleDegreeLabel(deg, effectiveKey.root, effectiveKey.scale, octave);
              const tok = String(deg);
              return (
                <button
                  key={deg}
                  type="button"
                  className={`mini-pill step-pick-chip ${selectedCell.active && currentPrimary === tok ? 'active' : ''}`}
                  onClick={() => applyQuickToken(tok)}
                  title={`Scale degree ${deg + 1} (${label})`}
                >
                  <span>{label}</span>
                  <span className="step-pick-sub">°{deg + 1}</span>
                </button>
              );
            })}

          {frame.role !== 'custom' &&
            frame.pitchInput === 'notes' &&
            CHROMATIC_NOTES.map((note) => {
              const tok = `${note}${octave}`;
              return (
                <button
                  key={tok}
                  type="button"
                  className={`mini-pill step-pick-chip ${selectedCell.active && currentPrimary === tok ? 'active' : ''}`}
                  onClick={() => applyQuickToken(tok)}
                >
                  {note.toUpperCase()}
                  {octave}
                </button>
              );
            })}

          {frame.role !== 'custom' &&
            frame.pitchInput === 'chords' &&
            diatonicChords.map((ch) => (
              <button
                key={ch.symbol}
                type="button"
                className={`mini-pill step-pick-chip ${selectedCell.active && currentPrimary === ch.symbol ? 'active' : ''}`}
                onClick={() => applyQuickToken(ch.symbol)}
                title={`${ch.notes}`}
              >
                <span>{ch.symbol}</span>
                <span className="step-pick-sub">{ch.roman}</span>
              </button>
            ))}

          <button
            type="button"
            className={`mini-pill step-pick-chip ${!selectedCell.active ? 'active' : ''}`}
            onClick={() => applyQuickToken('~')}
            title="Set step to Rest (~)"
          >
            ~ Rest
          </button>
        </div>

        {/* Right: Step parameter fields */}
        <div className="step-inspector-fields">
          <label className="insp-field" title="Comma-separated notes or hits (e.g. c3,e3,g3)">
            <span>Notes / Hits</span>
            <input
              type="text"
              placeholder="e.g. c3,e3,g3"
              value={notesDraft}
              onChange={(e) => {
                const raw = e.target.value;
                setNotesDraft(raw);
                const list = raw
                  .split(',')
                  .map((n) => n.trim())
                  .filter((n) => n.length > 0 && n !== '~');
                onUpdateCell((c) => ({
                  ...c,
                  notes: list,
                  active: list.length > 0,
                }));
              }}
            />
          </label>

          <label className="insp-field" title="Held note length in grid steps (1..16)">
            <span>Len ({selectedCell.length})</span>
            <input
              type="number"
              min={1}
              max={16}
              value={selectedCell.length}
              onChange={(e) => {
                const raw = Number(e.target.value);
                const length = Number.isFinite(raw) ? Math.max(1, Math.min(16, Math.round(raw))) : 1;
                onUpdateCell((c) => ({ ...c, length }));
              }}
            />
          </label>

          {laneMode && (
            <label className="insp-field" title="Sample variation :n">
              <span>Var :{selectedCell.variant ?? 0}</span>
              <input
                type="number"
                min={0}
                max={15}
                value={selectedCell.variant ?? 0}
                onChange={(e) => {
                  const variant = Math.max(0, Math.min(15, Number(e.target.value) || 0));
                  onUpdateCell((c) => ({ ...c, variant }));
                }}
              />
            </label>
          )}

          <label className="insp-field" title="Ratchet / subdivision (*1..*8)">
            <span>Ratchet *{selectedCell.subdiv ?? 1}</span>
            <select
              value={selectedCell.subdiv ?? 1}
              onChange={(e) => {
                const subdiv = Number(e.target.value);
                onUpdateCell((c) => ({ ...c, subdiv }));
              }}
            >
              {[1, 2, 3, 4, 6, 8].map((n) => (
                <option key={n} value={n}>*{n}</option>
              ))}
            </select>
          </label>

          <label className="insp-field" title="Trigger probability (?0.1..1.0)">
            <span>Prob {Math.round((selectedCell.probability ?? 1) * 100)}%</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={selectedCell.probability ?? 1}
              onChange={(e) => {
                const probability = Number(e.target.value);
                onUpdateCell((c) => ({ ...c, probability }));
              }}
            />
          </label>

          <label className="insp-field wide" title="Cycle alternation <a b c> (comma-separated)">
            <span>Alt &lt;a,b&gt;</span>
            <input
              type="text"
              placeholder="e.g. bd,rim"
              value={(selectedCell.altValues || []).join(',')}
              onChange={(e) => {
                const list = e.target.value
                  .split(',')
                  .map((x) => x.trim())
                  .filter(Boolean);
                onUpdateCell((c) => ({
                  ...c,
                  altValues: list.length > 1 ? list : undefined,
                }));
              }}
            />
          </label>
        </div>
      </div>
    </div>
  );
};
