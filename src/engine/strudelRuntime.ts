import {
  evaluate,
  getAudioContext,
  getSuperdoughAudioController,
  hush,
  initAudio,
  initStrudel,
  registerChainEffect,
  registerSound,
  samples,
  setMaxPolyphony,
  setSuperdoughAudioController,
  soundMap,
  superdough,
  type StrudelHap,
  type StrudelRepl,
} from '@strudel/web';
import type { EvalResult } from '../types/studio';
import { playMetronomeClick } from './metronome';

export const BUILT_IN_SYNTH_SOUNDS = [
  'sine',
  'triangle',
  'sawtooth',
  'square',
  'supersaw',
  'pulse',
  'goabd',
  'white',
  'pink',
  'brown',
  'crackle',
  'sbd',
  'bytebeat',
  'zzfx',
  'z_sine',
  'z_sawtooth',
  'z_triangle',
  'z_square',
  'z_tan',
  'z_noise',
] as const;

const BUILT_IN_SYNTH_SET = new Set<string>(BUILT_IN_SYNTH_SOUNDS);

const DOUGH_SAMPLES_BASE = 'https://raw.githubusercontent.com/felixroos/dough-samples/main';
export const SAMPLE_MANIFEST_URLS = [
  `${DOUGH_SAMPLES_BASE}/tidal-drum-machines.json`,
  `${DOUGH_SAMPLES_BASE}/Dirt-Samples.json`,
  `${DOUGH_SAMPLES_BASE}/piano.json`,
  `${DOUGH_SAMPLES_BASE}/EmuSP12.json`,
] as const;

export type CustomPackStatus = 'loading' | 'ready' | 'error';

/**
 * Validates and normalizes a user-supplied custom sample pack manifest URL.
 * Allows valid `https://...` URLs or `github:<owner>/<repo>(/<path>)?` shorthands.
 */
export function normalizeSamplePackUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^github:[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_./-]+)?$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/** Returns true if `sound` is a built-in WebAudio synth/noise source requiring no external sample fetch. */
export function isBuiltInSynthSound(sound: string): boolean {
  return BUILT_IN_SYNTH_SET.has(sound.trim().toLowerCase());
}

/** Returns a safe snapshot of the live Strudel soundMap without throwing if uninitialized. */
export function getLiveSoundMapSnapshot(): Record<string, unknown> {
  try {
    const map = soundMap?.get?.();
    return map && typeof map === 'object' ? map : {};
  } catch {
    return {};
  }
}

export type SampleLoadStatus = 'idle' | 'loading' | 'ready' | 'offline-synths-only';

export interface RuntimeStatus {
  initialized: boolean;
  playing: boolean;
  sampleStatus: SampleLoadStatus;
  lastError: string | null;
  loadedPackCount: number;
  totalPackCount: number;
  soundMapVersion: number;
}

export interface TimingContextSnapshot {
  ctxCurrentTime: number;
  perfNow: number;
  outputTimestamp: { contextTime: number; performanceTime: number } | null;
  outputLatency: number;
  baseLatency: number;
  schedulerNow: number;
  schedulerCps: number;
  schedulerLatency: number;
  clockDuration: number;
}

class StrudelRuntimeService {
  private repl: StrudelRepl | null = null;
  private audioCtx: AudioContext | null = null;
  private initPromise: Promise<StrudelRepl> | null = null;
  private preloadPromise: Promise<void> | null = null;
  private playing = false;
  private sampleStatus: SampleLoadStatus = 'idle';
  private lastError: string | null = null;
  private loadedPackCount = 0;
  private readonly totalPackCount = SAMPLE_MANIFEST_URLS.length;
  private soundMapVersion = 0;
  private customPackStatuses = new Map<string, CustomPackStatus>();

  // Audio Tap (Analyser + MediaRecorder)
  private analyser: AnalyserNode | null = null;
  private recDest: MediaStreamAudioDestinationNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private tapInstalled = false;
  private masterTrimNode: GainNode | null = null;
  private masterGain = 0.9;
  private liveGateRegistered = false;
  private nativeDriveRegistered = false;
  private nativeDriveCurves = new Map<string, Float32Array<ArrayBuffer>>();
  private liveVoices = new Map<
    string,
    {
      gainNode: GainNode;
      ctx: AudioContext;
      releaseSec: number;
      stopSources?: (when: number) => void;
    }
  >();
  private pendingLiveVoices = new Set<string>();

  // Synchronous Liveplay Sample & Procedural Noise Caches (0-await MIDI trigger path)
  private rawSampleBytes = new Map<string, Promise<ArrayBuffer | null>>();
  private decodedSamples = new Map<string, { ctx: AudioContext; buffer: AudioBuffer }>();
  private decodingSamples = new Map<string, Promise<AudioBuffer | null>>();
  private noiseBuffers = new Map<string, { ctx: AudioContext; buffer: AudioBuffer }>();
  private waveshaperCurves = new Map<number, Float32Array<ArrayBuffer>>();
  private audioLockedListeners = new Set<() => void>();

  // Throttled live evaluation (50ms leading + trailing) + deduplication
  private pendingCode: string | null = null;
  private throttleTimer: ReturnType<typeof setTimeout> | null = null;
  private lastEvalAt = 0;
  private lastEvaluatedCode: string | null = null;

  private listeners = new Set<(status: RuntimeStatus) => void>();

  public subscribe(fn: (status: RuntimeStatus) => void): () => void {
    this.listeners.add(fn);
    fn(this.getStatus());
    return () => {
      this.listeners.delete(fn);
    };
  }

  public getStatus(): RuntimeStatus {
    return {
      initialized: Boolean(this.repl),
      playing: this.playing,
      sampleStatus: this.sampleStatus,
      lastError: this.lastError,
      loadedPackCount: this.loadedPackCount,
      totalPackCount: this.totalPackCount,
      soundMapVersion: this.soundMapVersion,
    };
  }

  /**
   * Idempotently preloads the 4 dough-samples JSON manifests into Strudel's `soundMap`
   * without requiring an `AudioContext`. Shared with `initStrudel` prebake so manifests
   * are only fetched once.
   */
  public preloadSampleManifests(): Promise<void> {
    if (this.preloadPromise) {
      return this.preloadPromise;
    }

    if (this.sampleStatus === 'idle') {
      this.sampleStatus = 'loading';
      this.emit();
    }

    let anySucceeded = false;
    this.preloadPromise = Promise.allSettled(
      SAMPLE_MANIFEST_URLS.map((url) =>
        samples(url)
          .then(() => {
            anySucceeded = true;
            this.loadedPackCount += 1;
            this.soundMapVersion += 1;
            this.emit();
          })
          .catch(() => {
            this.emit();
          }),
      ),
    ).then(() => {
      this.sampleStatus = anySucceeded ? 'ready' : 'offline-synths-only';
      this.emit();
    });

    return this.preloadPromise;
  }

  public getCustomPackStatuses(): Record<string, CustomPackStatus> {
    const out: Record<string, CustomPackStatus> = {};
    this.customPackStatuses.forEach((status, url) => {
      out[url] = status;
    });
    return out;
  }

  public async loadCustomSamplePack(
    rawUrl: string,
  ): Promise<{ ok: boolean; url?: string; error?: string }> {
    const url = normalizeSamplePackUrl(rawUrl);
    if (!url) {
      return {
        ok: false,
        error: 'Enter a valid https:// JSON manifest URL or github:user/repo path.',
      };
    }

    const wasReady = this.customPackStatuses.get(url) === 'ready';
    this.customPackStatuses.set(url, 'loading');
    this.emit();

    try {
      await samples(url);
      this.customPackStatuses.set(url, 'ready');
      if (!wasReady) {
        this.loadedPackCount += 1;
      }
      this.soundMapVersion += 1;
      this.sampleStatus = 'ready';
      this.emit();
      return { ok: true, url };
    } catch (err) {
      this.customPackStatuses.set(url, 'error');
      this.emit();
      return {
        ok: false,
        url,
        error: err instanceof Error ? err.message : 'Failed to load sample pack manifest.',
      };
    }
  }

