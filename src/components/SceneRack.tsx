import React, { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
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
  Snapshot,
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
  snapshots?: Snapshot[];
  activeSnapshotId?: string | null;
  midiConnected?: boolean;
  trialState?: TrialState | null;
  stepInspectorSlot?: React.ReactNode;
  onTriggerSnapshot?: (snapshotId: string) => void;
  onCaptureSnapshot?: () => void;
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
  onApplyPreset: (frameId: string, presetId: string, useFallback?: boolean) => void;
  onChangeFrameRole: (frameId: string, role: Role, mode: 'apply-defaults' | 'keep-sound') => void;
  onDuplicateFrame: (frameId: string) => void;
  onDeleteFrame: (frameId: string) => void;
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
  snapshots = [],
  activeSnapshotId = null,
  midiConnected = false,
  trialState = null,
  stepInspectorSlot,
  onTriggerSnapshot,
  onCaptureSnapshot,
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
  onApplyPreset,
  onChangeFrameRole,
  onDuplicateFrame,
  onDeleteFrame,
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

        {(snapshots.length > 0 || onCaptureSnapshot) && (
          <div className="scene-pills" title="Sections (Keys 1–6) — switch song sections">
            <span className="lcd-label">SECTIONS</span>
            {snapshots.slice(0, 6).map((sc, idx) => (
              <button
                key={sc.id}
                type="button"
                className={`scene-pill ${activeSnapshotId === sc.id ? 'active' : ''}`}
                style={{ '--snapshot-color': sc.color } as React.CSSProperties}
                onClick={() => onTriggerSnapshot?.(sc.id)}
                title={`${sc.name} (Key ${idx + 1})`}
              >
                {idx + 1}
              </button>
            ))}
            {onCaptureSnapshot && (
              <button
                type="button"
                className="scene-pill add"
                onClick={onCaptureSnapshot}
                title="Save current mix as a new Section"
                aria-label="Save Section"
              >
                <Plus size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="track-list" ref={trackListRef}>
        {frames.length === 0 ? (
          <div className="scene-empty-state" role="status">
            <p>
              No tracks yet. Click <strong>+ Add Track</strong> below to pick an instrument,
              or drag any sound from the Sound Library to start.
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
                canDelete={frames.length > 1}
                isOffRole={isFrameSourceOffRole(frame, soundIndex)}
                midiConnected={midiConnected}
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
        <AddFramePopover onAddFrame={onAddFrame} />
        {dropOverFooter && (
          <span className="add-frame-drop-hint">Drop to create a new track with this sound</span>
        )}
      </div>
    </section>
  );
};
