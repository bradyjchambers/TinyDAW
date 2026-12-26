import {
  defaultKeyModeForRole,
  defaultPitchInputForRole,
  makeCell,
  makeEmptyCell,
  makeLane,
  roleColorToken,
} from '../engine/frameHelpers';
import type {
  Cell,
  Frame,
  FrameKeyConfig,
  FrameSource,
  GridResolution,
  Lane,
  LoopBars,
  PitchInputMode,
  ProjectKey,
  Snapshot,
  StudioProject,
} from '../types/studio';
import { createDefaultParams, createDefaultTransforms } from './soundCatalog';

export { makeCell };

let frameCounter = 1;

function makeFrame(
  partial: Omit<
    Frame,
    'id' | 'rawMini' | 'useRawMini' | 'customCode' | 'source' | 'pitchInput' | 'key' | 'octave'
  > &
    Partial<
      Pick<
        Frame,
        'id' | 'rawMini' | 'useRawMini' | 'customCode' | 'source' | 'pitchInput' | 'key' | 'octave'
      >
    >,
): Frame {
  const source: FrameSource = partial.source ?? {
    sound: partial.params.sound,
    ...(partial.params.bank ? { bank: partial.params.bank } : {}),
  };
  const pitchInput: PitchInputMode = partial.pitchInput ?? defaultPitchInputForRole(partial.role);
  const key: FrameKeyConfig = partial.key ?? { mode: defaultKeyModeForRole(partial.role) };
  const octave = partial.octave ?? partial.params.noteOctave;

  return {
    id: partial.id || `frm_${frameCounter++}_${Math.random().toString(36).slice(2, 7)}`,
    rawMini: '',
    useRawMini: false,
    customCode: '',
    ...partial,
    source,
    pitchInput,
    key,
    octave,
  };
}

function cloneFrames(frames: Frame[]): Frame[] {
  return JSON.parse(JSON.stringify(frames)) as Frame[];
}

function makeSnapshot(
  id: string,
  name: string,
  color: string,
  bpm: number,
  key: ProjectKey,
  frames: Frame[],
  loopBars: LoopBars = 1,
  grid: GridResolution = '1/16',
  swing = 0,
): Snapshot {
  return {
    id,
    name,
    color,
    bpm,
    key: { ...key },
    loopBars,
    grid,
    ...(swing > 0 ? { swing } : {}),
    frames: cloneFrames(frames),
  };
}

function makeDrumLane(
  sound: string,
  stepCount: number,
  hits: Record<number, true | Partial<Cell>>,
  laneOpts?: Partial<Pick<Lane, 'gain' | 'tune' | 'mute' | 'bank'>>,
): Lane {
  const cells: Cell[] = Array.from({ length: stepCount }, (_, idx) => {
    const spec = hits[idx];
    if (!spec) return makeEmptyCell();
    if (spec === true) return makeCell([sound]);
    return makeCell([sound], spec);
  });
  return makeLane(sound, cells, laneOpts);
}

function makeNoteCells(tokens: readonly string[], velocities?: readonly (number | undefined)[]): Cell[] {
  return tokens.map((tok, idx) => {
    if (!tok || tok === '~') return makeEmptyCell();
    const vel = velocities?.[idx];
    return makeCell([tok], vel !== undefined && Math.abs(vel - 1) > 0.01 ? { velocity: vel } : undefined);
  });
}

function makeHeldChordCells(
  entries: ReadonlyArray<{ chord: string; length: number; velocity?: number }>,
  totalSteps: number,
): Cell[] {
  const cells: Cell[] = [];
  for (const entry of entries) {
    if (cells.length >= totalSteps) break;
    cells.push(
      makeCell([entry.chord], {
        length: entry.length,
        ...(entry.velocity !== undefined && Math.abs(entry.velocity - 1) > 0.01
          ? { velocity: entry.velocity }
          : {}),
      }),
    );
    for (let i = 1; i < entry.length && cells.length < totalSteps; i += 1) {
      cells.push(makeEmptyCell());
    }
  }
  while (cells.length < totalSteps) {
    cells.push(makeEmptyCell());
  }
  return cells;
}

interface EdmSuiteConfig {
  id: string;
  prefix: string;
  name: string;
  bpm: number;
  key: ProjectKey;
  loopBars: LoopBars;
  grid: GridResolution;
  swing: number;
  /** Standard 5-track Core EDM Band: [drums, bass, harmony, hook, fx] */
  dropFrames: [Frame, Frame, Frame, Frame, Frame];
  customizeIntro?: (frames: Frame[]) => void;
  customizeBuildup?: (frames: Frame[]) => void;
  customizeBreakdown?: (frames: Frame[]) => void;
  customizePeak?: (frames: Frame[]) => void;
}