  private emit(): void {
    const snap = this.getStatus();
    this.listeners.forEach((fn) => fn(snap));
  }

  public subscribeAudioLocked(fn: () => void): () => void {
    this.audioLockedListeners.add(fn);
    return () => {
      this.audioLockedListeners.delete(fn);
    };
  }

  private emitAudioLocked(): void {
    this.audioLockedListeners.forEach((fn) => fn());
  }

  private installMasterTap(ctx: AudioContext): void {
    let ctrl = getSuperdoughAudioController();
    // Guard against stale module singleton controller after Vite HMR or context recreation
    if (ctrl && ctrl.audioContext && ctrl.audioContext !== ctx) {
      setSuperdoughAudioController(null);
      this.tapInstalled = false;
      this.masterTrimNode = null;
      this.analyser = null;
      this.recDest = null;
      ctrl = getSuperdoughAudioController();
    }
    if (this.tapInstalled) return;
    const destGain = ctrl?.output?.destinationGain;
    if (!destGain) return;

    this.tapInstalled = true;

    try {
      ctx.destination.channelCount = Math.min(2, ctx.destination.maxChannelCount || 2);
    } catch {
      // Ignore if host audio device locks channelCount
    }

    // Insert studio master headroom trim + brickwall limiter between Superdough and DAC
    try {
      destGain.disconnect();
    } catch {
      // Ignore if already disconnected
    }

    const masterTrim = ctx.createGain();
    masterTrim.gain.value = 0.58 * this.masterGain; // ~ -4.7 dB summing headroom * master gain
    this.masterTrimNode = masterTrim;

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -3;
    limiter.knee.value = 8;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.12;

    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.8;

    const recDest = ctx.createMediaStreamDestination();

    destGain.connect(masterTrim);
    masterTrim.connect(limiter);
    limiter.connect(ctx.destination);
    limiter.connect(analyser);
    limiter.connect(recDest);

    this.analyser = analyser;
    this.recDest = recDest;
  }

  private registerLiveGateEffect(): void {
    if (this.liveGateRegistered) return;
    if (typeof registerChainEffect !== 'function') return;
    this.liveGateRegistered = true;
    try {
      registerChainEffect('liveGate', ({ audioContext, value, start }) => {
        const voiceId = value?.liveGate;
        if (typeof voiceId !== 'string' || !voiceId) return null;
        const g = audioContext.createGain();
        const at = Math.max(audioContext.currentTime, Number.isFinite(start) ? start : audioContext.currentTime);
        g.gain.setValueAtTime(1, at);
        const rawRel = value?.release;
        const releaseSec =
          typeof rawRel === 'number' && Number.isFinite(rawRel)
            ? Math.max(0.02, Math.min(4, rawRel))
            : 0.15;
        this.liveVoices.set(voiceId, { gainNode: g, ctx: audioContext, releaseSec });
        return g;
      });
    } catch {
      this.liveGateRegistered = false;
    }
  }

  private registerNativeDriveEffect(): void {
    if (this.nativeDriveRegistered) return;
    if (typeof registerChainEffect !== 'function') return;
    this.nativeDriveRegistered = true;
    try {
      registerChainEffect('_nativeDrive', ({ audioContext, value }) => {
        const cfg = value?._nativeDrive as
          | { shape?: number; distort?: number }
          | undefined;
        if (!cfg || typeof audioContext.createWaveShaper !== 'function') return null;
        const shape =
          typeof cfg.shape === 'number' && Number.isFinite(cfg.shape) ? cfg.shape : 0;
        const distort =
          typeof cfg.distort === 'number' && Number.isFinite(cfg.distort) ? cfg.distort : 0;
        if (shape <= 0.001 && distort <= 0.001) return null;
        const shaper = audioContext.createWaveShaper();
        shaper.curve = this.getNativeDriveCurve(shape, distort);
        shaper.oversample = 'none';
        return shaper;
      });
    } catch {
      this.nativeDriveRegistered = false;
    }
  }

