import {
  defaultKeyModeForRole,
  defaultPitchInputForRole,
  makeEmptyCell,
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

export interface IntroSandboxMeta {
  id: string;
  stepNumber: number;
  shortTitle: string;
  title: string;
  minutes: string;
  optional?: boolean;
  summary: string;
  coachTip: string;
  suggestedMode: 'make' | 'jam' | 'song';
  openCodeOnLoad?: boolean;
  ctaLabel?: string;
  ctaAction?: 'jam' | 'song' | 'code';
  nextId: string | null;
}

export const INTRO_SANDBOX_META: ReadonlyArray<IntroSandboxMeta> = [
  {
    id: 'sandbox_first_beat',
    stepNumber: 1,
    shortTitle: 'Your first beat',
    title: '1. Your first beat',
    minutes: '~1 min',
    summary: 'One drum rack with empty hi-hat spots ready to tap.',
    coachTip: 'Press Play, then click a couple of empty dots on the Closed Hat row to finish the groove.',
    suggestedMode: 'make',
    nextId: 'sandbox_bassline',
  },
  {
    id: 'sandbox_bassline',
    stepNumber: 2,
    shortTitle: 'Add a bassline',
    title: '2. Add a bassline',
    minutes: '~1 min',
    summary: 'Drums plus an in-key bass with room to add extra notes.',
    coachTip: 'Click empty dots on the Bass row — every note stays in key automatically.',
    suggestedMode: 'make',
    nextId: 'sandbox_lead',
  },
  {
    id: 'sandbox_lead',
    stepNumber: 3,
    shortTitle: 'A catchy lead',
    title: '3. A catchy lead',
    minutes: '~2 min',
    summary: 'A bright pluck hook over drums and bass, great for jamming.',
    coachTip: 'Press Play and add notes to the Lead row, or click Try Jam to play the melody live.',
    suggestedMode: 'make',
    ctaLabel: 'Try Jam',
    ctaAction: 'jam',
    nextId: 'sandbox_chords',
  },
  {
    id: 'sandbox_chords',
    stepNumber: 4,
    shortTitle: 'Chords that sound good',
    title: '4. Chords that sound good',
    minutes: '~2 min',
    summary: 'A warm 4-chord progression locked to a relaxed beat.',
    coachTip: 'Press Play to hear the 4-chord loop, then try Tone or Space knobs on the Chords track.',
    suggestedMode: 'make',
    nextId: 'sandbox_intro_chorus',
  },
  {
    id: 'sandbox_intro_chorus',
    stepNumber: 5,
    shortTitle: 'Intro & chorus',
    title: '5. Make an intro and a chorus',
    minutes: '~2 min',
    summary: 'Two contrasting sections so you can hear the energy lift.',
    coachTip: 'Press Play, then switch between 1 Intro and 2 Chorus above your tracks to hear the lift.',
    suggestedMode: 'make',
    ctaLabel: 'See in Song',
    ctaAction: 'song',
    nextId: 'sandbox_full_song',
  },
  {
    id: 'sandbox_full_song',
    stepNumber: 6,
    shortTitle: 'Play it as a song',
    title: '6. Play it as a song',
    minutes: '~2 min',
    summary: 'Intro, Verse, and Chorus arranged into a 28-bar timeline.',
    coachTip: 'Press Play Song to hear the full arrangement, or drag any block left or right to reorder.',
    suggestedMode: 'song',
    nextId: 'sandbox_peek_code',
  },
  {
    id: 'sandbox_peek_code',
    stepNumber: 7,
    shortTitle: 'Peek at the code',
    title: '7. Peek at the code',
    minutes: '~1 min',
    optional: true,
    summary: 'Two simple tracks next to the live Strudel code they write.',
    coachTip: 'Tap dots on Drums or Bass and watch the matching Strudel line update live on the right.',
    suggestedMode: 'make',
    openCodeOnLoad: true,
    ctaLabel: 'Toggle Code',
    ctaAction: 'code',
    nextId: null,
  },
];

export const INTRO_SANDBOX_IDS: ReadonlySet<string> = new Set(
  INTRO_SANDBOX_META.map((m) => m.id),
);

const META_BY_ID = new Map<string, IntroSandboxMeta>(
  INTRO_SANDBOX_META.map((m) => [m.id, m]),
);

export function getSandboxMeta(projectId: string): IntroSandboxMeta | undefined {
  return META_BY_ID.get(projectId);
}

// Deterministic cell, lane, and frame builders (zero Date.now / Math.random)
function detCell(id: string, notes: string[], extra?: Partial<Cell>): Cell {
  return {
    id,
    notes,
    length: 1,
    active: notes.length > 0,
    ...extra,
  };
}

function detEmpty(id: string): Cell {
  return {
    ...makeEmptyCell(),
    id,
  };
}

function detDrumLane(
  idPrefix: string,
  sound: string,
  stepCount: number,
  hits: Record<number, true | Partial<Cell>>,
  laneOpts?: Partial<Pick<Lane, 'gain' | 'tune' | 'mute' | 'bank'>>,
): Lane {
  const cells: Cell[] = Array.from({ length: stepCount }, (_, idx) => {
    const spec = hits[idx];
    const cid = `${idPrefix}_${idx}`;
    if (!spec) return detEmpty(cid);
    if (spec === true) return detCell(cid, [sound]);
    return detCell(cid, [sound], spec);
  });
  return {
    id: `${idPrefix}_lane`,
    sound,
    cells,
    ...laneOpts,
  };
}

function detNoteCells(idPrefix: string, tokens: readonly string[]): Cell[] {
  return tokens.map((tok, idx) => {
    const cid = `${idPrefix}_${idx}`;
    if (!tok || tok === '~') return detEmpty(cid);
    return detCell(cid, [tok]);
  });
}

function cloneFrames(frames: Frame[]): Frame[] {
  return JSON.parse(JSON.stringify(frames)) as Frame[];
}

function makeDetFrame(
  partial: Omit<
    Frame,
    'rawMini' | 'useRawMini' | 'customCode' | 'source' | 'pitchInput' | 'key' | 'octave'
  > &
    Partial<
      Pick<
        Frame,
        'rawMini' | 'useRawMini' | 'customCode' | 'source' | 'pitchInput' | 'key' | 'octave'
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

function makeSnapshot(
  id: string,
  name: string,
  color: string,
  bpm: number,
  key: ProjectKey,
  frames: Frame[],
  loopBars: LoopBars = 1,
  grid: GridResolution = '1/16',
): Snapshot {
  return {
    id,
    name,
    color,
    bpm,
    key: { ...key },
    loopBars,
    grid,
    frames: cloneFrames(frames),
  };
}

function makeDrumsFrame(
  id: string,
  lanes: {
    bd: Record<number, true | Partial<Cell>>;
    cp: Record<number, true | Partial<Cell>>;
    hh: Record<number, true | Partial<Cell>>;
  },
  cpMute = false,
): Frame {
  return makeDetFrame({
    id,
    name: 'Drums',
    color: roleColorToken('drums'),
    role: 'drums',
    presetId: 'drums-909-club',
    muted: false,
    solo: false,
    stepsPerBar: 16,
    source: { sound: 'bd', bank: 'RolandTR909' },
    lanes: [
      detDrumLane(`${id}_bd`, 'bd', 16, lanes.bd),
      detDrumLane(`${id}_cp`, 'cp', 16, lanes.cp, cpMute ? { mute: true } : undefined),
      detDrumLane(`${id}_hh`, 'hh', 16, lanes.hh),
    ],
    params: createDefaultParams({
      sound: 'bd',
      bank: 'RolandTR909',
      gain: 0.82,
      lpf: 14000,
      orbit: 1,
    }),
    transforms: createDefaultTransforms(),
  });
}

function makeBassFrame(
  id: string,
  tokens: readonly string[],
  overrides?: Partial<Frame['params']>,
): Frame {
  return makeDetFrame({
    id,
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
    cells: detNoteCells(`${id}_c`, tokens),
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
      ...overrides,
    }),
    transforms: createDefaultTransforms(),
  });
}

