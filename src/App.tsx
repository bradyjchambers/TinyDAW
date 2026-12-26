import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodeInspectorDrawer } from './components/CodeInspectorDrawer';
import { DeviceChainRack } from './components/DeviceChainRack';
import { PerformModeView, type MelodicSurface, type PerformHitSignal } from './components/PerformModeView';
import { SettingsDialog } from './components/SettingsDialog';
import { SongStrip } from './components/SongStrip';
import { SoundBrowser } from './components/SoundBrowser';
import { StepInspectorPopover } from './components/StepInspectorPopover';
import { StrudelUrlModal } from './components/StrudelUrlModal';
import { StudioDock } from './components/StudioDock';
import { TopTransportBar } from './components/TopTransportBar';
import { SceneRack } from './components/SceneRack';
import { StyleLab } from './components/StyleLab';
import { HelpModal } from './components/ui/HelpModal';
import { KnobHoverContext, type KnobHoverInfo } from './components/ui/RotaryKnob';
import { ToastRegion } from './components/ui/ToastRegion';
import { createFactoryProjects } from './data/factoryProjects';
import { getDefaultPresetForRole } from './data/roleCatalog';
import {
  auditionFrame,
  releaseLiveFrameNote,
  resolvePerformChordNotes,
  startLiveFrameChord,
  startLiveFrameNote,
} from './engine/auditionHelper';
import { compileProject } from './engine/compiler';
import { buildDefaultSongBlocks, generateBassFromChords } from './engine/edmRecipes';
import { encodeStrudelUrl } from './engine/strudelUrl';
import {
  LOOP_BAR_OPTIONS,
  getEffectiveStepsPerBar,
  getTargetCellCount,
  isLaneRole,
  makeEmptyCell,
  makeLane,
  resolveEffectiveKey,
} from './engine/frameHelpers';
import { metronome } from './engine/metronome';
import {
  expandChordSymbol,
  midiToNearestScaleDegree,
  resolveScaleDegreeStrudelNote,
} from './engine/musicTheory';
import { computeFramePlayhead } from './engine/playhead';
import {
  advanceCountInState,
  applyRecordedNoteLength,
  applyRecordedNoteOn,
  appendTakeRecord,
  computeCyclePositionFromEvent,
  computeHeldStepLength,
  computePendingUntilCycle,
  createCountInState,
  createTakeRecord,
  getEarliestPendingUntilCycle,
  getFrameSpeedFactor,
  hasPendingCells,
  quantizeCycleToStep,
  type TakeRecord,
} from './engine/recordingEngine';
import { buildSoundIndex } from './engine/soundIndex';
import {
  getLiveSoundMapSnapshot,
  isBuiltInSynthSound,
  strudelRuntime,
} from './engine/strudelRuntime';
import {
  applyTrialCandidateToCell,
  applyTrialOverlay,
  buildTrialAuditionOptions,
  createTrialState,
  findNextEmptySlot,
  isEmptyRestCell,
  shouldThrottleTrialStep,
  stepTrialCandidate,
  type TrialDirection,
  type TrialState,
} from './engine/trialEngine';
import { useLayout } from './hooks/useLayout';
import { useProject } from './hooks/useProject';
import { useRuntime } from './hooks/useRuntime';
import { useShortcuts } from './hooks/useShortcuts';
import { useToasts } from './hooks/useToasts';
import {
  getDefaultAutoLatencyMs,
  isWebMidiSupported,
  mapMidiNoteToNoteEvent,
  midiInputManager,
  type MidiConnectionState,
  type ParsedMidiMessage,
} from './input/midiInput';
import {
  DEFAULT_DRUM_PAD_SOUNDS,
  midiNoteToStrudelName,
  type NoteEvent,
  type PerformInputMapping,
  type SustainEvent,
} from './input/noteEvents';
import { DEFAULT_PREFS, PANEL_LIMITS, loadPrefs, updatePrefs, type RecordMode } from './storage/prefs';
import { DEFAULT_PALETTE, type StudioPalette } from './theme/palette';
import { applyThemeTokensToRoot } from './theme/tokens';
import type { Cell, Frame, Lane, PadInteractionMode, Role } from './types/studio';
import type { StudioDragPayload } from './utils/dragPayload';

