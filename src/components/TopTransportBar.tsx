import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Cable,
  ChevronDown,
  Circle,
  Clock,
  Code2,
  HelpCircle,
  Link2,
  MoreHorizontal,
  PanelLeft,
  Play,
  Redo2,
  Save,
  Settings,
  Share2,
  Square,
  Undo2,
  Upload,
  VolumeX,
} from 'lucide-react';
import { GRID_RESOLUTIONS, LOOP_BAR_OPTIONS } from '../engine/frameHelpers';
import {
  BLANK_PROJECT_ID,
  GENRE_SANDBOX_PROJECT_IDS,
} from '../data/genreSandboxes';
import { INTRO_SANDBOX_IDS, INTRO_SANDBOX_META } from '../data/introSandboxes';
import { SCALE_ROOTS, SCALE_TYPES } from '../engine/musicTheory';
import { strudelRuntime, type RuntimeStatus } from '../engine/strudelRuntime';
import type { ToastInput } from '../hooks/useToasts';
import type { MidiConnectionState } from '../input/midiInput';
import type { GridResolution, LoopBars, StudioProject } from '../types/studio';
import { lerpCssColor } from '../utils/colorInterp';
import { BrandLogo } from './ui/BrandLogo';

export type AppMode = 'make' | 'jam' | 'song';

interface TopTransportBarProps {
  project: StudioProject;
  factoryProjects: StudioProject[];
  runtimeStatus: RuntimeStatus;
  cycleNow: number;
  appMode: AppMode;
  onChangeAppMode: (mode: AppMode) => void;
  browserOpen: boolean;
  codeOpen: boolean;
  performModeOpen?: boolean;
  metronomeEnabled: boolean;
  midiState?: MidiConnectionState;
  midiPulse?: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onTogglePlay: () => void;
  onHush: () => void;
  onBpmChange: (bpm: number) => void;
  onProjectKeyChange: (root: string, scale: string) => void;
  onLoopBarsChange: (loopBars: LoopBars) => void;
  onGridChange: (grid: GridResolution) => void;
  onMasterGainChange: (gain: number) => void;
  onLoadProject: (projId: string) => void;
  onTriggerSnapshot?: (snapshotId: string) => void;
  onCaptureSnapshot?: () => void;
  onBounceSong?: () => void;
  songBouncing?: boolean;
  onExportProject: () => void;
  onImportProject: (file: File) => void;
  onOpenImportStrudelUrl?: () => void;
  onCopyStrudelUrl?: () => void;
  onToggleBrowser: () => void;
  onToggleCode: () => void;
  onTogglePerformMode?: () => void;
  onToggleMetronome: () => void;
  onClickMidiPill?: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onNotify?: (toast: ToastInput) => void;
}

const APP_MODES: ReadonlyArray<{ id: AppMode; label: string; title: string }> = [
  { id: 'make', label: 'Make', title: 'Build beats and patterns track by track' },
  { id: 'jam', label: 'Jam', title: 'Play live with pads, keys, or MIDI (P)' },
  { id: 'song', label: 'Song', title: 'Arrange saved sections into a full song' },
];