/**
 * Returns 7 short, deterministic v3 starter sandboxes designed to teach one idea each
 * in under 2 minutes, keeping full genre suites separate under Examples.
 */
export function createIntroSandboxes(): StudioProject[] {
  const cMinor: ProjectKey = { root: 'C', scale: 'minor' };
  const aMinor: ProjectKey = { root: 'A', scale: 'minor' };

  // 1. Your first beat
  const sb1Frames: Frame[] = [
    makeDrumsFrame('frm_sb1_drums', {
      bd: { 0: true, 4: true, 8: true, 12: true },
      cp: { 4: true, 12: true },
      hh: { 2: true, 6: true },
    }),
  ];
  const sb1: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_first_beat',
    name: '1. Your first beat',
    bpm: 120,
    key: { ...cMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb1Frames),
    activeSnapshotId: 'sc_sb1_beat',
    customCodeOverride: null,
    snapshots: [makeSnapshot('sc_sb1_beat', '1 · Beat', roleColorToken('drums'), 120, cMinor, sb1Frames)],
    songBlocks: [{ id: 'blk_sb1_1', snapshotId: 'sc_sb1_beat', bars: 4 }],
  };

  // 2. Add a bassline
  const sb2Frames: Frame[] = [
    makeDrumsFrame('frm_sb2_drums', {
      bd: { 0: true, 4: true, 8: true, 12: true },
      cp: { 4: true, 12: true },
      hh: { 2: true, 6: true, 10: true, 14: true },
    }),
    makeBassFrame('frm_sb2_bass', ['0', '~', '0', '2', '3', '~', '~', '~']),
  ];
  const sb2: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_bassline',
    name: '2. Add a bassline',
    bpm: 120,
    key: { ...cMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb2Frames),
    activeSnapshotId: 'sc_sb2_groove',
    customCodeOverride: null,
    snapshots: [makeSnapshot('sc_sb2_groove', '1 · Groove', roleColorToken('bass'), 120, cMinor, sb2Frames)],
    songBlocks: [{ id: 'blk_sb2_1', snapshotId: 'sc_sb2_groove', bars: 4 }],
  };

  // 3. A catchy lead
  const sb3Frames: Frame[] = [
    makeDrumsFrame('frm_sb3_drums', {
      bd: { 0: true, 4: true, 8: true, 12: true },
      cp: { 4: true, 12: true },
      hh: { 2: true, 6: true, 10: true, 14: true },
    }),
    makeBassFrame('frm_sb3_bass', ['0', '~', '0', '~', '5', '~', '3', '~']),
    makeDetFrame({
      id: 'frm_sb3_lead',
      name: 'Lead',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-trance-pluck',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 4,
      muted: false,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'triangle' },
      cells: detNoteCells('frm_sb3_lead_c', ['a4', '~', 'c5', 'e5', '~', '~', '~', '~']),
      params: createDefaultParams({
        sound: 'triangle',
        noteOctave: 4,
        gain: 0.62,
        decay: 0.22,
        sustain: 0.16,
        release: 0.18,
        lpf: 2600,
        room: 0.25,
        delay: 0.2,
        delayTime: 0.25,
        delayFeedback: 0.3,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
  ];
  const sb3: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_lead',
    name: '3. A catchy lead',
    bpm: 122,
    key: { ...aMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb3Frames),
    activeSnapshotId: 'sc_sb3_hook',
    customCodeOverride: null,
    snapshots: [makeSnapshot('sc_sb3_hook', '1 · Hook', roleColorToken('lead'), 122, aMinor, sb3Frames)],
    songBlocks: [{ id: 'blk_sb3_1', snapshotId: 'sc_sb3_hook', bars: 4 }],
  };

  // 4. Chords that sound good
  const sb4Frames: Frame[] = [
    makeDrumsFrame('frm_sb4_drums', {
      bd: { 0: true, 6: true, 8: true },
      cp: { 4: true, 12: true },
      hh: { 2: true, 6: true, 10: true, 14: true },
    }),
    makeDetFrame({
      id: 'frm_sb4_chords',
      name: 'Chords',
      color: roleColorToken('chords'),
      role: 'chords',
      presetId: 'chords-warm-keys',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'supersaw' },
      cells: detNoteCells('frm_sb4_chords_c', ['Cm7', 'Abmaj7', 'Fm7', 'Gm7']),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.22,
        gain: 0.52,
        attack: 0.04,
        decay: 0.28,
        sustain: 0.48,
        release: 0.35,
        lpf: 1650,
        room: 0.45,
        size: 2.4,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
  ];
  const sb4: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_chords',
    name: '4. Chords that sound good',
    bpm: 108,
    key: { ...cMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb4Frames),
    activeSnapshotId: 'sc_sb4_chords',
    customCodeOverride: null,
    snapshots: [makeSnapshot('sc_sb4_chords', '1 · Chords', roleColorToken('chords'), 108, cMinor, sb4Frames)],
    songBlocks: [{ id: 'blk_sb4_1', snapshotId: 'sc_sb4_chords', bars: 4 }],
  };

  // 5. Make an intro and a chorus
  const sb5Intro: Frame[] = [
    makeDrumsFrame(
      'frm_sb5_drums',
      {
        bd: { 0: true, 4: true, 8: true, 12: true },
        cp: { 4: true, 12: true },
        hh: { 2: true, 6: true, 10: true, 14: true },
      },
      true,
    ),
    makeBassFrame('frm_sb5_bass', ['0', '~', '0', '2', '3', '~', '2', '~'], {
      lpf: 420,
      pump: 0.15,
    }),
    makeDetFrame({
      id: 'frm_sb5_chords',
      name: 'Chords',
      color: roleColorToken('chords'),
      role: 'chords',
      presetId: 'chords-warm-keys',
      pitchInput: 'chords',
      key: { mode: 'follow' },
      octave: 3,
      muted: false,
      solo: false,
      stepsPerBar: 4,
      source: { sound: 'supersaw' },
      cells: detNoteCells('frm_sb5_chords_c', ['Cm7', 'Abmaj7', 'Fm7', 'Gm7']),
      params: createDefaultParams({
        sound: 'supersaw',
        noteOctave: 3,
        detune: 0.24,
        gain: 0.44,
        attack: 0.04,
        decay: 0.25,
        sustain: 0.42,
        release: 0.3,
        lpf: 950,
        room: 0.42,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
  ];
  const sb5Chorus = cloneFrames(sb5Intro);
  if (sb5Chorus[0].lanes?.[1]) {
    sb5Chorus[0].lanes[1].mute = false;
  }
  sb5Chorus[1].params.lpf = 1500;
  sb5Chorus[1].params.pump = 0.35;
  sb5Chorus[2].params.lpf = 2500;
  sb5Chorus[2].params.gain = 0.54;
  sb5Chorus[2].params.pump = 0.35;

  const sb5: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_intro_chorus',
    name: '5. Make an intro and a chorus',
    bpm: 124,
    key: { ...cMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb5Intro),
    activeSnapshotId: 'sc_sb5_intro',
    customCodeOverride: null,
    snapshots: [
      makeSnapshot('sc_sb5_intro', '1 · Intro', roleColorToken('texture'), 124, cMinor, sb5Intro),
      makeSnapshot('sc_sb5_chorus', '2 · Chorus', roleColorToken('lead'), 124, cMinor, sb5Chorus),
    ],
    songBlocks: [
      { id: 'blk_sb5_1', snapshotId: 'sc_sb5_intro', bars: 4 },
      { id: 'blk_sb5_2', snapshotId: 'sc_sb5_chorus', bars: 4 },
    ],
  };

  // 6. Play it as a song
  const sb6Verse: Frame[] = [
    makeDrumsFrame('frm_sb6_drums', {
      bd: { 0: true, 4: true, 8: true, 12: true },
      cp: { 4: true, 12: true },
      hh: { 2: true, 6: true, 10: true, 14: true },
    }),
    makeBassFrame('frm_sb6_bass', ['0', '~', '0', '2', '3', '~', '2', '~']),
    makeDetFrame({
      id: 'frm_sb6_lead',
      name: 'Lead',
      color: roleColorToken('lead'),
      role: 'lead',
      presetId: 'lead-trance-pluck',
      pitchInput: 'notes',
      key: { mode: 'follow' },
      octave: 4,
      muted: true,
      solo: false,
      stepsPerBar: 8,
      source: { sound: 'triangle' },
      cells: detNoteCells('frm_sb6_lead_c', ['c5', '~', 'eb5', 'g5', 'f5', '~', 'eb5', 'd5']),
      params: createDefaultParams({
        sound: 'triangle',
        noteOctave: 4,
        gain: 0.58,
        decay: 0.2,
        sustain: 0.14,
        release: 0.18,
        lpf: 2400,
        room: 0.28,
        delay: 0.22,
        delayTime: 0.25,
        delayFeedback: 0.32,
        orbit: 3,
      }),
      transforms: createDefaultTransforms(),
    }),
  ];
  const sb6Intro = cloneFrames(sb6Verse);
  if (sb6Intro[0].lanes?.[1]) sb6Intro[0].lanes[1].mute = true;
  sb6Intro[1].params.lpf = 440;
  sb6Intro[2].muted = true;

  const sb6Chorus = cloneFrames(sb6Verse);
  sb6Chorus[1].params.lpf = 1400;
  sb6Chorus[1].params.pump = 0.4;
  sb6Chorus[2].muted = false;
  sb6Chorus[2].params.lpf = 3200;

  const sb6: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_full_song',
    name: '6. Play it as a song',
    bpm: 124,
    key: { ...cMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb6Chorus),
    activeSnapshotId: 'sc_sb6_chorus',
    customCodeOverride: null,
    snapshots: [
      makeSnapshot('sc_sb6_intro', '1 · Intro', roleColorToken('texture'), 124, cMinor, sb6Intro),
      makeSnapshot('sc_sb6_verse', '2 · Verse', roleColorToken('drums'), 124, cMinor, sb6Verse),
      makeSnapshot('sc_sb6_chorus', '3 · Chorus', roleColorToken('lead'), 124, cMinor, sb6Chorus),
    ],
    songBlocks: [
      { id: 'blk_sb6_1', snapshotId: 'sc_sb6_intro', bars: 4 },
      { id: 'blk_sb6_2', snapshotId: 'sc_sb6_verse', bars: 4 },
      { id: 'blk_sb6_3', snapshotId: 'sc_sb6_chorus', bars: 8 },
      { id: 'blk_sb6_4', snapshotId: 'sc_sb6_verse', bars: 4 },
      { id: 'blk_sb6_5', snapshotId: 'sc_sb6_chorus', bars: 8 },
    ],
  };

  // 7. Peek at the code (optional)
  const sb7Frames: Frame[] = [
    makeDrumsFrame('frm_sb7_drums', {
      bd: { 0: true, 4: true, 8: true, 12: true },
      cp: { 4: true, 12: true },
      hh: { 2: true, 6: true, 10: true, 14: true },
    }),
    makeBassFrame('frm_sb7_bass', ['0', '~', '0', '2', '3', '~', '2', '~']),
  ];
  const sb7: StudioProject = {
    schemaVersion: 3,
    id: 'sandbox_peek_code',
    name: '7. Peek at the code',
    bpm: 120,
    key: { ...cMinor },
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    frames: cloneFrames(sb7Frames),
    activeSnapshotId: 'sc_sb7_sketch',
    customCodeOverride: null,
    snapshots: [makeSnapshot('sc_sb7_sketch', '1 · Sketch', roleColorToken('arp'), 120, cMinor, sb7Frames)],
    songBlocks: [{ id: 'blk_sb7_1', snapshotId: 'sc_sb7_sketch', bars: 4 }],
  };

  return [sb1, sb2, sb3, sb4, sb5, sb6, sb7];
}