function buildEdmSongSuite(cfg: EdmSuiteConfig): StudioProject {
  const { id, prefix, name, bpm, key, loopBars, grid, swing, dropFrames } = cfg;

  // 1 · Intro
  const introFrames = cloneFrames(dropFrames);
  if (introFrames[0]?.lanes) {
    introFrames[0].lanes = introFrames[0].lanes.map((lane) =>
      lane.sound === 'cp' || lane.sound === 'sd' ? { ...lane, mute: true } : lane,
    );
  }
  introFrames[1].params.lpf = Math.min(introFrames[1].params.lpf, 420);
  introFrames[2].params.gain = Number((introFrames[2].params.gain * 0.72).toFixed(2));
  introFrames[3].params.lpf = Math.min(introFrames[3].params.lpf, 950);
  introFrames[4].muted = false;
  introFrames[4].params.gain = Number((introFrames[4].params.gain * 0.65).toFixed(2));
  cfg.customizeIntro?.(introFrames);

  // 2 · Buildup
  const buildFrames = cloneFrames(dropFrames);
  const sweepHpf = {
    enabled: true,
    wave: 'saw' as const,
    min: 180,
    max: 2200,
    cycles: 4,
  };
  buildFrames[0].transforms.every = { enabled: true, cycles: 2, action: 'fast2' };
  buildFrames[1].params.mods = { ...buildFrames[1].params.mods, hpf: { ...sweepHpf } };
  buildFrames[2].params.mods = { ...buildFrames[2].params.mods, hpf: { ...sweepHpf } };
  buildFrames[4].muted = false;
  cfg.customizeBuildup?.(buildFrames);

  // 3 · Drop
  const mainDrop = cloneFrames(dropFrames);

  // 4 · Breakdown
  const breakFrames = cloneFrames(dropFrames);
  breakFrames[0].muted = true;
  breakFrames[1].params.lpf = Math.min(breakFrames[1].params.lpf, 380);
  breakFrames[1].params.gain = Number(Math.max(0.25, breakFrames[1].params.gain * 0.65).toFixed(2));
  breakFrames[2].params.room = Math.max(breakFrames[2].params.room, 0.64);
  breakFrames[2].params.size = Math.max(breakFrames[2].params.size, 3.2);
  breakFrames[3].params.room = Math.max(breakFrames[3].params.room, 0.58);
  breakFrames[3].params.size = Math.max(breakFrames[3].params.size, 3.0);
  breakFrames[4].muted = false;
  breakFrames[4].params.gain = Number((breakFrames[4].params.gain * 0.75).toFixed(2));
  cfg.customizeBreakdown?.(breakFrames);

  // 5 · Peak Drop
  const peakFrames = cloneFrames(dropFrames);
  peakFrames[3].params.lpf = Math.max(peakFrames[3].params.lpf, 3800);
  peakFrames[3].transforms.every = { enabled: true, cycles: 4, action: 'add12' };
  peakFrames[2].params.pump = Math.max(peakFrames[2].params.pump ?? 0, 0.45);
  cfg.customizePeak?.(peakFrames);

  const introId = `sc_${prefix}_intro`;
  const buildId = `sc_${prefix}_build`;
  const dropId = `sc_${prefix}_drop`;
  const breakId = `sc_${prefix}_break`;
  const peakId = `sc_${prefix}_peak`;

  return {
    schemaVersion: 3,
    id,
    name,
    bpm,
    key: { ...key },
    loopBars,
    grid,
    ...(swing > 0 ? { swing } : {}),
    masterGain: 0.9,
    frames: cloneFrames(mainDrop),
    activeSnapshotId: dropId,
    customCodeOverride: null,
    snapshots: [
      makeSnapshot(introId, '1 · Intro', roleColorToken('texture'), bpm, key, introFrames, loopBars, grid, swing),
      makeSnapshot(buildId, '2 · Buildup', roleColorToken('percussion'), bpm, key, buildFrames, loopBars, grid, swing),
      makeSnapshot(dropId, '3 · Drop', roleColorToken('drums'), bpm, key, mainDrop, loopBars, grid, swing),
      makeSnapshot(breakId, '4 · Breakdown', roleColorToken('pad'), bpm, key, breakFrames, loopBars, grid, swing),
      makeSnapshot(peakId, '5 · Peak Drop', roleColorToken('lead'), bpm, key, peakFrames, loopBars, grid, swing),
    ],
    songBlocks: [
      { id: `blk_${prefix}_1`, snapshotId: introId, bars: 4 },
      { id: `blk_${prefix}_2`, snapshotId: buildId, bars: 4 },
      { id: `blk_${prefix}_3`, snapshotId: dropId, bars: 8 },
      { id: `blk_${prefix}_4`, snapshotId: breakId, bars: 4 },
      { id: `blk_${prefix}_5`, snapshotId: buildId, bars: 4 },
      { id: `blk_${prefix}_6`, snapshotId: peakId, bars: 8 },
    ],
  };
}