export const TopTransportBar: React.FC<TopTransportBarProps> = ({
  project,
  factoryProjects,
  runtimeStatus,
  appMode,
  onChangeAppMode,
  browserOpen,
  codeOpen,
  metronomeEnabled,
  midiState,
  midiPulse = false,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onTogglePlay,
  onHush,
  onBpmChange,
  onProjectKeyChange,
  onLoopBarsChange,
  onGridChange,
  onMasterGainChange,
  onLoadProject,
  onBounceSong,
  songBouncing = false,
  onExportProject,
  onImportProject,
  onOpenImportStrudelUrl,
  onCopyStrudelUrl,
  onToggleBrowser,
  onToggleCode,
  onToggleMetronome,
  onClickMidiPill,
  onOpenSettings,
  onOpenHelp,
  onNotify,
}) => {
  const [vizMode, setVizMode] = useState<'spectrum' | 'wave'>('spectrum');
  const [showVisualizer, setShowVisualizer] = useState(true);
  const [recording, setRecording] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const [guidesMenuOpen, setGuidesMenuOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const tapTimesRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const toolsMenuRef = useRef<HTMLDivElement>(null);
  const guidesMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!exportMenuOpen && !toolsMenuOpen && !guidesMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
      if (toolsMenuOpen && toolsMenuRef.current && !toolsMenuRef.current.contains(target)) {
        setToolsMenuOpen(false);
      }
      if (guidesMenuOpen && guidesMenuRef.current && !guidesMenuRef.current.contains(target)) {
        setGuidesMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setExportMenuOpen(false);
        setToolsMenuOpen(false);
        setGuidesMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [exportMenuOpen, toolsMenuOpen, guidesMenuOpen]);

  const cpm = (project.bpm / 4).toFixed(2).replace(/\.00$/, '');

  // Real-time AnalyserNode Spectrum / Oscilloscope Canvas (only shown while playing)
  useEffect(() => {
    if (!runtimeStatus.playing || !showVisualizer) return;
    let raf = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const bars = 24;
    let vizIdleLine = '';
    let vizPeak = '';
    let vizWave = '';
    let barColors: string[] = [];

    const refreshVizPalette = () => {
      const styles = getComputedStyle(document.documentElement);
      vizIdleLine = styles.getPropertyValue('--viz-idle-line').trim();
      const vizBarLow = styles.getPropertyValue('--viz-bar-low').trim();
      const vizBarHigh = styles.getPropertyValue('--viz-bar-high').trim();
      vizPeak = styles.getPropertyValue('--viz-peak').trim();
      vizWave = styles.getPropertyValue('--viz-wave').trim();
      barColors = Array.from({ length: bars }, (_, i) =>
        lerpCssColor(vizBarLow, vizBarHigh, bars > 1 ? i / (bars - 1) : 0),
      );
    };
    refreshVizPalette();

    let freqBuf: Uint8Array<ArrayBuffer> | null = null;
    let timeBuf: Uint8Array<ArrayBuffer> | null = null;

    let frame = 0;
    const draw = () => {
      frame += 1;
      if (frame % 2 !== 0 && !reducedMotion) {
        raf = requestAnimationFrame(draw);
        return;
      }
      if (frame % 120 === 0) {
        refreshVizPalette();
      }
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);

      const analyser = strudelRuntime.getAnalyser();
      if (!analyser || reducedMotion) {
        ctx2d.strokeStyle = reducedMotion ? (barColors[bars - 1] || vizWave) : vizIdleLine;
        ctx2d.lineWidth = reducedMotion ? 2 : 1;
        ctx2d.beginPath();
        ctx2d.moveTo(0, h / 2);
        ctx2d.lineTo(w, h / 2);
        ctx2d.stroke();
        if (!reducedMotion) {
          raf = requestAnimationFrame(draw);
        }
        return;
      }

      if (vizMode === 'spectrum') {
        if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount) {
          freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteFrequencyData(freqBuf);
        const step = Math.floor((freqBuf.length * 0.55) / bars);
        const barW = w / bars;

        for (let i = 0; i < bars; i++) {
          const val = freqBuf[i * step] / 255;
          const bh = Math.max(2, val * (h - 4));
          ctx2d.fillStyle = val > 0.8 ? vizPeak : (barColors[i] || vizWave);
          ctx2d.fillRect(i * barW + 1, h - bh, Math.max(2, barW - 2), bh);
        }
      } else {
        if (!timeBuf || timeBuf.length !== analyser.fftSize) {
          timeBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        analyser.getByteTimeDomainData(timeBuf);
        ctx2d.strokeStyle = vizWave;
        ctx2d.lineWidth = 1.6;
        ctx2d.beginPath();
        const slice = w / timeBuf.length;
        for (let i = 0; i < timeBuf.length; i += 2) {
          const v = timeBuf[i] / 128.0;
          const y = (v * h) / 2;
          if (i === 0) ctx2d.moveTo(0, y);
          else ctx2d.lineTo(i * slice, y);
        }
        ctx2d.stroke();
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [vizMode, runtimeStatus.playing, showVisualizer]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimesRef.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimesRef.current = recent.slice(-5);

    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) {
        sum += recent[i] - recent[i - 1];
      }
      const avgMs = sum / (recent.length - 1);
      const bpm = Math.round(60000 / avgMs);
      onBpmChange(Math.max(40, Math.min(220, bpm)));
    }
  };

  const handleRecordToggle = async () => {
    if (!recording) {
      try {
        await strudelRuntime.ensureInitialized();
      } catch (err) {
        onNotify?.({
          severity: 'error',
          title: 'Audio engine failed',
          message: err instanceof Error ? err.message : 'Unable to initialize WebAudio.',
        });
        return;
      }
      const started = strudelRuntime.startRecording();
      if (started) {
        setRecording(true);
      } else {
        onNotify?.({
          severity: 'warn',
          title: 'Recording unavailable',
          message: 'Audio recording unavailable — start playback or check browser MediaRecorder support.',
        });
      }
    } else {
      const ok = await strudelRuntime.stopRecordingAndDownload(project.name);
      setRecording(false);
      if (!ok) {
        onNotify?.({
          severity: 'warn',
          title: 'Recording empty',
          message: 'No audio was captured — play audio before stopping REC.',
        });
      }
    }
  };

  const statusBadge = (() => {
    if (runtimeStatus.lastError) return { text: 'AUDIO ERR', cls: 'err', title: runtimeStatus.lastError };
    if (runtimeStatus.sampleStatus === 'loading') return { text: 'LOADING...', cls: 'warn', title: 'Loading drum kits and samples' };
    if (runtimeStatus.sampleStatus === 'offline-synths-only') return { text: 'SYNTH ONLY', cls: 'warn', title: 'Offline sample library — built-in synths ready' };
    if (runtimeStatus.initialized) return { text: 'READY', cls: 'ok', title: 'Audio engine ready' };
    return { text: 'STANDBY', cls: 'idle', title: 'Click Play or press a key to start audio' };
  })();

  const midiConnected = midiState?.status === 'connected';
  const midiLabel = midiConnected
    ? (midiState?.activeDeviceName?.split(' ').slice(0, 2).join(' ') || 'MIDI Connected')
    : midiState?.status === 'connecting'
      ? 'MIDI Connecting…'
      : 'Connect MIDI';

  const showStatusPill =
    Boolean(runtimeStatus.lastError) ||
    runtimeStatus.sampleStatus === 'loading' ||
    runtimeStatus.sampleStatus === 'offline-synths-only';

  const genreProjects = factoryProjects.filter((fp) =>
    GENRE_SANDBOX_PROJECT_IDS.has(fp.id),
  );
  const blankProject = factoryProjects.find((fp) => fp.id === BLANK_PROJECT_ID);
  const exampleProjects = factoryProjects.filter(
    (fp) =>
      !GENRE_SANDBOX_PROJECT_IDS.has(fp.id) &&
      !INTRO_SANDBOX_IDS.has(fp.id) &&
      fp.id !== BLANK_PROJECT_ID &&
      fp.id !== 'proj_init' &&
      fp.id !== 'proj_start_here',
  );
  const isGuideActive = INTRO_SANDBOX_IDS.has(project.id);
  const isUnlistedProject =
    !genreProjects.some((fp) => fp.id === project.id) &&
    !exampleProjects.some((fp) => fp.id === project.id) &&
    blankProject?.id !== project.id;
  const toolsActive = metronomeEnabled || midiConnected || midiPulse;

  return (
    <header className="transport-bar transport-bar-slim">
      <div className="transport-row transport-row-single">
        {/* Left: Library toggle, Brand, Mode Switcher (Make · Jam · Song), Project picker */}
        <div className="transport-group brand-group">
          <button
            type="button"
            className={`icon-btn ${appMode === 'make' && browserOpen ? 'active' : ''}`}
            onClick={onToggleBrowser}
            title="Toggle Library"
            aria-label="Toggle Library"
          >
            <PanelLeft size={15} />
          </button>
          <div className="brand-mark" title={statusBadge.title}>
            <BrandLogo size={24} />
            <span className="brand-name">Beatsketch</span>
            <span className={`brand-dot ${statusBadge.cls}`} aria-hidden="true" />
          </div>

          <div className="mode-switcher" role="tablist" aria-label="Workspace Mode">
            {APP_MODES.map((m) => {
              const isActive = appMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`mode-switch-btn ${isActive ? 'is-active' : ''}`}
                  onClick={() => onChangeAppMode(m.id)}
                  title={m.title}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          <select
            id="transport-project-select"
            name="transport-project-select"
            className="studio-select project-select"
            value={project.id}
            onChange={(e) => onLoadProject(e.target.value)}
            aria-label="Choose project"
            title="Switch genre sandbox, full example, or blank canvas"
          >
            {isUnlistedProject && (
              <option value={project.id} hidden>
                {project.name}
              </option>
            )}
            {genreProjects.length > 0 && (
              <optgroup label="Genre Sandboxes">
                {genreProjects.map((fp) => (
                  <option key={fp.id} value={fp.id}>
                    {fp.name}
                  </option>
                ))}
              </optgroup>
            )}
            {exampleProjects.length > 0 && (
              <optgroup label="Full Examples">
                {exampleProjects.map((fp) => (
                  <option key={fp.id} value={fp.id}>
                    {fp.name}
                  </option>
                ))}
              </optgroup>
            )}
            {blankProject && (
              <optgroup label="Scratch">
                <option value={blankProject.id}>{blankProject.name}</option>
              </optgroup>
            )}
          </select>
          {showStatusPill && (
            <span className={`status-pill ${statusBadge.cls}`} title={statusBadge.title}>
              <AlertTriangle size={10} strokeWidth={2.2} aria-hidden="true" />
              <span>{statusBadge.text}</span>
            </span>
          )}
        </div>

        {/* Center: Play, Stop All, Tempo, Key, Loop, Grid, Undo/Redo */}
        <div className="transport-group play-group">
          <button
            type="button"
            className={`transport-play-btn ${runtimeStatus.playing ? 'playing' : ''}`}
            onClick={onTogglePlay}
            title="Play / Stop (Space)"
          >
            {runtimeStatus.playing ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
            <span>{runtimeStatus.playing ? 'STOP' : 'PLAY'}</span>
          </button>

          <button
            type="button"
            className="icon-btn panic-btn"
            onClick={onHush}
            title="Stop All Sound (Esc)"
            aria-label="Stop All Sound"
          >
            <VolumeX size={13} />
          </button>

          <div className="lcd-control" title={`Tempo (${cpm} CPM cycles/min)`}>
            <input
              id="transport-bpm-input"
              name="transport-bpm-input"
              type="number"
              className="lcd-input"
              min={40}
              max={220}
              value={project.bpm}
              onChange={(e) => onBpmChange(Math.max(40, Math.min(220, Number(e.target.value) || 120)))}
              aria-label="Tempo BPM"
            />
            <span className="lcd-label">BPM</span>
          </div>

          <div className="scale-lock-group" title="Project key for tracks set to Follow">
            <select
              id="transport-key-root"
              name="transport-key-root"
              className="studio-select key-root-select"
              value={project.key.root}
              onChange={(e) => onProjectKeyChange(e.target.value, project.key.scale)}
              aria-label="Project Root Note"
            >
              {SCALE_ROOTS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
            <select
              id="transport-key-scale"
              name="transport-key-scale"
              className="studio-select key-scale-select"
              value={project.key.scale}
              onChange={(e) => onProjectKeyChange(project.key.root, e.target.value)}
              aria-label="Project Scale Type"
            >
              {SCALE_TYPES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          <label className="transport-field" htmlFor="transport-loop-bars" title="Loop Length in Bars">
            <span className="transport-field-label">Loop</span>
            <select
              id="transport-loop-bars"
              name="transport-loop-bars"
              className="studio-select compact-select"
              value={project.loopBars}
              onChange={(e) => onLoopBarsChange(Number(e.target.value) as LoopBars)}
              aria-label="Loop Bars"
            >
              {LOOP_BAR_OPTIONS.map((bars) => (
                <option key={bars} value={bars}>{bars}B</option>
              ))}
            </select>
          </label>

          <label className="transport-field" htmlFor="transport-grid-res" title="Step Grid Resolution">
            <span className="transport-field-label">Grid</span>
            <select
              id="transport-grid-res"
              name="transport-grid-res"
              className="studio-select compact-select"
              value={project.grid}
              onChange={(e) => onGridChange(e.target.value as GridResolution)}
              aria-label="Grid Resolution"
            >
              {GRID_RESOLUTIONS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="icon-btn"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={13} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onRedo}
            disabled={!canRedo}
            aria-label="Redo"
            title="Redo (Ctrl+Shift+Z)"
          >
            <Redo2 size={13} />
          </button>
        </div>

        {/* Right: optional playing meter, Export, Code, ⋯ tools (incl. Volume & Tap), Settings, Help */}
        <div className="transport-group right-group">
          {runtimeStatus.playing && showVisualizer && (
            <canvas
              ref={canvasRef}
              width={56}
              height={20}
              className="viz-canvas"
              role="img"
              aria-label={`Audio ${vizMode === 'spectrum' ? 'spectrum' : 'oscilloscope'} visualizer — click to switch`}
              onClick={() => setVizMode((m) => (m === 'spectrum' ? 'wave' : 'spectrum'))}
              title="Click to toggle Spectrum / Oscilloscope"
            />
          )}

          <div className="export-menu-wrap" ref={exportMenuRef}>
            {recording ? (
              <button
                type="button"
                className="rec-btn recording"
                onClick={handleRecordToggle}
                title="Stop audio capture & download .webm"
              >
                <Circle size={10} fill="currentColor" className="rec-dot-pulse" />
                <span>STOP</span>
              </button>
            ) : (
              <button
                type="button"
                className={`mini-btn export-menu-btn ${exportMenuOpen ? 'active' : ''}`}
                aria-haspopup="menu"
                aria-expanded={exportMenuOpen}
                aria-label="Share and export"
                onClick={() => {
                  setToolsMenuOpen(false);
                  setGuidesMenuOpen(false);
                  setExportMenuOpen((prev) => !prev);
                }}
                title="Share strudel.cc link, save project, or export audio"
              >
                <Share2 size={12} />
                <span>Share</span>
                <ChevronDown size={11} aria-hidden="true" />
              </button>
            )}

            {exportMenuOpen && !recording && (
              <div className="export-popover" role="menu" aria-label="Share and Export Menu">
                <div className="share-popover-heading" role="presentation">
                  strudel.cc
                </div>
                {onCopyStrudelUrl && (
                  <button
                    type="button"
                    role="menuitem"
                    className="export-popover-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onCopyStrudelUrl();
                    }}
                  >
                    <Code2 size={12} aria-hidden="true" />
                    <span>Copy strudel.cc Link</span>
                  </button>
                )}
                {onOpenImportStrudelUrl && (
                  <button
                    type="button"
                    role="menuitem"
                    className="export-popover-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onOpenImportStrudelUrl();
                    }}
                  >
                    <Link2 size={12} aria-hidden="true" />
                    <span>Import strudel.cc URL…</span>
                  </button>
                )}

                <div className="share-popover-heading" role="presentation">
                  Project &amp; Audio
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="export-popover-item"
                  onClick={() => {
                    setExportMenuOpen(false);
                    onExportProject();
                  }}
                >
                  <Save size={12} aria-hidden="true" />
                  <span>Save Project (.json)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="export-popover-item"
                  onClick={() => {
                    setExportMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <Upload size={12} aria-hidden="true" />
                  <span>Open Project (.json)</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="export-popover-item"
                  onClick={() => {
                    setExportMenuOpen(false);
                    void handleRecordToggle();
                  }}
                >
                  <Circle size={12} aria-hidden="true" />
                  <span>Bounce Live Audio (.webm)</span>
                </button>
                {onBounceSong && (
                  <button
                    type="button"
                    role="menuitem"
                    className="export-popover-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      onBounceSong();
                    }}
                  >
                    <Play size={12} aria-hidden="true" />
                    <span>{songBouncing ? 'Stop Song Bounce' : 'Bounce Full Song'}</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <input
            id="transport-import-file"
            name="transport-import-file"
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            hidden
            aria-label="Open project JSON file"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportProject(f);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            className={`mini-btn code-toggle ${appMode === 'make' && codeOpen ? 'accent' : ''}`}
            onClick={onToggleCode}
            title="Toggle Code Panel"
          >
            <Code2 size={12} />
            <span>Code</span>
          </button>

          <div className="tools-menu-wrap" ref={toolsMenuRef}>
            <button
              type="button"
              className={`icon-btn tools-menu-btn ${toolsMenuOpen ? 'active' : ''} ${toolsActive ? 'has-indicator' : ''}`}
              aria-haspopup="menu"
              aria-expanded={toolsMenuOpen}
              aria-label="Audio tools and meter"
              title="Volume, tap tempo, click metronome, MIDI & audio meter"
              onClick={() => {
                setExportMenuOpen(false);
                setGuidesMenuOpen(false);
                setToolsMenuOpen((prev) => !prev);
              }}
            >
              <MoreHorizontal size={15} />
              {toolsActive && (
                <span
                  className={`tools-menu-dot ${midiPulse ? 'is-pulse' : ''}`}
                  aria-hidden="true"
                />
              )}
            </button>

            {toolsMenuOpen && (
              <div className="export-popover tools-popover" role="menu" aria-label="Audio tools and meter">
                <div className="tools-popover-vol" title="Master Output Volume">
                  <label htmlFor="tools-master-gain" className="tools-popover-vol-label">
                    <Activity size={12} aria-hidden="true" />
                    <span>Volume</span>
                    <span className="tools-popover-vol-val">{Math.round(project.masterGain * 100)}%</span>
                  </label>
                  <input
                    id="tools-master-gain"
                    name="tools-master-gain"
                    type="range"
                    min={0}
                    max={1.2}
                    step={0.05}
                    value={project.masterGain}
                    onChange={(e) => onMasterGainChange(Number(e.target.value))}
                    aria-label="Master Volume"
                  />
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="export-popover-item"
                  onClick={handleTapTempo}
                >
                  <Clock size={12} aria-hidden="true" />
                  <span>Tap Tempo ({project.bpm} BPM)</span>
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={metronomeEnabled}
                  className={`export-popover-item ${metronomeEnabled ? 'is-checked' : ''}`}
                  onClick={onToggleMetronome}
                >
                  <Clock size={12} aria-hidden="true" />
                  <span>Click Metronome: {metronomeEnabled ? 'On' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="export-popover-item"
                  onClick={() => {
                    setToolsMenuOpen(false);
                    (onClickMidiPill ?? onOpenSettings)();
                  }}
                >
                  <Cable size={12} aria-hidden="true" />
                  <span>{midiLabel}</span>
                </button>
                <button
                  type="button"
                  role="menuitemcheckbox"
                  aria-checked={showVisualizer}
                  className={`export-popover-item ${showVisualizer ? 'is-checked' : ''}`}
                  onClick={() => setShowVisualizer((prev) => !prev)}
                >
                  <Activity size={12} aria-hidden="true" />
                  <span>Audio Meter: {showVisualizer ? 'On' : 'Off'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="export-popover-item"
                  onClick={() => setVizMode((m) => (m === 'spectrum' ? 'wave' : 'spectrum'))}
                >
                  <Activity size={12} aria-hidden="true" />
                  <span>Meter Mode: {vizMode === 'spectrum' ? 'Spectrum' : 'Waveform'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="guides-menu-wrap" ref={guidesMenuRef}>
            <button
              type="button"
              className={`mini-btn guides-menu-btn ${guidesMenuOpen || isGuideActive ? 'accent' : ''}`}
              aria-haspopup="menu"
              aria-expanded={guidesMenuOpen}
              aria-label="Guided walkthroughs"
              title="Interactive build-your-own-song walkthroughs"
              onClick={() => {
                setExportMenuOpen(false);
                setToolsMenuOpen(false);
                setGuidesMenuOpen((prev) => !prev);
              }}
            >
              <BookOpen size={12} aria-hidden="true" />
              <span>Guides</span>
              <ChevronDown size={11} aria-hidden="true" />
            </button>

            {guidesMenuOpen && (
              <div
                className="export-popover guides-popover"
                role="menu"
                aria-label="Guided Walkthroughs"
              >
                <div className="share-popover-heading" role="presentation">
                  Build Your Own Song
                </div>
                {INTRO_SANDBOX_META.map((meta) => {
                  const isActive = project.id === meta.id;
                  return (
                    <button
                      key={meta.id}
                      type="button"
                      role="menuitem"
                      className={`export-popover-item guides-popover-item ${isActive ? 'is-checked' : ''}`}
                      onClick={() => {
                        setGuidesMenuOpen(false);
                        onLoadProject(meta.id);
                      }}
                    >
                      <span className="guides-step-badge">{meta.stepNumber}</span>
                      <span className="guides-item-title">{meta.shortTitle}</span>
                      <span className="guides-time-pill">{meta.minutes}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="button"
            className="icon-btn settings-btn"
            onClick={onOpenSettings}
            title="Settings"
            aria-label="Settings"
          >
            <Settings size={14} />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onOpenHelp}
            title="Help & Quick Start"
            aria-label="Help"
          >
            <HelpCircle size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};
