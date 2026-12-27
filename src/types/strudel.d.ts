declare module '@strudel/web' {
  export interface StrudelScheduler {
    now: () => number;
    getTime: () => number;
    cps: number;
    started?: boolean;
    stop?: () => void;
  }

  export interface StrudelRepl {
    scheduler: StrudelScheduler;
    evaluate: (code: string, autostart?: boolean) => Promise<unknown>;
    stop: () => void;
    setPattern: (pattern: unknown, autostart?: boolean) => Promise<void> | void;
  }

  export interface StrudelHap {
    value: Record<string, unknown>;
    duration: number;
    whole?: { begin?: { valueOf: () => number } };
    ensureObjectValue?: () => void;
  }

  export interface InitStrudelOptions {
    prebake?: () => Promise<unknown> | void;
    miniAllStrings?: boolean;
    audioContext?: AudioContext;
    latency?: number;
    onSchedule?: (hap: StrudelHap, time: number, cps: number) => Promise<void> | void;
  }

  export function initStrudel(options?: InitStrudelOptions): Promise<StrudelRepl>;
  export function evaluate(code: string, autostart?: boolean): Promise<unknown>;
  export function hush(): void;
  export function samples(
    src: string | Record<string, string | string[]>,
    baseUrl?: string
  ): Promise<unknown>;
  export function registerSynthSounds(): Promise<unknown> | void;
  export function registerSound(
    key: string,
    onTrigger: (
      begin: number,
      value: Record<string, unknown>,
      onended: () => void,
      cps?: number,
    ) => { node: AudioNode; nodes?: Record<string, AudioNode[]>; stop?: (time?: number) => void } | null,
    data?: Record<string, unknown>,
  ): void;
  export function setMaxPolyphony(polyphony: number): void;
  export function initAudio(options?: {
    disableWorklets?: boolean;
    maxPolyphony?: number;
    multiChannelOrbits?: boolean;
  }): Promise<void>;
  export function getAudioContext(): AudioContext;
  export interface SuperdoughOrbit {
    connectToOutput: (node: AudioNode) => void;
    getDelay?: (delaytime?: number, feedback?: number, t?: number) => AudioNode;
    sendDelay?: (node: AudioNode, amount: number) => AudioNode;
    getReverb?: (duration?: number, fade?: number, lp?: number, dim?: number) => AudioNode;
    sendReverb?: (node: AudioNode, amount: number) => AudioNode;
  }
  export function getSuperdoughAudioController(): {
    audioContext: AudioContext;
    output: { destinationGain: GainNode | null };
    getOrbit?: (orbitNum: number, channels?: number[]) => SuperdoughOrbit;
  } | null;
  export function setSuperdoughAudioController(ctrl: unknown): unknown;
  export function superdough(
    value: Record<string, unknown>,
    time: number,
    duration: number,
    cps?: number,
    cycleDuration?: number
  ): Promise<void>;
  export interface ChainEffectContext {
    audioContext: AudioContext;
    fx: Record<string, unknown>;
    chainID: number;
    value: Record<string, unknown>;
    start: number;
    gateEnd: number;
    releaseEnd: number;
  }
  export function registerChainEffect(
    name: string,
    fn: (ctx: ChainEffectContext) => AudioNode | null | undefined
  ): void;
  export const soundMap: { get: () => Record<string, unknown> };
}