export function createFactoryProjects(): StudioProject[] {
  // 1. Berlin 909 Peak Techno (134 BPM, C minor, 1 bar)
  const technoDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: '909 Drum Rack',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-warehouse-rave',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 16, { 0: true, 4: true, 8: true, 12: true }),
        makeDrumLane('cp', 16, { 4: true, 12: { velocity: 0.94 } }),
        makeDrumLane('hh', 16, {
          0: { velocity: 0.55 },
          3: { velocity: 0.45 },
          4: { velocity: 0.65 },
          6: { velocity: 0.8, subdiv: 2, probability: 0.85 },
          8: { velocity: 0.55 },
          11: { velocity: 0.48 },
          12: { velocity: 0.65 },
          14: { velocity: 0.85, subdiv: 2 },
        }),
        makeDrumLane('oh', 16, {
          2: { variant: 1, velocity: 0.85 },
          6: { variant: 1, velocity: 0.82 },
          10: { variant: 1, velocity: 0.85 },
          14: { variant: 2, velocity: 0.78, probability: 0.75 },
        }),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR909',
        gain: 0.8,
        shape: 0.16,
        distort: 0.08,
        lpf: 12000,
        orbit: 1,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: '303 Acid Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-acid-303',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'sawtooth' },
      cells: [
        makeCell(['0']),
        makeEmptyCell(),
        makeCell(['0'], { velocity: 0.75 }),
        makeCell(['3']),
        makeCell(['0'], { active: false }),
        makeCell(['4']),
        makeCell(['0'], { velocity: 0.78 }),
        makeCell(['2'], { altValues: ['2', '6'] }),
        makeCell(['0']),
        makeEmptyCell(),
        makeCell(['3'], { velocity: 0.82 }),
        makeCell(['0']),
        makeCell(['4'], { subdiv: 2 }),
        makeEmptyCell(),
        makeCell(['2']),
        makeCell(['-1']),
      ],
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 2,
        gain: 0.66,
        lpf: 560,
        lpq: 8.5,
        lpenv: 4.0,
        lpa: 0.005,
        lpd: 0.18,
        shape: 0.18,
        delay: 0.18,
        delayTime: 0.1875,
        delayFeedback: 0.4,
        pump: 0.35,
        orbit: 2,
        mods: {
          lpf: { enabled: true, wave: 'sine', min: 320, max: 2200, cycles: 8 },
        },
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Dub Chord Stab',
      color: roleColorToken('chords'),
      role: 'chords',
      presetId: 'chords-dub-echo-stab',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'supersaw' },
      cells: makeNoteCells(['~', '~', 'Cm7', '~', '~', '~', 'Fm7', '~'], [undefined, undefined, 0.9, undefined, undefined, undefined, 0.85]),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.32,
        gain: 0.46,
        attack: 0.01,
        decay: 0.18,
        sustain: 0.08,
        release: 0.24,
        lpf: 1850,
        lpq: 4.0,
        hpf: 240,
        room: 0.52,
        size: 2.8,
        delay: 0.48,
        delayTime: 0.375,
        delayFeedback: 0.56,
        pump: 0.45,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Hypnotic Techno Arp',
      color: roleColorToken('arp'),
      role: 'arp',
      presetId: 'arp-melodic-techno',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'sawtooth' },
      arp: { enabled: true, mode: 'updown', rate: 1, rateDivision: '1/16', octaves: 2, gate: 0.82 },
      cells: makeHeldChordCells(
        [
          { chord: 'Cm7', length: 2 },
          { chord: 'Abmaj7', length: 2 },
        ],
        4,
      ),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 3,
        gain: 0.42,
        decay: 0.16,
        sustain: 0,
        release: 0.12,
        lpf: 1550,
        lpq: 4.0,
        lpenv: 3.0,
        hpf: 260,
        delay: 0.32,
        room: 0.28,
        pump: 0.3,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Warehouse Riser FX',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-riser',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'white', bank: '' },
      cells: makeHeldChordCells([{ chord: 'white', length: 4 }], 4),
      params: createDefaultParams({
        sound: 'white',
        bank: '',
        hpf: 400,
        lpf: 8200,
        attack: 1.0,
        release: 0.5,
        room: 0.5,
        gain: 0.36,
        orbit: 5,
        mods: { hpf: { enabled: true, wave: 'saw', min: 220, max: 4800, cycles: 4 } },
      }),
      texture: { filterMode: 'hpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const technoProject = buildEdmSongSuite({
    id: 'proj_techno_909',
    prefix: 'tech',
    name: 'Berlin 909 Peak Techno',
    bpm: 134,
    key: { root: 'C', scale: 'minor' },
    loopBars: 1,
    grid: '1/16',
    swing: 0.04,
    dropFrames: technoDrop,
    customizePeak: (frames) => {
      frames[2].cells = makeNoteCells(['~', '~', 'Cm7', '~', 'Cm9', '~', 'Fm7', '~']);
    },
  });

  // 2. Neon Horizon (Uplifting Trance) — Original A-minor trance example (138 BPM, A minor, 2 bars)
  const tranceDawnLeadNotes = [
    // Bar 1: soaring syncopated A-minor arpeggiated phrase
    'a4', '~', 'c5', 'e5', '~', 'g5', '~', 'e5',
    'f5', '~', 'e5', 'c5', '~', 'd5', '~', 'b4',
    // Bar 2: answer climbing to A5 and resolving cleanly
    'c5', '~', 'e5', 'g5', '~', 'a5', '~', 'g5',
    'e5', '~', 'd5', 'c5', '~', 'b4', 'c5', '~',
  ];
  const tranceDawnLeadVels = [
    0.95, undefined, 0.85, 0.92, undefined, 1.0, undefined, 0.85,
    0.96, undefined, 0.88, 0.82, undefined, 0.92, undefined, 0.84,
    0.92, undefined, 0.88, 0.95, undefined, 1.0, undefined, 0.9,
    0.94, undefined, 0.88, 0.85, undefined, 0.82, 0.9, undefined,
  ];
  const tranceDawnBassNotes = [
    'a1', 'a2', 'a2', 'a1', 'a2', 'a1', 'a2', 'a2',
    'f1', 'f2', 'f2', 'f1', 'f2', 'f1', 'f2', 'f2',
    'c2', 'c3', 'c3', 'c2', 'c3', 'c2', 'c3', 'c3',
    'g1', 'g2', 'g2', 'g1', 'g2', 'g1', 'g2', 'g2',
  ];
  const tranceDawnHatHits: Record<number, Partial<Cell>> = {};
  for (let i = 0; i < 32; i += 1) {
    tranceDawnHatHits[i] = { velocity: i % 4 === 0 ? 0.9 : i % 2 === 0 ? 0.7 : 0.45 };
  }

  const tranceDawnDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: '909 Trance Kit',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-909-club',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 32, {
          0: true, 4: true, 8: true, 12: true, 16: true, 20: true, 24: true, 28: true,
        }),
        makeDrumLane('cp', 32, { 4: true, 12: true, 20: true, 28: true }),
        makeDrumLane('oh', 32, {
          2: { velocity: 0.88 }, 6: { velocity: 0.88 }, 10: { velocity: 0.88 }, 14: { velocity: 0.88 },
          18: { velocity: 0.88 }, 22: { velocity: 0.88 }, 26: { velocity: 0.88 }, 30: { velocity: 0.9 },
        }),
        makeDrumLane('hh', 32, tranceDawnHatHits),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR909',
        gain: 0.82,
        shape: 0.14,
        lpf: 16000,
        orbit: 1,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Rolling Trance Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-melodic-rolling',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 1,
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'sawtooth' },
      cells: makeNoteCells(tranceDawnBassNotes),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 1,
        gain: 0.78,
        decay: 0.14,
        sustain: 0.18,
        release: 0.08,
        lpf: 920,
        lpq: 3.5,
        lpenv: 2.8,
        lpd: 0.14,
        shape: 0.16,
        pump: 0.55,
        orbit: 2,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Horizon Supersaw Pad',
      color: roleColorToken('pad'),
      role: 'pad',
      presetId: 'pad-euphoric-shimmer',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'supersaw' },
      cells: makeHeldChordCells(
        [
          { chord: 'Am', length: 2 },
          { chord: 'F', length: 2 },
          { chord: 'C', length: 2 },
          { chord: 'G', length: 2 },
        ],
        8,
      ),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.34,
        gain: 0.52,
        attack: 0.12,
        decay: 0.35,
        sustain: 0.8,
        release: 0.65,
        hpf: 220,
        lpf: 3800,
        room: 0.6,
        size: 3.6,
        juxRev: true,
        pump: 0.65,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Horizon Pluck Lead',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-trance-pluck',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 4,
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'sawtooth' },
      cells: makeNoteCells(tranceDawnLeadNotes, tranceDawnLeadVels),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 4,
        gain: 0.74,
        attack: 0.004,
        decay: 0.14,
        sustain: 0.1,
        release: 0.12,
        clip: 0.78,
        lpf: 2800,
        lpq: 4.5,
        lpenv: 3.8,
        lpd: 0.15,
        hpf: 260,
        shape: 0.12,
        delay: 0.38,
        delayTime: 0.1875,
        delayFeedback: 0.46,
        room: 0.34,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Trance Uplifter FX',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-festival-uplifter',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'white', bank: '' },
      cells: makeHeldChordCells([{ chord: 'white', length: 8 }], 8),
      params: createDefaultParams({
        sound: 'white',
        bank: '',
        bpf: 1200,
        attack: 0.8,
        release: 0.5,
        room: 0.55,
        juxRev: true,
        gain: 0.4,
        orbit: 5,
        mods: { bpf: { enabled: true, wave: 'saw', min: 300, max: 6500, cycles: 4 } },
      }),
      texture: { filterMode: 'bpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const tranceDawnProject = buildEdmSongSuite({
    id: 'proj_trance_dawn',
    prefix: 'trnc',
    name: 'Neon Horizon (Uplifting Trance)',
    bpm: 138,
    key: { root: 'A', scale: 'minor' },
    loopBars: 2,
    grid: '1/16',
    swing: 0,
    dropFrames: tranceDawnDrop,
    customizeIntro: (frames) => {
      frames[1].muted = true;
      frames[2].params.gain = 0.32;
      frames[3].params.lpf = 680;
      frames[3].params.lpq = 7;
      frames[4].params.gain = 0.24;
    },
    customizeBuildup: (frames) => {
      frames[3].params.lpf = 1700;
      frames[4].muted = false;
      frames[4].params.gain = 0.42;
    },
    customizeBreakdown: (frames) => {
      frames[0].muted = true;
      frames[1].muted = true;
      frames[2].params.room = 0.72;
      frames[2].params.size = 4.2;
      frames[3].params.lpf = 1250;
      frames[3].params.delay = 0.45;
      frames[3].params.room = 0.62;
    },
    customizePeak: (frames) => {
      frames[3].params.lpf = 3800;
      frames[3].transforms.every = { enabled: true, cycles: 4, action: 'add12' };
    },
  });

  // 3. Ibiza Sunset Deep House (126 BPM, A minor, 2 bars, 14% swing)
  const houseDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: '909 House Kit',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-tech-house-punch',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 32, {
          0: true, 4: true, 8: true, 12: true, 16: true, 20: true, 24: true, 28: true,
        }),
        makeDrumLane('cp', 32, {
          4: true, 12: true, 20: true, 28: true, 30: { velocity: 0.45, probability: 0.7 },
        }),
        makeDrumLane('oh', 32, {
          2: { velocity: 0.85 }, 6: { velocity: 0.82 }, 10: { velocity: 0.85 }, 14: { velocity: 0.82 },
          18: { velocity: 0.85 }, 22: { velocity: 0.82 }, 26: { velocity: 0.85 }, 30: { velocity: 0.88 },
        }),
        makeDrumLane('hh', 32, {
          1: { velocity: 0.48 }, 3: { velocity: 0.6 }, 5: { velocity: 0.45 }, 7: { velocity: 0.58 },
          9: { velocity: 0.48 }, 11: { velocity: 0.62 }, 13: { velocity: 0.45 }, 15: { velocity: 0.72 },
          17: { velocity: 0.48 }, 19: { velocity: 0.6 }, 21: { velocity: 0.45 }, 23: { velocity: 0.58 },
          25: { velocity: 0.48 }, 27: { velocity: 0.62 }, 29: { velocity: 0.45 }, 31: { velocity: 0.78, subdiv: 2 },
        }),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR909',
        gain: 0.84,
        clip: 0.72,
        shape: 0.16,
        hpf: 35,
        lpf: 14500,
        orbit: 1,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'FM Donk House Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-fm-donk',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 1,
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'sine' },
      cells: makeNoteCells([
        'a1', '~', '~', 'a1', '~', '~', 'a2', '~',
        'f1', '~', '~', 'f1', '~', '~', 'c2', '~',
        'd1', '~', '~', 'd1', '~', '~', 'a1', '~',
        'e1', '~', '~', 'e1', '~', 'g1', 'e2', '~',
      ]),
      params: createDefaultParams({
        sound: 'sine',
        noteOctave: 1,
        fm: 4.5,
        fmh: 2,
        decay: 0.18,
        sustain: 0,
        release: 0.1,
        lpf: 2400,
        gain: 0.84,
        pump: 0.45,
        orbit: 2,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Deep House Organ',
      color: roleColorToken('chords'),
      role: 'chords',
      presetId: 'chords-deep-house-organ',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'sine' },
      cells: makeNoteCells([
        'Am7', '~', '~', 'Am7', 'Fmaj7', '~', '~', 'Fmaj7',
        'Dm7', '~', '~', 'Dm7', 'Em7', '~', 'Em7', '~',
      ]),
      params: createDefaultParams({
        sound: 'sine',
        noteOctave: 3,
        fm: 1.4,
        fmh: 3,
        decay: 0.28,
        sustain: 0.15,
        release: 0.18,
        lpf: 2600,
        room: 0.25,
        delay: 0.22,
        gain: 0.7,
        pump: 0.5,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Sunset Pluck Lead',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-fm-bell',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      octave: 4,
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'triangle' },
      cells: makeNoteCells([
        '4', '~', '2', '~', '0', '~', '4', '5',
        '~', '3', '~', '2', '~', '4', '2', '~',
      ]),
      params: createDefaultParams({
        sound: 'triangle',
        noteOctave: 4,
        fm: 1.8,
        fmh: 3.5,
        decay: 0.42,
        sustain: 0.08,
        release: 0.3,
        lpf: 3600,
        delay: 0.32,
        room: 0.34,
        gain: 0.62,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Sunset Sweep FX',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-downlifter',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'pink', bank: '' },
      cells: makeHeldChordCells([{ chord: 'pink', length: 8 }], 8),
      params: createDefaultParams({
        sound: 'pink',
        bank: '',
        lpf: 3500,
        lpq: 3.5,
        attack: 0.1,
        release: 1.4,
        room: 0.65,
        size: 4.0,
        gain: 0.4,
        orbit: 5,
        mods: { lpf: { enabled: true, wave: 'saw', min: 6500, max: 250, cycles: 4 } },
      }),
      texture: { filterMode: 'lpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const houseProject = buildEdmSongSuite({
    id: 'proj_house',
    prefix: 'house',
    name: 'Ibiza Sunset Deep House',
    bpm: 126,
    key: { root: 'A', scale: 'minor' },
    loopBars: 2,
    grid: '1/16',
    swing: 0.14,
    dropFrames: houseDrop,
  });

  // 4. London 2-Step UK Garage (132 BPM, F dorian, 1 bar, 18% swing)
  const ukgDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: '2-Step Garage Kit',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-909-club',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 16, { 0: true, 10: { probability: 0.9 } }),
        makeDrumLane('sd', 16, { 4: true, 7: { velocity: 0.48, probability: 0.75 }, 12: true }),
        makeDrumLane('hh', 16, {
          0: { velocity: 0.85 },
          2: { velocity: 0.72, subdiv: 2 },
          4: { velocity: 0.78 },
          6: { velocity: 0.82 },
          8: { velocity: 0.8 },
          10: { velocity: 0.7, probability: 0.8 },
          12: { velocity: 0.85 },
          14: { velocity: 0.65, subdiv: 2 },
        }),
        makeDrumLane('rim', 16, { 3: { variant: 1, velocity: 0.7 }, 11: { velocity: 0.65 }, 15: { variant: 1, velocity: 0.72 } }),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR909',
        gain: 0.88,
        orbit: 1,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'UKG Wobble Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-ukg-wobble',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      octave: 2,
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'sawtooth' },
      cells: [
        makeCell(['0']),
        makeEmptyCell(),
        makeEmptyCell(),
        makeCell(['0'], { velocity: 0.82 }),
        makeEmptyCell(),
        makeCell(['2']),
        makeEmptyCell(),
        makeCell(['4']),
        makeEmptyCell(),
        makeEmptyCell(),
        makeCell(['0']),
        makeEmptyCell(),
        makeCell(['3'], { altValues: ['3', '5'] }),
        makeEmptyCell(),
        makeCell(['2']),
        makeEmptyCell(),
      ],
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 2,
        lpf: 780,
        lpq: 6,
        sustain: 0.75,
        release: 0.18,
        shape: 0.16,
        gain: 0.8,
        pump: 0.3,
        orbit: 2,
        mods: { lpf: { enabled: true, wave: 'sine', min: 180, max: 1600, cycles: 0.5 } },
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Lush Garage 9ths',
      color: roleColorToken('chords'),
      role: 'chords',
      presetId: 'chords-super-stab',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'supersaw' },
      cells: makeNoteCells(['Fm9', '~', 'Bbmaj7', '~', 'Eb7', '~', 'Abmaj7', '~']),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.26,
        gain: 0.5,
        decay: 0.28,
        sustain: 0.12,
        release: 0.2,
        lpf: 2500,
        hpf: 220,
        room: 0.45,
        delay: 0.3,
        pump: 0.35,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Garage Chop Pluck',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-chip-square',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      octave: 4,
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'square' },
      cells: makeNoteCells([
        '~', '0', '~', '2', '~', '~', '4', '~',
        '3', '~', '2', '~', '4', '~', '6', '~',
      ]),
      params: createDefaultParams({
        sound: 'square',
        noteOctave: 4,
        lpf: 4200,
        decay: 0.14,
        sustain: 0.2,
        release: 0.08,
        delay: 0.25,
        room: 0.22,
        gain: 0.54,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Vinyl Air Riser',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-riser',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'white', bank: '' },
      cells: makeHeldChordCells([{ chord: 'white', length: 4 }], 4),
      params: createDefaultParams({
        sound: 'white',
        bank: '',
        hpf: 400,
        lpf: 8000,
        attack: 1.0,
        release: 0.5,
        room: 0.5,
        gain: 0.36,
        orbit: 5,
        mods: { hpf: { enabled: true, wave: 'saw', min: 200, max: 4500, cycles: 4 } },
      }),
      texture: { filterMode: 'hpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const ukgProject = buildEdmSongSuite({
    id: 'proj_ukg',
    prefix: 'ukg',
    name: 'London 2-Step UK Garage',
    bpm: 132,
    key: { root: 'F', scale: 'dorian' },
    loopBars: 1,
    grid: '1/16',
    swing: 0.18,
    dropFrames: ukgDrop,
  });

  // 5. Liquid DnB / Jungle (172 BPM, A minor, 2 bars)
  const dnbHatHits: Record<number, Partial<Cell>> = {};
  for (let i = 0; i < 32; i += 2) {
    dnbHatHits[i] = { velocity: i % 4 === 0 ? 0.85 : 0.62 };
  }
  const jungleDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: 'DnB Break & Kit',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-909-club',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 32, { 0: true, 10: true, 16: true, 26: true }),
        makeDrumLane('sd', 32, {
          4: true,
          7: { velocity: 0.42 },
          9: { velocity: 0.48 },
          12: true,
          20: true,
          23: { velocity: 0.42 },
          25: { velocity: 0.5 },
          28: true,
        }),
        makeDrumLane('hh', 32, dnbHatHits),
        makeDrumLane('amen', 32, {
          0: { variant: 0, velocity: 0.5 },
          8: { variant: 2, velocity: 0.48 },
          14: { variant: 4, subdiv: 2, velocity: 0.52 },
          16: { variant: 1, velocity: 0.5 },
          24: { variant: 6, velocity: 0.48 },
          30: { variant: 7, subdiv: 2, velocity: 0.55 },
        }, { bank: '', gain: 0.65 }),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR909',
        gain: 0.86,
        clip: 0.92,
        orbit: 1,
      }),
      transforms: createDefaultTransforms({
        every: { enabled: true, cycles: 4, action: 'rev' },
      }),
    }),
    makeFrame({
      name: 'Reese Sub Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-reese',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 1,
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'supersaw' },
      cells: makeHeldChordCells(
        [
          { chord: 'a1', length: 2 },
          { chord: 'f1', length: 2 },
          { chord: 'd1', length: 2 },
          { chord: 'e1', length: 2 },
        ],
        8,
      ),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 1,
        detune: 0.38,
        gain: 0.82,
        lpf: 620,
        lpq: 4.5,
        sustain: 0.85,
        release: 0.25,
        shape: 0.22,
        orbit: 2,
        mods: {
          lpf: { enabled: true, wave: 'tri', min: 240, max: 1350, cycles: 4 },
        },
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Liquid Atmosphere Pad',
      color: roleColorToken('pad'),
      role: 'pad',
      presetId: 'pad-warm',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 2,
      source: { sound: 'supersaw' },
      cells: makeNoteCells(['Am9', 'Fmaj7', 'Dm9', 'Em7']),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.3,
        gain: 0.46,
        attack: 0.3,
        release: 0.9,
        sustain: 0.85,
        lpf: 2100,
        hpf: 240,
        room: 0.65,
        size: 3.4,
        delay: 0.35,
        pump: 0.35,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Shimmering Liquid Arp',
      color: roleColorToken('arp'),
      role: 'arp',
      presetId: 'arp-soft',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 4,
      muted: false,
      solo: false,
      stepsPerBar: 2,
      source: { sound: 'triangle' },
      arp: { enabled: true, mode: 'updown', rate: 1, rateDivision: '1/8', octaves: 2, gate: 0.85 },
      cells: makeNoteCells(['Am9', 'Fmaj7', 'Dm9', 'Em7']),
      params: createDefaultParams({
        sound: 'triangle',
        noteOctave: 4,
        decay: 0.24,
        sustain: 0.12,
        release: 0.28,
        lpf: 4400,
        room: 0.48,
        delay: 0.36,
        gain: 0.52,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Liquid Wind FX',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-wind',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'pink', bank: '' },
      cells: makeHeldChordCells([{ chord: 'pink', length: 8 }], 8),
      params: createDefaultParams({
        sound: 'pink',
        bank: '',
        lpf: 1200,
        lpq: 3,
        room: 0.7,
        size: 4.0,
        attack: 0.8,
        release: 1.2,
        gain: 0.42,
        orbit: 5,
        mods: { lpf: { enabled: true, wave: 'sine', min: 300, max: 2200, cycles: 4 } },
      }),
      texture: { filterMode: 'lpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const jungleProject = buildEdmSongSuite({
    id: 'proj_jungle',
    prefix: 'jng',
    name: 'Liquid DnB / Jungle',
    bpm: 172,
    key: { root: 'A', scale: 'minor' },
    loopBars: 2,
    grid: '1/16',
    swing: 0,
    dropFrames: jungleDrop,
  });

  // 6. Festival Future Bass (150 BPM, Eb major, 2 bars, 8% swing)
  const futureBassDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: '808 Trap / Future Kit',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-808-deep',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR808' },
      lanes: [
        makeDrumLane('bd', 32, { 0: true, 6: true, 14: true, 16: true, 22: true, 26: true }),
        makeDrumLane('sd', 32, { 8: true, 24: true }),
        makeDrumLane('cp', 32, { 8: { velocity: 0.85 }, 24: { velocity: 0.85 } }),
        makeDrumLane('hh', 32, {
          0: { velocity: 0.75 }, 2: { velocity: 0.65 }, 4: { velocity: 0.8 }, 6: { velocity: 0.65 },
          8: { velocity: 0.78 }, 10: { velocity: 0.65 }, 12: { subdiv: 2, velocity: 0.85 }, 14: { velocity: 0.7 },
          16: { velocity: 0.75 }, 18: { velocity: 0.65 }, 20: { velocity: 0.8 }, 22: { velocity: 0.65 },
          24: { velocity: 0.78 }, 26: { velocity: 0.65 }, 28: { subdiv: 3, velocity: 0.88 }, 30: { subdiv: 2, velocity: 0.9 },
        }),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR808',
        gain: 0.86,
        decay: 0.55,
        release: 0.45,
        lpf: 12000,
        orbit: 1,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: '808 Sub Punch',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-808-punch',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 1,
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'sine' },
      cells: makeNoteCells([
        'ab1', '~', 'ab1', '~', 'bb1', '~', 'bb1', '~',
        'c2', '~', 'c2', '~', 'eb2', '~', 'eb2', '~',
      ]),
      params: createDefaultParams({
        sound: 'sine',
        noteOctave: 1,
        decay: 0.55,
        sustain: 0.35,
        release: 0.28,
        shape: 0.22,
        lpf: 460,
        gain: 0.86,
        pump: 0.45,
        orbit: 2,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Future Bass Supersaws',
      color: roleColorToken('chords'),
      role: 'chords',
      presetId: 'chords-future-bass-saw',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'supersaw' },
      cells: makeHeldChordCells(
        [
          { chord: 'Abmaj7', length: 2 },
          { chord: 'Bb', length: 2 },
          { chord: 'Cm7', length: 2 },
          { chord: 'Eb', length: 2 },
        ],
        8,
      ),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.35,
        lpf: 4800,
        hpf: 160,
        attack: 0.04,
        decay: 0.45,
        sustain: 0.4,
        release: 0.3,
        room: 0.35,
        pump: 0.72,
        gain: 0.66,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Anthem Festival Lead',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-festival-supersaw',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      octave: 4,
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'supersaw' },
      cells: makeNoteCells([
        '0', '~', '2', '4', '~', '4', '5', '~',
        '4', '~', '2', '0', '~', '4', '7', '~',
      ]),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 4,
        detune: 0.38,
        lpf: 8500,
        hpf: 180,
        release: 0.26,
        room: 0.35,
        delay: 0.25,
        gain: 0.68,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Drop Uplifter FX',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-festival-uplifter',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'white', bank: '' },
      cells: makeHeldChordCells([{ chord: 'white', length: 8 }], 8),
      params: createDefaultParams({
        sound: 'white',
        bank: '',
        bpf: 1200,
        attack: 0.8,
        release: 0.5,
        room: 0.55,
        juxRev: true,
        gain: 0.42,
        orbit: 5,
        mods: { bpf: { enabled: true, wave: 'saw', min: 300, max: 6500, cycles: 4 } },
      }),
      texture: { filterMode: 'bpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const futureBassProject = buildEdmSongSuite({
    id: 'proj_future_bass',
    prefix: 'fb',
    name: 'Festival Future Bass',
    bpm: 150,
    key: { root: 'Eb', scale: 'major' },
    loopBars: 2,
    grid: '1/16',
    swing: 0.08,
    dropFrames: futureBassDrop,
  });

  // 7. Polyrhythmic Glitch IDM (122 BPM, D minor pentatonic, 1 bar)
  const idmDrop: [Frame, Frame, Frame, Frame, Frame] = [
    makeFrame({
      name: '5-Step Glitch Perc',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'perc-industrial-clang',
      muted: false,
      solo: false,
      stepsPerBar: 5,
      source: { sound: 'bd', bank: 'RolandTR808' },
      lanes: [
        makeDrumLane('bd', 5, { 0: true }),
        makeDrumLane('rim', 5, { 1: true }),
        makeDrumLane('hh', 5, { 2: { subdiv: 3 } }),
        makeDrumLane('cp', 5, { 3: { probability: 0.7 } }),
        makeDrumLane('lt', 5, { 4: true }),
      ],
      params: createDefaultParams({
        bank: 'RolandTR808',
        gain: 0.85,
        juxRev: true,
        orbit: 1,
      }),
      transforms: createDefaultTransforms({
        every: { enabled: true, cycles: 3, action: 'crush4' },
      }),
    }),
    makeFrame({
      name: '5-Step Euclid Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 5,
      source: { sound: 'sawtooth' },
      cells: makeNoteCells(['0', '2', '4', '-1', '3']),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 2,
        gain: 0.78,
        lpf: 850,
        lpq: 7,
        lpenv: 3.5,
        orbit: 2,
      }),
      transforms: createDefaultTransforms({ palindrome: true }),
    }),
    makeFrame({
      name: 'Glass Glitch Pad',
      color: roleColorToken('pad'),
      role: 'pad',
      presetId: 'pad-glass',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'triangle' },
      cells: makeNoteCells(['Dm7', 'Gm7', 'Am7', 'C']),
      params: createDefaultParams({
        sound: 'triangle',
        noteOctave: 3,
        fm: 0.5,
        fmh: 2,
        attack: 0.45,
        release: 1.0,
        sustain: 0.8,
        room: 0.65,
        size: 3.8,
        gain: 0.5,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: '6-Step Pentatonic Harp',
      color: roleColorToken('lead'),
      role: 'lead',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 6,
      source: { sound: 'triangle' },
      cells: makeNoteCells(['0', '0', '3', '0', '0', '4']),
      params: createDefaultParams({
        sound: 'triangle',
        noteOctave: 4,
        fm: 2.4,
        fmh: 3,
        gain: 0.66,
        lpf: 3600,
        room: 0.45,
        delay: 0.42,
        delayTime: 0.125,
        orbit: 4,
      }),
      transforms: createDefaultTransforms({
        off: { enabled: true, time: '1/8', semitones: 7 },
      }),
    }),
    makeFrame({
      name: 'Vinyl Crackle FX',
      color: roleColorToken('texture'),
      role: 'texture',
      presetId: 'texture-vinyl-crackle',
      pitchInput: 'none',
      key: { mode: 'free' },
      muted: true,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'crackle', bank: '' },
      cells: makeHeldChordCells([{ chord: 'crackle', length: 4 }], 4),
      params: createDefaultParams({
        sound: 'crackle',
        bank: '',
        lpf: 6500,
        hpf: 300,
        attack: 0.2,
        release: 0.4,
        gain: 0.45,
        orbit: 5,
      }),
      texture: { filterMode: 'lpf', movementCycles: 4 },
      transforms: createDefaultTransforms(),
    }),
  ];

  const idmProject = buildEdmSongSuite({
    id: 'proj_idm',
    prefix: 'idm',
    name: 'Polyrhythmic Glitch IDM',
    bpm: 122,
    key: { root: 'D', scale: 'minor pentatonic' },
    loopBars: 1,
    grid: '1/16',
    swing: 0.06,
    dropFrames: idmDrop,
  });

  // 8. Blank EDM Starter (128 BPM, C minor, 1 bar)
  const starterMain: Frame[] = [
    makeFrame({
      name: '909 Drums',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-909-club',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 16, { 0: true, 4: true, 8: true, 12: true }),
        makeDrumLane('cp', 16, { 4: true, 12: true }),
        makeDrumLane('hh', 16, { 2: true, 6: true, 10: true, 14: true }),
      ],
      params: createDefaultParams({ bank: 'RolandTR909', orbit: 1 }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Synth Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-melodic-rolling',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'sawtooth' },
      cells: makeNoteCells(['0', '~', '0', '2', '0', '~', '4', '~']),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 2,
        lpf: 900,
        lpq: 4,
        lpenv: 2.5,
        pump: 0.35,
        orbit: 2,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Pad Chords',
      color: roleColorToken('pad'),
      role: 'pad',
      presetId: 'pad-warm',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'supersaw' },
      cells: makeHeldChordCells(
        [
          { chord: 'Cm7', length: 2 },
          { chord: 'Abmaj7', length: 2 },
        ],
        4,
      ),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        attack: 0.4,
        release: 1.0,
        lpf: 1800,
        room: 0.5,
        gain: 0.48,
        pump: 0.4,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Pluck Lead',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-saw',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'sawtooth' },
      cells: makeNoteCells(['~', '4', '~', '~', '2', '~', '0', '~']),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 4,
        lpf: 3200,
        decay: 0.2,
        sustain: 0.1,
        delay: 0.28,
        gain: 0.6,
        orbit: 4,
      }),
      transforms: createDefaultTransforms(),
    }),
  ];

  const starterBreak = cloneFrames(starterMain);
  starterBreak[0].muted = true;
  starterBreak[2].params.room = 0.68;

  const cleanProject: StudioProject = {
    schemaVersion: 3,
    id: 'proj_init',
    name: 'Blank EDM Starter',
    bpm: 128,
    key: { root: 'C', scale: 'minor' },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(starterMain),
    activeSnapshotId: 'sc_init_1',
    customCodeOverride: null,
    snapshots: [
      makeSnapshot('sc_init_1', '1 · Main Loop', roleColorToken('drums'), 128, { root: 'C', scale: 'minor' }, starterMain),
      makeSnapshot('sc_init_2', '2 · Breakdown', roleColorToken('pad'), 128, { root: 'C', scale: 'minor' }, starterBreak),
    ],
    songBlocks: [
      { id: 'blk_init_1', snapshotId: 'sc_init_1', bars: 4 },
      { id: 'blk_init_2', snapshotId: 'sc_init_2', bars: 4 },
    ],
  };

  // 0. Start here — simple 2-track sketchbook starter (120 BPM, C minor, 1 bar)
  const startHereVerse: Frame[] = [
    makeFrame({
      name: 'Drums',
      color: roleColorToken('drums'),
      role: 'drums',
      presetId: 'drums-909-club',
      muted: false,
      solo: false,
      stepsPerBar: 16,
      source: { sound: 'bd', bank: 'RolandTR909' },
      lanes: [
        makeDrumLane('bd', 16, { 0: true, 4: true, 8: true, 12: true }),
        makeDrumLane('cp', 16, { 4: true, 12: true }),
        makeDrumLane('hh', 16, { 2: true, 6: true, 10: true, 14: true }),
      ],
      params: createDefaultParams({
        sound: 'bd',
        bank: 'RolandTR909',
        gain: 0.82,
        lpf: 14000,
        orbit: 1,
      }),
      transforms: createDefaultTransforms(),
    }),
    makeFrame({
      name: 'Bass',
      color: roleColorToken('bass'),
      role: 'bass',
      presetId: 'bass-melodic-rolling',
      pitchInput: 'degrees',
      key: { mode: 'follow' },
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'sawtooth' },
      cells: makeNoteCells(['0', '~', '0', '2', '3', '~', '2', '~']),
      params: createDefaultParams({
        sound: 'sawtooth',
        noteOctave: 2,
        gain: 0.72,
        decay: 0.2,
        sustain: 0.22,
        release: 0.12,
        lpf: 780,
        lpq: 3.2,
        lpenv: 2.2,
        pump: 0.25,
        orbit: 2,
      }),
      transforms: createDefaultTransforms(),
    }),
  ];

  const startHereChorus = cloneFrames(startHereVerse);
  startHereChorus[1].params.lpf = 1450;
  startHereChorus[1].params.gain = 0.78;
  startHereChorus[1].params.pump = 0.4;

  const startHereProject: StudioProject = {
    schemaVersion: 3,
    id: 'proj_start_here',
    name: 'Start here',
    bpm: 120,
    key: { root: 'C', scale: 'minor' },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(startHereVerse),
    activeSnapshotId: 'sc_start_verse',
    customCodeOverride: null,
    snapshots: [
      makeSnapshot('sc_start_verse', '1 · Verse', roleColorToken('drums'), 120, { root: 'C', scale: 'minor' }, startHereVerse),
      makeSnapshot('sc_start_chorus', '2 · Chorus', roleColorToken('lead'), 120, { root: 'C', scale: 'minor' }, startHereChorus),
    ],
    songBlocks: [
      { id: 'blk_start_1', snapshotId: 'sc_start_verse', bars: 4 },
      { id: 'blk_start_2', snapshotId: 'sc_start_chorus', bars: 4 },
    ],
  };

  return [
    startHereProject,
    technoProject,
    tranceDawnProject,
    houseProject,
    ukgProject,
    jungleProject,
    futureBassProject,
    idmProject,
    cleanProject,
  ];
}
