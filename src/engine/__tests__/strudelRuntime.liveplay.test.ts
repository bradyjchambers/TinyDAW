import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface MockAudioParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

function makeAudioParam(initial = 0): MockAudioParam {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

interface MockGainNode {
  gain: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
}

interface MockOscillatorNode {
  type: OscillatorType;
  frequency: MockAudioParam;
  detune: MockAudioParam;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

interface MockBufferSourceNode {
  buffer: AudioBuffer | null;
  playbackRate: MockAudioParam;
  loop: boolean;
  connect: ReturnType<typeof vi.fn>;
  disconnect: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
}

interface MockAudioContextInstance {
  state: AudioContextState;
  currentTime: number;
  sampleRate: number;
  destination: { channelCount: number; maxChannelCount: number };
  resume: ReturnType<typeof vi.fn>;
  close: ReturnType<typeof vi.fn>;
  createGain: ReturnType<typeof vi.fn>;
  createOscillator: ReturnType<typeof vi.fn>;
  createBufferSource: ReturnType<typeof vi.fn>;
  createBiquadFilter: ReturnType<typeof vi.fn>;
  createWaveShaper: ReturnType<typeof vi.fn>;
  createStereoPanner: ReturnType<typeof vi.fn>;
  createBuffer: ReturnType<typeof vi.fn>;
  decodeAudioData: ReturnType<typeof vi.fn>;
  createDynamicsCompressor: ReturnType<typeof vi.fn>;
  createAnalyser: ReturnType<typeof vi.fn>;
  createMediaStreamDestination: ReturnType<typeof vi.fn>;
  createdGains: MockGainNode[];
  createdOscillators: MockOscillatorNode[];
  createdBufferSources: MockBufferSourceNode[];
}

function flushMicrotasks(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('strudelRuntime liveplay & AudioContext lifecycle', () => {
  let createdContexts: MockAudioContextInstance[] = [];
  let mockSoundMap: Record<string, unknown> = {};
  let mockResumeImpl: () => Promise<void>;
  let mockInitialState: AudioContextState;
  let mockSuperdough: ReturnType<typeof vi.fn>;
  let mockInitStrudel: ReturnType<typeof vi.fn>;
  let mockInitAudio: ReturnType<typeof vi.fn>;
  let mockSamples: ReturnType<typeof vi.fn>;
  let mockRegisterSound: ReturnType<typeof vi.fn>;
  let mockRegisterChainEffect: ReturnType<typeof vi.fn>;
  let mockSetMaxPolyphony: ReturnType<typeof vi.fn>;
  let capturedAudioContextOptions: Array<AudioContextOptions | undefined>;
  let capturedInitStrudelOpts: {
    prebake?: () => Promise<void>;
    onSchedule?: (hap: unknown, t: number, cps: number) => Promise<void> | void;
    latency?: number;
  } | null;
  let capturedSounds: Map<string, (...args: unknown[]) => unknown>;
  let capturedChainEffects: Map<string, (...args: unknown[]) => unknown>;
  let mockController: Record<string, unknown> | null;
  let originalAudioContext: unknown;
  let originalFetch: unknown;
  let originalUserActivation: PropertyDescriptor | undefined;

  beforeEach(() => {
    vi.resetModules();
    createdContexts = [];
    mockSoundMap = {};
    mockInitialState = 'running';
    mockResumeImpl = () => Promise.resolve();
    mockSuperdough = vi.fn().mockResolvedValue(undefined);
    mockInitAudio = vi.fn().mockResolvedValue(undefined);
    mockSamples = vi.fn().mockResolvedValue(undefined);
    capturedAudioContextOptions = [];
    capturedInitStrudelOpts = null;
    capturedSounds = new Map();
    capturedChainEffects = new Map();
    mockRegisterSound = vi.fn((key: string, fn: (...args: unknown[]) => unknown) => {
      capturedSounds.set(key, fn);
    });
    mockRegisterChainEffect = vi.fn((key: string, fn: (...args: unknown[]) => unknown) => {
      capturedChainEffects.set(key, fn);
    });
    mockSetMaxPolyphony = vi.fn();
    mockController = null;
    mockInitStrudel = vi.fn(
      async (opts?: {
        prebake?: () => Promise<void>;
        onSchedule?: (hap: unknown, t: number, cps: number) => Promise<void> | void;
        latency?: number;
      }) => {
        capturedInitStrudelOpts = opts ?? null;
        await opts?.prebake?.();
        return { scheduler: { now: () => 0, cps: 0.5, latency: opts?.latency ?? 0.1 } };
      },
    );

    originalAudioContext = (globalThis as { AudioContext?: unknown }).AudioContext;
    originalFetch = globalThis.fetch;
    if (typeof navigator !== 'undefined') {
      originalUserActivation = Object.getOwnPropertyDescriptor(navigator, 'userActivation');
    }

    const FakeAudioContext = vi.fn(function (
      this: MockAudioContextInstance,
      opts?: AudioContextOptions,
    ) {
      capturedAudioContextOptions.push(opts);
      const ctx: MockAudioContextInstance = {
        state: mockInitialState,
        currentTime: 1.0,
        sampleRate: 44100,
        destination: { channelCount: 2, maxChannelCount: 2 },
        createdGains: [],
        createdOscillators: [],
        createdBufferSources: [],
        resume: vi.fn(() => {
          const p = mockResumeImpl();
          void p.then(() => {
            ctx.state = 'running';
          });
          return p;
        }),
        close: vi.fn(() => {
          ctx.state = 'closed';
          return Promise.resolve();
        }),
        createGain: vi.fn(() => {
          const node: MockGainNode = {
            gain: makeAudioParam(1),
            connect: vi.fn(),
            disconnect: vi.fn(),
          };
          ctx.createdGains.push(node);
          return node;
        }),
        createOscillator: vi.fn(() => {
          const node: MockOscillatorNode = {
            type: 'sine',
            frequency: makeAudioParam(440),
            detune: makeAudioParam(0),
            connect: vi.fn(),
            disconnect: vi.fn(),
            start: vi.fn(),
            stop: vi.fn(),
          };
          ctx.createdOscillators.push(node);
          return node;
        }),
        createBufferSource: vi.fn(() => {
          const node: MockBufferSourceNode = {
            buffer: null,
            playbackRate: makeAudioParam(1),
            loop: false,
            connect: vi.fn(),
            disconnect: vi.fn(),
            start: vi.fn(),
            stop: vi.fn(),
          };
          ctx.createdBufferSources.push(node);
          return node;
        }),
        createBiquadFilter: vi.fn(() => ({
          type: 'lowpass',
          frequency: makeAudioParam(20000),
          Q: makeAudioParam(1),
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createWaveShaper: vi.fn(() => ({
          curve: null,
          oversample: 'none',
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createStereoPanner: vi.fn(() => ({
          pan: makeAudioParam(0),
          connect: vi.fn(),
          disconnect: vi.fn(),
        })),
        createBuffer: vi.fn((_ch: number, length: number, sampleRate: number) => ({
          duration: length / sampleRate,
          length,
          sampleRate,
          numberOfChannels: 1,
          getChannelData: () => new Float32Array(length),
        })),
        decodeAudioData: vi.fn(async () => ({
          duration: 0.4,
          length: 17640,
          sampleRate: 44100,
          numberOfChannels: 1,
        })),
        createDynamicsCompressor: vi.fn(() => ({
          threshold: makeAudioParam(-2.5),
          knee: makeAudioParam(6),
          ratio: makeAudioParam(20),
          attack: makeAudioParam(0.001),
          release: makeAudioParam(0.1),
          connect: vi.fn(),
        })),
        createAnalyser: vi.fn(() => ({
          fftSize: 512,
          smoothingTimeConstant: 0.8,
          connect: vi.fn(),
        })),
        createMediaStreamDestination: vi.fn(() => ({
          stream: {},
          connect: vi.fn(),
        })),
      };
      createdContexts.push(ctx);
      return ctx;
    });

    (globalThis as { AudioContext: unknown }).AudioContext = FakeAudioContext;

    vi.doMock('@strudel/web', () => ({
      evaluate: vi.fn().mockResolvedValue(undefined),
      getAudioContext: vi.fn(() => createdContexts[createdContexts.length - 1] ?? null),
      getSuperdoughAudioController: vi.fn(() => mockController),
      hush: vi.fn(),
      initAudio: mockInitAudio,
      initStrudel: mockInitStrudel,
      registerChainEffect: mockRegisterChainEffect,
      registerSound: mockRegisterSound,
      samples: mockSamples,
      setMaxPolyphony: mockSetMaxPolyphony,
      setSuperdoughAudioController: vi.fn((ctrl: Record<string, unknown> | null) => {
        mockController = ctrl;
      }),
      soundMap: {
        get: () => mockSoundMap,
      },
      superdough: mockSuperdough,
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    (globalThis as { AudioContext: unknown }).AudioContext = originalAudioContext;
    globalThis.fetch = originalFetch as typeof fetch;
    if (typeof navigator !== 'undefined') {
      if (originalUserActivation) {
        Object.defineProperty(navigator, 'userActivation', originalUserActivation);
      } else {
        delete (navigator as { userActivation?: unknown }).userActivation;
      }
    }
  });

  it('creates only 1 AudioContext and never closes it under concurrent unlockAudio() + ensureInitialized()', async () => {
    mockInitialState = 'suspended';
    const { strudelRuntime } = await import('../strudelRuntime');

    strudelRuntime.unlockAudio();
    const p1 = strudelRuntime.ensureInitialized();
    const p2 = strudelRuntime.ensureInitialized();
    await Promise.all([p1, p2]);

    expect(createdContexts).toHaveLength(1);
    expect(createdContexts[0].close).not.toHaveBeenCalled();
    expect(mockInitStrudel).toHaveBeenCalledTimes(1);
  });

  it('resolves ensureInitialized() cleanly even when ctx.resume() never settles (pre-gesture MIDI)', async () => {
    mockInitialState = 'suspended';
    mockResumeImpl = () => new Promise<void>(() => {});
    const { strudelRuntime } = await import('../strudelRuntime');

    const repl = await strudelRuntime.ensureInitialized();
    expect(repl).toBeTruthy();
    expect(createdContexts).toHaveLength(1);
    expect(createdContexts[0].state).toBe('suspended');
  });

  it('fires 10/10 consecutive pre-warmed drum hits synchronously with zero drops', async () => {
    const fakeWav = new ArrayBuffer(16);
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => fakeWav,
    }) as unknown as typeof fetch;

    mockSoundMap = {
      rolandtr909_sd: {
        data: {
          type: 'sample',
          samples: ['https://example.test/sd.wav'],
        },
      },
    };

    const { strudelRuntime } = await import('../strudelRuntime');
    await strudelRuntime.ensureInitialized();
    strudelRuntime.warmSamples([{ sound: 'sd', bank: 'RolandTR909' }]);
    await flushMicrotasks();

    const ctx = createdContexts[0];
    expect(ctx.createdBufferSources).toHaveLength(0);

    for (let i = 0; i < 10; i += 1) {
      void strudelRuntime.audition({ s: 'sd', bank: 'RolandTR909', gain: 0.8 }, 0.35);
    }

    // All 10 hits fired synchronously before any await/microtask yield
    expect(ctx.createBufferSource).toHaveBeenCalledTimes(10);
    expect(ctx.createdBufferSources).toHaveLength(10);
    for (const src of ctx.createdBufferSources) {
      expect(src.start).toHaveBeenCalledTimes(1);
    }
    expect(mockSuperdough).not.toHaveBeenCalled();
  });

  it('does not emit a delayed ghost hit for a slow cold-cache fetch (>85ms), then fires hit #2 synchronously', async () => {
    let nowMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);

    let resolveFetch!: (res: { ok: boolean; arrayBuffer: () => Promise<ArrayBuffer> }) => void;
    globalThis.fetch = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    ) as unknown as typeof fetch;

    mockSoundMap = {
      rolandtr909_sd: {
        data: {
          type: 'sample',
          samples: ['https://example.test/slow-sd.wav'],
        },
      },
    };

    const { strudelRuntime } = await import('../strudelRuntime');
    await strudelRuntime.ensureInitialized();

    const ctx = createdContexts[0];
    // Hit #1 triggers cold fetch
    void strudelRuntime.audition({ s: 'sd', bank: 'RolandTR909', gain: 0.8 }, 0.35);
    expect(ctx.createdBufferSources).toHaveLength(0);

    // Simulate 250ms network latency before resolving
    nowMs += 250;
    resolveFetch({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(16),
    });
    await flushMicrotasks();

    // Hit #1 must NOT fire late (no 0.5-0.75s ghost hit)
    expect(ctx.createdBufferSources).toHaveLength(0);

    // Hit #2 uses the newly cached decoded buffer synchronously
    void strudelRuntime.audition({ s: 'sd', bank: 'RolandTR909', gain: 0.8 }, 0.35);
    expect(ctx.createdBufferSources).toHaveLength(1);
    expect(ctx.createdBufferSources[0].start).toHaveBeenCalledTimes(1);
    expect(mockSuperdough).not.toHaveBeenCalled();
  });

  it('starts 5 supersaw oscillators synchronously and ramps gate down on releaseLiveVoice', async () => {
    const { strudelRuntime } = await import('../strudelRuntime');

    void strudelRuntime.startLiveVoice('v:test', {
      s: 'supersaw',
      note: 'c3',
      gain: 0.75,
      release: 0.12,
    });

    const ctx = createdContexts[0];
    expect(ctx.createdOscillators).toHaveLength(5);
    for (const osc of ctx.createdOscillators) {
      expect(osc.start).toHaveBeenCalledTimes(1);
    }
    expect(mockSuperdough).not.toHaveBeenCalled();

    // Last gain node created by buildVoiceStripSync is the liveGate node
    const gateGain = ctx.createdGains[ctx.createdGains.length - 1];
    strudelRuntime.releaseLiveVoice('v:test');

    expect(gateGain.gain.setTargetAtTime).toHaveBeenCalledTimes(1);
    for (const osc of ctx.createdOscillators) {
      // Called once at start (scheduled end) and once on releaseLiveVoice (early stop)
      expect(osc.stop.mock.calls.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('emits audioLocked and drops hits cleanly when suspended without user activation', async () => {
    mockInitialState = 'suspended';
    mockResumeImpl = () => new Promise<void>(() => {});
    vi.stubGlobal('navigator', {
      userActivation: { isActive: false, hasBeenActive: false },
    });

    const { strudelRuntime } = await import('../strudelRuntime');
    const onLocked = vi.fn();
    const unsub = strudelRuntime.subscribeAudioLocked(onLocked);

    void strudelRuntime.audition({ s: 'sawtooth', note: 'c3', gain: 0.8 }, 0.35);

    expect(onLocked).toHaveBeenCalledTimes(1);
    expect(createdContexts[0].createdOscillators).toHaveLength(0);
    expect(mockSuperdough).not.toHaveBeenCalled();
    unsub();
  });

  it('uses balanced AudioContext latency, 128 maxPolyphony, native supersaw, and native WaveShaper drive', async () => {
    const { strudelRuntime } = await import('../strudelRuntime');
    await strudelRuntime.ensureInitialized();

    // 1. Balanced latencyHint + 128 voice polyphony prevent WASAPI underruns on full songs
    expect(capturedAudioContextOptions[0]).toEqual({ latencyHint: 'balanced' });
    expect(mockInitAudio).toHaveBeenCalledWith({ maxPolyphony: 128, multiChannelOrbits: false });
    expect(mockSetMaxPolyphony).toHaveBeenCalledWith(128);

    // 2. Native WebAudio supersaw replaces JS AudioWorklet supersaw-oscillator
    const supersawTrigger = capturedSounds.get('supersaw');
    expect(supersawTrigger).toBeTypeOf('function');
    const onEnded = vi.fn();
    const handle = supersawTrigger!(
      1.0,
      { note: 'c3', detune: 0.34, duration: 0.5, attack: 0.04, decay: 0.2, sustain: 0.6, release: 0.2 },
      onEnded,
    ) as { node: MockGainNode; nodes: { source: MockOscillatorNode[] }; stop: (t?: number) => void };

    expect(handle).toBeTruthy();
    expect(handle.nodes.source).toHaveLength(5);
    for (const osc of handle.nodes.source) {
      expect(osc.type).toBe('sawtooth');
      expect(osc.start).toHaveBeenCalledTimes(1);
      expect(osc.stop).toHaveBeenCalledTimes(1);
    }
    handle.stop(1.2);
    expect(handle.nodes.source[0].stop).toHaveBeenCalledTimes(2);

    // 3. onSchedule offloads shape/distort to native WaveShaperNode chain effect
    const onSchedule = capturedInitStrudelOpts?.onSchedule;
    expect(onSchedule).toBeTypeOf('function');
    await onSchedule!(
      {
        value: { s: 'bd', bank: 'RolandTR909', shape: 0.16, distort: 0.08, gain: 0.8 },
        duration: 0.0625,
        whole: { begin: { valueOf: () => 0 } },
      },
      1.25,
      0.5,
    );

    expect(mockSuperdough).toHaveBeenCalledTimes(1);
    const forwarded = mockSuperdough.mock.calls[0][0] as Record<string, unknown>;
    expect(forwarded.shape).toBeUndefined();
    expect(forwarded.distort).toBeUndefined();
    expect(forwarded._nativeDrive).toEqual({ shape: 0.16, distort: 0.08 });

    const driveEffect = capturedChainEffects.get('_nativeDrive');
    expect(driveEffect).toBeTypeOf('function');
    const shaperNode = driveEffect!({
      audioContext: createdContexts[0],
      value: forwarded,
    }) as { curve: Float32Array; oversample: string };
    expect(shaperNode).toBeTruthy();
    expect(shaperNode.curve).toBeInstanceOf(Float32Array);
    expect(shaperNode.oversample).toBe('none');

    // 4. Explicit non-default distorttype passes through to Superdough worklet untouched
    await onSchedule!(
      {
        value: { s: 'sawtooth', note: 'c2', distort: 0.5, distorttype: 'fold' },
        duration: 0.125,
        whole: { begin: { valueOf: () => 0.25 } },
      },
      1.5,
      0.5,
    );
    const forwardedFold = mockSuperdough.mock.calls[1][0] as Record<string, unknown>;
    expect(forwardedFold.distort).toBe(0.5);
    expect(forwardedFold.distorttype).toBe('fold');
  });
});