  /**
   * Registers a 100% native WebAudio OscillatorNode implementation of `supersaw`,
   * replacing Superdough's JS AudioWorklet `supersaw-oscillator` (which allocates per-sample
   * closures in the real-time audio render thread and causes WASAPI underruns on multi-track songs).
   */
  private registerNativeSupersaw(): void {
    if (typeof registerSound !== 'function') return;
    try {
      registerSound(
        'supersaw',
        (begin, value, onended) => {
          const ac = this.getAudioContextSafe();
          if (!ac || typeof ac.createOscillator !== 'function') return null;

          const rawFreq =
            typeof value.freq === 'number' && Number.isFinite(value.freq) && value.freq > 0
              ? value.freq
              : this.midiToFreq(this.parseNoteToMidi(value.note ?? 36) ?? 36);
          const octShift =
            typeof value.octave === 'number' && Number.isFinite(value.octave) ? value.octave : 0;
          const frequency = Math.max(16, Math.min(18000, rawFreq * Math.pow(2, octShift)));

          const rawUnison =
            typeof value.unison === 'number' && Number.isFinite(value.unison) ? value.unison : 5;
          const voices = Math.max(1, Math.min(7, Math.round(rawUnison)));
          const rawDetune =
            typeof value.detune === 'number' && Number.isFinite(value.detune)
              ? value.detune
              : typeof value.n === 'number' && Number.isFinite(value.n)
                ? value.n
                : 0.18;
          const freqSpreadSemitones = Math.max(0, Math.min(2, rawDetune));
          const rawSpread =
            typeof value.spread === 'number' && Number.isFinite(value.spread) ? value.spread : 0.6;
          const panSpread = voices > 1 ? Math.max(0, Math.min(1, rawSpread)) : 0;

          const attack =
            typeof value.attack === 'number' && Number.isFinite(value.attack)
              ? Math.max(0.001, value.attack)
              : 0.001;
          const decay =
            typeof value.decay === 'number' && Number.isFinite(value.decay)
              ? Math.max(0.001, value.decay)
              : 0.05;
          const sustain =
            typeof value.sustain === 'number' && Number.isFinite(value.sustain)
              ? Math.max(0, Math.min(1, value.sustain))
              : 0.6;
          const release =
            typeof value.release === 'number' && Number.isFinite(value.release)
              ? Math.max(0.005, value.release)
              : 0.01;
          const duration =
            typeof value.duration === 'number' && Number.isFinite(value.duration)
              ? Math.max(0.005, value.duration)
              : 0.25;

          const startAt = Math.max(ac.currentTime, Number.isFinite(begin) ? begin : ac.currentTime);
          const holdEnd = startAt + duration;
          const end = holdEnd + release + 0.01;
          const peak = 0.3 / Math.sqrt(voices);
          const sustainGain = peak * sustain;

          const envGain = ac.createGain();
          envGain.gain.setValueAtTime(0, startAt);
          if (attack >= duration) {
            const reached = peak * (duration / attack);
            envGain.gain.linearRampToValueAtTime(reached, holdEnd);
          } else if (attack + decay >= duration) {
            envGain.gain.linearRampToValueAtTime(peak, startAt + attack);
            const tDec = (duration - attack) / decay;
            const reached = peak + (sustainGain - peak) * tDec;
            envGain.gain.linearRampToValueAtTime(reached, holdEnd);
          } else {
            envGain.gain.linearRampToValueAtTime(peak, startAt + attack);
            envGain.gain.linearRampToValueAtTime(sustainGain, startAt + attack + decay);
            envGain.gain.setValueAtTime(sustainGain, holdEnd);
          }
          envGain.gain.linearRampToValueAtTime(0, holdEnd + release);

          let panL: StereoPannerNode | null = null;
          let panR: StereoPannerNode | null = null;
          if (panSpread > 0.01 && typeof ac.createStereoPanner === 'function') {
            panL = ac.createStereoPanner();
            panL.pan.setValueAtTime(-panSpread, startAt);
            panL.connect(envGain);
            panR = ac.createStereoPanner();
            panR.pan.setValueAtTime(panSpread, startAt);
            panR.connect(envGain);
          }

          const oscs: OscillatorNode[] = [];
          const cleanupNodes: AudioNode[] = [envGain];
          if (panL) cleanupNodes.push(panL);
          if (panR) cleanupNodes.push(panR);

          let fmOsc: OscillatorNode | null = null;
          const fmi =
            typeof value.fmi === 'number' && Number.isFinite(value.fmi) ? value.fmi : 0;
          let fmGain: GainNode | null = null;
          if (fmi > 0.005) {
            const fmh =
              typeof value.fmh === 'number' && Number.isFinite(value.fmh) && value.fmh > 0
                ? value.fmh
                : 2;
            fmOsc = ac.createOscillator();
            fmOsc.type = 'sine';
            fmOsc.frequency.setValueAtTime(frequency * fmh, startAt);
            fmGain = ac.createGain();
            fmGain.gain.setValueAtTime(frequency * fmi, startAt);
            fmOsc.connect(fmGain);
            cleanupNodes.push(fmOsc, fmGain);
          }

          const scale = voices > 1 ? freqSpreadSemitones / (voices - 1) : 0;
          const center = voices > 1 ? freqSpreadSemitones * 0.5 : 0;
          const midIdx = (voices - 1) / 2;

          for (let i = 0; i < voices; i += 1) {
            const osc = ac.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(frequency, startAt);
            const detuneCents = (i * scale - center) * 100;
            if (osc.detune && Math.abs(detuneCents) > 0.01) {
              osc.detune.setValueAtTime(detuneCents, startAt);
            }
            if (fmGain) {
              fmGain.connect(osc.frequency);
            }
            if (panL && panR && i !== midIdx) {
              osc.connect(i % 2 === 0 ? panL : panR);
            } else {
              osc.connect(envGain);
            }
            oscs.push(osc);
            cleanupNodes.push(osc);
          }

          let cleaned = false;
          const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            for (const n of cleanupNodes) {
              try {
                n.disconnect();
              } catch {
                // ignore
              }
            }
            onended();
          };
          oscs[0].onended = cleanup;

          if (fmOsc) {
            fmOsc.start(startAt);
            fmOsc.stop(end);
          }
          for (const osc of oscs) {
            osc.start(startAt);
            osc.stop(end);
          }

          return {
            node: envGain,
            nodes: { source: oscs },
            stop: (endTime?: number) => {
              const stopAt =
                typeof endTime === 'number' && Number.isFinite(endTime)
                  ? endTime
                  : ac.currentTime;
              for (const osc of oscs) {
                try {
                  osc.stop(stopAt);
                } catch {
                  // already stopped
                }
              }
              if (fmOsc) {
                try {
                  fmOsc.stop(stopAt);
                } catch {
                  // already stopped
                }
              }
            },
          };
        },
        { prebake: true, type: 'synth' },
      );
    } catch {
      // Fall back to Strudel's built-in supersaw if registration fails
    }
  }

  /**
   * Custom Strudel `onSchedule` callback that offloads standard `.shape()` / `.distort()`
   * to a native C++ `WaveShaperNode` instead of spawning unpooled per-hit JS AudioWorkletNodes.
   */
  private scheduleHap(hap: StrudelHap, t: number, cps: number): Promise<void> {
    hap.ensureObjectValue?.();
    const raw = hap.value;
    const hapDuration = hap.duration / cps;
    const cycle = hap.whole?.begin?.valueOf?.() ?? 0;

    if (raw && typeof raw === 'object') {
      const hasShape =
        typeof raw.shape === 'number' && Number.isFinite(raw.shape) && raw.shape > 0.001;
      const hasDistort =
        typeof raw.distort === 'number' &&
        Number.isFinite(raw.distort) &&
        raw.distort > 0.001 &&
        (raw.distorttype === undefined ||
          raw.distorttype === 0 ||
          raw.distorttype === 'scurve');

      if (hasShape || hasDistort) {
        const nextVal: Record<string, unknown> = { ...raw };
        if (hasShape) delete nextVal.shape;
        if (hasDistort) delete nextVal.distort;
        nextVal._nativeDrive = {
          shape: hasShape ? raw.shape : 0,
          distort: hasDistort ? raw.distort : 0,
        };
        return superdough(nextVal, t, hapDuration, cps, cycle);
      }
    }

    return superdough(raw, t, hapDuration, cps, cycle);
  }

  private createAudioContext(): AudioContext {
    try {
      // 'balanced' provides safe WASAPI/CoreAudio buffer headroom for dense multi-track
      // songs while remaining responsive for live pad and MIDI play.
      return new AudioContext({ latencyHint: 'balanced' });
    } catch {
      return new AudioContext();
    }
  }

  /**
   * Atomically creates and wires the single shared AudioContext, Strudel REPL initPromise,
   * and master limiter/analyser tap synchronously (before any `await`).
   * Prevents concurrent first-gesture/MIDI calls from creating two AudioContexts where
   * Strudel's `setAudioContext(ctx2)` closes `ctx1` and orphans SuperdoughAudioController.
   */
  private ensureAudioGraphSync(): AudioContext | null {
    if (this.audioCtx && this.audioCtx.state !== 'closed' && this.initPromise) {
      this.installMasterTap(this.audioCtx);
      return this.audioCtx;
    }

    if (typeof AudioContext === 'undefined') {
      return null;
    }

    // Cleanly reset any closed or orphaned previous state (including Vite HMR singletons)
    this.repl = null;
    this.initPromise = null;
    this.tapInstalled = false;
    this.masterTrimNode = null;
    this.analyser = null;
    this.recDest = null;
    this.liveVoices.clear();
    this.pendingLiveVoices.clear();
    this.decodingSamples.clear();
    setSuperdoughAudioController(null);

    if (this.sampleStatus === 'idle') {
      this.sampleStatus = 'loading';
      this.emit();
    }

    this.registerLiveGateEffect();
    this.registerNativeDriveEffect();
    const ctx = this.createAudioContext();
    this.audioCtx = ctx;

    // Never `await ctx.resume()` here: without a user gesture (e.g. Web MIDI input first),
    // Chromium leaves `resume()` pending forever, which previously wedged initialization
    // and opened a re-entrancy window creating a second AudioContext.
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    // Synchronously invoke initStrudel so webaudioRepl binds `setAudioContext(ctx)` immediately
    // and `this.initPromise` is non-null before returning to any concurrent caller.
    const rawInit = initStrudel({
      audioContext: ctx,
      latency: 0.25,
      onSchedule: (hap, t, cps) => this.scheduleHap(hap, t, cps),
      prebake: async () => {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        this.registerNativeSupersaw();
        await initAudio({ maxPolyphony: 128, multiChannelOrbits: false }).catch(() => {});
        if (typeof setMaxPolyphony === 'function') {
          setMaxPolyphony(128);
        }
        this.installMasterTap(ctx);
        await this.preloadSampleManifests();
      },
    });

    // Flush initStrudel's one-shot mousedown listener synchronously so a later user click
    // never re-invokes `initAudio()` without options (which would reset maxPolyphony).
    try {
      if (typeof document !== 'undefined') {
        document.dispatchEvent(new MouseEvent('mousedown'));
      }
    } catch {
      // ignore
    }
    this.installMasterTap(ctx);
    this.decodeQueuedRawSamples(ctx);

    this.initPromise = Promise.resolve(rawInit)
      .then((repl) => {
        this.repl = repl;
        this.installMasterTap(ctx);
        this.decodeQueuedRawSamples(ctx);
        this.emit();
        return repl;
      })
      .catch((err) => {
        if (this.audioCtx === ctx) {
          this.initPromise = null;
        }
        if (this.sampleStatus !== 'ready') {
          this.sampleStatus = 'offline-synths-only';
        }
        this.lastError = err instanceof Error ? err.message : String(err);
        this.emit();
        throw err;
      });

    return ctx;
  }

  /**
   * Called from user-gesture events (pointerdown / keydown / Connect MIDI) to resume
   * a suspended AudioContext or initialize the audio graph synchronously inside the gesture.
   */
  public unlockAudio(): void {
    const ctx = this.ensureAudioGraphSync();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
  }

  /**
   * Lightweight helper for global gesture listeners: resumes an already-created
   * suspended AudioContext without forcing initialization if idle.
   */
  public resumeIfSuspended(): boolean {
    if (!this.audioCtx || this.audioCtx.state === 'closed') return false;
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx.state === 'running';
  }

  public async ensureInitialized(): Promise<StrudelRepl> {
    const ctx = this.ensureAudioGraphSync();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (!this.initPromise) {
      throw new Error('WebAudio AudioContext is unavailable in this environment');
    }
    return this.initPromise;
  }

  public async playCode(code: string): Promise<EvalResult> {
    try {
      await this.ensureInitialized();
      this.playing = true;
      this.lastError = null;
      this.lastEvaluatedCode = code;
      this.lastEvalAt = performance.now();
      await evaluate(code, true);
      this.emit();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.lastError = msg;
      this.emit();
      return { ok: false, error: msg };
    }
  }

  /**
   * Throttled evaluator (50ms leading + trailing) for smooth real-time knob drags
   * while playback is active.
   */
  public updatePatternLive(code: string, onResult?: (res: EvalResult) => void): void {
    if (!this.playing) return;
    if (code === this.lastEvaluatedCode && !this.pendingCode) return;

    const now = performance.now();
    const elapsed = now - this.lastEvalAt;

    if (elapsed >= 50 && !this.throttleTimer) {
      this.lastEvalAt = now;
      this.lastEvaluatedCode = code;
      void this.evalSilent(code).then((res) => onResult?.(res));
      return;
    }

    this.pendingCode = code;
    if (!this.throttleTimer) {
      this.throttleTimer = setTimeout(() => {
        this.throttleTimer = null;
        if (!this.playing || this.pendingCode === null) return;
        const latest = this.pendingCode;
        this.pendingCode = null;
        if (latest === this.lastEvaluatedCode) return;
        this.lastEvalAt = performance.now();
        this.lastEvaluatedCode = latest;
        void this.evalSilent(latest).then((res) => onResult?.(res));
      }, Math.max(10, 50 - elapsed));
    }
  }

  private async evalSilent(code: string): Promise<EvalResult> {
    try {
      await this.ensureInitialized();
      this.lastError = null;
      await evaluate(code, true);
      this.emit();
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.lastError = msg;
      this.emit();
      return { ok: false, error: msg };
    }
  }

  public stop(): void {
    if (this.throttleTimer) {
      clearTimeout(this.throttleTimer);
      this.throttleTimer = null;
    }
    this.pendingCode = null;
    this.lastEvaluatedCode = null;
    this.playing = false;
    this.releaseAllLiveVoices();
    if (this.repl) {
      try {
        hush();
      } catch {
        // Ignore if not yet started
      }
    }
    this.emit();
  }

  public async audition(params: Record<string, unknown>, durationSec = 0.35): Promise<void> {
    try {
      if (this.triggerImmediateVoice(params, durationSec)) {
        return;
      }
      await this.ensureInitialized();
      const ctx = this.audioCtx || getAudioContext();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      await superdough({ ...params }, ctx.currentTime + 0.035, durationSec);
    } catch (err) {
      if (import.meta.env?.DEV) {
        console.warn('[TinyDAW audition]', err, params);
      }
    }
  }

  public async startLiveVoice(
    voiceId: string,
    params: Record<string, unknown>,
    maxDurationSec = 8,
  ): Promise<void> {
    try {
      if (this.liveVoices.has(voiceId) || this.pendingLiveVoices.has(voiceId)) {
        this.releaseLiveVoice(voiceId, 0.015);
      }
      if (this.triggerImmediateVoice(params, maxDurationSec, voiceId)) {
        return;
      }
      this.registerLiveGateEffect();
      const payload = { ...params, liveGate: voiceId };
      await this.ensureInitialized();
      const ctx = this.audioCtx || getAudioContext();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      await superdough(payload, ctx.currentTime + 0.035, maxDurationSec);
    } catch (err) {
      if (import.meta.env?.DEV) {
        console.warn('[TinyDAW live voice]', err, params);
      }
    }
  }

  public releaseLiveVoice(voiceId: string, releaseOverrideSec?: number): void {
    this.pendingLiveVoices.delete(voiceId);
    const entry = this.liveVoices.get(voiceId);
    if (!entry) return;
    this.liveVoices.delete(voiceId);
    const { gainNode, ctx, releaseSec, stopSources } = entry;
    const rel =
      typeof releaseOverrideSec === 'number' && Number.isFinite(releaseOverrideSec)
        ? Math.max(0.01, releaseOverrideSec)
        : releaseSec;
    try {
      const now = ctx.currentTime;
      const param = gainNode.gain;
      param.cancelScheduledValues(now);
      param.setValueAtTime(Math.max(0.0001, param.value), now);
      param.setTargetAtTime(0.0001, now, Math.max(0.012, rel / 3.5));
      param.setValueAtTime(0, now + rel + 0.05);
      stopSources?.(now + rel + 0.08);
    } catch {
      // Ignore if AudioContext closed during release
    }
  }

  public releaseAllLiveVoices(): void {
    this.pendingLiveVoices.clear();
    if (this.liveVoices.size === 0) return;
    const keys = Array.from(this.liveVoices.keys());
    for (const key of keys) {
      this.releaseLiveVoice(key, 0.04);
    }
  }

  /**
   * Eagerly pre-fetches and (when an AudioContext exists) pre-decodes sample `.wav` buffers
   * for active drum kits and selected sample instruments so live MIDI/pad hits fire with 0 network wait.
   */
  public warmSamples(
    requests: ReadonlyArray<{ sound: string; bank?: string; note?: string; variant?: number }>,
  ): void {
    const urls = new Set<string>();
    for (const req of requests) {
      const target = this.resolveSampleTarget({
        s: req.sound,
        bank: req.bank,
        note: req.note,
        n: req.variant,
      });
      if (target) {
        urls.add(target.url);
      }
    }
    const ctx = this.audioCtx && this.audioCtx.state !== 'closed' ? this.audioCtx : null;
    for (const url of urls) {
      if (ctx && typeof ctx.decodeAudioData === 'function') {
        void this.decodeSample(url, ctx);
      } else {
        void this.fetchRawSample(url);
      }
    }
  }

  private hasUserActivation(): boolean {
    if (typeof navigator === 'undefined') return true;
    const ua = (
      navigator as Navigator & {
        userActivation?: { isActive?: boolean; hasBeenActive?: boolean };
      }
    ).userActivation;
    if (!ua) return true;
    return Boolean(ua.isActive || ua.hasBeenActive);
  }

  private parseNoteToMidi(noteVal: unknown, fallbackOctave = 3): number | null {
    if (typeof noteVal === 'number' && Number.isFinite(noteVal)) {
      return noteVal;
    }
    if (typeof noteVal !== 'string') return null;
    const m = /^([a-gA-G])([#bsf]*)(-?\d+)?$/.exec(noteVal.trim());
    if (!m) return null;
    const chromaMap: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
    const chroma = chromaMap[m[1].toLowerCase()];
    if (chroma === undefined) return null;
    let offset = 0;
    for (const ch of m[2] || '') {
      if (ch === '#' || ch === 's') offset += 1;
      else if (ch === 'b' || ch === 'f') offset -= 1;
    }
    const oct = m[3] !== undefined && m[3] !== '' ? Number(m[3]) : fallbackOctave;
    return (oct + 1) * 12 + chroma + offset;
  }

  private midiToFreq(midi: number): number {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  private resolveSampleTarget(
    params: Record<string, unknown>,
  ): { url: string; playbackRate: number } | null {
    const rawS = typeof params.s === 'string' ? params.s.trim() : '';
    if (!rawS || isBuiltInSynthSound(rawS)) return null;
    const rawBank = typeof params.bank === 'string' ? params.bank.trim() : '';
    const map = getLiveSoundMapSnapshot();
    const mapEntries = Object.entries(map);
    if (mapEntries.length === 0) return null;

    const candidates = rawBank ? [`${rawBank}_${rawS}`, rawS] : [rawS];
    let found: unknown = undefined;
    for (const cand of candidates) {
      if (cand in map) {
        found = map[cand];
        break;
      }
      const lower = cand.toLowerCase();
      const ci = mapEntries.find(([k]) => k.toLowerCase() === lower);
      if (ci) {
        found = ci[1];
        break;
      }
    }
    if (!found) return null;

    let rawSamples: unknown = undefined;
    if (Array.isArray(found)) {
      rawSamples = found;
    } else if (typeof found === 'object') {
      const obj = found as { data?: { type?: unknown; samples?: unknown }; samples?: unknown };
      const entryType = obj.data?.type;
      if (entryType === 'synth' || entryType === 'wavetable' || entryType === 'input') {
        return null;
      }
      rawSamples = obj.data?.samples ?? obj.samples;
    }
    if (!rawSamples) return null;

    const nVal =
      typeof params.n === 'number' && Number.isFinite(params.n) ? Math.round(params.n) : 0;
    const hasExplicitNote = params.note !== undefined && params.note !== null && params.note !== '';
    const midi = this.parseNoteToMidi(params.note) ?? 36;
    let url: string | undefined;
    let transpose = 0;

    if (Array.isArray(rawSamples)) {
      const arr = rawSamples.filter((v): v is string => typeof v === 'string' && v.length > 0);
      if (arr.length === 0) return null;
      const idx = ((nVal % arr.length) + arr.length) % arr.length;
      url = arr[idx];
      transpose = hasExplicitNote ? midi - 36 : 0;
    } else if (typeof rawSamples === 'object') {
      let bestMidi: number | null = null;
      let bestArr: string[] | null = null;
      for (const [noteKey, val] of Object.entries(rawSamples as Record<string, unknown>)) {
        if (noteKey.startsWith('_')) continue;
        const keyMidi = this.parseNoteToMidi(noteKey);
        if (keyMidi === null) continue;
        const arr =
          typeof val === 'string'
            ? [val]
            : Array.isArray(val)
              ? val.filter((v): v is string => typeof v === 'string' && v.length > 0)
              : [];
        if (arr.length === 0) continue;
        if (bestMidi === null || Math.abs(keyMidi - midi) < Math.abs(bestMidi - midi)) {
          bestMidi = keyMidi;
          bestArr = arr;
        }
      }
      if (bestMidi === null || !bestArr) return null;
      const idx = ((nVal % bestArr.length) + bestArr.length) % bestArr.length;
      url = bestArr[idx];
      transpose = midi - bestMidi;
    }

    if (!url) return null;
    const rawSpeed =
      typeof params.speed === 'number' && Number.isFinite(params.speed) ? params.speed : 1;
    if (rawSpeed === 0) return null;
    const playbackRate = Math.max(
      0.05,
      Math.min(16, Math.abs(rawSpeed) * Math.pow(2, transpose / 12)),
    );
    return { url: url.replace(/#/g, '%23'), playbackRate };
  }

  private fetchRawSample(url: string): Promise<ArrayBuffer | null> {
    const existing = this.rawSampleBytes.get(url);
    if (existing) return existing;
    if (typeof fetch !== 'function') return Promise.resolve(null);

    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) {
          this.rawSampleBytes.delete(url);
          return null;
        }
        return res.arrayBuffer();
      })
      .catch(() => {
        this.rawSampleBytes.delete(url);
        return null;
      });
    this.rawSampleBytes.set(url, promise);
    return promise;
  }

  private decodeSample(url: string, ctx: AudioContext): Promise<AudioBuffer | null> {
    const cached = this.decodedSamples.get(url);
    if (cached && cached.ctx === ctx) {
      return Promise.resolve(cached.buffer);
    }
    if (typeof ctx.decodeAudioData !== 'function') {
      return Promise.resolve(null);
    }
    const inflight = this.decodingSamples.get(url);
    if (inflight) return inflight;

    const promise = this.fetchRawSample(url)
      .then(async (bytes) => {
        if (!bytes || ctx.state === 'closed') return null;
        const decoded = await ctx.decodeAudioData(bytes.slice(0));
        this.decodedSamples.set(url, { ctx, buffer: decoded });
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        this.decodingSamples.delete(url);
      });

    this.decodingSamples.set(url, promise);
    return promise;
  }

  private decodeQueuedRawSamples(ctx: AudioContext): void {
    if (typeof ctx.decodeAudioData !== 'function') return;
    for (const url of this.rawSampleBytes.keys()) {
      const cached = this.decodedSamples.get(url);
      if (!cached || cached.ctx !== ctx) {
        void this.decodeSample(url, ctx);
      }
    }
  }

  private getNativeDriveCurve(shape: number, distort: number): Float32Array<ArrayBuffer> {
    const s = Math.max(0, Math.min(0.99, Math.round(shape * 50) / 50));
    const d = Math.max(0, Math.min(10, Math.round(distort * 50) / 50));
    const key = `${s}:${d}`;
    const cached = this.nativeDriveCurves.get(key);
    if (cached) return cached;

    const samplesCount = 257;
    const curve = new Float32Array(new ArrayBuffer(samplesCount * 4));
    const shapeK = s > 0 ? (2.0 * s) / (1.0 - s) : 0;
    const distK = d > 0 ? Math.expm1(d) : 0;
    const distNorm = distK > 0 ? Math.tanh(1 + distK) || 1 : 1;

    for (let i = 0; i < samplesCount; i += 1) {
      let y = (i * 2) / (samplesCount - 1) - 1;
      if (shapeK > 0) {
        y = ((1 + shapeK) * y) / (1 + shapeK * Math.abs(y));
      }
      if (distK > 0) {
        y = Math.tanh(y * (1 + distK)) / distNorm;
      }
      curve[i] = Math.max(-1, Math.min(1, y));
    }
    this.nativeDriveCurves.set(key, curve);
    return curve;
  }

  private getWaveshaperCurve(amount: number): Float32Array<ArrayBuffer> {
    const drive = Math.max(0.1, Math.min(20, Math.round(amount * 20) / 20));
    const cached = this.waveshaperCurves.get(drive);
    if (cached) return cached;
    const samplesCount = 257;
    const curve = new Float32Array(new ArrayBuffer(samplesCount * 4));
    const k = 1 + drive * 6;
    const norm = Math.tanh(k) || 1;
    for (let i = 0; i < samplesCount; i += 1) {
      const x = (i * 2) / (samplesCount - 1) - 1;
      curve[i] = Math.tanh(k * x) / norm;
    }
    this.waveshaperCurves.set(drive, curve);
    return curve;
  }

  private getNoiseBufferSync(ctx: AudioContext, kind: string): AudioBuffer | null {
    const key = kind.toLowerCase();
    const cached = this.noiseBuffers.get(key);
    if (cached && cached.ctx === ctx) return cached.buffer;
    if (typeof ctx.createBuffer !== 'function') return null;

    const sampleRate = ctx.sampleRate || 44100;
    const length = Math.round(sampleRate * 2);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    if (key === 'pink') {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.963 * b1 + white * 0.2965164;
        b2 = 0.57 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18;
      }
    } else if (key === 'brown') {
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
    } else if (key === 'crackle') {
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() < 0.015 ? (Math.random() * 2 - 1) * 0.85 : 0;
      }
    } else {
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * 0.55;
      }
    }

    this.noiseBuffers.set(key, { ctx, buffer });
    return buffer;
  }

  private connectToOrbitOutput(
    ctx: AudioContext,
    node: AudioNode,
    params: Record<string, unknown>,
    startAt: number,
  ): void {
    const ctrl = getSuperdoughAudioController();
    const orbitNum =
      typeof params.orbit === 'number' && Number.isFinite(params.orbit)
        ? Math.max(1, Math.round(params.orbit))
        : 1;
    const orbitBus =
      ctrl && (!ctrl.audioContext || ctrl.audioContext === ctx) && typeof ctrl.getOrbit === 'function'
        ? ctrl.getOrbit(orbitNum)
        : null;

    if (orbitBus && typeof orbitBus.connectToOutput === 'function') {
      const delay = typeof params.delay === 'number' && Number.isFinite(params.delay) ? params.delay : 0;
      const delaytime =
        typeof params.delaytime === 'number' && Number.isFinite(params.delaytime)
          ? params.delaytime
          : 0.1875;
      const delayfeedback =
        typeof params.delayfeedback === 'number' && Number.isFinite(params.delayfeedback)
          ? params.delayfeedback
          : 0.4;
      if (delay > 0.005 && delaytime > 0 && delayfeedback > 0) {
        try {
          orbitBus.getDelay?.(delaytime, delayfeedback, startAt);
          orbitBus.sendDelay?.(node, delay * delay);
        } catch {
          // Ignore if delay worklet is still booting
        }
      }

      const room = typeof params.room === 'number' && Number.isFinite(params.room) ? params.room : 0;
      const roomsize =
        typeof params.roomsize === 'number' && Number.isFinite(params.roomsize)
          ? params.roomsize
          : 2.0;
      if (room > 0.005) {
        try {
          orbitBus.getReverb?.(roomsize);
          orbitBus.sendReverb?.(node, room);
        } catch {
          // Ignore if reverb convolver is still booting
        }
      }

      orbitBus.connectToOutput(node);
      return;
    }

    node.connect(this.masterTrimNode ?? ctx.destination);
  }

  private buildVoiceStripSync(
    ctx: AudioContext,
    sourceOut: AudioNode,
    params: Record<string, unknown>,
    startAt: number,
    holdDur: number,
    isUntouchedOneShotSample: boolean,
    voiceId?: string,
    stopSources?: (when: number) => void,
  ): number {
    let cursor: AudioNode = sourceOut;

    const cutoff =
      typeof params.cutoff === 'number' && Number.isFinite(params.cutoff) ? params.cutoff : 20000;
    const lpenv =
      typeof params.lpenv === 'number' && Number.isFinite(params.lpenv) ? params.lpenv : 0;
    if ((cutoff < 19800 || Math.abs(lpenv) > 0.01) && typeof ctx.createBiquadFilter === 'function') {
      const lpf = ctx.createBiquadFilter();
      lpf.type = 'lowpass';
      const baseCut = Math.max(20, Math.min(20000, cutoff));
      const res =
        typeof params.resonance === 'number' && Number.isFinite(params.resonance)
          ? Math.max(0.5, Math.min(25, params.resonance))
          : 1;
      lpf.Q.setValueAtTime(res, startAt);
      if (Math.abs(lpenv) > 0.01) {
        const peakCut = Math.max(20, Math.min(20000, baseCut * Math.pow(2, lpenv)));
        const lpa =
          typeof params.lpattack === 'number' && Number.isFinite(params.lpattack)
            ? Math.max(0.002, params.lpattack)
            : 0.01;
        const lpd =
          typeof params.lpdecay === 'number' && Number.isFinite(params.lpdecay)
            ? Math.max(0.01, params.lpdecay)
            : 0.2;
        lpf.frequency.setValueAtTime(baseCut, startAt);
        lpf.frequency.exponentialRampToValueAtTime(peakCut, startAt + lpa);
        lpf.frequency.exponentialRampToValueAtTime(baseCut, startAt + lpa + lpd);
      } else {
        lpf.frequency.setValueAtTime(baseCut, startAt);
      }
      cursor.connect(lpf);
      cursor = lpf;
    }

    const hcutoff =
      typeof params.hcutoff === 'number' && Number.isFinite(params.hcutoff) ? params.hcutoff : 20;
    if (hcutoff > 25 && typeof ctx.createBiquadFilter === 'function') {
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.setValueAtTime(Math.max(20, Math.min(18000, hcutoff)), startAt);
      const hres =
        typeof params.hresonance === 'number' && Number.isFinite(params.hresonance)
          ? Math.max(0.5, Math.min(25, params.hresonance))
          : 1;
      hpf.Q.setValueAtTime(hres, startAt);
      cursor.connect(hpf);
      cursor = hpf;
    }

    const bandf =
      typeof params.bandf === 'number' && Number.isFinite(params.bandf) ? params.bandf : 0;
    if (bandf > 20 && typeof ctx.createBiquadFilter === 'function') {
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.setValueAtTime(Math.max(20, Math.min(18000, bandf)), startAt);
      bpf.Q.setValueAtTime(2.0, startAt);
      cursor.connect(bpf);
      cursor = bpf;
    }

    const shape = typeof params.shape === 'number' && Number.isFinite(params.shape) ? params.shape : 0;
    const distort =
      typeof params.distort === 'number' && Number.isFinite(params.distort) ? params.distort : 0;
    if ((shape > 0.005 || distort > 0.005) && typeof ctx.createWaveShaper === 'function') {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.getWaveshaperCurve(shape * 2 + distort);
      shaper.oversample = '2x';
      cursor.connect(shaper);
      cursor = shaper;
    }

    const pan = typeof params.pan === 'number' && Number.isFinite(params.pan) ? params.pan : 0.5;
    if (Math.abs(pan - 0.5) > 0.005 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan * 2 - 1)), startAt);
      cursor.connect(panner);
      cursor = panner;
    }

    const rawGain =
      typeof params.gain === 'number' && Number.isFinite(params.gain)
        ? Math.max(0, Math.min(1.5, params.gain))
        : 0.75;
    // Match superdough's quadratic gain curve (`gain * gain`) so liveplay matches loop level
    const peakGain = Math.max(0.0001, rawGain * rawGain);

    const attack = isUntouchedOneShotSample
      ? 0.001
      : typeof params.attack === 'number' && Number.isFinite(params.attack)
        ? Math.max(0.001, params.attack)
        : 0.005;
    const decay = isUntouchedOneShotSample
      ? 0.01
      : typeof params.decay === 'number' && Number.isFinite(params.decay)
        ? Math.max(0.005, params.decay)
        : 0.25;
    const sustain = isUntouchedOneShotSample
      ? 1
      : typeof params.sustain === 'number' && Number.isFinite(params.sustain)
        ? Math.max(0, Math.min(1, params.sustain))
        : 0.6;
    const release = isUntouchedOneShotSample
      ? 0.02
      : typeof params.release === 'number' && Number.isFinite(params.release)
        ? Math.max(0.01, Math.min(4, params.release))
        : 0.15;

    const amp = ctx.createGain();
    const holdEnd = startAt + Math.max(0.02, holdDur);
    const sustainGain = Math.max(0.0001, peakGain * sustain);

    amp.gain.setValueAtTime(0.0001, startAt);
    if (startAt + attack >= holdEnd) {
      amp.gain.linearRampToValueAtTime(peakGain, holdEnd);
    } else if (startAt + attack + decay >= holdEnd) {
      amp.gain.linearRampToValueAtTime(peakGain, startAt + attack);
      amp.gain.linearRampToValueAtTime(sustainGain, holdEnd);
    } else {
      amp.gain.linearRampToValueAtTime(peakGain, startAt + attack);
      amp.gain.linearRampToValueAtTime(sustainGain, startAt + attack + decay);
      amp.gain.setValueAtTime(sustainGain, holdEnd);
    }
    amp.gain.linearRampToValueAtTime(0.0001, holdEnd + release);
    amp.gain.setValueAtTime(0, holdEnd + release + 0.01);

    cursor.connect(amp);
    cursor = amp;

    if (voiceId) {
      const gate = ctx.createGain();
      gate.gain.setValueAtTime(1, startAt);
      cursor.connect(gate);
      cursor = gate;
      const rawRel =
        typeof params.release === 'number' && Number.isFinite(params.release)
          ? Math.max(0.02, Math.min(4, params.release))
          : 0.15;
      this.liveVoices.set(voiceId, {
        gainNode: gate,
        ctx,
        releaseSec: rawRel,
        stopSources,
      });
    }

    this.connectToOrbitOutput(ctx, cursor, params, startAt);
    return holdEnd + release + 0.03;
  }

  private playDecodedSampleSync(
    ctx: AudioContext,
    buffer: AudioBuffer,
    playbackRate: number,
    params: Record<string, unknown>,
    durationSec: number,
    voiceId?: string,
  ): boolean {
    if (typeof ctx.createBufferSource !== 'function') return false;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate;

    const begin =
      typeof params.begin === 'number' && Number.isFinite(params.begin)
        ? Math.max(0, Math.min(0.999, params.begin))
        : 0;
    const end =
      typeof params.end === 'number' && Number.isFinite(params.end)
        ? Math.max(begin + 0.001, Math.min(1, params.end))
        : 1;
    const isSliced = params.begin !== undefined || params.end !== undefined;
    const bufDur = buffer.duration > 0 ? buffer.duration : durationSec;
    const offset = begin * bufDur;
    const slicePlayDur = ((end - begin) * bufDur) / playbackRate;

    const rawAtk = typeof params.attack === 'number' ? params.attack : 0.005;
    const rawDec = typeof params.decay === 'number' ? params.decay : 0.25;
    const rawSus = typeof params.sustain === 'number' ? params.sustain : 0.6;
    const rawRel = typeof params.release === 'number' ? params.release : 0.15;
    const hasDefaultEnvelope =
      rawAtk <= 0.008 &&
      Math.abs(rawDec - 0.25) < 0.02 &&
      Math.abs(rawSus - 0.6) < 0.02 &&
      Math.abs(rawRel - 0.15) < 0.02;

    const isUntouchedOneShotSample = !voiceId && !isSliced && hasDefaultEnvelope;
    const holdDur = voiceId
      ? Math.min(durationSec, Math.max(0.08, slicePlayDur))
      : isSliced
        ? Math.min(Math.max(0.05, slicePlayDur), Math.max(durationSec, slicePlayDur))
        : Math.max(durationSec, Math.min(2.8, slicePlayDur));

    const startAt = ctx.currentTime + 0.002;
    const stopAt = this.buildVoiceStripSync(
      ctx,
      src,
      params,
      startAt,
      holdDur,
      isUntouchedOneShotSample,
      voiceId,
      (when) => {
        try {
          src.stop(when);
        } catch {
          // already stopped
        }
      },
    );

    src.start(startAt, offset);
    src.stop(Math.min(stopAt, startAt + slicePlayDur + 0.04));
    return true;
  }

  private triggerImmediateVoice(
    params: Record<string, unknown>,
    durationSec: number,
    voiceId?: string,
  ): boolean {
    const rawS = typeof params.s === 'string' ? params.s.trim() : '';
    if (!rawS || rawS === '~' || rawS === '-' || rawS === '_') {
      return true;
    }

    // Vowel formant filter uses superdough's custom VowelFilter node
    if (typeof params.vowel === 'string' && params.vowel.trim().length > 0) {
      return false;
    }

    const ctx = this.ensureAudioGraphSync();
    if (!ctx || typeof ctx.createGain !== 'function') {
      return false;
    }

    if (ctx.state === 'suspended') {
      if (!this.hasUserActivation()) {
        this.emitAudioLocked();
        return true;
      }
      void ctx.resume().catch(() => {});
    }

    const lowerS = rawS.toLowerCase();

    // 1. Sample trigger path (0-await when buffer is warm; <=85ms guard when cold so late ghost hits never fire)
    if (!isBuiltInSynthSound(lowerS)) {
      const target = this.resolveSampleTarget(params);
      if (target) {
        const cached = this.decodedSamples.get(target.url);
        if (cached && cached.ctx === ctx) {
          return this.playDecodedSampleSync(
            ctx,
            cached.buffer,
            target.playbackRate,
            params,
            durationSec,
            voiceId,
          );
        }

        const t0 = performance.now();
        if (voiceId) {
          this.pendingLiveVoices.add(voiceId);
        }
        void this.decodeSample(target.url, ctx).then((buf) => {
          const stillWanted = !voiceId || this.pendingLiveVoices.has(voiceId);
          if (voiceId) {
            this.pendingLiveVoices.delete(voiceId);
          }
          if (!buf || !stillWanted || this.audioCtx !== ctx || ctx.state === 'closed') {
            return;
          }
          // Never emit a 0.5-0.75s delayed ghost hit; if network fetch exceeded 85ms, cache silently for next hit
          if (performance.now() - t0 > 85) {
            return;
          }
          this.playDecodedSampleSync(
            ctx,
            buf,
            target.playbackRate,
            params,
            durationSec,
            voiceId,
          );
        });
        return true;
      }

      // If sample manifests are still in flight on initial boot, avoid queueing behind initPromise for 500-750ms
      if (this.sampleStatus === 'loading') {
        const t0 = performance.now();
        if (voiceId) {
          this.pendingLiveVoices.add(voiceId);
        }
        void this.preloadSampleManifests().then(() => {
          if (performance.now() - t0 > 85) {
            if (voiceId) this.pendingLiveVoices.delete(voiceId);
            return;
          }
          const resolved = this.resolveSampleTarget(params);
          if (!resolved) {
            if (voiceId) this.pendingLiveVoices.delete(voiceId);
            return;
          }
          void this.decodeSample(resolved.url, ctx).then((buf) => {
            const stillWanted = !voiceId || this.pendingLiveVoices.has(voiceId);
            if (voiceId) this.pendingLiveVoices.delete(voiceId);
            if (!buf || !stillWanted || performance.now() - t0 > 85) return;
            this.playDecodedSampleSync(
              ctx,
              buf,
              resolved.playbackRate,
              params,
              durationSec,
              voiceId,
            );
          });
        });
        return true;
      }

      return false;
    }

    // 2. Built-in procedural noise path
    if (lowerS === 'white' || lowerS === 'pink' || lowerS === 'brown' || lowerS === 'crackle') {
      if (typeof ctx.createBufferSource !== 'function') return false;
      const noiseBuf = this.getNoiseBufferSync(ctx, lowerS);
      if (!noiseBuf) return false;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      const startAt = ctx.currentTime + 0.002;
      const stopAt = this.buildVoiceStripSync(
        ctx,
        src,
        params,
        startAt,
        durationSec,
        false,
        voiceId,
        (when) => {
          try {
            src.stop(when);
          } catch {
            // already stopped
          }
        },
      );
      src.start(startAt);
      src.stop(stopAt);
      return true;
    }

    // 3. Built-in oscillator synth path (sine, triangle, sawtooth, square, pulse, supersaw)
    if (
      lowerS === 'sine' ||
      lowerS === 'triangle' ||
      lowerS === 'sawtooth' ||
      lowerS === 'square' ||
      lowerS === 'pulse' ||
      lowerS === 'supersaw'
    ) {
      if (typeof ctx.createOscillator !== 'function') return false;
      const midi = this.parseNoteToMidi(params.note) ?? 48;
      const speed =
        typeof params.speed === 'number' && Number.isFinite(params.speed) && params.speed > 0
          ? params.speed
          : 1;
      const baseFreq = Math.max(16, Math.min(18000, this.midiToFreq(midi) * speed));
      const startAt = ctx.currentTime + 0.002;
      const mixGain = ctx.createGain();
      const scheduledNodes: AudioScheduledSourceNode[] = [];

      if (lowerS === 'supersaw') {
        const detuneAmt =
          typeof params.detune === 'number' && Number.isFinite(params.detune)
            ? params.detune
            : 0.18;
        const spreadCents = Math.max(4, Math.min(120, detuneAmt * 110));
        const offsets = [-1, -0.5, 0, 0.5, 1];
        // Normalize 5 stacked sawtooth waves + slight -2.5dB synth trim to sit evenly with drums
        mixGain.gain.setValueAtTime(0.34, startAt);
        for (const off of offsets) {
          const osc = ctx.createOscillator();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(baseFreq, startAt);
          if (osc.detune) {
            osc.detune.setValueAtTime(off * spreadCents, startAt);
          }
          osc.connect(mixGain);
          scheduledNodes.push(osc);
        }
      } else {
        const osc = ctx.createOscillator();
        osc.type = lowerS === 'pulse' ? 'square' : lowerS;
        osc.frequency.setValueAtTime(baseFreq, startAt);
        mixGain.gain.setValueAtTime(lowerS === 'sine' || lowerS === 'triangle' ? 0.85 : 0.62, startAt);

        const fmi =
          typeof params.fmi === 'number' && Number.isFinite(params.fmi) ? params.fmi : 0;
        if (fmi > 0.005) {
          const fmh =
            typeof params.fmh === 'number' && Number.isFinite(params.fmh) && params.fmh > 0
              ? params.fmh
              : 2;
          const modOsc = ctx.createOscillator();
          modOsc.type = 'sine';
          modOsc.frequency.setValueAtTime(baseFreq * fmh, startAt);
          const modGain = ctx.createGain();
          modGain.gain.setValueAtTime(baseFreq * fmi, startAt);
          modOsc.connect(modGain);
          modGain.connect(osc.frequency);
          scheduledNodes.push(modOsc);
        }

        osc.connect(mixGain);
        scheduledNodes.push(osc);
      }

      const stopAt = this.buildVoiceStripSync(
        ctx,
        mixGain,
        params,
        startAt,
        durationSec,
        false,
        voiceId,
        (when) => {
          for (const n of scheduledNodes) {
            try {
              n.stop(when);
            } catch {
              // already stopped
            }
          }
        },
      );

      for (const n of scheduledNodes) {
        n.start(startAt);
        n.stop(stopAt);
      }
      return true;
    }

    return false;
  }

  public isPlaying(): boolean {
    return this.playing;
  }

  /**
   * Returns true if the requested sound (and optional drum bank) is playable right now,
   * false when samples are offline and the sound is not a built-in synth.
   */
  public isSoundAvailable(sound: string, bank?: string): boolean {
    const cleanSound = sound.trim();
    if (!cleanSound) return false;
    if (isBuiltInSynthSound(cleanSound)) return true;
    if (this.sampleStatus === 'offline-synths-only') return false;
    if (this.sampleStatus === 'ready') {
      try {
        const map = getLiveSoundMapSnapshot();
        const keys = Object.keys(map);
        if (keys.length === 0) return true;
        const lowerKeys = new Set(keys.map((k) => k.toLowerCase()));
        const cleanBank = (bank ?? '').trim();
        if (cleanBank) {
          return (
            lowerKeys.has(`${cleanBank}_${cleanSound}`.toLowerCase()) ||
            lowerKeys.has(cleanSound.toLowerCase())
          );
        }
        return lowerKeys.has(cleanSound.toLowerCase());
      } catch {
        return true;
      }
    }
    return true;
  }

  public getCycleNow(): number {
    if (!this.playing || !this.repl) return 0;
    try {
      const now = this.repl.scheduler?.now?.();
      return typeof now === 'number' && Number.isFinite(now) ? now : 0;
    } catch {
      return 0;
    }
  }

  /**
   * Captures a consistent timing snapshot from WebAudio `AudioContext` and Strudel's
   * `Cyclist` scheduler for S1/S2 input quantization, or `null` when playback is stopped.
   */
  public getTimingContext(): TimingContextSnapshot | null {
    if (!this.playing || !this.repl) return null;
    const ctx = this.getAudioContextSafe();
    if (!ctx) return null;

    try {
      const sched = this.repl.scheduler as
        | {
            now?: () => number;
            cps?: number;
            latency?: number;
            clock?: { duration?: number };
          }
        | undefined;
      const rawNow = typeof sched?.now === 'function' ? sched.now() : 0;
      const schedulerNow = typeof rawNow === 'number' && Number.isFinite(rawNow) ? rawNow : 0;
      const schedulerCps =
        typeof sched?.cps === 'number' && Number.isFinite(sched.cps) && sched.cps > 0
          ? sched.cps
          : 0.5;
      const schedulerLatency =
        typeof sched?.latency === 'number' && Number.isFinite(sched.latency)
          ? sched.latency
          : 0.1;
      const clockDuration =
        typeof sched?.clock?.duration === 'number' && Number.isFinite(sched.clock.duration)
          ? sched.clock.duration
          : 0;

      let outputTimestamp: { contextTime: number; performanceTime: number } | null = null;
      if (typeof ctx.getOutputTimestamp === 'function') {
        const ts = ctx.getOutputTimestamp();
        if (
          ts &&
          typeof ts.contextTime === 'number' &&
          Number.isFinite(ts.contextTime) &&
          typeof ts.performanceTime === 'number' &&
          Number.isFinite(ts.performanceTime)
        ) {
          outputTimestamp = {
            contextTime: ts.contextTime,
            performanceTime: ts.performanceTime,
          };
        }
      }

      const outputLatency =
        typeof ctx.outputLatency === 'number' && Number.isFinite(ctx.outputLatency)
          ? ctx.outputLatency
          : 0;
      const baseLatency =
        typeof ctx.baseLatency === 'number' && Number.isFinite(ctx.baseLatency)
          ? ctx.baseLatency
          : 0;

      return {
        ctxCurrentTime: ctx.currentTime,
        perfNow: performance.now(),
        outputTimestamp,
        outputLatency,
        baseLatency,
        schedulerNow,
        schedulerCps,
        schedulerLatency,
        clockDuration,
      };
    } catch {
      return null;
    }
  }

  /**
   * Returns the active AudioContext if initialized and open, or null without throwing.
   */
  public getAudioContextSafe(): AudioContext | null {
    if (this.audioCtx && this.audioCtx.state !== 'closed') {
      return this.audioCtx;
    }
    try {
      const ctx = getAudioContext();
      return ctx && ctx.state !== 'closed' ? ctx : null;
    } catch {
      return null;
    }
  }

  /**
   * Plays a metronome click via the active AudioContext (if open).
   */
  public playClick(accent: boolean, when?: number): void {
    const ctx = this.getAudioContextSafe();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    playMetronomeClick(ctx, accent, when);
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  /**
   * Sets the output-stage master gain (clamped to `0..1.5`, defaulting to `0.9` on non-finite input).
   * Applied smoothly to `masterTrimNode` so changing master volume never requires pattern re-evaluation.
   */
  public setMasterGain(gain: number): void {
    this.masterGain = Number.isFinite(gain) ? Math.max(0, Math.min(1.5, gain)) : 0.9;
    if (this.masterTrimNode) {
      const target = 0.58 * this.masterGain;
      if (this.audioCtx && this.audioCtx.state === 'running') {
        this.masterTrimNode.gain.setTargetAtTime(target, this.audioCtx.currentTime, 0.015);
      } else {
        this.masterTrimNode.gain.value = target;
      }
    }
  }

  public getMasterGain(): number {
    return this.masterGain;
  }

  public startRecording(): boolean {
    if (!this.recDest || typeof MediaRecorder === 'undefined') return false;
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') return false;

    this.recordedChunks = [];
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';

    try {
      const recorder = new MediaRecorder(this.recDest.stream, { mimeType });
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          this.recordedChunks.push(e.data);
        }
      };
      recorder.start(100);
      this.mediaRecorder = recorder;
      return true;
    } catch {
      return false;
    }
  }

  public stopRecordingAndDownload(filenameBase = 'tinydaw-session'): Promise<boolean> {
    return new Promise((resolve) => {
      const rec = this.mediaRecorder;
      if (!rec || rec.state === 'inactive') {
        resolve(false);
        return;
      }

      rec.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: rec.mimeType || 'audio/webm' });
        this.recordedChunks = [];
        this.mediaRecorder = null;
        if (blob.size === 0) {
          resolve(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filenameBase.replace(/[^a-z0-9-_]+/gi, '-').toLowerCase()}.webm`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        resolve(true);
      };

      rec.stop();
    });
  }
}

export const strudelRuntime = new StrudelRuntimeService();