export const App: React.FC = () => {
  const factoryProjects = useMemo(() => createFactoryProjects(), []);
  const [padMode] = useState<PadInteractionMode>('stamp');
  const [stepInspectorOpen, setStepInspectorOpen] = useState(false);
  const [playMode, setPlayMode] = useState<'loop' | 'song'>('loop');
  const [queuedSnapshotId, setQueuedSnapshotId] = useState<string | null>(null);
  const [songBounceActive, setSongBounceActive] = useState(false);
  const songBounceActiveRef = useRef(false);
  songBounceActiveRef.current = songBounceActive;
  const [activeSongBlockIndex, setActiveSongBlockIndex] = useState(0);
  const [activeSongBlockBar, setActiveSongBlockBar] = useState(0);
  const prevBarRef = useRef(-1);
  const songStartBarRef = useRef<number | null>(null);
  const jamBufferRef = useRef<
    Array<{
      frameId: string;
      stepIndex: number;
      notes: string[];
      velocity: number;
      laneId?: string;
      laneSound?: string;
      laneBank?: string;
      capturedAt: number;
    }>
  >([]);
  const [jamBufferCount, setJamBufferCount] = useState(0);
  const [helpOpen, setHelpOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toastsPaused, setToastsPaused] = useState(false);
  const { toasts, pushToast, dismissToast } = useToasts({
    pauseAutoDismiss: helpOpen || settingsOpen || toastsPaused,
  });
  const [performModeOpen, setPerformModeOpen] = useState(false);
  const performModeOpenRef = useRef(performModeOpen);
  performModeOpenRef.current = performModeOpen;
  const [metronomeEnabled, setMetronomeEnabled] = useState(false);
  const [performOctave, setPerformOctave] = useState(3);
  const [performSurfaceOverride, setPerformSurfaceOverride] = useState<'auto' | MelodicSurface>('auto');
  const [performSliceBank, setPerformSliceBank] = useState<0 | 1>(0);
  const performSliceBankRef = useRef<0 | 1>(0);
  performSliceBankRef.current = performSliceBank;
  const [activePerformCodes, setActivePerformCodes] = useState<Set<string>>(() => new Set());
  const [lastPerformHit, setLastPerformHit] = useState<PerformHitSignal | null>(null);
  const hitNonceRef = useRef(0);
  const [armed, setArmed] = useState(false);
  const armedRef = useRef(false);
  armedRef.current = armed;
  const [countInActive, setCountInActive] = useState(false);
  const countInActiveRef = useRef(false);
  const countInGenerationRef = useRef(0);
  const [recordMode, setRecordMode] = useState<RecordMode>(() => loadPrefs().input.recordMode);
  const [countIn, setCountIn] = useState<boolean>(() => loadPrefs().input.countIn);
  const [latencyMs, setLatencyMs] = useState<number>(() => loadPrefs().input.latencyMs);
  const latencyMsRef = useRef(latencyMs);
  latencyMsRef.current = latencyMs;
  const [manualCalibration, setManualCalibration] = useState<boolean>(
    () => loadPrefs().input.latencyMs !== DEFAULT_PREFS.input.latencyMs,
  );
  const manualCalibrationRef = useRef(manualCalibration);
  manualCalibrationRef.current = manualCalibration;
  const [midiState, setMidiState] = useState<MidiConnectionState>(() => midiInputManager.getState());
  const [midiPulse, setMidiPulse] = useState(false);
  const midiPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [takes, setTakes] = useState<TakeRecord[]>([]);
  const [trialState, setTrialState] = useState<TrialState | null>(null);
  const trialStateRef = useRef<TrialState | null>(null);
  trialStateRef.current = trialState;
  const lastTrialStepAtRef = useRef<number | null>(null);
  const countInTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countInIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const takeTouchedCellsRef = useRef<Set<string>>(new Set());
  const takeNoteCountRef = useRef(0);
  const heldNotesRef = useRef<
    Map<string, { frameId: string; laneId?: string; stepIndex: number; noteOnCyclePos: number }>
  >(new Map());
  const sustainHeldRef = useRef(false);
  const sustainedNotesRef = useRef<
    Map<string, { frameId: string; laneId?: string; stepIndex: number; noteOnCyclePos: number }>
  >(new Map());
  const activeAudibleVoicesRef = useRef<Map<string, string[]>>(new Map());
  const sustainedAudibleVoicesRef = useRef<Map<string, string[]>>(new Map());
  const [styleLabOpen, setStyleLabOpen] = useState<boolean>(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lab'),
  );
  const [palette, setPalette] = useState<StudioPalette>(
    () => loadPrefs().themePalette ?? DEFAULT_PALETTE,
  );
  const [favorites, setFavorites] = useState<string[]>(() => loadPrefs().favorites);
  const [focusExplorerSearchNonce, setFocusExplorerSearchNonce] = useState(0);
  const [strudelUrlModalOpen, setStrudelUrlModalOpen] = useState(false);
  const [hoveredKnob, setHoveredKnob] = useState<KnobHoverInfo | null>(null);
  const [customSampleUrls, setCustomSampleUrls] = useState<string[]>(
    () => loadPrefs().customSampleUrls ?? [],
  );
  const [customPackStatuses, setCustomPackStatuses] = useState<
    Record<string, 'loading' | 'ready' | 'error'>
  >(() => strudelRuntime.getCustomPackStatuses());

  useEffect(() => {
    const initial = loadPrefs().customSampleUrls ?? [];
    if (initial.length === 0) return;
    let cancelled = false;
    initial.forEach((url) => {
      void strudelRuntime.loadCustomSamplePack(url).then(() => {
        if (!cancelled) {
          setCustomPackStatuses(strudelRuntime.getCustomPackStatuses());
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddCustomSampleUrl = useCallback(
    async (url: string) => {
      setCustomSampleUrls((prev) => {
        if (prev.includes(url)) return prev;
        const next = [...prev, url].slice(0, 12);
        updatePrefs({ customSampleUrls: next });
        return next;
      });
      setCustomPackStatuses((prev) => ({ ...prev, [url]: 'loading' }));
      const res = await strudelRuntime.loadCustomSamplePack(url);
      setCustomPackStatuses(strudelRuntime.getCustomPackStatuses());
      if (res.ok) {
        pushToast({
          severity: 'info',
          title: 'Sample pack loaded',
          message: `Added ${url}`,
        });
      } else {
        pushToast({
          severity: 'warn',
          title: 'Sample pack failed to load',
          message: res.error || url,
        });
      }
    },
    [pushToast],
  );

  const handleRemoveCustomSampleUrl = useCallback((url: string) => {
    setCustomSampleUrls((prev) => {
      const next = prev.filter((u) => u !== url);
      updatePrefs({ customSampleUrls: next });
      return next;
    });
  }, []);

  const handleReloadCustomSampleUrl = useCallback(
    async (url: string) => {
      setCustomPackStatuses((prev) => ({ ...prev, [url]: 'loading' }));
      const res = await strudelRuntime.loadCustomSamplePack(url);
      setCustomPackStatuses(strudelRuntime.getCustomPackStatuses());
      pushToast({
        severity: res.ok ? 'info' : 'warn',
        title: res.ok ? 'Sample pack reloaded' : 'Sample pack reload failed',
        message: res.ok ? url : (res.error || url),
      });
    },
    [pushToast],
  );

  const handleToggleFavorite = useCallback((soundKey: string) => {
    setFavorites((prev) => {
      const next = prev.includes(soundKey)
        ? prev.filter((k) => k !== soundKey)
        : [...prev, soundKey];
      updatePrefs({ favorites: next });
      return next;
    });
  }, []);

  const handleChangePalette = useCallback((next: StudioPalette) => {
    setPalette(next);
    applyThemeTokensToRoot(next);
    updatePrefs({ themePalette: next });
  }, []);

  const handleResetPalette = useCallback(() => {
    setPalette(DEFAULT_PALETTE);
    applyThemeTokensToRoot(DEFAULT_PALETTE);
    updatePrefs({ themePalette: undefined });
  }, []);

  const handleOpenStyleLab = useCallback(() => {
    setHelpOpen(false);
    setStyleLabOpen(true);
  }, []);

  const handleBackToStudio = useCallback(() => {
    setStyleLabOpen(false);
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('lab')) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, []);

  const {
    panels,
    isCompactViewport,
    resizingPanel,
    toggleBrowser,
    toggleCode,
    toggleRack,
    toggleDock,
    setDockTab,
    closeOverlayDrawers,
    startResizeBrowser,
    startResizeCode,
    startResizeRack,
  } = useLayout();

  const activeDockTab: 'sound' | 'play' = panels.dockTab === 'play' ? 'play' : 'sound';
  const dockOpen = panels.dockOpen !== false;
  const isPlaySurfaceActive = performModeOpen || (dockOpen && activeDockTab === 'play');
  const isPlaySurfaceActiveRef = useRef(isPlaySurfaceActive);
  isPlaySurfaceActiveRef.current = isPlaySurfaceActive;

  const setEvalErrorRef = useRef<(err: string | null) => void>(() => {});
  const handleProjectError = useCallback((err: string | null) => {
    setEvalErrorRef.current(err);
    if (err) {
      pushToast({
        severity: 'error',
        title: 'Project Error',
        message: err,
      });
    }
  }, [pushToast]);

  const {
    project,
    compiledCode,
    earliestPendingUntilCycle,
    selectedLaneId,
    selectedCellId,
    setSelectedFrameId,
    setSelectedLaneId,
    setSelectedCellId,
    selectedFrame,
    selectedLane,
    selectedCellIndex,
    selectedCell,
    undo,
    redo,
    canUndo,
    canRedo,
    beginGesture,
    endGesture,
    beginTake,
    updateLiveProject,
    commitTake,
    maturePendingCells,
    clearPendingCells,
    setBpm,
    setProjectKey,
    setLoopBars,
    setGrid,
    setSwing,
    setMasterGain,
    updateFrame,
    handleAddFrame,
    handleDuplicateFrame,
    handleDeleteFrame,
    addLane,
    deleteLane,
    updateLane,
    handleStampOrReplace,
    handleApplyExplorerSound,
    handleApplyProgression,
    handleAddFrameWithSound,
    handleApplyPreset,
    handleChangeFrameRole,
    handleUpdateSelectedFrame,
    handleRemoveLastCell: _unusedRemoveLast,
    handleUpdateSelectedCell,
    updateCell,
    handleDeleteSelectedCell,
    handleToggleCellActive,
    handleSetCellActive,
    handleClearSelectedCell,
    handleToggleOverride,
    handleChangeCustomCode,
    handleLoadFactoryProject,
    handleTriggerSnapshot,
    handleCaptureSnapshot,
    handleUpdateSnapshot,
    handleRenameSnapshot,
    handleDeleteSnapshot,
    handleCreateRecipeSnapshot,
    setSongBlocks,
    handleExportProject,
    handleImportProject,
  } = useProject({
    factoryProjects,
    padMode,
    onError: handleProjectError,
  });

  const effectiveProject = useMemo(
    () => (trialState ? applyTrialOverlay(project, trialState) : project),
    [project, trialState],
  );
  const effectivePending = useMemo(
    () => (trialState ? hasPendingCells(effectiveProject) : false),
    [trialState, effectiveProject],
  );
  const effectiveCompiledCode = useMemo(
    () =>
      trialState
        ? effectivePending && strudelRuntime.isPlaying()
          ? compileProject(effectiveProject, { currentCycle: strudelRuntime.getCycleNow() })
          : compileProject(effectiveProject)
        : compiledCode,
    [trialState, effectivePending, effectiveProject, compiledCode],
  );
  const effectiveEarliestPending = useMemo(
    () => (trialState ? getEarliestPendingUntilCycle(effectiveProject) : earliestPendingUntilCycle),
    [trialState, effectiveProject, earliestPendingUntilCycle],
  );

  const liveProjectRef = useRef(project);
  liveProjectRef.current = project;
  const latestCompiledCodeRef = useRef(effectiveCompiledCode);
  latestCompiledCodeRef.current = effectiveCompiledCode;

  const cancelCountInTimers = useCallback(() => {
    countInGenerationRef.current += 1;
    if (countInTimerRef.current !== null) {
      clearTimeout(countInTimerRef.current);
      countInTimerRef.current = null;
    }
    if (countInIntervalRef.current !== null) {
      clearInterval(countInIntervalRef.current);
      countInIntervalRef.current = null;
    }
    countInActiveRef.current = false;
    setCountInActive(false);
  }, []);

  useEffect(() => () => cancelCountInTimers(), [cancelCountInTimers]);

  const clearHeldAndSustainedNotes = useCallback(() => {
    heldNotesRef.current.clear();
    sustainedNotesRef.current.clear();
    activeAudibleVoicesRef.current.clear();
    sustainedAudibleVoicesRef.current.clear();
    sustainHeldRef.current = false;
    strudelRuntime.releaseAllLiveVoices();
  }, []);

  const releaseAudibleVoices = useCallback((holdKey: string) => {
    const vids = activeAudibleVoicesRef.current.get(holdKey);
    if (!vids) return;
    activeAudibleVoicesRef.current.delete(holdKey);
    if (sustainHeldRef.current) {
      sustainedAudibleVoicesRef.current.set(holdKey, vids);
      return;
    }
    for (const vid of vids) {
      releaseLiveFrameNote(vid);
    }
  }, []);

  const startAudibleVoice = useCallback((holdKey: string, frame: Frame, note: string, velocity: number) => {
    const prev = activeAudibleVoicesRef.current.get(holdKey);
    if (prev) {
      for (const vid of prev) releaseLiveFrameNote(vid);
    }
    const prevSus = sustainedAudibleVoicesRef.current.get(holdKey);
    if (prevSus) {
      sustainedAudibleVoicesRef.current.delete(holdKey);
      for (const vid of prevSus) releaseLiveFrameNote(vid);
    }
    const vid = `v:${holdKey}`;
    activeAudibleVoicesRef.current.set(holdKey, [vid]);
    void startLiveFrameNote(vid, frame, { note, velocity });
  }, []);

  const startAudibleChord = useCallback((holdKey: string, frame: Frame, notes: string[], velocity: number) => {
    const prev = activeAudibleVoicesRef.current.get(holdKey);
    if (prev) {
      for (const vid of prev) releaseLiveFrameNote(vid);
    }
    const prevSus = sustainedAudibleVoicesRef.current.get(holdKey);
    if (prevSus) {
      sustainedAudibleVoicesRef.current.delete(holdKey);
      for (const vid of prevSus) releaseLiveFrameNote(vid);
    }
    const vids = startLiveFrameChord(`vc:${holdKey}`, frame, notes, { velocity });
    activeAudibleVoicesRef.current.set(holdKey, vids);
  }, []);

  const disarmAndCommitTake = useCallback(() => {
    cancelCountInTimers();
    clearHeldAndSustainedNotes();
    if (!armedRef.current) return;
    armedRef.current = false;
    setArmed(false);
    commitTake();
    const noteCount = takeNoteCountRef.current;
    takeNoteCountRef.current = 0;
    takeTouchedCellsRef.current.clear();
    if (noteCount > 0 && selectedFrame) {
      const rec = createTakeRecord(selectedFrame.id, noteCount);
      setTakes((prev) => appendTakeRecord(prev, rec, 5));
    }
  }, [cancelCountInTimers, clearHeldAndSustainedNotes, commitTake, selectedFrame]);

  const handleRuntimeStop = useCallback(() => {
    disarmAndCommitTake();
    clearPendingCells();
    setQueuedSnapshotId(null);
    songStartBarRef.current = null;
    prevBarRef.current = -1;
    setActiveSongBlockBar(0);
    if (songBounceActiveRef.current) {
      songBounceActiveRef.current = false;
      setSongBounceActive(false);
      void strudelRuntime.stopRecordingAndDownload(`${liveProjectRef.current.name}-song`);
    }
  }, [disarmAndCommitTake, clearPendingCells]);

  const {
    runtimeStatus,
    cycleNow,
    evalError,
    setEvalError,
    handleTogglePlay,
    handleHush,
    handleEvalCustomNow,
  } = useRuntime(effectiveCompiledCode, project.customCodeOverride, project.masterGain, {
    earliestPendingUntilCycle: effectiveEarliestPending,
    onMaturePendingCells: maturePendingCells,
    onStop: handleRuntimeStop,
  });

  useEffect(() => {
    setEvalErrorRef.current = setEvalError;
  }, [setEvalError]);

  const activeAudioError = evalError || runtimeStatus.lastError;
  const lastAudioErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (!activeAudioError) {
      lastAudioErrorRef.current = null;
      return;
    }
    if (activeAudioError !== lastAudioErrorRef.current) {
      lastAudioErrorRef.current = activeAudioError;
      pushToast({
        severity: 'error',
        title: 'Audio / Pattern Error',
        message: activeAudioError,
      });
    }
  }, [activeAudioError, pushToast]);

  const offlineToastSentRef = useRef(false);
  useEffect(() => {
    if (runtimeStatus.sampleStatus === 'offline-synths-only' && !offlineToastSentRef.current) {
      offlineToastSentRef.current = true;
      pushToast({
        severity: 'warn',
        title: 'Offline — synths only',
        message: 'Sample packs could not load. Built-in Strudel synths remain ready.',
      });
    }
  }, [runtimeStatus.sampleStatus, pushToast]);

  const lastMidiErrorRef = useRef<string | null>(null);
  useEffect(() => {
    if (!midiState.error) {
      lastMidiErrorRef.current = null;
      return;
    }
    if (midiState.error !== lastMidiErrorRef.current) {
      lastMidiErrorRef.current = midiState.error;
      pushToast({
        severity: 'warn',
        title: 'MIDI Connection',
        message: midiState.error,
      });
    }
  }, [midiState.error, pushToast]);

  // Preload Strudel dough-samples manifests on mount so Explorer hydrates live samples immediately
  useEffect(() => {
    void strudelRuntime.preloadSampleManifests();
  }, []);

  // Sync WebAudio metronome with transport playback & BPM
  useEffect(() => {
    metronome.sync(strudelRuntime, {
      playing: runtimeStatus.playing,
      enabled: metronomeEnabled,
      bpm: project.bpm,
    });
  }, [runtimeStatus.playing, metronomeEnabled, project.bpm]);

  useEffect(() => () => metronome.dispose(), []);

  const lastAudioLockedToastAtRef = useRef(0);

  // Unlock AudioContext on first user interaction and resume on subsequent gestures so Web MIDI works reliably
  useEffect(() => {
    let unlocked = false;
    const handleGesture = () => {
      if (!unlocked) {
        unlocked = true;
        strudelRuntime.unlockAudio();
      } else {
        strudelRuntime.resumeIfSuspended();
      }
    };
    window.addEventListener('pointerdown', handleGesture, { capture: true, passive: true });
    window.addEventListener('keydown', handleGesture, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleGesture, { capture: true });
      window.removeEventListener('keydown', handleGesture, { capture: true });
    };
  }, []);

  // Prompt user if Web MIDI input arrives before browser audio has been activated by a gesture
  useEffect(() => {
    return strudelRuntime.subscribeAudioLocked(() => {
      const now = Date.now();
      if (now - lastAudioLockedToastAtRef.current < 4000) return;
      lastAudioLockedToastAtRef.current = now;
      pushToast({
        severity: 'info',
        title: 'Activate Audio',
        message: 'Click anywhere in Beatsketch once to activate browser audio for MIDI.',
      });
    });
  }, [pushToast]);

  useEffect(() => () => {
    if (midiPulseTimerRef.current !== null) clearTimeout(midiPulseTimerRef.current);
  }, []);

  // Subscribe to Web MIDI device state & auto-reconnect if previously authorized
  useEffect(() => {
    const unsubscribe = midiInputManager.subscribeState(setMidiState);
    if (isWebMidiSupported() && loadPrefs().input.midiDeviceId && navigator.permissions?.query) {
      void navigator.permissions
        .query({ name: 'midi' as PermissionName })
        .then((perm) => {
          if (perm.state === 'granted') {
            void midiInputManager.connect();
          }
        })
        .catch(() => {});
    }
    return unsubscribe;
  }, []);

  // Clear held-note/key visual state and cancel count-in when Play surface closes or window blurs
  useEffect(() => {
    if (!isPlaySurfaceActive) {
      cancelCountInTimers();
      clearHeldAndSustainedNotes();
      setActivePerformCodes((prev) => (prev.size === 0 ? prev : new Set()));
      setLastPerformHit(null);
      return;
    }
    const onBlur = () => {
      clearHeldAndSustainedNotes();
      setActivePerformCodes((prev) => (prev.size === 0 ? prev : new Set()));
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [isPlaySurfaceActive, cancelCountInTimers, clearHeldAndSustainedNotes]);

  // Keep Perform octave, surface override & slice bank synced when switching frames
  useEffect(() => {
    if (!selectedFrame) return;
    setPerformOctave(
      Math.max(1, Math.min(6, selectedFrame.octave ?? selectedFrame.params.noteOctave ?? 3)),
    );
    setPerformSurfaceOverride('auto');
    if ((selectedFrame.sampler?.sliceCount ?? 16) <= 16) {
      setPerformSliceBank(0);
    }
  }, [selectedFrame?.id, selectedFrame?.sampler?.sliceCount]);

  const soundIndex = useMemo(
    () =>
      buildSoundIndex({
        rawSoundMap: getLiveSoundMapSnapshot(),
        sampleStatus: runtimeStatus.sampleStatus,
      }),
    [runtimeStatus.sampleStatus, runtimeStatus.soundMapVersion],
  );

  // Eagerly pre-fetch & pre-decode sample buffers for drum kits and selected sample instruments
  useEffect(() => {
    if (runtimeStatus.sampleStatus !== 'ready') return;
    const requests: Array<{ sound: string; bank?: string; note?: string }> = [];
    for (const f of project.frames) {
      if (!isLaneRole(f.role)) continue;
      const frameBank = (f.source.bank || f.params.bank || '').trim() || undefined;
      for (const lane of f.lanes ?? []) {
        const laneSound = lane.sound.trim();
        if (laneSound) {
          requests.push({
            sound: laneSound,
            bank: (lane.bank || '').trim() || frameBank,
          });
        }
      }
      for (const hit of DEFAULT_DRUM_PAD_SOUNDS) {
        requests.push({ sound: hit, bank: frameBank });
      }
    }
    if (selectedFrame && !isLaneRole(selectedFrame.role) && selectedFrame.role !== 'custom') {
      const sound = (selectedFrame.source.sound || selectedFrame.params.sound || '').trim();
      if (sound && !isBuiltInSynthSound(sound)) {
        requests.push({ sound });
        if (selectedFrame.pitchInput !== 'none') {
          for (const note of ['c2', 'c3', 'c4', 'c5']) {
            requests.push({ sound, note });
          }
        }
      }
    }
    if (requests.length > 0) {
      strudelRuntime.warmSamples(requests);
    }
  }, [
    runtimeStatus.sampleStatus,
    runtimeStatus.soundMapVersion,
    project.id,
    project.frames,
    selectedFrame?.id,
    selectedFrame?.role,
    selectedFrame?.pitchInput,
    selectedFrame?.source.sound,
    selectedFrame?.source.bank,
    selectedFrame?.params.sound,
    selectedFrame?.params.bank,
    selectedFrame?.lanes,
  ]);

  // Clear Trial cleanly if its target cell disappears or becomes non-empty in project
  useEffect(() => {
    if (!trialState) return;
    const frame = project.frames.find((f) => f.id === trialState.frameId);
    if (!frame || frame.role === 'custom') {
      setTrialState(null);
      lastTrialStepAtRef.current = null;
      return;
    }
    let cell: Cell | undefined;
    if (isLaneRole(frame.role)) {
      const lane = trialState.laneId
        ? frame.lanes?.find((l) => l.id === trialState.laneId)
        : frame.lanes?.find((l) => l.cells.some((c) => c.id === trialState.cellId));
      cell = lane?.cells.find((c) => c.id === trialState.cellId);
    } else {
      cell = frame.cells?.find((c) => c.id === trialState.cellId);
    }
    if (!cell || !isEmptyRestCell(cell)) {
      setTrialState(null);
      lastTrialStepAtRef.current = null;
    }
  }, [project, trialState]);

  const auditionTrial = useCallback((frame: Frame, nextTrial: TrialState) => {
    void auditionFrame(frame, buildTrialAuditionOptions(frame, nextTrial));
  }, []);

  const handleCancelTrial = useCallback(() => {
    setTrialState(null);
    lastTrialStepAtRef.current = null;
  }, []);

  const handleCommitTrial = useCallback(() => {
    const current = trialStateRef.current;
    if (!current) return;
    updateCell(current.frameId, current.cellId, current.laneId, (cell) =>
      applyTrialCandidateToCell(cell, current),
    );
    setTrialState(null);
    lastTrialStepAtRef.current = null;
  }, [updateCell]);

  const handleStepTrial = useCallback(
    (direction: TrialDirection) => {
      const current = trialStateRef.current;
      if (!current) return;
      const now = performance.now();
      if (shouldThrottleTrialStep(lastTrialStepAtRef.current, now)) {
        return;
      }
      const frame = liveProjectRef.current.frames.find((f) => f.id === current.frameId);
      if (!frame) {
        handleCancelTrial();
        return;
      }
      lastTrialStepAtRef.current = now;
      const next = stepTrialCandidate(current, direction, {
        frame,
        projectKey: liveProjectRef.current.key,
        soundIndex,
      });
      setTrialState(next);
      auditionTrial(frame, next);
    },
    [soundIndex, auditionTrial, handleCancelTrial],
  );

  const handleToggleTrial = useCallback(() => {
    if (trialStateRef.current) {
      handleCancelTrial();
      return;
    }
    if (!selectedFrame) return;
    const hasSolo = liveProjectRef.current.frames.some((f) => f.solo);
    const ph = computeFramePlayhead(
      selectedFrame,
      strudelRuntime.getCycleNow(),
      liveProjectRef.current.loopBars,
      runtimeStatus.playing,
      hasSolo,
    );
    const slot = findNextEmptySlot(selectedFrame, {
      playheadStep: ph.stepIndex,
      laneId: selectedLane?.id ?? null,
      fallbackOtherLanes: true,
    });
    if (!slot) return;

    const next = createTrialState(
      {
        frame: selectedFrame,
        projectKey: liveProjectRef.current.key,
        soundIndex,
      },
      { cellId: slot.cellId, laneId: slot.laneId },
    );
    if (!next) return;

    setSelectedCellId(slot.cellId);
    if (slot.laneId) {
      setSelectedLaneId(slot.laneId);
    }
    lastTrialStepAtRef.current = performance.now();
    setTrialState(next);
    auditionTrial(selectedFrame, next);
  }, [
    handleCancelTrial,
    selectedFrame,
    selectedLane?.id,
    runtimeStatus.playing,
    soundIndex,
    setSelectedCellId,
    setSelectedLaneId,
    auditionTrial,
  ]);

  const handleTriggerSnapshotByIndex = useCallback(
    (index: number) => {
      const snap = project.snapshots[index];
      if (snap) handleTriggerSnapshot(snap.id);
    },
    [project.snapshots, handleTriggerSnapshot],
  );

  const handleShortcutTogglePlay = useCallback(() => {
    void handleTogglePlay();
  }, [handleTogglePlay]);

  const handleFocusExplorerSearch = useCallback(() => {
    if (!panels.browserOpen) {
      toggleBrowser();
    }
    setFocusExplorerSearchNonce((n) => n + 1);
  }, [panels.browserOpen, toggleBrowser]);

  const handleEnterPerform = useCallback(() => {
    if (project.frames.length === 0) return;
    handleCancelTrial();
    const targetFrame = selectedFrame ?? project.frames[0];
    if (!selectedFrame || selectedFrame.id !== targetFrame.id) {
      setSelectedFrameId(targetFrame.id);
      setSelectedLaneId(targetFrame.lanes?.[0]?.id ?? null);
      setSelectedCellId(null);
    }
    setPerformOctave(
      Math.max(1, Math.min(6, targetFrame.octave ?? targetFrame.params.noteOctave ?? 3)),
    );
    setDockTab('play');
  }, [project.frames, selectedFrame, setSelectedFrameId, setSelectedLaneId, setSelectedCellId, handleCancelTrial, setDockTab]);

  const handleExpandFocusStage = useCallback(() => {
    if (project.frames.length === 0) return;
    handleCancelTrial();
    const targetFrame = selectedFrame ?? project.frames[0];
    if (!selectedFrame || selectedFrame.id !== targetFrame.id) {
      setSelectedFrameId(targetFrame.id);
      setSelectedLaneId(targetFrame.lanes?.[0]?.id ?? null);
      setSelectedCellId(null);
    }
    setPerformOctave(
      Math.max(1, Math.min(6, targetFrame.octave ?? targetFrame.params.noteOctave ?? 3)),
    );
    setPerformModeOpen(true);
  }, [project.frames, selectedFrame, setSelectedFrameId, setSelectedLaneId, setSelectedCellId, handleCancelTrial]);

  const handleExitFocusStage = useCallback(() => {
    setPerformModeOpen(false);
  }, []);

  const handleExitPerform = useCallback(() => {
    if (performModeOpenRef.current) {
      handleExitFocusStage();
      return;
    }
    handleCancelTrial();
    disarmAndCommitTake();
    setActivePerformCodes(new Set());
    setLastPerformHit(null);
    setPerformModeOpen(false);
    setDockTab('sound');
  }, [handleExitFocusStage, disarmAndCommitTake, handleCancelTrial, setDockTab]);

  const handleTogglePerformMode = useCallback(() => {
    if (performModeOpen) {
      handleExitPerform();
    } else if (dockOpen && activeDockTab === 'play') {
      handleExitPerform();
    } else {
      handleEnterPerform();
    }
  }, [performModeOpen, dockOpen, activeDockTab, handleExitPerform, handleEnterPerform]);

  const handleCloseModal = useCallback(() => {
    setHelpOpen(false);
    setSettingsOpen(false);
  }, []);

  const handleLoopBarsDelta = useCallback(
    (delta: -1 | 1) => {
      const curIdx = LOOP_BAR_OPTIONS.indexOf(project.loopBars);
      const safeIdx = curIdx >= 0 ? curIdx : 0;
      const nextIdx = Math.max(0, Math.min(LOOP_BAR_OPTIONS.length - 1, safeIdx + delta));
      setLoopBars(LOOP_BAR_OPTIONS[nextIdx]);
    },
    [project.loopBars, setLoopBars],
  );

  const resolvePerformDrumPad = useCallback(
    (frame: Frame, padIndex: number): { sound: string | null; lane?: Lane } => {
      const lanes = frame.lanes ?? [];
      if (padIndex >= 0 && padIndex < lanes.length) {
        return { sound: lanes[padIndex].sound, lane: lanes[padIndex] };
      }
      if (padIndex >= 12) {
        return { sound: null };
      }
      const used = new Set(lanes.map((l) => l.sound.toLowerCase()));
      const remaining = DEFAULT_DRUM_PAD_SOUNDS.filter((s) => !used.has(s.toLowerCase()));
      const remIdx = padIndex - lanes.length;
      return { sound: remIdx >= 0 && remIdx < remaining.length ? remaining[remIdx] : null };
    },
    [],
  );

  const emitPerformHit = useCallback(
    (kind: PerformHitSignal['kind'], index: number, code?: string) => {
      hitNonceRef.current += 1;
      setLastPerformHit({ nonce: hitNonceRef.current, kind, index, code });
    },
    [],
  );

  const handleChangeRecordMode = useCallback((mode: RecordMode) => {
    setRecordMode(mode);
    updatePrefs({ input: { recordMode: mode } });
  }, []);

  const handleToggleCountIn = useCallback(() => {
    setCountIn((prev) => {
      const next = !prev;
      updatePrefs({ input: { countIn: next } });
      return next;
    });
  }, []);

  const handleChangeLatencyMs = useCallback((nextMs: number) => {
    const clamped = Math.max(-200, Math.min(400, Math.round(nextMs)));
    setLatencyMs(clamped);
    setManualCalibration(true);
    updatePrefs({ input: { latencyMs: clamped } });
  }, []);

  const handleResetLatencyMs = useCallback(() => {
    const defaultMs = getDefaultAutoLatencyMs(strudelRuntime.getAudioContextSafe());
    setLatencyMs(defaultMs);
    setManualCalibration(false);
    updatePrefs({ input: { latencyMs: defaultMs } });
  }, []);

  const handleConnectMidi = useCallback(() => {
    strudelRuntime.unlockAudio();
    void midiInputManager.connect();
  }, []);

  const handleClickMidiPill = useCallback(() => {
    if (!midiState.supported || midiState.status === 'connected') {
      setSettingsOpen(true);
      return;
    }
    handleConnectMidi();
  }, [midiState.supported, midiState.status, handleConnectMidi]);

  const handleSelectMidiDevice = useCallback((deviceId: string | null) => {
    midiInputManager.selectDevice(deviceId);
  }, []);

  const handleToggleArm = useCallback(() => {
    if (countInActiveRef.current) {
      cancelCountInTimers();
      return;
    }
    if (armedRef.current) {
      disarmAndCommitTake();
      return;
    }

    takeTouchedCellsRef.current.clear();
    takeNoteCountRef.current = 0;
    clearHeldAndSustainedNotes();

    const activateArm = () => {
      beginTake();
      armedRef.current = true;
      setArmed(true);
    };

    if (!countIn) {
      activateArm();
      if (!strudelRuntime.isPlaying()) {
        void strudelRuntime.playCode(latestCompiledCodeRef.current).then((res) => {
          setEvalError(res.ok ? null : res.error || 'Evaluation error');
        });
      }
      return;
    }

    countInActiveRef.current = true;
    setCountInActive(true);
    const myGen = ++countInGenerationRef.current;

    if (!strudelRuntime.isPlaying()) {
      void strudelRuntime.ensureInitialized().then(() => {
        if (myGen !== countInGenerationRef.current) {
          return;
        }
        if (!isPlaySurfaceActiveRef.current) {
          cancelCountInTimers();
          return;
        }
        const ctx = strudelRuntime.getAudioContextSafe();
        const beatSec = 60 / Math.max(40, Math.min(220, liveProjectRef.current.bpm));
        const baseTime = ctx ? ctx.currentTime + 0.02 : 0;
        for (let b = 0; b < 4; b += 1) {
          strudelRuntime.playClick(b === 0, baseTime + b * beatSec);
        }
        countInTimerRef.current = setTimeout(() => {
          countInTimerRef.current = null;
          if (myGen !== countInGenerationRef.current) {
            return;
          }
          if (!isPlaySurfaceActiveRef.current) {
            cancelCountInTimers();
            return;
          }
          countInActiveRef.current = false;
          setCountInActive(false);
          activateArm();
          void strudelRuntime.playCode(latestCompiledCodeRef.current).then((res) => {
            setEvalError(res.ok ? null : res.error || 'Evaluation error');
          });
        }, Math.round(4 * beatSec * 1000));
      });
      return;
    }

    let ciState = createCountInState(strudelRuntime.getCycleNow());
    countInIntervalRef.current = setInterval(() => {
      if (myGen !== countInGenerationRef.current || !isPlaySurfaceActiveRef.current) {
        cancelCountInTimers();
        return;
      }
      const res = advanceCountInState(ciState, strudelRuntime.getCycleNow());
      ciState = res.state;
      for (const click of res.clicks) {
        strudelRuntime.playClick(click.accent);
      }
      if (res.completed) {
        cancelCountInTimers();
        activateArm();
      }
    }, 25);
  }, [
    countIn,
    cancelCountInTimers,
    clearHeldAndSustainedNotes,
    disarmAndCommitTake,
    beginTake,
    setEvalError,
  ]);

  const handleGlobalUndo = useCallback(() => {
    handleCancelTrial();
    if (countInActiveRef.current) {
      cancelCountInTimers();
    }
    if (armedRef.current) {
      clearHeldAndSustainedNotes();
      armedRef.current = false;
      setArmed(false);
      commitTake();
      takeNoteCountRef.current = 0;
      takeTouchedCellsRef.current.clear();
    }
    undo();
  }, [cancelCountInTimers, clearHeldAndSustainedNotes, commitTake, undo, handleCancelTrial]);

  const handleGlobalRedo = useCallback(() => {
    handleCancelTrial();
    if (countInActiveRef.current) {
      cancelCountInTimers();
    }
    if (armedRef.current) {
      disarmAndCommitTake();
    }
    redo();
  }, [cancelCountInTimers, disarmAndCommitTake, redo, handleCancelTrial]);

  const handleUndoTake = useCallback(() => {
    if (countInActiveRef.current) {
      cancelCountInTimers();
      return;
    }
    if (armedRef.current) {
      const hadNotes = takeNoteCountRef.current > 0;
      cancelCountInTimers();
      clearHeldAndSustainedNotes();
      armedRef.current = false;
      setArmed(false);
      commitTake();
      takeNoteCountRef.current = 0;
      takeTouchedCellsRef.current.clear();
      if (hadNotes) {
        undo();
        return;
      }
    }
    if (takes.length === 0) return;
    undo();
    setTakes((prev) => prev.slice(1));
  }, [cancelCountInTimers, clearHeldAndSustainedNotes, commitTake, takes.length, undo]);

  const finalizeHeldNoteEntry = useCallback(
    (
      held: { frameId: string; laneId?: string; stepIndex: number; noteOnCyclePos: number },
      eventTimeMs: number,
    ) => {
      if (!armedRef.current || !strudelRuntime.isPlaying()) return;
      const timing = strudelRuntime.getTimingContext();
      if (!timing) return;

      const resolvedEventTimeMs =
        Number.isFinite(eventTimeMs) && eventTimeMs > 0 ? eventTimeMs : performance.now();
      const noteOffCyclePos = computeCyclePositionFromEvent(resolvedEventTimeMs, timing, {
        latencyMs: latencyMsRef.current,
        manualCalibration: manualCalibrationRef.current,
      });
      updateLiveProject((latest) => {
        const targetFrame = latest.frames.find((f) => f.id === held.frameId);
        if (!targetFrame) return latest;
        const stepsPerBar = getEffectiveStepsPerBar(targetFrame, latest.grid);
        const stepLength = computeHeldStepLength(
          held.noteOnCyclePos,
          noteOffCyclePos,
          latest.loopBars,
          stepsPerBar,
        );
        if (stepLength <= 1) return latest;
        return applyRecordedNoteLength(latest, {
          frameId: held.frameId,
          laneId: held.laneId,
          stepIndex: held.stepIndex,
          stepLength,
        });
      });
    },
    [updateLiveProject],
  );

  const releaseHeldNote = useCallback(
    (holdKey: string, eventTimeMs = performance.now()) => {
      const held = heldNotesRef.current.get(holdKey);
      if (!held) return;
      heldNotesRef.current.delete(holdKey);

      if (sustainHeldRef.current) {
        sustainedNotesRef.current.set(holdKey, held);
        return;
      }

      finalizeHeldNoteEntry(held, eventTimeMs);
    },
    [finalizeHeldNoteEntry],
  );

  const handlePerformSustainEvent = useCallback(
    (event: SustainEvent) => {
      sustainHeldRef.current = event.held;
      if (!event.held) {
        if (sustainedAudibleVoicesRef.current.size > 0) {
          for (const vids of sustainedAudibleVoicesRef.current.values()) {
            for (const vid of vids) releaseLiveFrameNote(vid);
          }
          sustainedAudibleVoicesRef.current.clear();
        }
        if (sustainedNotesRef.current.size > 0) {
          const entries = Array.from(sustainedNotesRef.current.values());
          sustainedNotesRef.current.clear();
          for (const held of entries) {
            finalizeHeldNoteEntry(held, event.timestamp);
          }
        }
      }
    },
    [finalizeHeldNoteEntry],
  );

  const effectiveSongBlocks = useMemo(
    () =>
      project.songBlocks && project.songBlocks.length > 0
        ? project.songBlocks
        : buildDefaultSongBlocks(project.snapshots),
    [project.songBlocks, project.snapshots],
  );

  const handleRequestTriggerSnapshot = useCallback(
    (snapshotId: string) => {
      if (!runtimeStatus.playing || playMode === 'song' || queuedSnapshotId === snapshotId) {
        setQueuedSnapshotId(null);
        handleTriggerSnapshot(snapshotId);
        return;
      }
      setQueuedSnapshotId(snapshotId);
    },
    [runtimeStatus.playing, playMode, queuedSnapshotId, handleTriggerSnapshot],
  );

  // Bar-quantized Section switching (Loop mode) & Song Block advancement (Song mode)
  const currentBarInt = Math.floor(Math.max(0, cycleNow));
  useEffect(() => {
    if (!runtimeStatus.playing) {
      prevBarRef.current = -1;
      songStartBarRef.current = null;
      return;
    }

    if (playMode === 'song' && songStartBarRef.current === null) {
      songStartBarRef.current = currentBarInt;
      prevBarRef.current = currentBarInt;
      setActiveSongBlockIndex(0);
      setActiveSongBlockBar(0);
      return;
    }

    if (prevBarRef.current === -1) {
      prevBarRef.current = currentBarInt;
      return;
    }

    if (currentBarInt <= prevBarRef.current) return;
    prevBarRef.current = currentBarInt;

    if (playMode === 'loop' && queuedSnapshotId) {
      const nextId = queuedSnapshotId;
      setQueuedSnapshotId(null);
      handleTriggerSnapshot(nextId);
      return;
    }

    if (playMode === 'song' && effectiveSongBlocks.length > 0 && songStartBarRef.current !== null) {
      const elapsed = Math.max(0, currentBarInt - songStartBarRef.current);
      const totalBars = effectiveSongBlocks.reduce((s, b) => s + b.bars, 0);
      if (totalBars <= 0) return;

      if (songBounceActiveRef.current && elapsed >= totalBars) {
        songBounceActiveRef.current = false;
        setSongBounceActive(false);
        void strudelRuntime.stopRecordingAndDownload(`${liveProjectRef.current.name}-song`);
        handleHush();
        pushToast({
          severity: 'info',
          title: 'Song bounce complete',
          message: `Exported ${totalBars}-bar arrangement.`,
        });
        return;
      }

      const pos = elapsed % totalBars;
      let cursor = 0;
      let nextIdx = 0;
      let localBar = 0;
      for (let i = 0; i < effectiveSongBlocks.length; i += 1) {
        const blk = effectiveSongBlocks[i];
        if (pos < cursor + blk.bars) {
          nextIdx = i;
          localBar = pos - cursor;
          break;
        }
        cursor += blk.bars;
      }

      setActiveSongBlockIndex(nextIdx);
      setActiveSongBlockBar(localBar);
      const targetBlock = effectiveSongBlocks[nextIdx];
      if (targetBlock && targetBlock.snapshotId !== liveProjectRef.current.activeSnapshotId) {
        handleTriggerSnapshot(targetBlock.snapshotId);
      }
    }
  }, [
    currentBarInt,
    runtimeStatus.playing,
    playMode,
    queuedSnapshotId,
    effectiveSongBlocks,
    handleTriggerSnapshot,
    handleHush,
    pushToast,
  ]);

  const handleBounceSong = useCallback(async () => {
    if (songBounceActiveRef.current) {
      songBounceActiveRef.current = false;
      setSongBounceActive(false);
      await strudelRuntime.stopRecordingAndDownload(`${liveProjectRef.current.name}-song`);
      handleHush();
      return;
    }

    const blocks = effectiveSongBlocks;
    if (blocks.length === 0) return;
    const totalBars = blocks.reduce((s, b) => s + b.bars, 0);

    try {
      await strudelRuntime.ensureInitialized();
    } catch (err) {
      pushToast({
        severity: 'error',
        title: 'Audio engine failed',
        message: err instanceof Error ? err.message : 'Unable to initialize WebAudio.',
      });
      return;
    }

    setPlayMode('song');
    setActiveSongBlockIndex(0);
    setActiveSongBlockBar(0);
    songStartBarRef.current = null;
    prevBarRef.current = -1;
    handleTriggerSnapshot(blocks[0].snapshotId);
    strudelRuntime.stop();

    const started = strudelRuntime.startRecording();
    if (!started) {
      pushToast({
        severity: 'warn',
        title: 'Recording unavailable',
        message: 'Could not start MediaRecorder for Song Bounce.',
      });
      return;
    }

    songBounceActiveRef.current = true;
    setSongBounceActive(true);
    pushToast({
      severity: 'info',
      title: 'Bouncing full song',
      message: `Recording ${totalBars} bars from the beginning...`,
    });

    const firstSnap = liveProjectRef.current.snapshots.find((s) => s.id === blocks[0].snapshotId);
    const code = firstSnap
      ? compileProject({
          ...liveProjectRef.current,
          bpm: firstSnap.bpm,
          key: firstSnap.key,
          loopBars: firstSnap.loopBars,
          grid: firstSnap.grid,
          ...(firstSnap.swing ? { swing: firstSnap.swing } : {}),
          frames: firstSnap.frames,
        })
      : latestCompiledCodeRef.current;

    const res = await strudelRuntime.playCode(code);
    setEvalError(res.ok ? null : res.error || 'Evaluation error');
  }, [effectiveSongBlocks, handleTriggerSnapshot, handleHush, pushToast, setEvalError]);

  const handleCaptureLastJam = useCallback(() => {
    if (!selectedFrame) return;
    const now = Date.now();
    const hits = jamBufferRef.current.filter(
      (h) => h.frameId === selectedFrame.id && now - h.capturedAt < 25000,
    );
    if (hits.length === 0) return;

    let wroteCount = 0;
    const touched = new Set<string>();
    beginTake();
    updateLiveProject((latest) => {
      let proj = latest;
      for (const hit of hits) {
        const res = applyRecordedNoteOn(
          proj,
          {
            frameId: hit.frameId,
            stepIndex: hit.stepIndex,
            notes: hit.notes,
            velocity: hit.velocity,
            laneId: hit.laneId,
            laneSound: hit.laneSound,
            laneBank: hit.laneBank,
          },
          recordMode,
          touched,
        );
        if (res.wrote) {
          proj = res.project;
          wroteCount += 1;
        }
      }
      return proj;
    });
    commitTake();
    jamBufferRef.current = [];
    setJamBufferCount(0);

    if (wroteCount > 0) {
      const rec = createTakeRecord(selectedFrame.id, wroteCount);
      setTakes((prev) => appendTakeRecord(prev, rec, 5));
      pushToast({
        severity: 'info',
        title: 'Jam captured',
        message: `Saved ${wroteCount} note${wroteCount === 1 ? '' : 's'} into ${selectedFrame.name}.`,
      });
    }
  }, [selectedFrame, beginTake, updateLiveProject, commitTake, recordMode, pushToast]);

  const recordPerformHit = useCallback(
    (
      hit: {
        notes: string[];
        velocity: number;
        laneId?: string;
        laneSound?: string;
        laneBank?: string;
      },
      holdKey?: string,
      eventTimeMs?: number,
    ) => {
      if (!strudelRuntime.isPlaying() || !selectedFrame) return;
      const timing = strudelRuntime.getTimingContext();
      if (!timing) return;

      const resolvedEventTimeMs =
        typeof eventTimeMs === 'number' && Number.isFinite(eventTimeMs) && eventTimeMs > 0
          ? eventTimeMs
          : performance.now();
      const curSnap = liveProjectRef.current;
      const cyclePos = computeCyclePositionFromEvent(resolvedEventTimeMs, timing, {
        latencyMs: latencyMsRef.current,
        manualCalibration: manualCalibrationRef.current,
      });
      const stepsPerBar = getEffectiveStepsPerBar(selectedFrame, curSnap.grid);
      const q = quantizeCycleToStep(cyclePos, curSnap.loopBars, stepsPerBar);

      // Passive rolling Capture Last Jam buffer when NOT armed
      if (!armedRef.current) {
        const now = Date.now();
        const filtered = jamBufferRef.current.filter(
          (h) => h.frameId === selectedFrame.id && now - h.capturedAt < 25000,
        );
        filtered.push({
          frameId: selectedFrame.id,
          stepIndex: q.stepIndex,
          notes: hit.notes,
          velocity: hit.velocity,
          laneId: hit.laneId,
          laneSound: hit.laneSound,
          laneBank: hit.laneBank,
          capturedAt: now,
        });
        jamBufferRef.current = filtered.slice(-64);
        setJamBufferCount(jamBufferRef.current.length);
        return;
      }
      const pendingUntilCycle = computePendingUntilCycle(
        q.roundedAbsStep,
        q.totalSteps,
        curSnap.loopBars,
        timing.schedulerCps,
        getFrameSpeedFactor(selectedFrame),
      );

      const hitTarget = {
        frameId: selectedFrame.id,
        stepIndex: q.stepIndex,
        notes: hit.notes,
        velocity: hit.velocity,
        pendingUntilCycle,
        laneId: hit.laneId,
        laneSound: hit.laneSound,
        laneBank: hit.laneBank,
      };

      const touchedSnapshot = new Set(takeTouchedCellsRef.current);
      const previewRes = applyRecordedNoteOn(
        curSnap,
        hitTarget,
        recordMode,
        takeTouchedCellsRef.current,
      );

      if (previewRes.wrote) {
        takeNoteCountRef.current += 1;
        if (holdKey && !isLaneRole(selectedFrame.role)) {
          const prevSustained = sustainedNotesRef.current.get(holdKey);
          if (prevSustained) {
            sustainedNotesRef.current.delete(holdKey);
            finalizeHeldNoteEntry(prevSustained, resolvedEventTimeMs);
          }
          heldNotesRef.current.set(holdKey, {
            frameId: selectedFrame.id,
            laneId: previewRes.resolvedLaneId,
            stepIndex: q.stepIndex,
            noteOnCyclePos: cyclePos,
          });
        }
        updateLiveProject((latest) => {
          const res = applyRecordedNoteOn(
            latest,
            hitTarget,
            recordMode,
            new Set(touchedSnapshot),
          );
          return res.wrote ? res.project : latest;
        });
      }
    },
    [selectedFrame, recordMode, updateLiveProject, finalizeHeldNoteEntry],
  );

  const handlePerformInstrumentKey = useCallback(
    (mapping: PerformInputMapping, code: string) => {
      if (!selectedFrame) return;

      if (mapping.kind === 'pad') {
        if (selectedFrame.role === 'sampler') {
          const sliceCount = Math.max(1, Math.round(selectedFrame.sampler?.sliceCount ?? 16));
          const bankOffset = sliceCount > 16 ? performSliceBankRef.current * 16 : 0;
          const sliceIdx = bankOffset + mapping.padIndex;
          if (sliceIdx >= sliceCount) return;
          void auditionFrame(selectedFrame, {
            sliceIndex: sliceIdx,
            sliceCount,
            velocity: mapping.velocity,
          });
          setActivePerformCodes((prev) => {
            if (prev.has(code)) return prev;
            const next = new Set(prev);
            next.add(code);
            return next;
          });
          emitPerformHit('pad', mapping.padIndex, code);
          recordPerformHit(
            {
              notes: [String(sliceIdx)],
              velocity: mapping.velocity,
            },
            code,
          );
          return;
        }
        const slot = resolvePerformDrumPad(selectedFrame, mapping.padIndex);
        if (!slot.sound) return;
        void auditionFrame(selectedFrame, {
          sound: slot.sound,
          lane: slot.lane,
          velocity: mapping.velocity,
        });
        setActivePerformCodes((prev) => {
          if (prev.has(code)) return prev;
          const next = new Set(prev);
          next.add(code);
          return next;
        });
        emitPerformHit('pad', mapping.padIndex, code);
        recordPerformHit({
          notes: [slot.sound],
          velocity: mapping.velocity,
          laneId: slot.lane?.id,
          laneSound: slot.sound,
        });
        return;
      }

      if (mapping.kind === 'note') {
        const noteName = midiNoteToStrudelName(mapping.note);
        startAudibleVoice(code, selectedFrame, noteName, mapping.velocity);
        setActivePerformCodes((prev) => {
          if (prev.has(code)) return prev;
          const next = new Set(prev);
          next.add(code);
          return next;
        });
        emitPerformHit('note', mapping.note, code);
        const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
        const recToken =
          selectedFrame.pitchInput === 'degrees'
            ? String(
                midiToNearestScaleDegree(
                  mapping.note,
                  effKey.root,
                  effKey.scale,
                  selectedFrame.octave ?? selectedFrame.params.noteOctave ?? 3,
                ),
              )
            : noteName;
        recordPerformHit({ notes: [recToken], velocity: mapping.velocity }, code);
        return;
      }

      if (mapping.kind === 'degree') {
        const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
        const note = resolveScaleDegreeStrudelNote(
          mapping.degree,
          effKey.root,
          effKey.scale,
          performOctave,
        );
        startAudibleVoice(code, selectedFrame, note, mapping.velocity);
        setActivePerformCodes((prev) => {
          if (prev.has(code)) return prev;
          const next = new Set(prev);
          next.add(code);
          return next;
        });
        emitPerformHit('degree', mapping.degree, code);
        const recToken =
          selectedFrame.pitchInput === 'degrees' ? String(mapping.degree) : note;
        recordPerformHit({ notes: [recToken], velocity: mapping.velocity }, code);
        return;
      }

      if (mapping.kind === 'chord') {
        const effKey =
          selectedFrame.key.mode === 'free'
            ? { root: project.key.root, scale: 'major' }
            : (resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key);
        const notes = resolvePerformChordNotes(
          mapping.chordIndex,
          effKey,
          performOctave,
          mapping.add7th,
          mapping.inversion,
        );
        startAudibleChord(code, selectedFrame, notes, mapping.velocity);
        setActivePerformCodes((prev) => {
          if (prev.has(code)) return prev;
          const next = new Set(prev);
          next.add(code);
          return next;
        });
        emitPerformHit('chord', mapping.chordIndex, code);
        recordPerformHit({ notes, velocity: mapping.velocity }, code);
      }
    },
    [
      selectedFrame,
      project.key,
      performOctave,
      resolvePerformDrumPad,
      emitPerformHit,
      recordPerformHit,
      startAudibleVoice,
      startAudibleChord,
    ],
  );

  const handlePerformInstrumentKeyUp = useCallback(
    (code: string) => {
      releaseAudibleVoices(code);
      setActivePerformCodes((prev) => {
        if (!prev.has(code)) return prev;
        const next = new Set(prev);
        next.delete(code);
        return next;
      });
      releaseHeldNote(code, performance.now());
    },
    [releaseAudibleVoices, releaseHeldNote],
  );

  const handlePerformMidiNoteEvent = useCallback(
    (event: NoteEvent) => {
      if (!selectedFrame) return;

      if (event.padIndex !== undefined) {
        const padIdx = event.padIndex;
        const visualKey = `pad:${padIdx}`;
        const holdKey = `midi:${visualKey}`;

        if (event.kind === 'off') {
          setActivePerformCodes((prev) => {
            if (!prev.has(visualKey)) return prev;
            const next = new Set(prev);
            next.delete(visualKey);
            return next;
          });
          releaseHeldNote(holdKey, event.timestamp);
          return;
        }

        if (selectedFrame.role === 'sampler') {
          const sliceCount = Math.max(1, Math.round(selectedFrame.sampler?.sliceCount ?? 16));
          const bankOffset = sliceCount > 16 ? performSliceBankRef.current * 16 : 0;
          const sliceIdx = bankOffset + padIdx;
          if (sliceIdx >= sliceCount) return;
          void auditionFrame(selectedFrame, {
            sliceIndex: sliceIdx,
            sliceCount,
            velocity: event.velocity,
          });
          setActivePerformCodes((prev) => {
            if (prev.has(visualKey)) return prev;
            const next = new Set(prev);
            next.add(visualKey);
            return next;
          });
          emitPerformHit('pad', padIdx);
          recordPerformHit(
            {
              notes: [String(sliceIdx)],
              velocity: event.velocity,
            },
            holdKey,
            event.timestamp,
          );
          return;
        }

        const slot = resolvePerformDrumPad(selectedFrame, padIdx);
        if (!slot.sound) return;
        void auditionFrame(selectedFrame, {
          sound: slot.sound,
          lane: slot.lane,
          velocity: event.velocity,
        });
        setActivePerformCodes((prev) => {
          if (prev.has(visualKey)) return prev;
          const next = new Set(prev);
          next.add(visualKey);
          return next;
        });
        emitPerformHit('pad', padIdx);
        recordPerformHit(
          {
            notes: [slot.sound],
            velocity: event.velocity,
            laneId: slot.lane?.id,
            laneSound: slot.sound,
          },
          undefined,
          event.timestamp,
        );
        return;
      }

      if (event.note !== undefined) {
        const midi = event.note;
        const visualKey = `note:${midi}`;
        const holdKey = `midi:${visualKey}`;

        if (event.kind === 'off') {
          releaseAudibleVoices(holdKey);
          setActivePerformCodes((prev) => {
            if (!prev.has(visualKey)) return prev;
            const next = new Set(prev);
            next.delete(visualKey);
            return next;
          });
          releaseHeldNote(holdKey, event.timestamp);
          return;
        }

        const noteName = midiNoteToStrudelName(midi);
        startAudibleVoice(holdKey, selectedFrame, noteName, event.velocity);
        setActivePerformCodes((prev) => {
          if (prev.has(visualKey)) return prev;
          const next = new Set(prev);
          next.add(visualKey);
          return next;
        });
        emitPerformHit('note', midi);
        const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
        const recToken =
          selectedFrame.pitchInput === 'degrees'
            ? String(
                midiToNearestScaleDegree(
                  midi,
                  effKey.root,
                  effKey.scale,
                  selectedFrame.octave ?? selectedFrame.params.noteOctave ?? 3,
                ),
              )
            : noteName;
        recordPerformHit({ notes: [recToken], velocity: event.velocity }, holdKey, event.timestamp);
      }
    },
    [
      selectedFrame,
      project.key,
      emitPerformHit,
      recordPerformHit,
      releaseAudibleVoices,
      releaseHeldNote,
      resolvePerformDrumPad,
      startAudibleVoice,
    ],
  );

  const selectedFrameRef = useRef(selectedFrame);
  selectedFrameRef.current = selectedFrame;
  const modalOpenRef = useRef(false);
  modalOpenRef.current = helpOpen || styleLabOpen || settingsOpen;
  const handlePerformMidiNoteEventRef = useRef(handlePerformMidiNoteEvent);
  handlePerformMidiNoteEventRef.current = handlePerformMidiNoteEvent;
  const handlePerformSustainEventRef = useRef(handlePerformSustainEvent);
  handlePerformSustainEventRef.current = handlePerformSustainEvent;

  // Always-on global MIDI routing: play the selected track from anywhere in TinyDAW (audio-first)
  useEffect(() => {
    return midiInputManager.subscribeMessages((msg: ParsedMidiMessage) => {
      if (modalOpenRef.current) return;
      if (msg.kind === 'sustain') {
        handlePerformSustainEventRef.current(msg);
      } else {
        const frame = selectedFrameRef.current;
        if (frame) {
          const noteEvt = mapMidiNoteToNoteEvent(msg, frame.role);
          if (noteEvt) {
            handlePerformMidiNoteEventRef.current(noteEvt);
          }
        }
      }
      if (msg.kind === 'sustain' || msg.kind === 'on') {
        setMidiPulse((prev) => (prev ? prev : true));
        if (midiPulseTimerRef.current !== null) clearTimeout(midiPulseTimerRef.current);
        midiPulseTimerRef.current = setTimeout(() => {
          midiPulseTimerRef.current = null;
          setMidiPulse(false);
        }, 160);
      }
    });
  }, []);

  const handlePerformOctaveShift = useCallback((delta: -1 | 1) => {
    setPerformOctave((prev) => Math.max(1, Math.min(6, prev + delta)));
  }, []);

  const handleAssignPadSound = useCallback(
    (padIndex: number, payload: Extract<StudioDragPayload, { kind: 'explorer-sound' }>) => {
      if (!selectedFrame) return;

      if (payload.sourceType === 'kit') {
        const nextBank = payload.bank || payload.sound;
        updateFrame(selectedFrame.id, (f) => ({
          ...f,
          source: { ...f.source, bank: nextBank },
          params: { ...f.params, bank: nextBank },
        }));
        return;
      }

      if (!isLaneRole(selectedFrame.role)) return;

      updateFrame(selectedFrame.id, (f) => {
        const existingLanes = f.lanes ?? [];
        if (padIndex >= 0 && padIndex < existingLanes.length) {
          const target = existingLanes[padIndex];
          const prevSound = target.sound.toLowerCase();
          const updatedLanes = existingLanes.map((lane, idx) =>
            idx !== padIndex
              ? lane
              : {
                  ...lane,
                  sound: payload.sound,
                  ...(payload.bank !== undefined ? { bank: payload.bank } : {}),
                  cells: lane.cells.map((cell) =>
                    cell.active && cell.notes.length > 0
                      ? {
                          ...cell,
                          notes: cell.notes.map((tok) =>
                            tok.toLowerCase() === prevSound ? payload.sound : tok,
                          ),
                        }
                      : cell,
                  ),
                },
          );
          return { ...f, lanes: updatedLanes };
        }

        const targetCount =
          existingLanes[0]?.cells.length ??
          getTargetCellCount(f, project.loopBars, project.grid);
        const createdLane = makeLane(
          payload.sound,
          Array.from({ length: targetCount }, () => makeEmptyCell()),
          payload.bank !== undefined ? { bank: payload.bank } : undefined,
        );
        return { ...f, lanes: [...existingLanes, createdLane] };
      });

      void auditionFrame(selectedFrame, {
        sound: payload.sound,
        ...(payload.bank !== undefined ? { bank: payload.bank } : {}),
      });
    },
    [selectedFrame, updateFrame, project.loopBars, project.grid],
  );

  const effectivePerformPitchInput = useMemo(() => {
    if (!selectedFrame) return 'none' as const;
    const isPitchedRole =
      selectedFrame.role === 'bass' ||
      selectedFrame.role === 'lead' ||
      selectedFrame.role === 'chords' ||
      selectedFrame.role === 'pad' ||
      selectedFrame.role === 'arp';
    if (!isPitchedRole) return selectedFrame.pitchInput;
    if (performSurfaceOverride !== 'auto') return performSurfaceOverride;
    if (
      selectedFrame.role === 'chords' ||
      selectedFrame.role === 'pad' ||
      selectedFrame.role === 'arp' ||
      selectedFrame.pitchInput === 'chords'
    ) {
      return 'chords' as const;
    }
    return selectedFrame.pitchInput === 'degrees' ? ('degrees' as const) : ('notes' as const);
  }, [selectedFrame, performSurfaceOverride]);

  useShortcuts({
    helpOpen: helpOpen || styleLabOpen || settingsOpen,
    modalOpen: helpOpen || styleLabOpen || settingsOpen,
    performModeOpen: isPlaySurfaceActive,
    trialActive: Boolean(trialState),
    performRole: selectedFrame?.role ?? 'drums',
    performPitchInput: effectivePerformPitchInput,
    performOctave,
    hasSelectedCell: Boolean(selectedFrame && selectedCell),
    snapshotCount: project.snapshots.length,
    onHush: handleHush,
    onUndo: handleGlobalUndo,
    onRedo: handleGlobalRedo,
    onTogglePlay: handleShortcutTogglePlay,
    onClearSelectedCell: () => {
      handleCancelTrial();
      handleClearSelectedCell();
    },
    onTriggerSnapshot: handleTriggerSnapshotByIndex,
    onFocusExplorerSearch: handleFocusExplorerSearch,
    onCloseModal: handleCloseModal,
    onEnterPerform: handleEnterPerform,
    onExitPerform: handleExitPerform,
    onToggleArm: () => {
      handleCancelTrial();
      handleToggleArm();
    },
    onUndoTake: handleUndoTake,
    onToggleTrial: handleToggleTrial,
    onCommitTrial: handleCommitTrial,
    onCancelTrial: handleCancelTrial,
    onTrialNav: handleStepTrial,
    onLoopBarsDec: () => handleLoopBarsDelta(-1),
    onLoopBarsInc: () => handleLoopBarsDelta(1),
    onPerformInstrumentKey: handlePerformInstrumentKey,
    onPerformInstrumentKeyUp: handlePerformInstrumentKeyUp,
    onPerformOctaveShift: handlePerformOctaveShift,
  });

  const handleSelectFrame = useCallback(
    (id: string) => {
      handleCancelTrial();
      setSelectedFrameId(id);
      const nextFrame = project.frames.find((f) => f.id === id);
      setSelectedLaneId(nextFrame?.lanes?.[0]?.id ?? null);
      setSelectedCellId(null);
      setStepInspectorOpen(false);
    },
    [project.frames, setSelectedFrameId, setSelectedLaneId, setSelectedCellId, handleCancelTrial],
  );

  const handleSelectCell = useCallback(
    (cellId: string | null, laneId?: string | null) => {
      const cur = trialStateRef.current;
      if (
        cur &&
        (cur.cellId !== cellId ||
          (laneId !== undefined && cur.laneId !== (laneId ?? undefined)))
      ) {
        handleCancelTrial();
      }
      setSelectedCellId(cellId);
      if (laneId !== undefined) {
        setSelectedLaneId(laneId);
      }
    },
    [setSelectedCellId, setSelectedLaneId, handleCancelTrial],
  );

  const handleSelectFrameCell = useCallback(
    (frameId: string, cellId: string | null, laneId?: string | null) => {
      const frame = liveProjectRef.current.frames.find((f) => f.id === frameId);
      setSelectedFrameId(frameId);
      setSelectedCellId(cellId);
      if (laneId !== undefined) {
        setSelectedLaneId(laneId);
      } else if (frame && isLaneRole(frame.role)) {
        setSelectedLaneId(frame.lanes?.[0]?.id ?? null);
      } else {
        setSelectedLaneId(null);
      }

      if (frame && cellId && !isLaneRole(frame.role) && frame.role !== 'custom') {
        setStepInspectorOpen(true);
      }

      const cur = trialStateRef.current;
      if (
        cur &&
        (cur.frameId !== frameId ||
          cur.cellId !== cellId ||
          (laneId !== undefined && cur.laneId !== (laneId ?? undefined)))
      ) {
        handleCancelTrial();
      }
    },
    [setSelectedFrameId, setSelectedCellId, setSelectedLaneId, handleCancelTrial],
  );

  const handleInspectStep = useCallback(
    (frameId: string, cellId: string, laneId?: string | null) => {
      handleCancelTrial();
      setSelectedFrameId(frameId);
      setSelectedCellId(cellId);
      if (laneId !== undefined) {
        setSelectedLaneId(laneId);
      }
      setStepInspectorOpen(true);
    },
    [handleCancelTrial, setSelectedFrameId, setSelectedCellId, setSelectedLaneId],
  );

  const handleStartTrialAtCell = useCallback(
    (frameId: string, cellId?: string | null, laneId?: string | null) => {
      const frame = liveProjectRef.current.frames.find((f) => f.id === frameId);
      if (!frame || frame.role === 'custom') return;

      setSelectedFrameId(frameId);

      let slot: { cellId: string; laneId?: string } | null = null;
      if (cellId) {
        let targetCell: Cell | undefined;
        let resolvedLaneId: string | undefined;
        if (isLaneRole(frame.role)) {
          const targetLane = laneId
            ? frame.lanes?.find((l) => l.id === laneId)
            : frame.lanes?.find((l) => l.cells.some((c) => c.id === cellId));
          resolvedLaneId = targetLane?.id;
          targetCell = targetLane?.cells.find((c) => c.id === cellId);
        } else {
          targetCell = frame.cells?.find((c) => c.id === cellId);
        }
        if (!targetCell || !isEmptyRestCell(targetCell)) return;
        slot = { cellId, laneId: resolvedLaneId };
      } else {
        const hasSolo = liveProjectRef.current.frames.some((f) => f.solo);
        const ph = computeFramePlayhead(
          frame,
          strudelRuntime.getCycleNow(),
          liveProjectRef.current.loopBars,
          runtimeStatus.playing,
          hasSolo,
        );
        slot = findNextEmptySlot(frame, {
          playheadStep: ph.stepIndex,
          laneId: laneId ?? (isLaneRole(frame.role) ? (selectedLaneId ?? frame.lanes?.[0]?.id ?? null) : null),
          fallbackOtherLanes: true,
        });
      }

      if (!slot) return;

      const next = createTrialState(
        {
          frame,
          projectKey: liveProjectRef.current.key,
          soundIndex,
        },
        { cellId: slot.cellId, laneId: slot.laneId },
      );
      if (!next) return;

      setSelectedCellId(slot.cellId);
      if (slot.laneId) {
        setSelectedLaneId(slot.laneId);
      } else if (isLaneRole(frame.role)) {
        setSelectedLaneId(frame.lanes?.[0]?.id ?? null);
      } else {
        setSelectedLaneId(null);
      }
      lastTrialStepAtRef.current = performance.now();
      setTrialState(next);
      auditionTrial(frame, next);
    },
    [
      setSelectedFrameId,
      setSelectedCellId,
      setSelectedLaneId,
      selectedLaneId,
      runtimeStatus.playing,
      soundIndex,
      auditionTrial,
    ],
  );

  const shouldUseFallbackForRole = useCallback(
    (role: Role): boolean => {
      const defaultPreset = getDefaultPresetForRole(role);
      return Boolean(
        defaultPreset?.requiresSample &&
          (runtimeStatus.sampleStatus === 'offline-synths-only' ||
            !strudelRuntime.isSoundAvailable(defaultPreset.sound, defaultPreset.bank)),
      );
    },
    [runtimeStatus.sampleStatus],
  );

  const handleChangeFrameRoleWithFallback = useCallback(
    (frameId: string, role: Role, mode: 'apply-defaults' | 'keep-sound') => {
      const useFallback = mode === 'apply-defaults' && shouldUseFallbackForRole(role);
      handleChangeFrameRole(frameId, role, mode, useFallback);
    },
    [handleChangeFrameRole, shouldUseFallbackForRole],
  );

  const auditionCreatedFrame = useCallback(
    (created: ReturnType<typeof handleAddFrame>) => {
      if (runtimeStatus.playing || created.role === 'custom') return;

      if (isLaneRole(created.role)) {
        void strudelRuntime.audition(
          {
            s: created.source.sound,
            ...(created.source.bank ? { bank: created.source.bank } : {}),
            gain: created.params.gain,
          },
          0.35,
        );
        return;
      }

      if (created.role === 'sampler' || created.role === 'texture') {
        void auditionFrame(created, {}, 0.5);
        return;
      }

      if (created.role === 'chords' || created.role === 'pad') {
        const firstToken = created.cells?.[0]?.notes[0];
        const expanded = firstToken
          ? expandChordSymbol(firstToken, created.octave).replace(/^\[|\]$/g, '')
          : '';
        const chordNotes = expanded
          .split(',')
          .map((n) => n.trim())
          .filter(Boolean);
        const notesToPlay =
          chordNotes.length > 0
            ? chordNotes
            : [
                `${project.key.root.toLowerCase()}${created.octave}`,
                resolveScaleDegreeStrudelNote(4, project.key.root, project.key.scale, created.octave),
              ];
        void auditionFrame(created, { notes: notesToPlay }, 0.55);
        return;
      }

      const note = `${project.key.root.toLowerCase()}${created.octave}`;
      void auditionFrame(created, { note }, 0.45);
    },
    [runtimeStatus.playing, project.key.root, project.key.scale],
  );

  const handleAddFrameWithAudition = useCallback(
    (role: Role) => {
      const created = handleAddFrame(role, shouldUseFallbackForRole(role));
      auditionCreatedFrame(created);
    },
    [handleAddFrame, shouldUseFallbackForRole, auditionCreatedFrame],
  );

  const handleAddFrameWithExplorerSound = useCallback(
    (payload: Parameters<typeof handleAddFrameWithSound>[0]) => {
      const created = handleAddFrameWithSound(payload, shouldUseFallbackForRole(payload.bestRole));
      auditionCreatedFrame(created);
    },
    [handleAddFrameWithSound, shouldUseFallbackForRole, auditionCreatedFrame],
  );

  if (styleLabOpen) {
    return (
      <StyleLab
        palette={palette}
        onChangePalette={handleChangePalette}
        onResetPalette={handleResetPalette}
        onBackToStudio={handleBackToStudio}
      />
    );
  }

  return (
    <div className="studio-shell">
      <a href="#scene-main" className="skip-link visually-hidden">
        Skip to Tracks
      </a>
      <h1 className="visually-hidden">
        Beatsketch — Beat and Song Sketchbook
      </h1>
      <TopTransportBar
        project={project}
        factoryProjects={factoryProjects}
        runtimeStatus={runtimeStatus}
        cycleNow={cycleNow}
        browserOpen={panels.browserOpen}
        codeOpen={panels.codeOpen}
        performModeOpen={isPlaySurfaceActive}
        metronomeEnabled={metronomeEnabled}
        midiState={midiState}
        midiPulse={midiPulse}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleGlobalUndo}
        onRedo={handleGlobalRedo}
        onTogglePlay={() => void handleTogglePlay()}
        onHush={handleHush}
        onBpmChange={setBpm}
        onProjectKeyChange={setProjectKey}
        onLoopBarsChange={setLoopBars}
        onGridChange={setGrid}
        onMasterGainChange={setMasterGain}
        onLoadProject={handleLoadFactoryProject}
        onTriggerSnapshot={handleRequestTriggerSnapshot}
        onCaptureSnapshot={handleCaptureSnapshot}
        onBounceSong={() => void handleBounceSong()}
        songBouncing={songBounceActive}
        onExportProject={handleExportProject}
        onImportProject={handleImportProject}
        onOpenImportStrudelUrl={() => setStrudelUrlModalOpen(true)}
        onCopyStrudelUrl={() => {
          const code = project.customCodeOverride ?? effectiveCompiledCode;
          const url = encodeStrudelUrl(code);
          void navigator.clipboard
            ?.writeText(url)
            .then(() => {
              pushToast({
                severity: 'info',
                title: 'Copied strudel.cc link',
                message: 'Shareable URL copied to clipboard.',
              });
            })
            .catch(() => {
              pushToast({
                severity: 'warn',
                title: 'Clipboard unavailable',
                message: 'Copy the pattern from the Code drawer instead.',
              });
            });
        }}
        onToggleBrowser={toggleBrowser}
        onToggleCode={toggleCode}
        onTogglePerformMode={handleTogglePerformMode}
        onToggleMetronome={() => setMetronomeEnabled((v) => !v)}
        onClickMidiPill={handleClickMidiPill}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onNotify={pushToast}
      />

      <KnobHoverContext.Provider value={setHoveredKnob}>
      <div
        className={`workspace-main ${isCompactViewport ? 'is-compact' : ''} ${resizingPanel ? 'is-resizing' : ''} ${performModeOpen ? 'is-perform-open' : ''}`}
      >
        {!performModeOpen && isCompactViewport && (panels.browserOpen || panels.codeOpen) && (
          <div className="drawer-backdrop" onClick={closeOverlayDrawers} aria-hidden="true" />
        )}

        <div className="perform-collapse-pane" aria-hidden={performModeOpen}>
          <SoundBrowser
            open={panels.browserOpen}
            width={panels.browserWidth}
            isOverlay={isCompactViewport}
            selectedFrame={selectedFrame}
            projectKey={project.key}
            soundIndex={soundIndex}
            loadedPackCount={runtimeStatus.loadedPackCount}
            totalPackCount={runtimeStatus.totalPackCount}
            favorites={favorites}
            focusSearchNonce={focusExplorerSearchNonce}
            onToggleOpen={toggleBrowser}
            onToggleFavorite={handleToggleFavorite}
            onApplyExplorerSound={handleApplyExplorerSound}
            onApplyPreset={(presetId, useFallback) => {
              if (!selectedFrame) return;
              handleApplyPreset(selectedFrame.id, presetId, useFallback);
            }}
            onApplyProgression={handleApplyProgression}
            onStampToken={(token, variant) => {
              handleCancelTrial();
              handleStampOrReplace(token, variant);
            }}
          />
        </div>

        {!performModeOpen && !isCompactViewport && panels.browserOpen && (
          <div
            className={`resize-handle-x ${resizingPanel === 'browser' ? 'is-dragging' : ''}`}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize Explorer"
            aria-valuemin={PANEL_LIMITS.browser.min}
            aria-valuemax={PANEL_LIMITS.browser.max}
            aria-valuenow={panels.browserWidth ?? PANEL_LIMITS.browser.default}
            onPointerDown={startResizeBrowser}
          />
        )}

        <main id="scene-main" className="center-stage" tabIndex={-1} aria-hidden={performModeOpen}>
          <SongStrip
            snapshots={project.snapshots}
            activeSnapshotId={project.activeSnapshotId}
            queuedSnapshotId={queuedSnapshotId}
            playMode={playMode}
            songBlocks={effectiveSongBlocks}
            activeSongBlockIndex={activeSongBlockIndex}
            activeSongBlockBar={activeSongBlockBar}
            isPlaying={runtimeStatus.playing}
            bpm={project.bpm}
            swing={project.swing ?? 0}
            songBouncing={songBounceActive}
            onChangePlayMode={(mode) => {
              setPlayMode(mode);
              setQueuedSnapshotId(null);
              songStartBarRef.current = null;
            }}
            onTriggerSnapshot={handleRequestTriggerSnapshot}
            onCaptureSnapshot={handleCaptureSnapshot}
            onUpdateSnapshot={handleUpdateSnapshot}
            onRenameSnapshot={handleRenameSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
            onCreateRecipeSnapshot={handleCreateRecipeSnapshot}
            onChangeSongBlocks={setSongBlocks}
            onBounceSong={() => void handleBounceSong()}
            onSwingChange={setSwing}
          />
          <SceneRack
            frames={project.frames}
            selectedFrameId={selectedFrame?.id || ''}
            selectedLaneId={selectedLaneId}
            selectedCellId={selectedCellId}
            cycleNow={cycleNow}
            isPlaying={runtimeStatus.playing}
            sampleStatus={runtimeStatus.sampleStatus}
            soundIndex={soundIndex}
            projectKey={project.key}
            loopBars={project.loopBars}
            grid={project.grid}
            midiConnected={midiState.status === 'connected'}
            trialState={trialState}
            stepInspectorSlot={
              stepInspectorOpen && selectedFrame && selectedCell && selectedCellIndex >= 0 ? (
                <StepInspectorPopover
                  frame={selectedFrame}
                  selectedLane={selectedLane}
                  selectedCell={selectedCell}
                  selectedCellIndex={selectedCellIndex}
                  projectKey={project.key}
                  onClose={() => setStepInspectorOpen(false)}
                  onUpdateCell={handleUpdateSelectedCell}
                  onDeleteCell={() => {
                    handleDeleteSelectedCell();
                    setStepInspectorOpen(false);
                  }}
                />
              ) : null
            }
            onSelectFrame={handleSelectFrame}
            onSelectCell={handleSelectCell}
            onSelectFrameCell={handleSelectFrameCell}
            onInspectStep={handleInspectStep}
            onStepTrial={handleStepTrial}
            onCommitTrial={handleCommitTrial}
            onCancelTrial={handleCancelTrial}
            onStartTrial={handleStartTrialAtCell}
            onToggleCellActive={handleToggleCellActive}
            onSetCellActive={handleSetCellActive}
            onBeginPaintGesture={beginGesture}
            onEndPaintGesture={endGesture}
            onUpdateFrame={updateFrame}
            onAddFrame={handleAddFrameWithAudition}
            onAddFrameWithSound={handleAddFrameWithExplorerSound}
            onApplyPreset={handleApplyPreset}
            onChangeFrameRole={handleChangeFrameRoleWithFallback}
            onDuplicateFrame={handleDuplicateFrame}
            onDeleteFrame={handleDeleteFrame}
            onFollowChords={(frameId) => {
              const target = project.frames.find((f) => f.id === frameId);
              const source = project.frames.find(
                (f) => f.id !== frameId && (f.role === 'chords' || f.role === 'pad'),
              );
              if (!target || !source) return;
              const nextCells = generateBassFromChords(target, source, project.key);
              updateFrame(frameId, (f) => ({ ...f, cells: nextCells }));
              pushToast({
                severity: 'info',
                title: `Locked ${target.name} to ${source.name}`,
                message: 'Generated rhythmic root pattern from chords.',
              });
            }}
            onAddLane={addLane}
            onDeleteLane={deleteLane}
            onUpdateLane={updateLane}
          />

          <StudioDock
            project={project}
            selectedFrame={selectedFrame}
            activeTab={activeDockTab}
            open={dockOpen}
            height={panels.rackHeight ?? PANEL_LIMITS.rack.default}
            isResizing={resizingPanel === 'rack'}
            midiConnected={midiState.status === 'connected'}
            onSelectTab={(tab) => {
              if (tab === 'play') handleEnterPerform();
              else setDockTab(tab);
            }}
            onToggleOpen={toggleDock}
            onStartResize={startResizeRack}
            onSelectFrame={handleSelectFrame}
            onExpandStage={handleExpandFocusStage}
            stepEditButton={
              selectedFrame && selectedCell && selectedCellIndex >= 0 ? (
                <button
                  type="button"
                  className={`mini-btn ${stepInspectorOpen ? 'accent' : ''}`}
                  aria-pressed={stepInspectorOpen}
                  onClick={() => setStepInspectorOpen((v) => !v)}
                  title="Toggle Step Inspector for the selected step"
                >
                  <span>Step #{selectedCellIndex + 1}</span>
                </button>
              ) : null
            }
            soundContent={
              <DeviceChainRack
                frame={selectedFrame}
                open
                embedded
                height={panels.rackHeight ?? PANEL_LIMITS.rack.default}
                projectKey={project.key}
                grid={project.grid}
                loopBars={project.loopBars}
                onToggleOpen={toggleRack}
                onUpdateFrame={handleUpdateSelectedFrame}
                onChangeFrameRole={handleChangeFrameRoleWithFallback}
              />
            }
            playContent={
              selectedFrame ? (
                <PerformModeView
                  docked
                  surfaceOverride={performSurfaceOverride}
                  onChangeSurfaceOverride={setPerformSurfaceOverride}
                  project={project}
                  frame={selectedFrame}
                  selectedLane={selectedLane}
                  selectedCellId={selectedCellId}
                  cycleNow={cycleNow}
                  isPlaying={runtimeStatus.playing}
                  octave={performOctave}
                  activeCodes={activePerformCodes}
                  lastHit={lastPerformHit}
                  armed={armed}
                  countInActive={countInActive}
                  recordMode={recordMode}
                  countIn={countIn}
                  trialActive={Boolean(trialState)}
                  trialCellId={trialState?.cellId ?? null}
                  trialState={trialState}
                  takes={takes}
                  jamBufferCount={jamBufferCount}
                  onCaptureJam={handleCaptureLastJam}
                  midiDeviceName={midiState.status === 'connected' ? midiState.activeDeviceName : null}
                  sliceBank={performSliceBank}
                  onSliceBankChange={setPerformSliceBank}
                  onExit={handleExitPerform}
                  onExpandStage={handleExpandFocusStage}
                  onOctaveChange={setPerformOctave}
                  onSelectFrame={handleSelectFrame}
                  onSelectLane={(laneId) => {
                    if (trialStateRef.current && trialStateRef.current.laneId !== laneId) {
                      handleCancelTrial();
                    }
                    setSelectedLaneId(laneId);
                  }}
                  onSelectCell={handleSelectCell}
                  onUpdateFrame={updateFrame}
                  onAssignPadSound={handleAssignPadSound}
                  onToggleArm={() => {
                    handleCancelTrial();
                    handleToggleArm();
                  }}
                  onChangeRecordMode={handleChangeRecordMode}
                  onToggleCountIn={handleToggleCountIn}
                  onUndoTake={handleUndoTake}
                  onToggleTrial={handleToggleTrial}
                  onStepTrial={handleStepTrial}
                  onCommitTrial={handleCommitTrial}
                  onCancelTrial={handleCancelTrial}
                  onReleasePointerVoice={(hitKey) => releaseAudibleVoices(`ptr:${hitKey}`)}
                  onTriggerPad={(padIndex, velocity, lane, sound) => {
                    if (selectedFrame.role === 'sampler') {
                      const sliceCount = Math.max(1, Math.round(selectedFrame.sampler?.sliceCount ?? 16));
                      const bankOffset = sliceCount > 16 ? performSliceBank * 16 : 0;
                      const sliceIdx = bankOffset + padIndex;
                      if (sliceIdx >= sliceCount) return;
                      void auditionFrame(selectedFrame, { sliceIndex: sliceIdx, sliceCount, velocity });
                      recordPerformHit({ notes: [String(sliceIdx)], velocity });
                      return;
                    }
                    const slot = sound ? { sound, lane } : resolvePerformDrumPad(selectedFrame, padIndex);
                    if (!slot.sound) return;
                    void auditionFrame(selectedFrame, { sound: slot.sound, lane: slot.lane, velocity });
                    recordPerformHit({
                      notes: [slot.sound],
                      velocity,
                      laneId: slot.lane?.id,
                      laneSound: slot.sound,
                    });
                  }}
                  onTriggerNote={(midi, velocity, hitKey) => {
                    const note = midiNoteToStrudelName(midi);
                    const key = `ptr:${hitKey ?? `note:${midi}`}`;
                    startAudibleVoice(key, selectedFrame, note, velocity);
                    const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
                    const recToken =
                      selectedFrame.pitchInput === 'degrees'
                        ? String(
                            midiToNearestScaleDegree(
                              midi,
                              effKey.root,
                              effKey.scale,
                              selectedFrame.octave ?? selectedFrame.params.noteOctave ?? 3,
                            ),
                          )
                        : note;
                    recordPerformHit({ notes: [recToken], velocity }, key);
                  }}
                  onTriggerDegree={(degree, velocity, hitKey) => {
                    const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
                    const note = resolveScaleDegreeStrudelNote(
                      degree,
                      effKey.root,
                      effKey.scale,
                      performOctave,
                    );
                    const key = `ptr:${hitKey ?? `degree:${degree}`}`;
                    startAudibleVoice(key, selectedFrame, note, velocity);
                    const recToken = selectedFrame.pitchInput === 'degrees' ? String(degree) : note;
                    recordPerformHit({ notes: [recToken], velocity }, key);
                  }}
                  onTriggerChord={(chordIndex, add7th, inversion, velocity, hitKey) => {
                    const effKey =
                      selectedFrame.key.mode === 'free'
                        ? { root: project.key.root, scale: 'major' }
                        : (resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key);
                    const notes = resolvePerformChordNotes(
                      chordIndex,
                      effKey,
                      performOctave,
                      add7th,
                      inversion,
                    );
                    const key = `ptr:${hitKey ?? `chord:${chordIndex}`}`;
                    startAudibleChord(key, selectedFrame, notes, velocity);
                    recordPerformHit({ notes, velocity }, key);
                  }}
                  onTriggerTexture={(velocity, cutoffOverride) => {
                    const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
                    const note =
                      selectedFrame.pitchInput === 'notes'
                        ? `${effKey.root.toLowerCase()}${performOctave}`
                        : undefined;
                    void auditionFrame(
                      {
                        ...selectedFrame,
                        params:
                          cutoffOverride !== undefined
                            ? { ...selectedFrame.params, lpf: cutoffOverride }
                            : selectedFrame.params,
                      },
                      { note, velocity },
                    );
                    recordPerformHit({
                      notes: [note ?? (selectedFrame.source.sound || selectedFrame.params.sound || 'sine')],
                      velocity,
                    });
                  }}
                />
              ) : (
                <div className="sound-designer-empty">Select a track to play live</div>
              )
            }
          />
        </main>

        {!performModeOpen && !isCompactViewport && panels.codeOpen && (
          <div
            className={`resize-handle-x ${resizingPanel === 'code' ? 'is-dragging' : ''}`}
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize Code Panel"
            aria-valuemin={PANEL_LIMITS.code.min}
            aria-valuemax={PANEL_LIMITS.code.max}
            aria-valuenow={panels.codeWidth ?? PANEL_LIMITS.code.default}
            onPointerDown={startResizeCode}
          />
        )}

        <div className="perform-collapse-pane" aria-hidden={performModeOpen}>
          <CodeInspectorDrawer
            open={panels.codeOpen}
            width={panels.codeWidth}
            isOverlay={isCompactViewport}
            compiledCode={effectiveCompiledCode}
            customCodeOverride={project.customCodeOverride}
            evalError={evalError || runtimeStatus.lastError}
            highlightedHint={
              hoveredKnob ? { ...hoveredKnob, frameName: selectedFrame?.name } : null
            }
            onToggleOpen={toggleCode}
            onToggleOverride={handleToggleOverride}
            onChangeCustomCode={handleChangeCustomCode}
            onEvalCustomNow={handleEvalCustomNow}
            onOpenImportStrudelUrl={() => setStrudelUrlModalOpen(true)}
          />
        </div>

        {performModeOpen && selectedFrame && (
          <PerformModeView
            project={project}
            frame={selectedFrame}
            selectedLane={selectedLane}
            selectedCellId={selectedCellId}
            cycleNow={cycleNow}
            isPlaying={runtimeStatus.playing}
            octave={performOctave}
            activeCodes={activePerformCodes}
            lastHit={lastPerformHit}
            armed={armed}
            countInActive={countInActive}
            recordMode={recordMode}
            countIn={countIn}
            trialActive={Boolean(trialState)}
            trialCellId={trialState?.cellId ?? null}
            trialState={trialState}
            takes={takes}
            jamBufferCount={jamBufferCount}
            onCaptureJam={handleCaptureLastJam}
            midiDeviceName={midiState.status === 'connected' ? midiState.activeDeviceName : null}
            sliceBank={performSliceBank}
            onSliceBankChange={setPerformSliceBank}
            onExit={handleExitFocusStage}
            surfaceOverride={performSurfaceOverride}
            onChangeSurfaceOverride={setPerformSurfaceOverride}
            onOctaveChange={setPerformOctave}
            onSelectFrame={handleSelectFrame}
            onSelectLane={(laneId) => {
              if (trialStateRef.current && trialStateRef.current.laneId !== laneId) {
                handleCancelTrial();
              }
              setSelectedLaneId(laneId);
            }}
            onSelectCell={handleSelectCell}
            onUpdateFrame={updateFrame}
            onAssignPadSound={handleAssignPadSound}
            onToggleArm={() => {
              handleCancelTrial();
              handleToggleArm();
            }}
            onChangeRecordMode={handleChangeRecordMode}
            onToggleCountIn={handleToggleCountIn}
            onUndoTake={handleUndoTake}
            onToggleTrial={handleToggleTrial}
            onStepTrial={handleStepTrial}
            onCommitTrial={handleCommitTrial}
            onCancelTrial={handleCancelTrial}
            onReleasePointerVoice={(hitKey) => releaseAudibleVoices(`ptr:${hitKey}`)}
            onTriggerPad={(padIndex, velocity, lane, sound) => {
              if (selectedFrame.role === 'sampler') {
                const sliceCount = Math.max(1, Math.round(selectedFrame.sampler?.sliceCount ?? 16));
                const bankOffset = sliceCount > 16 ? performSliceBank * 16 : 0;
                const sliceIdx = bankOffset + padIndex;
                if (sliceIdx >= sliceCount) return;
                void auditionFrame(selectedFrame, { sliceIndex: sliceIdx, sliceCount, velocity });
                recordPerformHit({
                  notes: [String(sliceIdx)],
                  velocity,
                });
                return;
              }
              const slot = sound ? { sound, lane } : resolvePerformDrumPad(selectedFrame, padIndex);
              if (!slot.sound) return;
              void auditionFrame(selectedFrame, { sound: slot.sound, lane: slot.lane, velocity });
              recordPerformHit({
                notes: [slot.sound],
                velocity,
                laneId: slot.lane?.id,
                laneSound: slot.sound,
              });
            }}
            onTriggerNote={(midi, velocity, hitKey) => {
              const note = midiNoteToStrudelName(midi);
              const key = `ptr:${hitKey ?? `note:${midi}`}`;
              startAudibleVoice(key, selectedFrame, note, velocity);
              const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
              const recToken =
                selectedFrame.pitchInput === 'degrees'
                  ? String(
                      midiToNearestScaleDegree(
                        midi,
                        effKey.root,
                        effKey.scale,
                        selectedFrame.octave ?? selectedFrame.params.noteOctave ?? 3,
                      ),
                    )
                  : note;
              recordPerformHit({ notes: [recToken], velocity }, key);
            }}
            onTriggerDegree={(degree, velocity, hitKey) => {
              const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
              const note = resolveScaleDegreeStrudelNote(
                degree,
                effKey.root,
                effKey.scale,
                performOctave,
              );
              const key = `ptr:${hitKey ?? `degree:${degree}`}`;
              startAudibleVoice(key, selectedFrame, note, velocity);
              const recToken =
                selectedFrame.pitchInput === 'degrees' ? String(degree) : note;
              recordPerformHit({ notes: [recToken], velocity }, key);
            }}
            onTriggerChord={(chordIndex, add7th, inversion, velocity, hitKey) => {
              const effKey =
                selectedFrame.key.mode === 'free'
                  ? { root: project.key.root, scale: 'major' }
                  : (resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key);
              const notes = resolvePerformChordNotes(
                chordIndex,
                effKey,
                performOctave,
                add7th,
                inversion,
              );
              const key = `ptr:${hitKey ?? `chord:${chordIndex}`}`;
              startAudibleChord(key, selectedFrame, notes, velocity);
              recordPerformHit({ notes, velocity }, key);
            }}
            onTriggerTexture={(velocity, cutoffOverride) => {
              const effKey = resolveEffectiveKey(selectedFrame.key, project.key) ?? project.key;
              const note =
                selectedFrame.pitchInput === 'notes'
                  ? `${effKey.root.toLowerCase()}${performOctave}`
                  : undefined;
              void auditionFrame(
                {
                  ...selectedFrame,
                  params:
                    cutoffOverride !== undefined
                      ? { ...selectedFrame.params, lpf: cutoffOverride }
                      : selectedFrame.params,
                },
                { note, velocity },
              );
              recordPerformHit({
                notes: [note ?? (selectedFrame.source.sound || selectedFrame.params.sound || 'sine')],
                velocity,
              });
            }}
          />
        )}
      </div>
      </KnobHoverContext.Provider>

      <HelpModal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        onOpenStyleLab={handleOpenStyleLab}
      />

      <SettingsDialog
        open={settingsOpen}
        latencyMs={latencyMs}
        recordMode={recordMode}
        countIn={countIn}
        midiState={midiState}
        customSampleUrls={customSampleUrls}
        customPackStatuses={customPackStatuses}
        onClose={() => setSettingsOpen(false)}
        onChangeLatencyMs={handleChangeLatencyMs}
        onResetLatencyMs={handleResetLatencyMs}
        onChangeRecordMode={handleChangeRecordMode}
        onToggleCountIn={handleToggleCountIn}
        onConnectMidi={handleConnectMidi}
        onSelectMidiDevice={handleSelectMidiDevice}
        onAddCustomSampleUrl={handleAddCustomSampleUrl}
        onRemoveCustomSampleUrl={handleRemoveCustomSampleUrl}
        onReloadCustomSampleUrl={handleReloadCustomSampleUrl}
      />

      <StrudelUrlModal
        open={strudelUrlModalOpen}
        onClose={() => setStrudelUrlModalOpen(false)}
        onAddCustomTrack={(code) => {
          const created = handleAddFrame('custom');
          updateFrame(created.id, (f) => ({
            ...f,
            name: 'Strudel Import',
            customCode: code,
          }));
          pushToast({
            severity: 'info',
            title: 'Imported Strudel pattern',
            message: 'Added as a new Custom track.',
          });
        }}
        onLoadOverride={(code) => {
          handleToggleOverride(true);
          handleChangeCustomCode(code);
          if (!panels.codeOpen) toggleCode();
          pushToast({
            severity: 'info',
            title: 'Loaded in Live Code Override',
            message: 'Edit or press Eval (Ctrl+Enter) in the Code drawer.',
          });
        }}
      />

      <ToastRegion
        toasts={toasts}
        onDismiss={dismissToast}
        onPauseChange={setToastsPaused}
      />
    </div>
  );
};

export default App;
