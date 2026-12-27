import React, { useEffect, useRef, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import { computeFramePlayhead } from '../engine/playhead';
import { isFrameSourceOffRole, type SoundIndex } from '../engine/soundIndex';
import type { SampleLoadStatus } from '../engine/strudelRuntime';
import type { TrialDirection, TrialState } from '../engine/trialEngine';
import type {
  Frame,
  GridResolution,
  Lane,
  LoopBars,
  ProjectKey,
  Role,
} from '../types/studio';
import {
  getStudioDragData,
  hasStudioDragData,
  type StudioDragPayload,
} from '../utils/dragPayload';
import { AddFramePopover } from './AddFramePopover';
import { FrameRow } from './FrameRow';

export type ExplorerSoundDragPayload = Extract<StudioDragPayload, { kind: 'explorer-sound' }>;

interface SceneRackProps {
  frames: Frame[];
  selectedFrameId: string;
  selectedLaneId: string | null;
  selectedCellId: string | null;
  cycleNow: number;
  isPlaying: boolean;
  sampleStatus: SampleLoadStatus;
  soundIndex: SoundIndex;
  projectKey: ProjectKey;
  loopBars: LoopBars;
  grid: GridResolution;
  midiConnected?: boolean;
  blankSlate?: boolean;
  addTrackPaletteHint?: string;
  trialState?: TrialState | null;
  stepInspectorSlot?: React.ReactNode;
  onSelectFrame: (frameId: string) => void;
  onSelectCell: (cellId: string | null, laneId?: string | null) => void;
  onSelectFrameCell?: (frameId: string, cellId: string | null, laneId?: string | null) => void;
  onInspectStep?: (frameId: string, cellId: string, laneId?: string | null) => void;
  onStepTrial?: (direction: TrialDirection) => void;
  onCommitTrial?: () => void;
  onCancelTrial?: () => void;
  onStartTrial?: (frameId: string, cellId?: string | null, laneId?: string | null) => void;
  onToggleCellActive: (frameId: string, cellId: string, laneId?: string) => void;
  onSetCellActive?: (
    frameId: string,
    cellId: string,
    active: boolean,
    laneId?: string,
    coalesceKey?: string,
  ) => void;
  onBeginPaintGesture?: () => void;
  onEndPaintGesture?: () => void;
  onUpdateFrame: (frameId: string, updater: (f: Frame) => Frame) => void;
  onAddFrame: (role: Role) => void;
  onAddFrameWithSound: (payload: ExplorerSoundDragPayload) => void;
  onOpenLibrary?: () => void;
  onApplyPreset: (frameId: string, presetId: string, useFallback?: boolean) => void;
  onChangeFrameRole: (frameId: string, role: Role, mode: 'apply-defaults' | 'keep-sound') => void;
  onDuplicateFrame: (frameId: string) => void;
  onDeleteFrame: (frameId: string) => void;
  onFollowChords?: (frameId: string) => void;
  onAddLane: (frameId: string, sound?: string) => void;
  onDeleteLane: (frameId: string, laneId: string) => void;
  onUpdateLane: (frameId: string, laneId: string, updater: (lane: Lane) => Lane) => void;
}

export const SceneRack: React.FC<SceneRackProps> = ({
  frames,
  selectedFrameId,
  selectedLaneId,
  selectedCellId,
  cycleNow,
  isPlaying,
  sampleStatus,
  soundIndex,
  projectKey,
  loopBars,
  grid,
  midiConnected = false,
  blankSlate = false,
  addTrackPaletteHint,
  trialState = null,
  stepInspectorSlot,
  onSelectFrame,
  onSelectCell,
  onSelectFrameCell,
  onInspectStep,
  onStepTrial,
  onCommitTrial,
  onCancelTrial,
  onStartTrial,
  onToggleCellActive,
  onSetCellActive,
  onBeginPaintGesture,
  onEndPaintGesture,
  onUpdateFrame,
  onAddFrame,
  onAddFrameWithSound,
  onOpenLibrary,
  onApplyPreset,
  onChangeFrameRole,
  onDuplicateFrame,
  onDeleteFrame,
  onFollowChords,
  onAddLane,
  onDeleteLane,
  onUpdateLane,
}) => {
  const hasSolo = frames.some((f) => f.solo);
  const [dropOverFooter, setDropOverFooter] = useState(false);
  const trackListRef = useRef<HTMLDivElement>(null);
  const prevFrameIdsRef = useRef<Set<string>>(new Set(frames.map((f) => f.id)));

  useEffect(() => {
    const prevIds = prevFrameIdsRef.current;
    const hasNewSelected = Boolean(selectedFrameId && !prevIds.has(selectedFrameId));
    prevFrameIdsRef.current = new Set(frames.map((f) => f.id));
    if (!hasNewSelected || !trackListRef.current) return;
    const el = trackListRef.current.querySelector<HTMLElement>(
      `[data-frame-id="${selectedFrameId}"]`,
    );
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [frames, selectedFrameId]);

  const handleDropOnFooter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDropOverFooter(false);
    const payload = getStudioDragData(e);
    if (!payload) return;
    if (payload.kind === 'explorer-sound') {
      onAddFrameWithSound(payload);
    }
  };

  return (
    <section className="track-rack" aria-label="Tracks">
      <div className="rack-toolbar">
        <div className="rack-toolbar-left">
          <span className="panel-title">TRACKS</span>
          <span className="frame-count-badge">
            {frames.length} {frames.length === 1 ? 'track' : 'tracks'}
          </span>
        </div>
      </div>

      <div className="track-list" ref={trackListRef}>
        {frames.length === 0 ? (
          <div className="scene-empty-state" role="status">
            <p>
              No tracks yet. Click <strong>+ Add Track</strong> below to pick an instrument,
              or drag any sound from the Library to start.
            </p>
          </div>
        ) : (
          frames.map((frame) => {
            const ph = computeFramePlayhead(frame, cycleNow, loopBars, isPlaying, hasSolo);
            return (
              <FrameRow
                key={frame.id}
                frame={frame}
                isSelected={frame.id === selectedFrameId}
                selectedLaneId={frame.id === selectedFrameId ? selectedLaneId : null}
                selectedCellId={frame.id === selectedFrameId ? selectedCellId : null}
                activePlayheadStep={ph.stepIndex}
                activePlayheadBar={ph.barIndex}
                sampleStatus={sampleStatus}
                projectKey={projectKey}
                loopBars={loopBars}
                grid={grid}
                canDelete={blankSlate || frames.length > 1}
                isOffRole={isFrameSourceOffRole(frame, soundIndex)}
                midiConnected={midiConnected}
                canFollowChords={Boolean(onFollowChords && frames.some((other) => other.id !== frame.id && (other.role === 'chords' || other.role === 'pad')))}
                onFollowChords={onFollowChords ? () => onFollowChords(frame.id) : undefined}
                trialState={trialState && trialState.frameId === frame.id ? trialState : null}
                onSelectFrame={() => onSelectFrame(frame.id)}
                onSelectCell={(cellId, laneId) =>
                  onSelectFrameCell
                    ? onSelectFrameCell(frame.id, cellId, laneId)
                    : onSelectCell(cellId, laneId)
                }
                onInspectStep={(cellId, laneId) => onInspectStep?.(frame.id, cellId, laneId)}
                onStepTrial={onStepTrial}
                onCommitTrial={onCommitTrial}
                onCancelTrial={onCancelTrial}
                onStartTrial={(cellId, laneId) => onStartTrial?.(frame.id, cellId, laneId)}
                onToggleCellActive={(cellId, laneId) => onToggleCellActive(frame.id, cellId, laneId)}
                onSetCellActive={(cellId, active, laneId, coalesceKey) =>
                  onSetCellActive?.(frame.id, cellId, active, laneId, coalesceKey)
                }
                onBeginPaintGesture={onBeginPaintGesture}
                onEndPaintGesture={onEndPaintGesture}
                onUpdateFrame={(updater) => onUpdateFrame(frame.id, updater)}
                onApplyPreset={(presetId, useFallback) => onApplyPreset(frame.id, presetId, useFallback)}
                onChangeFrameRole={(role, mode) => onChangeFrameRole(frame.id, role, mode)}
                onDuplicateFrame={() => onDuplicateFrame(frame.id)}
                onDeleteFrame={() => onDeleteFrame(frame.id)}
                onAddLane={(sound) => onAddLane(frame.id, sound)}
                onDeleteLane={(laneId) => onDeleteLane(frame.id, laneId)}
                onUpdateLane={(laneId, updater) => onUpdateLane(frame.id, laneId, updater)}
              />
            );
          })
        )}
      </div>

      {stepInspectorSlot}

      <div
        className={`add-frame-footer scene-add-frame-footer ${dropOverFooter ? 'drop-over-footer' : ''}`}
        onDragOver={(e) => {
          if (hasStudioDragData(e)) {
            e.preventDefault();
            setDropOverFooter(true);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            setDropOverFooter(false);
          }
        }}
        onDrop={handleDropOnFooter}
      >
        <AddFramePopover onAddFrame={onAddFrame} paletteHint={addTrackPaletteHint} />
        {onOpenLibrary && (
          <button
            type="button"
            className="mini-btn browse-library-btn"
            onClick={onOpenLibrary}
            title="Open the sound Library to browse kits, synths, and samples"
          >
            <FolderOpen size={12} aria-hidden="true" />
            <span>Browse Library</span>
          </button>
        )}
        {dropOverFooter && (
          <span className="add-frame-drop-hint">Drop to create a new track with this sound</span>
        )}
      </div>
    </section>
  );
};
