import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  MoreHorizontal,
  Plus,
  Shapes,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { ROLE_CATALOG, getPresetById, getPresetsForRole, getRoleMeta } from '../data/roleCatalog';
import { DIRT_SAMPLES, DRUM_BANKS, DRUM_HITS, SYNTH_VOICES } from '../data/soundCatalog';
import { auditionFrame } from '../engine/auditionHelper';
import { compileFrameMiniNotation } from '../engine/compiler';
import {
  isLaneRole,
  makeCell,
  makeEmptyCell,
  nextCellId,
  resizeCellsToCount,
  resolveArpRateDivision,
  resolveEffectiveKey,
  roleColorToken,
} from '../engine/frameHelpers';
import {
  expandChordSymbol,
  generateEuclidean,
  resolveScaleDegreeLabel,
  resolveScaleDegreeStrudelNote,
} from '../engine/musicTheory';
import { type SampleLoadStatus, strudelRuntime } from '../engine/strudelRuntime';
import {
  applyTrialCandidateToCell,
  type TrialDirection,
  type TrialState,
} from '../engine/trialEngine';
import {
  MAX_STEPS_PER_FRAME,
  type ArpMode,
  type Cell,
  type Frame,
  type GridResolution,
  type Lane,
  type LoopBars,
  type ProjectKey,
  type Role,
} from '../types/studio';
import {
  getStudioDragData,
  hasStudioDragData,
  setStudioDragData,
} from '../utils/dragPayload';
import { TrialInlineBar } from './TrialInlineBar';
import { RoleIcon } from './ui/RoleIcon';
import { RotaryKnob } from './ui/RotaryKnob';

interface FrameRowProps {
  frame: Frame;
  isSelected: boolean;
  selectedLaneId: string | null;
  selectedCellId: string | null;
  activePlayheadStep: number;
  activePlayheadBar?: number;
  sampleStatus: SampleLoadStatus;
  projectKey: ProjectKey;
  loopBars: LoopBars;
  grid: GridResolution;
  canDelete: boolean;
  isOffRole?: boolean;
  midiConnected?: boolean;
  canFollowChords?: boolean;
  onFollowChords?: () => void;
  trialState?: TrialState | null;
  onSelectFrame: () => void;
  onSelectCell: (cellId: string | null, laneId?: string | null) => void;
  onInspectStep?: (cellId: string, laneId?: string | null) => void;
  onStepTrial?: (direction: TrialDirection) => void;
  onCommitTrial?: () => void;
  onCancelTrial?: () => void;
  onStartTrial?: (cellId?: string | null, laneId?: string | null) => void;
  onToggleCellActive: (cellId: string, laneId?: string) => void;
  onSetCellActive?: (
    cellId: string,
    active: boolean,
    laneId?: string,
    coalesceKey?: string,
  ) => void;
  onBeginPaintGesture?: () => void;
  onEndPaintGesture?: () => void;
  onUpdateFrame: (updater: (f: Frame) => Frame) => void;
  onApplyPreset: (presetId: string, useFallback?: boolean) => void;
  onChangeFrameRole: (role: Role, mode: 'apply-defaults' | 'keep-sound') => void;
  onDuplicateFrame: () => void;
  onDeleteFrame: () => void;
  onAddLane: (sound?: string) => void;
  onDeleteLane: (laneId: string) => void;
  onUpdateLane: (laneId: string, updater: (lane: Lane) => Lane) => void;
}

const PITCHED_KEY_ROLES: ReadonlySet<Role> = new Set(['bass', 'lead', 'chords', 'pad', 'arp']);

const ARP_MODE_SHORT: Record<ArpMode, string> = {
  up: 'UP',
  down: 'DN',
  updown: 'UP-DN',
  downup: 'DN-UP',
  converge: 'CONV',
  diverge: 'DIV',
  random: 'RAND',
};

function parseSamplerCellSlice(
  raw: string,
  variant: number | undefined,
  sliceCount: number,
  defaultSound: string,
): { sliceIdx: number; sampleSub?: string } {
  const clean = raw.trim();
  let parsed: number;
  let sampleSub: string | undefined;

  if (/^\d+$/.test(clean)) {
    parsed = parseInt(clean, 10);
    sampleSub = defaultSound || undefined;
  } else {
    const colonMatch = /:(\d+)$/.exec(clean);
    if (colonMatch) {
      parsed = parseInt(colonMatch[1], 10);
      sampleSub = clean.slice(0, colonMatch.index) || defaultSound || undefined;
    } else {
      parsed = typeof variant === 'number' && Number.isFinite(variant) ? Math.round(variant) : 0;
      sampleSub = clean || defaultSound || undefined;
    }
  }

  const safeCount = Math.max(1, Math.round(sliceCount));
  const sliceIdx = ((parsed % safeCount) + safeCount) % safeCount;
  return { sliceIdx, sampleSub };
}

interface RolePopoverPosition {
  left: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
}

function isEmptyRestCell(cell: Cell): boolean {
  return !cell.active && cell.notes.length === 0;
}

function applyBankToFrame(f: Frame, bank: string): Frame {
  const { presetId: _discarded, ...rest } = f;
  return {
    ...rest,
    source: { ...f.source, bank },
    params: { ...f.params, bank },
  };
}

function applySynthToFrame(f: Frame, sound: string): Frame {
  const { presetId: _discarded, ...rest } = f;
  const prevSound = (f.source.sound || f.params.sound || '').toLowerCase();
  let nextCells = f.cells;
  if (!isLaneRole(f.role) && f.role !== 'custom' && f.pitchInput === 'none' && f.cells) {
    nextCells = f.cells.map((cell) => {
      if (cell.notes.length === 0) return cell;
      const updated = cell.notes.map((tok) => (tok.toLowerCase() === prevSound ? sound : tok));
      return updated.some((n, idx) => n !== cell.notes[idx]) ? { ...cell, notes: updated } : cell;
    });
  }
  return {
    ...rest,
    source: { ...f.source, sound },
    params: { ...f.params, sound },
    ...(nextCells !== undefined ? { cells: nextCells } : {}),
  };
}

