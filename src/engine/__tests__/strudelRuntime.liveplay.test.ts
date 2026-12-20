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
    mockController = null;
    mockInitStrudel = vi.fn(async (opts?: { prebake?: () => Promise<void> }) => {
      await opts?.prebake?.();
      return { scheduler: { now: () => 0, cps: 0.5, latency: 0.1 } };
    });

    originalAudioContext = (globalThis as { AudioContext?: unknown }).AudioContext;
    originalFetch = globalThis.fetch;
    if (typeof navigator !== 'undefined') {
      originalUserActivation = Object.getOwnPropertyDescriptor(navigator, 'userActivation');
    }

    const FakeAudioContext = vi.fn(function (this: MockAudioContextInstance) {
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
      registerChainEffect: vi.fn(),
      samples: mockSamples,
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
    if (typeof navigator !== 'undefined') {
      Object.defineProperty(navigator, 'userActivation', {
        configurable: true,
        value: { isActive: false, hasBeenActive: false },
      });
    }

    const { strudelRuntime } = await import('../strudelRuntime');
    const onLocked = vi.fn();
    const unsub = strudelRuntime.subscribeAudioLocked(onLocked);

    void strudelRuntime.audition({ s: 'sawtooth', note: 'c3', gain: 0.8 }, 0.35);

    expect(onLocked).toHaveBeenCalledTimes(1);
    expect(createdContexts[0].createdOscillators).toHaveLength(0);
    expect(mockSuperdough).not.toHaveBeenCalled();
    unsub();
  });
});