export const FrameRow: React.FC<FrameRowProps> = React.memo(({
  frame,
  isSelected,
  selectedLaneId,
  selectedCellId,
  activePlayheadStep,
  activePlayheadBar,
  sampleStatus,
  projectKey,
  loopBars,
  grid: _grid,
  canDelete,
  isOffRole = false,
  midiConnected = false,
  canFollowChords = false,
  onFollowChords,
  trialState = null,
  onSelectFrame,
  onSelectCell,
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
  onApplyPreset,
  onChangeFrameRole,
  onDuplicateFrame,
  onDeleteFrame,
  onAddLane,
  onDeleteLane,
  onUpdateLane,
}) => {
  const [dropOverCellId, setDropOverCellId] = useState<string | null>(null);
  const [dropOverLaneId, setDropOverLaneId] = useState<string | null>(null);
  const [dropOverRow, setDropOverRow] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [showMiniRow, setShowMiniRow] = useState(frame.useRawMini);
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<Role | null>(null);
  const [rolePopoverPos, setRolePopoverPos] = useState<RolePopoverPosition | null>(null);
  const rolePickerRef = useRef<HTMLDivElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const roleBadgeBtnRef = useRef<HTMLButtonElement>(null);
  const rolePopoverRef = useRef<HTMLDivElement>(null);
  const paintRef = useRef<{
    laneId: string;
    targetActive: boolean;
    touched: Set<string>;
    coalesceKey: string;
  } | null>(null);
  const velDragRef = useRef<{
    cellId: string;
    laneId?: string;
    startY: number;
    startVel: number;
    lastVel: number;
    notes: string[];
    variant: number;
    laneBank?: string;
  } | null>(null);
  const [velDragReadout, setVelDragReadout] = useState<{ cellId: string; pct: number } | null>(null);

  const setCellVelocity = useCallback(
    (cellId: string, velocity: number | undefined, laneId?: string) => {
      onUpdateFrame((f) => {
        if (isLaneRole(f.role) && f.lanes && laneId) {
          return {
            ...f,
            lanes: f.lanes.map((lane) =>
              lane.id === laneId
                ? {
                    ...lane,
                    cells: lane.cells.map((c) =>
                      c.id === cellId ? { ...c, velocity } : c,
                    ),
                  }
                : lane,
            ),
          };
        }
        return {
          ...f,
          cells: (f.cells ?? []).map((c) =>
            c.id === cellId ? { ...c, velocity } : c,
          ),
        };
      });
    },
    [onUpdateFrame],
  );

  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [moreMenuOpen]);

  useEffect(() => {
    const finishPaint = () => {
      if (!paintRef.current) return;
      paintRef.current = null;
      onEndPaintGesture?.();
    };
    window.addEventListener('pointerup', finishPaint);
    window.addEventListener('pointercancel', finishPaint);
    return () => {
      window.removeEventListener('pointerup', finishPaint);
      window.removeEventListener('pointercancel', finishPaint);
      if (paintRef.current) {
        paintRef.current = null;
        onEndPaintGesture?.();
      }
    };
  }, [onEndPaintGesture]);

  const updateRolePopoverPosition = useCallback(() => {
    const btn = roleBadgeBtnRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 12;
    const gap = 4;
    const popEl = rolePopoverRef.current;
    const popWidth = Math.min(popEl?.offsetWidth || 220, vw - pad * 2);
    const popHeight = popEl?.scrollHeight || 320;
    const left = Math.max(pad, Math.min(rect.left, vw - popWidth - pad));
    const spaceBelow = vh - rect.bottom - gap - pad;
    const spaceAbove = rect.top - gap - pad;

    if (spaceBelow < popHeight && spaceAbove > spaceBelow) {
      const bottom = Math.max(pad, vh - rect.top + gap);
      const maxHeight = Math.max(120, Math.min(vh - pad * 2, vh - bottom - pad));
      setRolePopoverPos({ left, bottom, maxHeight });
    } else {
      const top = Math.max(pad, Math.min(rect.bottom + gap, vh - pad - 120));
      const maxHeight = Math.max(120, Math.min(vh - pad * 2, vh - top - pad));
      setRolePopoverPos({ left, top, maxHeight });
    }
  }, []);

  useLayoutEffect(() => {
    if (!rolePickerOpen) return;
    updateRolePopoverPosition();
  }, [rolePickerOpen, pendingRole, updateRolePopoverPosition]);

  useEffect(() => {
    if (!rolePickerOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (rolePickerRef.current && !rolePickerRef.current.contains(e.target as Node)) {
        setRolePickerOpen(false);
        setPendingRole(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        setRolePickerOpen(false);
        setPendingRole(null);
        roleBadgeBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('resize', updateRolePopoverPosition);
    window.addEventListener('scroll', updateRolePopoverPosition, true);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('resize', updateRolePopoverPosition);
      window.removeEventListener('scroll', updateRolePopoverPosition, true);
    };
  }, [rolePickerOpen, updateRolePopoverPosition]);

  const roleMeta = getRoleMeta(frame.role);
  const rolePresets = useMemo(() => getPresetsForRole(frame.role), [frame.role]);
  const matchedPresetId =
    frame.presetId && rolePresets.some((p) => p.id === frame.presetId) ? frame.presetId : '';
  const activePreset = frame.presetId ? getPresetById(frame.presetId) : undefined;
  const isSampleUnavailable = Boolean(
    activePreset?.requiresSample &&
      (sampleStatus === 'offline-synths-only' ||
        !strudelRuntime.isSoundAvailable(activePreset.sound, activePreset.bank)),
  );
  const miniVisible = showMiniRow || frame.useRawMini;

  const miniPreview = compileFrameMiniNotation(frame);
  const euclidOn = frame.transforms.euclid.enabled;
  const laneMode = isLaneRole(frame.role);

  const currentStepCount = laneMode
    ? frame.lanes?.[0]?.cells.length ?? 0
    : frame.cells?.length ?? 0;

  const effectiveKey = resolveEffectiveKey(frame.key, projectKey) ?? projectKey;

  const drumLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    DRUM_HITS.forEach((d) => map.set(d.id, d.label));
    DIRT_SAMPLES.forEach((s) => map.set(s.id, s.shortLabel));
    return map;
  }, []);

  const laneSoundOptions = useMemo(
    () => [
      ...DRUM_HITS.map((d) => ({ id: d.id, label: `${d.label} · ${d.id}` })),
      ...DIRT_SAMPLES.map((s) => ({ id: s.id, label: `${s.shortLabel} · ${s.id}` })),
    ],
    [],
  );

  const auditionCellOnFrame = (notes: string[], variant = 0, laneBank?: string) => {
    const primary = notes[0];
    if (!primary || primary === '~') return;

    const soundId = frame.source.sound || frame.params.sound;
    const bankId = laneBank !== undefined ? laneBank : (frame.source.bank ?? frame.params.bank);
    const oct = frame.octave ?? frame.params.noteOctave;

    if (frame.role === 'sampler') {
      const sliceCount = Math.max(1, Math.round(frame.sampler?.sliceCount ?? 8));
      const { sliceIdx } = parseSamplerCellSlice(primary, variant, sliceCount, soundId);
      void auditionFrame(frame, {
        sliceIndex: sliceIdx,
        sliceCount,
      });
      return;
    }

    if (laneMode || frame.pitchInput === 'none') {
      void strudelRuntime.audition(
        {
          s: primary,
          ...(bankId ? { bank: bankId } : {}),
          n: variant,
          gain: frame.params.gain,
        },
        0.32,
      );
      return;
    }

    if (frame.pitchInput === 'degrees') {
      const deg = Number(primary);
      if (Number.isFinite(deg)) {
        const note = resolveScaleDegreeStrudelNote(deg, effectiveKey.root, effectiveKey.scale, oct);
        void strudelRuntime.audition(
          {
            note,
            s: soundId || 'sawtooth',
            lpf: Math.min(18000, frame.params.lpf),
            gain: 0.7,
          },
          0.35,
        );
      }
      return;
    }

    if (frame.pitchInput === 'chords') {
      notes.forEach((atom) => {
        const expanded = expandChordSymbol(atom, oct).replace(/^\[|\]$/g, '');
        expanded
          .split(',')
          .map((n) => n.trim())
          .filter(Boolean)
          .forEach((n) => {
            void strudelRuntime.audition(
              { note: n, s: soundId || 'supersaw', lpf: 2400, gain: 0.25 },
              0.5,
            );
          });
      });
      return;
    }

    notes.forEach((n) => {
      void strudelRuntime.audition(
        { note: n, s: soundId || 'sawtooth', lpf: 2400, gain: 0.55 },
        0.35,
      );
    });
  };

  const formatCellDisplay = (cell: Cell): { main: string; sub?: string; isWordMain?: boolean } => {
    if (cell.notes.length === 0) {
      return { main: '' };
    }
    if (frame.role === 'sampler') {
      const sliceCount = Math.max(1, Math.round(frame.sampler?.sliceCount ?? 8));
      const defaultSound = frame.source.sound || frame.params.sound || '';
      if (cell.notes.length === 1) {
        const { sliceIdx, sampleSub } = parseSamplerCellSlice(
          cell.notes[0],
          cell.variant,
          sliceCount,
          defaultSound,
        );
        return { main: `SL ${sliceIdx}`, sub: sampleSub };
      }
      return {
        main: cell.notes
          .map((n) => `SL ${parseSamplerCellSlice(n, cell.variant, sliceCount, defaultSound).sliceIdx}`)
          .join('+'),
      };
    }
    const main = cell.notes.join('+');
    if (frame.pitchInput === 'degrees' && cell.notes.length === 1) {
      const deg = Number(cell.notes[0]);
      if (Number.isFinite(deg)) {
        return {
          main: resolveScaleDegreeLabel(
            deg,
            effectiveKey.root,
            effectiveKey.scale,
            frame.octave ?? frame.params.noteOctave,
          ),
          sub: deg >= 0 ? `°${deg + 1}` : `°${deg}`,
        };
      }
    }
    if ((laneMode || frame.pitchInput === 'none') && cell.notes.length === 1) {
      const plainLabel = drumLabelMap.get(cell.notes[0]);
      if (plainLabel) {
        return {
          main: plainLabel,
          sub: cell.notes[0],
          isWordMain: true,
        };
      }
      return { main };
    }
    return { main };
  };

  const handleAddEmptySteps = (count: number) => {
    const firstNewId = nextCellId();
    onUpdateFrame((f) => {
      const curCount = isLaneRole(f.role)
        ? f.lanes?.[0]?.cells.length ?? 0
        : f.cells?.length ?? 0;
      const roomLeft = Math.max(0, MAX_STEPS_PER_FRAME - curCount);
      const toAdd = Math.min(count, roomLeft);
      if (toAdd <= 0) return f;
      const nextCount = curCount + toAdd;
      const nextStepsPerBar = Math.max(1, Math.round(nextCount / loopBars));

      if (isLaneRole(f.role) && f.lanes) {
        return {
          ...f,
          stepsPerBar: nextStepsPerBar,
          lanes: f.lanes.map((lane, lIdx) => ({
            ...lane,
            cells: [
              ...lane.cells,
              ...Array.from({ length: toAdd }, (_, idx) =>
                makeEmptyCell(lIdx === 0 && idx === 0 ? firstNewId : undefined),
              ),
            ],
          })),
        };
      }

      return {
        ...f,
        stepsPerBar: nextStepsPerBar,
        cells: [
          ...(f.cells ?? []),
          ...Array.from({ length: toAdd }, (_, idx) =>
            makeEmptyCell(idx === 0 ? firstNewId : undefined),
          ),
        ],
      };
    });
    onSelectFrame();
    onSelectCell(firstNewId, laneMode ? (selectedLaneId ?? frame.lanes?.[0]?.id ?? null) : null);
  };

  const handleRemoveSteps = (count: number) => {
    onUpdateFrame((f) => {
      if (isLaneRole(f.role) && f.lanes) {
        const curCount = f.lanes[0]?.cells.length ?? 0;
        if (curCount <= 1) return f;
        const nextCount = Math.max(1, curCount - count);
        return {
          ...f,
          stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
          lanes: f.lanes.map((lane) => ({
            ...lane,
            cells: resizeCellsToCount(lane.cells, nextCount),
          })),
        };
      }
      const curCells = f.cells ?? [];
      if (curCells.length <= 1) return f;
      const nextCount = Math.max(1, curCells.length - count);
      return {
        ...f,
        stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
        cells: resizeCellsToCount(curCells, nextCount),
      };
    });
  };

  const handleHalveLength = () => {
    onUpdateFrame((f) => {
      if (isLaneRole(f.role) && f.lanes) {
        const curCount = f.lanes[0]?.cells.length ?? 0;
        if (curCount <= 1) return f;
        const nextCount = Math.max(1, Math.floor(curCount / 2));
        return {
          ...f,
          stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
          lanes: f.lanes.map((lane) => ({
            ...lane,
            cells: resizeCellsToCount(lane.cells, nextCount),
          })),
        };
      }
      const curCells = f.cells ?? [];
      if (curCells.length <= 1) return f;
      const nextCount = Math.max(1, Math.floor(curCells.length / 2));
      return {
        ...f,
        stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
        cells: resizeCellsToCount(curCells, nextCount),
      };
    });
  };

  const handleRemoveStepRow = (startIdx: number, count: number) => {
    onUpdateFrame((f) => {
      if (isLaneRole(f.role) && f.lanes) {
        const curCount = f.lanes[0]?.cells.length ?? 0;
        if (curCount <= count || curCount <= 1) return f;
        const nextCount = curCount - count;
        return {
          ...f,
          stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
          lanes: f.lanes.map((lane) => {
            const sliced = [
              ...lane.cells.slice(0, startIdx),
              ...lane.cells.slice(startIdx + count),
            ];
            return {
              ...lane,
              cells: resizeCellsToCount(sliced, nextCount),
            };
          }),
        };
      }
      const curCells = f.cells ?? [];
      if (curCells.length <= count || curCells.length <= 1) return f;
      const nextCount = curCells.length - count;
      const sliced = [...curCells.slice(0, startIdx), ...curCells.slice(startIdx + count)];
      return {
        ...f,
        stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
        cells: resizeCellsToCount(sliced, nextCount),
      };
    });
  };

  const handleDoubleLength = () => {
    onUpdateFrame((f) => {
      if (isLaneRole(f.role) && f.lanes) {
        const curCount = f.lanes[0]?.cells.length ?? 0;
        if (curCount === 0 || curCount >= MAX_STEPS_PER_FRAME) return f;
        const nextCount = Math.min(MAX_STEPS_PER_FRAME, curCount * 2);
        return {
          ...f,
          stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
          lanes: f.lanes.map((lane) => ({
            ...lane,
            cells: resizeCellsToCount(lane.cells, nextCount),
          })),
        };
      }
      const curCells = f.cells ?? [];
      if (curCells.length === 0 || curCells.length >= MAX_STEPS_PER_FRAME) return f;
      const nextCount = Math.min(MAX_STEPS_PER_FRAME, curCells.length * 2);
      return {
        ...f,
        stepsPerBar: Math.max(1, Math.round(nextCount / loopBars)),
        cells: resizeCellsToCount(curCells, nextCount),
      };
    });
  };

  const handleBakeEuclid = () => {
    const { sound, pulses, steps, offset } = frame.transforms.euclid;
    const bools = generateEuclidean(pulses, steps, offset);
    const baked: Cell[] = bools.map((hit) =>
      hit ? makeCell([sound || 'bd']) : makeEmptyCell(),
    );
    onUpdateFrame((f) => {
      const baseTransform = {
        ...f.transforms,
        euclid: { ...f.transforms.euclid, enabled: false },
      };
      if (isLaneRole(f.role) && f.lanes?.length) {
        const targetLaneId = selectedLaneId ?? f.lanes[0].id;
        return {
          ...f,
          stepsPerBar: Math.max(1, Math.round(baked.length / loopBars)),
          transforms: baseTransform,
          lanes: f.lanes.map((lane) =>
            lane.id === targetLaneId
              ? { ...lane, cells: baked }
              : { ...lane, cells: resizeCellsToCount(lane.cells, baked.length) },
          ),
        };
      }
      return {
        ...f,
        stepsPerBar: Math.max(1, Math.round(baked.length / loopBars)),
        cells: baked,
        transforms: baseTransform,
      };
    });
  };

  const handleDropOnCell = (
    e: React.DragEvent<HTMLElement>,
    targetCellId: string,
    targetLaneId?: string,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDropOverCellId(null);
    setDropOverLaneId(null);
    setDropOverRow(false);

    const payload = getStudioDragData(e);
    if (!payload) return;

    onSelectFrame();

    const stampTokenIntoCell = (val: string, variant = 0, length?: number) => {
      const targetLane = targetLaneId
        ? frame.lanes?.find((l) => l.id === targetLaneId)
        : undefined;
      auditionCellOnFrame(val === '~' ? [] : [val], variant, targetLane?.bank);

      const stamp = (c: Cell): Cell => ({
        ...c,
        notes: val === '~' ? [] : [val],
        active: val !== '~',
        variant: variant > 0 ? variant : undefined,
        ...(typeof length === 'number' && length >= 1 ? { length: Math.round(length) } : {}),
      });

      onUpdateFrame((f) => {
        const nextTransforms = {
          ...f.transforms,
          euclid: { ...f.transforms.euclid, enabled: false },
        };
        if (isLaneRole(f.role) && f.lanes && targetLaneId) {
          return {
            ...f,
            transforms: nextTransforms,
            lanes: f.lanes.map((lane) =>
              lane.id === targetLaneId
                ? {
                    ...lane,
                    cells: lane.cells.map((c) => (c.id === targetCellId ? stamp(c) : c)),
                  }
                : lane,
            ),
          };
        }
        return {
          ...f,
          transforms: nextTransforms,
          cells: (f.cells ?? []).map((c) => (c.id === targetCellId ? stamp(c) : c)),
        };
      });
      onSelectCell(targetCellId, targetLaneId ?? null);
    };

    if (payload.kind === 'token') {
      stampTokenIntoCell(payload.value, payload.variant ?? 0, payload.length);
      return;
    }

    if (payload.kind === 'explorer-sound') {
      if (payload.sourceType === 'kit') {
        onUpdateFrame((f) => applyBankToFrame(f, payload.bank || payload.sound));
        return;
      }
      if (payload.sourceType === 'synth' && !laneMode) {
        onUpdateFrame((f) => applySynthToFrame(f, payload.sound));
        return;
      }
      stampTokenIntoCell(payload.sound, 0);
      return;
    }

    if (payload.kind === 'step' && payload.frameId === frame.id && payload.cellId !== targetCellId) {
      if (targetLaneId && payload.laneId && payload.laneId !== targetLaneId) {
        return;
      }
      const copyMode = e.altKey;
      onUpdateFrame((f) => {
        if (isLaneRole(f.role) && f.lanes && targetLaneId) {
          const srcLaneId = payload.laneId ?? targetLaneId;
          if (srcLaneId !== targetLaneId) return f;
          return {
            ...f,
            lanes: f.lanes.map((lane) => {
              if (lane.id !== targetLaneId) return lane;
              const srcIdx = lane.cells.findIndex((c) => c.id === payload.cellId);
              const dstIdx = lane.cells.findIndex((c) => c.id === targetCellId);
              if (srcIdx < 0 || dstIdx < 0) return lane;
              const next = [...lane.cells];
              const src = next[srcIdx];
              if (copyMode) {
                next[dstIdx] = { ...src, id: next[dstIdx].id, notes: [...src.notes] };
              } else {
                const dst = next[dstIdx];
                next[dstIdx] = src;
                next[srcIdx] = dst;
              }
              return { ...lane, cells: next };
            }),
          };
        }

        const cells = f.cells ?? [];
        const srcIdx = cells.findIndex((c) => c.id === payload.cellId);
        const dstIdx = cells.findIndex((c) => c.id === targetCellId);
        if (srcIdx < 0 || dstIdx < 0) return f;
        const next = [...cells];
        const src = next[srcIdx];
        if (copyMode) {
          next[dstIdx] = { ...src, id: next[dstIdx].id, notes: [...src.notes] };
        } else {
          const dst = next[dstIdx];
          next[dstIdx] = src;
          next[srcIdx] = dst;
        }
        return { ...f, cells: next };
      });
      onSelectCell(copyMode ? targetCellId : payload.cellId, targetLaneId ?? null);
      return;
    }

    if (payload.kind === 'bank') {
      // NEVER switch role on bank drop (D4 / G5)
      onUpdateFrame((f) => applyBankToFrame(f, payload.bankId));
    } else if (payload.kind === 'synth') {
      // NEVER switch role on synth drop (D4 / G5)
      onUpdateFrame((f) => applySynthToFrame(f, payload.synthId));
    }
  };

  const handleDropOnRow = (e: React.DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDropOverRow(false);
    setDropOverLaneId(null);
    setDropOverCellId(null);

    const payload = getStudioDragData(e);
    if (!payload) return;

    onSelectFrame();

    if (payload.kind === 'bank') {
      // NEVER switch role on bank drop (D4 / G5)
      onUpdateFrame((f) => applyBankToFrame(f, payload.bankId));
      return;
    }

    if (payload.kind === 'synth') {
      // NEVER switch role on synth drop (D4 / G5)
      onUpdateFrame((f) => applySynthToFrame(f, payload.synthId));
      return;
    }

    if (payload.kind === 'explorer-sound') {
      if (payload.sourceType === 'kit') {
        onUpdateFrame((f) => applyBankToFrame(f, payload.bank || payload.sound));
      } else if (payload.sourceType === 'hit' && laneMode) {
        onAddLane(payload.sound);
      } else {
        onUpdateFrame((f) => applySynthToFrame(f, payload.sound));
      }
      return;
    }

    if (payload.kind === 'token') {
      const val = payload.value;
      const variant = payload.variant ?? 0;
      const targetLaneId = laneMode ? (selectedLaneId ?? frame.lanes?.[0]?.id ?? null) : null;
      const targetLane = targetLaneId
        ? frame.lanes?.find((l) => l.id === targetLaneId)
        : undefined;
      auditionCellOnFrame(val === '~' ? [] : [val], variant, targetLane?.bank);

      const newId = nextCellId();
      let chosenCellId = newId;

      onUpdateFrame((f) => {
        if (isLaneRole(f.role) && f.lanes?.length) {
          const laneId = targetLaneId ?? f.lanes[0].id;
          const lane = f.lanes.find((l) => l.id === laneId) ?? f.lanes[0];
          const emptyIdx = lane.cells.findIndex(isEmptyRestCell);
          if (emptyIdx >= 0) {
            chosenCellId = lane.cells[emptyIdx].id;
            return {
              ...f,
              lanes: f.lanes.map((l) =>
                l.id === lane.id
                  ? {
                      ...l,
                      cells: l.cells.map((c, idx) =>
                        idx === emptyIdx
                          ? {
                              ...c,
                              notes: val === '~' ? [] : [val],
                              active: val !== '~',
                              variant: variant > 0 ? variant : undefined,
                            }
                          : c,
                      ),
                    }
                  : l,
              ),
            };
          }
          if (lane.cells.length >= MAX_STEPS_PER_FRAME) return f;
          const created: Cell = {
            id: newId,
            notes: val === '~' ? [] : [val],
            length: 1,
            active: val !== '~',
            ...(variant > 0 ? { variant } : {}),
          };
          return {
            ...f,
            lanes: f.lanes.map((l) =>
              l.id === lane.id
                ? { ...l, cells: [...l.cells, created] }
                : { ...l, cells: [...l.cells, makeEmptyCell()] },
            ),
          };
        }

        const cells = f.cells ?? [];
        const emptyIdx = cells.findIndex(isEmptyRestCell);
        if (emptyIdx >= 0) {
          chosenCellId = cells[emptyIdx].id;
          const next = [...cells];
          next[emptyIdx] = {
            ...next[emptyIdx],
            notes: val === '~' ? [] : [val],
            active: val !== '~',
            variant: variant > 0 ? variant : undefined,
          };
          return { ...f, cells: next };
        }
        if (cells.length >= MAX_STEPS_PER_FRAME) return f;
        return {
          ...f,
          cells: [
            ...cells,
            {
              id: newId,
              notes: val === '~' ? [] : [val],
              length: 1,
              active: val !== '~',
              ...(variant > 0 ? { variant } : {}),
            },
          ],
        };
      });
      onSelectCell(chosenCellId, targetLaneId);
    }
  };

  const handleDropOnLane = (e: React.DragEvent<HTMLElement>, laneId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDropOverLaneId(null);
    setDropOverRow(false);
    setDropOverCellId(null);

    const payload = getStudioDragData(e);
    if (!payload) return;

    onSelectFrame();

    if (payload.kind === 'explorer-sound') {
      if (payload.sourceType === 'kit') {
        const nextBank = payload.bank || payload.sound;
        onUpdateLane(laneId, (l) => ({ ...l, bank: nextBank }));
        const targetLane = frame.lanes?.find((l) => l.id === laneId);
        void strudelRuntime.audition(
          { s: targetLane?.sound || 'bd', bank: nextBank, gain: frame.params.gain },
          0.4,
        );
        return;
      }

      const nextSound = payload.sound;
      onUpdateLane(laneId, (l) => ({
        ...l,
        sound: nextSound,
        cells: l.cells.map((c) =>
          c.active && c.notes.length === 1 && c.notes[0] === l.sound
            ? { ...c, notes: [nextSound] }
            : c,
        ),
      }));
      const laneBank = frame.lanes?.find((l) => l.id === laneId)?.bank ?? (frame.source.bank ?? frame.params.bank);
      void strudelRuntime.audition(
        { s: nextSound, ...(laneBank ? { bank: laneBank } : {}), gain: frame.params.gain },
        0.4,
      );
      return;
    }

    if (payload.kind === 'bank') {
      onUpdateLane(laneId, (l) => ({ ...l, bank: payload.bankId }));
      return;
    }

    if (payload.kind === 'synth') {
      onUpdateLane(laneId, (l) => ({
        ...l,
        sound: payload.synthId,
        cells: l.cells.map((c) =>
          c.active && c.notes.length === 1 && c.notes[0] === l.sound
            ? { ...c, notes: [payload.synthId] }
            : c,
        ),
      }));
      return;
    }

    if (payload.kind === 'token') {
      const val = payload.value;
      const variant = payload.variant ?? 0;
      const targetLane = frame.lanes?.find((l) => l.id === laneId);
      auditionCellOnFrame(val === '~' ? [] : [val], variant, targetLane?.bank);
      onUpdateLane(laneId, (l) => {
        const emptyIdx = l.cells.findIndex(isEmptyRestCell);
        if (emptyIdx < 0) return l;
        return {
          ...l,
          cells: l.cells.map((c, idx) =>
            idx === emptyIdx
              ? {
                  ...c,
                  notes: val === '~' ? [] : [val],
                  active: val !== '~',
                  variant: variant > 0 ? variant : undefined,
                }
              : c,
          ),
        };
      });
    }
  };

  const renderCellGrid = (cells: Cell[], laneId?: string, laneBank?: string, laneSound?: string) => {
    const ROW_LEN = 16;
    const rows: Array<{ startIdx: number; items: Cell[] }> = [];
    for (let i = 0; i < cells.length; i += ROW_LEN) {
      rows.push({ startIdx: i, items: cells.slice(i, i + ROW_LEN) });
    }
    if (rows.length === 0) rows.push({ startIdx: 0, items: [] });

    return (
      <div className="step-chips">
        {rows.map((row, rowIdx) => {
          const isSparse = row.items.length > 0 && row.items.length <= 8;
          const canRemoveRow = rows.length > 1 && row.items.length > 0;
          return (
            <div
              key={`${laneId ?? 'main'}-row-${row.startIdx}`}
              className={`step-chips-row ${isSparse ? 'is-sparse' : ''}`}
            >
              {row.items.map((cell, localIdx) => {
                const idx = row.startIdx + localIdx;
                const isPlayingNow = activePlayheadStep === idx;
                const isCellSelected = selectedCellId === cell.id;
                const isTrialCell = Boolean(
                  trialState &&
                    trialState.frameId === frame.id &&
                    trialState.cellId === cell.id &&
                    trialState.laneId === laneId,
                );
                const displayCell =
                  isTrialCell && trialState ? applyTrialCandidateToCell(cell, trialState) : cell;
                const isEmptySlot = !isTrialCell && isEmptyRestCell(cell);
                const isDropTarget = dropOverCellId === cell.id;
                const display = formatCellDisplay(displayCell);

                return (
                  <div
                    key={cell.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={cell.active && !isEmptySlot}
                    aria-current={isCellSelected ? 'step' : undefined}
                    aria-label={
                      isTrialCell && trialState
                        ? `Step ${idx + 1}, Trial candidate ${trialState.candidate.label}`
                        : isEmptySlot
                          ? `Step ${idx + 1}, empty`
                          : `Step ${idx + 1}, ${display.main}, ${cell.active ? 'active' : 'muted'}`
                    }
                    draggable={!laneMode}
                    onDragStart={
                      !laneMode
                        ? (e) => {
                            e.stopPropagation();
                            setStudioDragData(
                              e,
                              { kind: 'step', frameId: frame.id, cellId: cell.id, ...(laneId ? { laneId } : {}) },
                              cell.notes.join(',') || '~',
                            );
                          }
                        : undefined
                    }
                    onDragOver={(e) => {
                      if (hasStudioDragData(e)) {
                        e.preventDefault();
                        e.stopPropagation();
                        setDropOverCellId(cell.id);
                        setDropOverRow(false);
                      }
                    }}
                    onDragLeave={() => {
                      if (dropOverCellId === cell.id) setDropOverCellId(null);
                    }}
                    onDrop={(e) => handleDropOnCell(e, cell.id, laneId)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (!isSelected) onSelectFrame();
                      onSelectCell(cell.id, laneId ?? null);
                      onToggleCellActive(cell.id, laneId);
                    }}
                    onPointerDown={
                      laneMode
                        ? (e) => {
                            if (e.button !== 0) return;
                            if ((e.target as HTMLElement).closest('.step-led-btn, .step-vel-handle')) return;
                            e.stopPropagation();
                            if (e.altKey && isEmptySlot) {
                              onStartTrial?.(cell.id, laneId ?? null);
                              return;
                            }
                            const nextActive = !(cell.active && cell.notes.length > 0);
                            const coalesceKey = `paint:${frame.id}:${laneId ?? ''}`;
                            onBeginPaintGesture?.();
                            paintRef.current = {
                              laneId: laneId ?? '',
                              targetActive: nextActive,
                              touched: new Set([cell.id]),
                              coalesceKey,
                            };
                            if (!isSelected) onSelectFrame();
                            onSelectCell(cell.id, laneId ?? null);
                            if (onSetCellActive) {
                              onSetCellActive(cell.id, nextActive, laneId, coalesceKey);
                            } else {
                              onToggleCellActive(cell.id, laneId);
                            }
                            if (nextActive) {
                              const hitNotes = cell.notes.length > 0 ? cell.notes : laneSound ? [laneSound] : [];
                              auditionCellOnFrame(hitNotes, cell.variant ?? 0, laneBank);
                            }
                          }
                        : undefined
                    }
                    onPointerEnter={
                      laneMode
                        ? () => {
                            const paint = paintRef.current;
                            if (!paint || paint.laneId !== (laneId ?? '') || paint.touched.has(cell.id)) return;
                            paint.touched.add(cell.id);
                            onSetCellActive?.(cell.id, paint.targetActive, laneId, paint.coalesceKey);
                            if (paint.targetActive) {
                              const hitNotes = cell.notes.length > 0 ? cell.notes : laneSound ? [laneSound] : [];
                              auditionCellOnFrame(hitNotes, cell.variant ?? 0, laneBank);
                            }
                          }
                        : undefined
                    }
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === 'Enter' || (laneMode && e.key === ' ')) {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isSelected) onSelectFrame();
                        onSelectCell(cell.id, laneId ?? null);
                        if (laneMode) {
                          const activating = !(cell.active && cell.notes.length > 0);
                          onToggleCellActive(cell.id, laneId);
                          if (activating) {
                            const hitNotes = cell.notes.length > 0 ? cell.notes : laneSound ? [laneSound] : [];
                            auditionCellOnFrame(hitNotes, cell.variant ?? 0, laneBank);
                          }
                        } else if (cell.active && cell.notes.length > 0) {
                          auditionCellOnFrame(cell.notes, cell.variant ?? 0, laneBank);
                        }
                      } else if (e.key === 'm' || e.key === 'M') {
                        e.preventDefault();
                        e.stopPropagation();
                        if (!isSelected) onSelectFrame();
                        onSelectCell(cell.id, laneId ?? null);
                        onToggleCellActive(cell.id, laneId);
                      }
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (laneMode) return;
                      if (e.altKey && isEmptySlot) {
                        onStartTrial?.(cell.id, null);
                        return;
                      }
                      onSelectCell(cell.id, laneId ?? null);
                      if (cell.active && cell.notes.length > 0) {
                        auditionCellOnFrame(cell.notes, cell.variant ?? 0, laneBank);
                      }
                    }}
                    onDoubleClick={
                      laneMode
                        ? (e) => {
                            e.stopPropagation();
                            onInspectStep?.(cell.id, laneId ?? null);
                          }
                        : undefined
                    }
                    className={`step-chip ${laneMode ? 'is-lane-step' : ''} ${
                      localIdx > 0 && localIdx % 4 === 0 ? 'is-beat-start' : ''
                    } ${Math.floor(idx / 4) % 2 === 1 ? 'is-beat-alt' : ''} ${
                      isTrialCell
                        ? 'is-trial'
                        : isEmptySlot
                          ? 'empty-slot'
                          : cell.active
                            ? 'active'
                            : 'muted-step'
                    } ${isPlayingNow ? 'playhead' : ''} ${
                      isCellSelected ? 'step-selected' : ''
                    } ${isDropTarget ? 'drop-target' : ''}`}
                    title={
                      isTrialCell && trialState
                        ? `Trial (${trialState.candidate.label}) — ←/→ candidate, ↑/↓ variation, Enter Keep, Esc Cancel`
                        : laneMode
                          ? isEmptySlot
                            ? `Step ${idx + 1} (Empty) — Click or drag to paint hits · Alt+Click to Trial · Drop a sound here`
                            : `Step ${idx + 1}: ${cell.notes.join(', ')} — Click or drag to toggle · Right-click to mute`
                          : isEmptySlot
                            ? `Step ${idx + 1} (Empty) — Click to select · Alt+Click to Trial · Drag any sound/pad here`
                            : `Step ${idx + 1}: ${cell.notes.join(', ')} — Click to select/inspect · Click LED or Right-Click to mute · Drag to swap (Alt+Drag to copy)`
                    }
                  >
                    {isEmptySlot ? (
                      <span className="step-empty-dot" aria-hidden="true" />
                    ) : (
                      <>
                        <div className="step-top-bar">
                          <span className="step-idx">{idx + 1}</span>
                          {isTrialCell ? (
                            <span className="step-trial-pill">Trial</span>
                          ) : (
                            <button
                              type="button"
                              className={`step-led-btn ${cell.active ? 'on' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isSelected) onSelectFrame();
                                onSelectCell(cell.id, laneId ?? null);
                                onToggleCellActive(cell.id, laneId);
                              }}
                              title={cell.active ? 'Mute this step (~)' : 'Activate this step'}
                              aria-label={`Toggle step ${idx + 1} active`}
                            />
                          )}
                        </div>

                        {displayCell.altValues && displayCell.altValues.length > 1 ? (
                          <span className="step-alt-slots" aria-label={`Alternates: ${displayCell.altValues.join(', ')}`}>
                            {displayCell.altValues.slice(0, 4).map((altTok, altIdx) => (
                              <span key={altIdx} className="step-alt-seg">
                                {altTok === '~' ? '·' : altTok}
                              </span>
                            ))}
                          </span>
                        ) : (
                          <>
                            <span className={`step-val ${display.isWordMain ? 'is-word-val' : ''}`}>
                              {display.main}
                            </span>
                            {display.sub ? <span className="step-sub">{display.sub}</span> : null}
                          </>
                        )}

                        <span className="step-badges">
                          {displayCell.length > 1 ? <em className="step-len-badge">×{displayCell.length}</em> : null}
                          {displayCell.variant ? <em className="badge-var">:{displayCell.variant}</em> : null}
                          {displayCell.subdiv && displayCell.subdiv > 1 ? <em className="badge-rat">*{displayCell.subdiv}</em> : null}
                          {displayCell.probability && displayCell.probability < 0.99 ? (
                            <em className="badge-prob">?{Math.round(displayCell.probability * 100)}</em>
                          ) : null}
                        </span>

                        {cell.active && (
                          <div
                            className="step-vel-handle"
                            role="slider"
                            aria-label={`Step ${idx + 1} velocity`}
                            aria-valuemin={15}
                            aria-valuemax={100}
                            aria-valuenow={Math.round((cell.velocity ?? 1) * 100)}
                            title={`Velocity ${Math.round((cell.velocity ?? 1) * 100)}% — drag vertically to adjust`}
                            onPointerDown={(e) => {
                              if (e.button !== 0) return;
                              e.stopPropagation();
                              e.preventDefault();
                              e.currentTarget.setPointerCapture(e.pointerId);
                              onBeginPaintGesture?.();
                              const startVel = cell.velocity ?? 1;
                              velDragRef.current = {
                                cellId: cell.id,
                                laneId,
                                startY: e.clientY,
                                startVel,
                                lastVel: startVel,
                                notes: cell.notes,
                                variant: cell.variant ?? 0,
                                laneBank,
                              };
                              setVelDragReadout({ cellId: cell.id, pct: Math.round(startVel * 100) });
                            }}
                            onPointerMove={(e) => {
                              const drag = velDragRef.current;
                              if (!drag || drag.cellId !== cell.id) return;
                              e.stopPropagation();
                              const dy = drag.startY - e.clientY;
                              const nextRaw = Math.max(0.15, Math.min(1, drag.startVel + dy / 100));
                              const rounded = Number(nextRaw.toFixed(2));
                              drag.lastVel = rounded;
                              setVelDragReadout({ cellId: cell.id, pct: Math.round(rounded * 100) });
                              setCellVelocity(cell.id, rounded >= 0.99 ? undefined : rounded, laneId);
                            }}
                            onPointerUp={(e) => {
                              const drag = velDragRef.current;
                              if (!drag || drag.cellId !== cell.id) return;
                              e.stopPropagation();
                              velDragRef.current = null;
                              setVelDragReadout(null);
                              try {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                              } catch {
                                // ignore
                              }
                              onEndPaintGesture?.();
                              if (drag.notes.length > 0) {
                                auditionCellOnFrame(drag.notes, drag.variant, drag.laneBank);
                              }
                            }}
                            onPointerCancel={(e) => {
                              if (!velDragRef.current || velDragRef.current.cellId !== cell.id) return;
                              e.stopPropagation();
                              velDragRef.current = null;
                              setVelDragReadout(null);
                              onEndPaintGesture?.();
                            }}
                          >
                            <span
                              className="step-vel-fill"
                              style={{ width: `${Math.round((cell.velocity ?? 1) * 100)}%` }}
                            />
                            {velDragReadout?.cellId === cell.id && (
                              <span className="step-vel-readout">{velDragReadout.pct}%</span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
              {canRemoveRow && (
                <button
                  type="button"
                  className="step-row-remove-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemoveStepRow(row.startIdx, row.items.length);
                  }}
                  title={`Remove steps ${row.startIdx + 1}–${row.startIdx + row.items.length}`}
                  aria-label={`Remove row ${rowIdx + 1} (steps ${row.startIdx + 1} to ${row.startIdx + row.items.length})`}
                >
                  <X size={11} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div
      data-frame-id={frame.id}
      className={`track-row ${isSelected ? 'selected' : ''} ${frame.muted ? 'is-muted' : ''} ${
        collapsed ? 'is-collapsed' : ''
      } ${dropOverRow ? 'drop-over-row' : ''}`}
      style={{ '--frame-color': frame.color.startsWith('var(') ? frame.color : roleColorToken(frame.role) } as React.CSSProperties}
      onClick={onSelectFrame}
      onDragOver={(e) => {
        if (hasStudioDragData(e)) {
          e.preventDefault();
          setDropOverRow(true);
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDropOverRow(false);
        }
      }}
      onDrop={handleDropOnRow}
    >
      {/* Left Frame Mixer Header */}
      <div className="track-header">
        <div className="track-color-bar" style={{ background: 'var(--frame-color)' }} />

        <div className="track-meta">
          <div className="track-title-row">
            <button
              type="button"
              className="mini-icon-btn frame-collapse-btn"
              onClick={(e) => {
                e.stopPropagation();
                setCollapsed((prev) => !prev);
              }}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Expand track' : 'Collapse track'}
              title={collapsed ? 'Expand track' : 'Collapse track'}
            >
              {collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
            </button>
            <input
              id={`track-name-${frame.id}`}
              name={`track-name-${frame.id}`}
              type="text"
              className="track-name-input"
              value={frame.name}
              onFocus={() => {
                if (!isSelected) onSelectFrame();
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (!isSelected) onSelectFrame();
              }}
              onChange={(e) => {
                const name = e.target.value;
                onUpdateFrame((f) => ({ ...f, name }));
              }}
              aria-label="Track name"
            />
            {isOffRole && (
              <span
                className="off-role-badge"
                title="Current sound is outside this role's typical palette"
              >
                off-role
              </span>
            )}
            {frame.role === 'arp' && (() => {
              const arp = frame.arp ?? { enabled: true, mode: 'up', rate: 1, rateDivision: '1/16', octaves: 1, gate: 1 };
              const div = resolveArpRateDivision(arp);
              const statusText = arp.enabled
                ? `ARP · ${ARP_MODE_SHORT[arp.mode] ?? arp.mode.toUpperCase()} · ${div}`
                : 'ARP · OFF';
              return (
                <span
                  className="role-status-pill"
                  title={`Arpeggiator: ${arp.enabled ? `${arp.mode}, ${div}, ${arp.octaves} oct` : 'Bypassed'}`}
                >
                  {statusText}
                </span>
              );
            })()}
            {frame.role === 'sampler' && (() => {
              const sampler = frame.sampler ?? { mode: 'slice', sliceCount: 8, loopAt: null, fit: false };
              return (
                <span
                  className="role-status-pill"
                  title={`Sampler: ${sampler.mode}, ${sampler.sliceCount} slices`}
                >
                  {sampler.mode.toUpperCase()} · {sampler.sliceCount}
                </span>
              );
            })()}
            {isSelected && midiConnected && (
              <span
                className="midi-target-badge"
                title="Active MIDI input target — play your keyboard to trigger this track"
              >
                MIDI
              </span>
            )}
          </div>

          <div className="track-selects-row" onClick={(e) => e.stopPropagation()}>
            <div className="role-picker-wrap" ref={rolePickerRef}>
              <button
                ref={roleBadgeBtnRef}
                type="button"
                className="role-badge-btn"
                aria-haspopup="dialog"
                aria-expanded={rolePickerOpen}
                aria-label={`Track role: ${roleMeta.name}. Click to change role`}
                onClick={() => {
                  setRolePickerOpen((prev) => {
                    if (prev) setPendingRole(null);
                    return !prev;
                  });
                }}
              >
                <span className="role-badge-icon" style={{ background: roleMeta.colorToken }}>
                  <RoleIcon role={frame.role} size={12} />
                </span>
                <span className="role-badge-label">{roleMeta.name}</span>
                <ChevronDown size={11} className="role-badge-chevron" />
              </button>

              {rolePickerOpen && (
                <div
                  ref={rolePopoverRef}
                  className="role-picker-popover"
                  role="dialog"
                  aria-label="Change track role"
                  style={
                    rolePopoverPos
                      ? {
                          left: `${rolePopoverPos.left}px`,
                          ...(rolePopoverPos.top !== undefined ? { top: `${rolePopoverPos.top}px` } : {}),
                          ...(rolePopoverPos.bottom !== undefined ? { bottom: `${rolePopoverPos.bottom}px` } : {}),
                          maxHeight: `${rolePopoverPos.maxHeight}px`,
                        }
                      : undefined
                  }
                >
                  {pendingRole === null ? (
                    <div className="role-picker-list">
                      {ROLE_CATALOG.map((meta) => (
                        <button
                          key={meta.id}
                          type="button"
                          className={`role-picker-item ${meta.id === frame.role ? 'current' : ''}`}
                          onClick={() => {
                            if (meta.id === frame.role) {
                              setRolePickerOpen(false);
                              return;
                            }
                            setPendingRole(meta.id);
                          }}
                        >
                          <span
                            className="role-picker-swatch"
                            style={{ background: meta.colorToken }}
                            aria-hidden="true"
                          />
                          <span className="role-picker-icon" style={{ background: meta.colorToken }}>
                            <RoleIcon role={meta.id} size={13} />
                          </span>
                          <span className="role-picker-name">{meta.name}</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="role-confirm-panel">
                      <div className="role-confirm-heading">
                        Change to {getRoleMeta(pendingRole).name}?
                      </div>
                      <div className="role-confirm-actions">
                        <button
                          type="button"
                          className="mini-btn accent full-width"
                          onClick={() => {
                            onChangeFrameRole(pendingRole, 'apply-defaults');
                            setPendingRole(null);
                            setRolePickerOpen(false);
                          }}
                        >
                          Apply new role defaults
                        </button>
                        <button
                          type="button"
                          className="mini-btn full-width"
                          onClick={() => {
                            onChangeFrameRole(pendingRole, 'keep-sound');
                            setPendingRole(null);
                            setRolePickerOpen(false);
                          }}
                        >
                          Keep my sound
                        </button>
                        <button
                          type="button"
                          className="mini-btn role-confirm-cancel full-width"
                          onClick={() => {
                            setPendingRole(null);
                            setRolePickerOpen(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {frame.role !== 'custom' && (
              <select
                id={`track-preset-${frame.id}`}
                name={`track-preset-${frame.id}`}
                className="mini-select preset-select"
                aria-label="Track preset"
                value={matchedPresetId}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) return;
                  const preset = getPresetById(val);
                  const useFallback = Boolean(
                    preset?.requiresSample &&
                      (sampleStatus === 'offline-synths-only' ||
                        !strudelRuntime.isSoundAvailable(preset.sound, preset.bank)),
                  );
                  onApplyPreset(val, useFallback);
                }}
              >
                {!matchedPresetId && <option value="">Preset…</option>}
                {rolePresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}

            {laneMode ? (
              (() => {
                const currentBank = frame.source.bank ?? frame.params.bank ?? '';
                const hasCustomBank =
                  Boolean(currentBank) && !DRUM_BANKS.some((b) => b.id === currentBank);
                return (
                  <select
                    id={`track-bank-${frame.id}`}
                    name={`track-bank-${frame.id}`}
                    className="mini-select"
                    value={currentBank}
                    onChange={(e) => {
                      const bank = e.target.value;
                      onUpdateFrame((f) => applyBankToFrame(f, bank));
                    }}
                    aria-label="Drum machine bank"
                  >
                    {hasCustomBank && <option value={currentBank}>{currentBank}</option>}
                    {DRUM_BANKS.map((b) => (
                      <option key={b.id || 'default'} value={b.id}>{b.label}</option>
                    ))}
                  </select>
                );
              })()
            ) : frame.role !== 'custom' ? (
              (() => {
                const currentSound = frame.source.sound || frame.params.sound;
                const baseOptions =
                  frame.role === 'sampler' || frame.role === 'texture'
                    ? [...DIRT_SAMPLES, ...SYNTH_VOICES]
                    : SYNTH_VOICES;
                const hasCustomSound =
                  Boolean(currentSound) && !baseOptions.some((s) => s.id === currentSound);
                return (
                  <select
                    id={`track-synth-${frame.id}`}
                    name={`track-synth-${frame.id}`}
                    className="mini-select"
                    value={currentSound}
                    onChange={(e) => {
                      const sound = e.target.value;
                      onUpdateFrame((f) => applySynthToFrame(f, sound));
                    }}
                    aria-label="Synth voice"
                  >
                    {hasCustomSound && <option value={currentSound}>{currentSound}</option>}
                    {baseOptions.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </select>
                );
              })()
            ) : null}
          </div>

          {isSampleUnavailable && (
            <span
              className="sample-unavailable-tag"
              title="Sample pack unavailable — using synth fallback"
            >
              sample unavailable
            </span>
          )}

          {PITCHED_KEY_ROLES.has(frame.role) && frame.key.mode !== 'follow' && (
            <span
              className="role-status-pill"
              title="Custom key mode override (edit in Shape → Track)"
            >
              {frame.key.mode === 'free'
                ? 'Free Key'
                : `${frame.key.root || projectKey.root} ${frame.key.scale || projectKey.scale}`}
            </span>
          )}
        </div>

        <div className="track-mixer-controls" onClick={(e) => e.stopPropagation()}>
          <div className="ms-buttons">
            <button
              type="button"
              className={`ms-btn mute ${frame.muted ? 'active' : ''}`}
              onClick={() => onUpdateFrame((f) => ({ ...f, muted: !f.muted }))}
              title="Mute Track"
            >
              M
            </button>
            <button
              type="button"
              className={`ms-btn solo ${frame.solo ? 'active' : ''}`}
              onClick={() => onUpdateFrame((f) => ({ ...f, solo: !f.solo }))}
              title="Solo Track"
            >
              S
            </button>
          </div>

          <RotaryKnob
            label="VOL"
            strudelMethod=".gain()"
            size="sm"
            value={frame.params.gain}
            min={0}
            max={1.3}
            step={0.02}
            defaultValue={0.75}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(gain) => onUpdateFrame((f) => ({ ...f, params: { ...f.params, gain } }))}
          />
        </div>
      </div>

      {/* Right Pattern Body */}
      <div className="track-body">
        {collapsed && (
          <div className="track-collapsed-summary" onClick={(e) => e.stopPropagation()}>
            <span className="collapsed-summary-meta">
              {frame.role === 'custom'
                ? 'Raw Strudel code'
                : laneMode
                  ? `${frame.lanes?.length ?? 0} lanes · ${currentStepCount} steps`
                  : `${currentStepCount} steps · ${frame.source.sound || frame.params.sound}`}
              {activePreset ? ` · ${activePreset.name}` : ''}
            </span>
            <div className="collapsed-summary-actions">
              <button
                type="button"
                className="mini-icon-btn"
                onClick={onDuplicateFrame}
                title="Duplicate Track"
                aria-label="Duplicate Track"
              >
                <Copy size={13} />
              </button>
              {canDelete && (
                <button
                  type="button"
                  className="mini-icon-btn danger"
                  onClick={onDeleteFrame}
                  title="Delete Track"
                  aria-label="Delete Track"
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          </div>
        )}

        <div className="track-pattern-area">
          {frame.role === 'custom' ? (
            <div className="custom-track-editor" onClick={(e) => e.stopPropagation()}>
              <div className="custom-track-toolbar">
                <button
                  type="button"
                  className="mini-icon-btn"
                  onClick={onDuplicateFrame}
                  title="Duplicate Track"
                >
                  <Copy size={13} />
                </button>
                {canDelete && (
                  <button
                    type="button"
                    className="mini-icon-btn danger"
                    onClick={onDeleteFrame}
                    title="Delete Track"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
              <textarea
                id={`track-custom-code-${frame.id}`}
                name={`track-custom-code-${frame.id}`}
                value={frame.customCode}
                aria-label={`Custom Strudel code for ${frame.name}`}
                placeholder='s("bd [sd,cp] hh*4").bank("RolandTR909").room(0.4)'
                onChange={(e) => {
                  const customCode = e.target.value;
                  onUpdateFrame((f) => ({ ...f, customCode }));
                }}
              />
            </div>
          ) : (
            <>
              {/* Step Grid, Multi-Lane Drum Stack, or Euclidean Visualizer */}
              <div className={`steps-grid-wrap ${laneMode && !euclidOn ? 'is-lane-stack' : ''}`}>
              {euclidOn ? (
                <div className="euclid-bar" onClick={(e) => e.stopPropagation()}>
                  <div className="euclid-dots">
                    {generateEuclidean(
                      frame.transforms.euclid.pulses,
                      frame.transforms.euclid.steps,
                      frame.transforms.euclid.offset,
                    ).map((hit, idx) => (
                      <span
                        key={idx}
                        className={`euclid-dot ${hit ? 'hit' : ''} ${
                          activePlayheadStep >= 0 &&
                          Math.floor(
                            (activePlayheadStep / Math.max(1, currentStepCount)) *
                              frame.transforms.euclid.steps,
                          ) === idx
                            ? 'now'
                            : ''
                        }`}
                      >
                        {hit ? frame.transforms.euclid.sound : '·'}
                      </span>
                    ))}
                  </div>
                  <div className="euclid-controls">
                    <label>
                      Sound
                      <input
                        id={`track-euclid-sound-${frame.id}`}
                        name={`track-euclid-sound-${frame.id}`}
                        type="text"
                        value={frame.transforms.euclid.sound}
                        onChange={(e) =>
                          onUpdateFrame((f) => ({
                            ...f,
                            transforms: {
                              ...f.transforms,
                              euclid: { ...f.transforms.euclid, sound: e.target.value },
                            },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Pulses ({frame.transforms.euclid.pulses})
                      <input
                        id={`track-euclid-pulses-${frame.id}`}
                        name={`track-euclid-pulses-${frame.id}`}
                        type="range"
                        min={0}
                        max={frame.transforms.euclid.steps}
                        value={frame.transforms.euclid.pulses}
                        onChange={(e) =>
                          onUpdateFrame((f) => ({
                            ...f,
                            transforms: {
                              ...f.transforms,
                              euclid: { ...f.transforms.euclid, pulses: Number(e.target.value) },
                            },
                          }))
                        }
                      />
                    </label>
                    <label>
                      Steps ({frame.transforms.euclid.steps})
                      <input
                        id={`track-euclid-steps-${frame.id}`}
                        name={`track-euclid-steps-${frame.id}`}
                        type="range"
                        min={2}
                        max={24}
                        value={frame.transforms.euclid.steps}
                        onChange={(e) =>
                          onUpdateFrame((f) => {
                            const steps = Number(e.target.value);
                            return {
                              ...f,
                              transforms: {
                                ...f.transforms,
                                euclid: {
                                  ...f.transforms.euclid,
                                  steps,
                                  pulses: Math.min(steps, f.transforms.euclid.pulses),
                                },
                              },
                            };
                          })
                        }
                      />
                    </label>
                    <label>
                      Rot ({frame.transforms.euclid.offset})
                      <input
                        id={`track-euclid-offset-${frame.id}`}
                        name={`track-euclid-offset-${frame.id}`}
                        type="range"
                        min={0}
                        max={Math.max(0, frame.transforms.euclid.steps - 1)}
                        value={frame.transforms.euclid.offset}
                        onChange={(e) =>
                          onUpdateFrame((f) => ({
                            ...f,
                            transforms: {
                              ...f.transforms,
                              euclid: { ...f.transforms.euclid, offset: Number(e.target.value) },
                            },
                          }))
                        }
                      />
                    </label>
                    <button type="button" className="mini-btn accent" onClick={handleBakeEuclid}>
                      Bake to Steps
                    </button>
                  </div>
                </div>
              ) : laneMode ? (
                <div className="drum-lanes-stack">
                  {(frame.lanes ?? []).map((lane) => {
                    const hasCustomSound = !laneSoundOptions.some((o) => o.id === lane.sound);
                    return (
                      <div
                        key={lane.id}
                        className={`drum-lane-row ${dropOverLaneId === lane.id ? 'drop-over-lane' : ''}`}
                        onDragOver={(e) => {
                          if (hasStudioDragData(e)) {
                            e.preventDefault();
                            e.stopPropagation();
                            setDropOverLaneId(lane.id);
                            setDropOverRow(false);
                          }
                        }}
                        onDragLeave={(e) => {
                          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                            setDropOverLaneId((prev) => (prev === lane.id ? null : prev));
                          }
                        }}
                        onDrop={(e) => handleDropOnLane(e, lane.id)}
                      >
                        <div className="drum-lane-head" onClick={(e) => e.stopPropagation()}>
                          <select
                            id={`lane-sound-${lane.id}`}
                            name={`lane-sound-${lane.id}`}
                            className="mini-select"
                            value={lane.sound}
                            onChange={(e) => {
                              const nextSound = e.target.value;
                              onUpdateLane(lane.id, (l) => ({
                                ...l,
                                sound: nextSound,
                                cells: l.cells.map((c) =>
                                  c.active && c.notes.length === 1 && c.notes[0] === l.sound
                                    ? { ...c, notes: [nextSound] }
                                    : c,
                                ),
                              }));
                            }}
                            aria-label={`Lane sound (${lane.sound})`}
                          >
                            {hasCustomSound && <option value={lane.sound}>{lane.sound}</option>}
                            {laneSoundOptions.map((opt) => (
                              <option key={opt.id} value={opt.id}>{opt.label}</option>
                            ))}
                          </select>

                          <button
                            type="button"
                            className={`ms-btn mute ${lane.mute ? 'active' : ''}`}
                            onClick={() => onUpdateLane(lane.id, (l) => ({ ...l, mute: !l.mute }))}
                            title="Mute Lane"
                            aria-label={`Mute lane ${lane.sound}`}
                          >
                            M
                          </button>

                          {(frame.lanes?.length ?? 0) > 1 && (
                            <button
                              type="button"
                              className="mini-icon-btn danger lane-remove-btn"
                              onClick={() => onDeleteLane(lane.id)}
                              title={`Remove ${lane.sound} lane`}
                              aria-label={`Remove lane ${lane.sound}`}
                            >
                              <X size={11} />
                            </button>
                          )}
                        </div>

                        {renderCellGrid(lane.cells, lane.id, lane.bank, lane.sound)}
                      </div>
                    );
                  })}

                </div>
              ) : (
                renderCellGrid(frame.cells ?? [])
              )}

              {/* Step Length & Compact Track Actions Menu */}
              <div className="track-step-tools" onClick={(e) => e.stopPropagation()}>
                <span className="step-count-pill" title="Steps per Loop">
                  {euclidOn
                    ? `${frame.transforms.euclid.pulses}/${frame.transforms.euclid.steps}`
                    : `${currentStepCount} st`}
                </span>
                {loopBars > 1 && activePlayheadStep >= 0 && activePlayheadBar !== undefined && (
                  <span className="step-count-pill">B{activePlayheadBar + 1}/{loopBars}</span>
                )}
                {laneMode && !euclidOn && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onAddLane()}
                    title="Add Drum/Percussion Lane"
                  >
                    <Plus size={11} /> Lane
                  </button>
                )}
                {canFollowChords && onFollowChords && (frame.role === 'bass' || frame.role === 'arp') && (
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={onFollowChords}
                    title="Generate a driving groove locked to your Chords track"
                  >
                    Follow Chords
                  </button>
                )}
                <button
                  type="button"
                  className="mini-btn"
                  onClick={handleHalveLength}
                  disabled={euclidOn || currentStepCount <= 1}
                  title="Halve step count (÷2)"
                  aria-label="Halve step count"
                >
                  ÷2
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={handleDoubleLength}
                  disabled={euclidOn || currentStepCount >= MAX_STEPS_PER_FRAME}
                  title="Duplicate current steps (×2)"
                  aria-label="Double step count"
                >
                  ×2
                </button>
                <button
                  type="button"
                  className={`mini-icon-btn ${trialState ? 'active' : ''}`}
                  onClick={() => onStartTrial?.()}
                  title="Trial candidate on next empty step (Tab or Alt+Click empty step)"
                  aria-label="Trial candidate on empty step"
                >
                  <Sparkles size={13} />
                </button>

                <div className="track-more-wrap" ref={moreMenuRef}>
                  <button
                    type="button"
                    className={`mini-icon-btn ${moreMenuOpen || euclidOn || miniVisible ? 'active' : ''}`}
                    aria-haspopup="menu"
                    aria-expanded={moreMenuOpen}
                    aria-label={`More actions for ${frame.name}`}
                    title="Track actions (steps, Euclid, Mini-Notation, Duplicate, Delete)"
                    onClick={() => setMoreMenuOpen((prev) => !prev)}
                  >
                    <MoreHorizontal size={14} />
                  </button>

                  {moreMenuOpen && (
                    <div className="track-more-popover" role="menu" aria-label="Track actions">
                      <div className="track-more-step-row">
                        <span className="track-more-label">Steps</span>
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={currentStepCount <= 1}
                          onClick={() => handleRemoveSteps(4)}
                          title="Remove last 4 steps"
                        >
                          −4
                        </button>
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={currentStepCount <= 1}
                          onClick={() => handleRemoveSteps(1)}
                          title="Remove last step"
                        >
                          −1
                        </button>
                        <button
                          type="button"
                          className="mini-btn accent"
                          disabled={currentStepCount >= MAX_STEPS_PER_FRAME}
                          onClick={() => handleAddEmptySteps(1)}
                          title="Add 1 empty step"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          className="mini-btn"
                          disabled={currentStepCount >= MAX_STEPS_PER_FRAME}
                          onClick={() => handleAddEmptySteps(4)}
                          title="Add 4 empty steps"
                        >
                          +4
                        </button>
                      </div>
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={euclidOn}
                        className={`track-more-item ${euclidOn ? 'is-active' : ''}`}
                        onClick={() => {
                          onUpdateFrame((f) => ({
                            ...f,
                            transforms: {
                              ...f.transforms,
                              euclid: { ...f.transforms.euclid, enabled: !f.transforms.euclid.enabled },
                            },
                          }));
                          setMoreMenuOpen(false);
                        }}
                      >
                        <Shapes size={12} aria-hidden="true" />
                        <span>Euclidean Rhythm {euclidOn ? '(On)' : ''}</span>
                      </button>
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={miniVisible}
                        className={`track-more-item ${miniVisible ? 'is-active' : ''}`}
                        onClick={() => {
                          setShowMiniRow((prev) => !prev);
                          setMoreMenuOpen(false);
                        }}
                      >
                        <Code2 size={12} aria-hidden="true" />
                        <span>Mini-Notation Bar {miniVisible ? '(On)' : ''}</span>
                      </button>
                      {canFollowChords && onFollowChords && (frame.role === 'bass' || frame.role === 'arp') && (
                        <button
                          type="button"
                          role="menuitem"
                          className="track-more-item"
                          onClick={() => {
                            onFollowChords();
                            setMoreMenuOpen(false);
                          }}
                        >
                          <Sparkles size={12} aria-hidden="true" />
                          <span>Follow Chords</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        className="track-more-item"
                        onClick={() => {
                          onDuplicateFrame();
                          setMoreMenuOpen(false);
                        }}
                      >
                        <Copy size={12} aria-hidden="true" />
                        <span>Duplicate Track</span>
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          role="menuitem"
                          className="track-more-item is-danger"
                          onClick={() => {
                            onDeleteFrame();
                            setMoreMenuOpen(false);
                          }}
                        >
                          <Trash2 size={12} aria-hidden="true" />
                          <span>Delete Track</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Inline Trial Bar */}
            {trialState &&
              trialState.frameId === frame.id &&
              onStepTrial &&
              onCommitTrial &&
              onCancelTrial && (
                <TrialInlineBar
                  trial={trialState}
                  onStep={onStepTrial}
                  onCommit={onCommitTrial}
                  onCancel={onCancelTrial}
                />
              )}

            {/* Inline Mini-Notation Bar */}
            {miniVisible && (
              <div className="mini-notation-bar" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className={`mini-pill ${frame.useRawMini ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateFrame((f) => ({
                      ...f,
                      useRawMini: !f.useRawMini,
                      rawMini: !f.useRawMini && !f.rawMini ? miniPreview : f.rawMini,
                    }))
                  }
                  title="Switch between visual Step Chips and raw Strudel Mini-Notation editing"
                >
                  {frame.useRawMini ? 'RAW MINI' : 'MINI'}
                </button>
                {frame.useRawMini ? (
                  <input
                    id={`track-raw-mini-${frame.id}`}
                    name={`track-raw-mini-${frame.id}`}
                    type="text"
                    className="mini-raw-input"
                    aria-label={`Raw mini-notation for ${frame.name}`}
                    value={frame.rawMini}
                    onChange={(e) => {
                      const rawMini = e.target.value;
                      onUpdateFrame((f) => ({ ...f, rawMini }));
                    }}
                  />
                ) : (
                  <code className="mini-preview-text">"{miniPreview}"</code>
                )}
                {frame.useRawMini && (
                  <button
                    type="button"
                    className="mini-icon-btn"
                    onClick={() => onUpdateFrame((f) => ({ ...f, useRawMini: false }))}
                    title="Return to visual Step Chips"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            )}
          </>
        )}
        </div>
      </div>
    </div>
  );
});
