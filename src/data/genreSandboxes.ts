import {
  makeEmptyCell,
  roleColorToken,
} from '../engine/frameHelpers';
import type {
  Cell,
  Frame,
  FrameParams,
  Lane,
  ProjectKey,
  RoleId,
  Snapshot,
  StudioProject,
} from '../types/studio';
import { createDefaultParams, createDefaultTransforms } from './soundCatalog';

export type GenreSeedPocket = 'four-on-floor' | 'halftime' | 'breakbeat' | 'laidback';

export interface GenreDrumLaneSpec {
  sound: string;
  hits: Record<number, true | Partial<Cell>>;
  laneOpts?: Partial<Pick<Lane, 'gain' | 'tune' | 'mute' | 'bank'>>;
}

export interface GenreSoundProfile {
  id: string;
  projectId: string;
  name: string;
  tagline: string;
  bpm: number;
  key: ProjectKey;
  swing: number;
  seedPocket: GenreSeedPocket;
  /** Curated preset ID from ROLE_PRESETS for every instrument role in this genre. */
  rolePresets: Record<RoleId, string>;
  /** Standard 1-bar (16-step, 1/16) drum formation that opens ready to jam over. */
  drumName: string;
  drumBank: string;
  drumParams?: Partial<FrameParams>;
  drumLanes: ReadonlyArray<GenreDrumLaneSpec>;
}

export const BLANK_PROJECT_ID = 'sandbox_empty';

export const GENRE_SOUND_PROFILES: ReadonlyArray<GenreSoundProfile> = [
  {
    id: 'house',
    projectId: 'sandbox_genre_house',
    name: 'House',
    tagline: '126 BPM · 909 four-on-the-floor pocket, FM bass & organ stabs',
    bpm: 126,
    key: { root: 'A', scale: 'minor' },
    swing: 0.12,
    seedPocket: 'four-on-floor',
    rolePresets: {
      drums: 'drums-tech-house-punch',
      percussion: 'perc-tribal-groove',
      bass: 'bass-fm-donk',
      lead: 'lead-fm-bell',
      chords: 'chords-deep-house-organ',
      pad: 'pad-warm',
      arp: 'arp-pluck',
      sampler: 'sampler-break-125',
      texture: 'texture-downlifter',
    },
    drumName: '909 House Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.84, clip: 0.78, hpf: 35, lpf: 15000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 4: true, 8: true, 12: true } },
      { sound: 'cp', hits: { 4: true, 12: true } },
      { sound: 'oh', hits: { 2: { velocity: 0.85 }, 6: { velocity: 0.82 }, 10: { velocity: 0.85 }, 14: { velocity: 0.82 } } },
      { sound: 'hh', hits: { 3: { velocity: 0.55 }, 7: { velocity: 0.52 }, 11: { velocity: 0.55 }, 15: { velocity: 0.65 } } },
    ],
  },
  {
    id: 'techno',
    projectId: 'sandbox_genre_techno',
    name: 'Techno',
    tagline: '134 BPM · Driving 909 warehouse kick, 303 acid & dub echoes',
    bpm: 134,
    key: { root: 'C', scale: 'minor' },
    swing: 0.04,
    seedPocket: 'four-on-floor',
    rolePresets: {
      drums: 'drums-warehouse-rave',
      percussion: 'perc-industrial-clang',
      bass: 'bass-acid-303',
      lead: 'lead-acid-scream',
      chords: 'chords-dub-echo-stab',
      pad: 'pad-dark-drone',
      arp: 'arp-melodic-techno',
      sampler: 'sampler-break-125',
      texture: 'texture-riser',
    },
    drumName: '909 Techno Rack',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.82, shape: 0.14, lpf: 13000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 4: true, 8: true, 12: true } },
      { sound: 'cp', hits: { 4: true, 12: { velocity: 0.92 } } },
      { sound: 'oh', hits: { 2: { variant: 1, velocity: 0.84 }, 6: { variant: 1, velocity: 0.82 }, 10: { variant: 1, velocity: 0.84 }, 14: { variant: 1, velocity: 0.8 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.5 }, 3: { velocity: 0.48 }, 6: { velocity: 0.72 }, 8: { velocity: 0.5 }, 11: { velocity: 0.48 }, 14: { velocity: 0.78 } } },
    ],
  },
  {
    id: 'trance',
    projectId: 'sandbox_genre_trance',
    name: 'Trance',
    tagline: '138 BPM · Uplifting 909 pulse, rolling saw bass & shimmer pads',
    bpm: 138,
    key: { root: 'A', scale: 'minor' },
    swing: 0,
    seedPocket: 'four-on-floor',
    rolePresets: {
      drums: 'drums-909-club',
      percussion: 'perc-808',
      bass: 'bass-melodic-rolling',
      lead: 'lead-trance-pluck',
      chords: 'chords-super-stab',
      pad: 'pad-euphoric-shimmer',
      arp: 'arp-trance-gate',
      sampler: 'sampler-break-125',
      texture: 'texture-festival-uplifter',
    },
    drumName: '909 Trance Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.82, lpf: 16000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 4: true, 8: true, 12: true } },
      { sound: 'cp', hits: { 4: true, 12: true } },
      { sound: 'oh', hits: { 2: { velocity: 0.86 }, 6: { velocity: 0.86 }, 10: { velocity: 0.86 }, 14: { velocity: 0.86 } } },
      {
        sound: 'hh',
        hits: {
          0: { velocity: 0.78 }, 1: { velocity: 0.42 }, 2: { velocity: 0.62 }, 3: { velocity: 0.42 },
          4: { velocity: 0.78 }, 5: { velocity: 0.42 }, 6: { velocity: 0.62 }, 7: { velocity: 0.42 },
          8: { velocity: 0.78 }, 9: { velocity: 0.42 }, 10: { velocity: 0.62 }, 11: { velocity: 0.42 },
          12: { velocity: 0.78 }, 13: { velocity: 0.42 }, 14: { velocity: 0.62 }, 15: { velocity: 0.42 },
        },
      },
    ],
  },
  {
    id: 'uk-garage',
    projectId: 'sandbox_genre_ukg',
    name: 'UK Garage',
    tagline: '132 BPM · Swung 2-step skip, wobble bass & lush 9th chords',
    bpm: 132,
    key: { root: 'F', scale: 'dorian' },
    swing: 0.18,
    seedPocket: 'breakbeat',
    rolePresets: {
      drums: 'drums-909-club',
      percussion: 'perc-latin',
      bass: 'bass-ukg-wobble',
      lead: 'lead-chip-square',
      chords: 'chords-house-piano',
      pad: 'pad-warm',
      arp: 'arp-pluck',
      sampler: 'sampler-break-125',
      texture: 'texture-riser',
    },
    drumName: '2-Step UKG Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.85, lpf: 15500 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 10: true } },
      { sound: 'sd', hits: { 4: true, 7: { velocity: 0.48 }, 12: true } },
      { sound: 'hh', hits: { 0: { velocity: 0.8 }, 2: { velocity: 0.68 }, 4: { velocity: 0.76 }, 6: { velocity: 0.78 }, 8: { velocity: 0.78 }, 10: { velocity: 0.68 }, 12: { velocity: 0.82 }, 14: { velocity: 0.66 } } },
      { sound: 'rim', hits: { 3: { velocity: 0.7 }, 11: { velocity: 0.65 }, 15: { velocity: 0.72 } } },
    ],
  },
  {
    id: 'dnb',
    projectId: 'sandbox_genre_dnb',
    name: 'Drum & Bass',
    tagline: '172 BPM · Fast 2-step break, Reese sub & liquid atmospheres',
    bpm: 172,
    key: { root: 'A', scale: 'minor' },
    swing: 0,
    seedPocket: 'breakbeat',
    rolePresets: {
      drums: 'drums-909-club',
      percussion: 'perc-metallic',
      bass: 'bass-reese',
      lead: 'lead-saw',
      chords: 'chords-warm-keys',
      pad: 'pad-warm',
      arp: 'arp-soft',
      sampler: 'sampler-amen-chop',
      texture: 'texture-wind',
    },
    drumName: 'DnB Break Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.85, clip: 0.92, lpf: 16000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 10: true } },
      { sound: 'sd', hits: { 4: true, 7: { velocity: 0.44 }, 9: { velocity: 0.5 }, 12: true } },
      { sound: 'hh', hits: { 0: { velocity: 0.84 }, 2: { velocity: 0.62 }, 4: { velocity: 0.84 }, 6: { velocity: 0.62 }, 8: { velocity: 0.84 }, 10: { velocity: 0.62 }, 12: { velocity: 0.84 }, 14: { velocity: 0.62 } } },
      { sound: 'oh', hits: { 14: { velocity: 0.6 } } },
    ],
  },
  {
    id: 'dubstep',
    projectId: 'sandbox_genre_dubstep',
    name: 'Dubstep',
    tagline: '140 BPM · Heavy half-time stomp, wobble bass & dark sub weight',
    bpm: 140,
    key: { root: 'F', scale: 'minor' },
    swing: 0,
    seedPocket: 'halftime',
    rolePresets: {
      drums: 'drums-warehouse-rave',
      percussion: 'perc-industrial-clang',
      bass: 'bass-ukg-wobble',
      lead: 'lead-acid-scream',
      chords: 'chords-dub-echo-stab',
      pad: 'pad-dark-drone',
      arp: 'arp-bright',
      sampler: 'sampler-amen-chop',
      texture: 'texture-sub-impact',
    },
    drumName: 'Half-Time Dubstep Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.86, shape: 0.14, room: 0.14, lpf: 14000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 10: { velocity: 0.72 } } },
      { sound: 'sd', hits: { 8: true } },
      { sound: 'cp', hits: { 8: { velocity: 0.75 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.75 }, 2: { velocity: 0.52 }, 4: { velocity: 0.78 }, 6: { velocity: 0.55 }, 8: { velocity: 0.75 }, 10: { velocity: 0.52 }, 12: { velocity: 0.78 }, 14: { velocity: 0.62 } } },
    ],
  },
  {
    id: 'trap',
    projectId: 'sandbox_genre_trap',
    name: 'Trap',
    tagline: '144 BPM · Half-time 808 bounce, crisp hat rolls & sub punch',
    bpm: 144,
    key: { root: 'C', scale: 'minor' },
    swing: 0,
    seedPocket: 'halftime',
    rolePresets: {
      drums: 'drums-808-deep',
      percussion: 'perc-808',
      bass: 'bass-808-punch',
      lead: 'lead-fm-bell',
      chords: 'chords-warm-keys',
      pad: 'pad-dark-drone',
      arp: 'arp-pluck',
      sampler: 'sampler-tabla-slices',
      texture: 'texture-sub-impact',
    },
    drumName: '808 Trap Kit',
    drumBank: 'RolandTR808',
    drumParams: { gain: 0.86, decay: 0.5, release: 0.4, lpf: 13500 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 6: { velocity: 0.9 }, 10: true } },
      { sound: 'sd', hits: { 8: true } },
      { sound: 'cp', hits: { 8: { velocity: 0.85 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.76 }, 2: { velocity: 0.64 }, 4: { velocity: 0.8 }, 6: { velocity: 0.64 }, 8: { velocity: 0.78 }, 10: { velocity: 0.64 }, 12: { velocity: 0.82 }, 14: { velocity: 0.86, subdiv: 2 } } },
    ],
  },
  {
    id: 'future-bass',
    projectId: 'sandbox_genre_future_bass',
    name: 'Future Bass',
    tagline: '150 BPM · Half-time 808 snap, lush supersaw stacks & soaring leads',
    bpm: 150,
    key: { root: 'Eb', scale: 'major' },
    swing: 0.08,
    seedPocket: 'halftime',
    rolePresets: {
      drums: 'drums-808-deep',
      percussion: 'perc-808',
      bass: 'bass-808-punch',
      lead: 'lead-festival-supersaw',
      chords: 'chords-future-bass-saw',
      pad: 'pad-euphoric-shimmer',
      arp: 'arp-bright',
      sampler: 'sampler-break-125',
      texture: 'texture-festival-uplifter',
    },
    drumName: '808 Future Kit',
    drumBank: 'RolandTR808',
    drumParams: { gain: 0.85, decay: 0.5, release: 0.4, lpf: 13000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 6: true, 14: { velocity: 0.88 } } },
      { sound: 'sd', hits: { 8: true } },
      { sound: 'cp', hits: { 8: { velocity: 0.85 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.74 }, 2: { velocity: 0.62 }, 4: { velocity: 0.78 }, 6: { velocity: 0.62 }, 8: { velocity: 0.76 }, 10: { velocity: 0.62 }, 12: { velocity: 0.82, subdiv: 2 }, 14: { velocity: 0.7 } } },
    ],
  },
  {
    id: 'hardstyle',
    projectId: 'sandbox_genre_hardstyle',
    name: 'Hardstyle',
    tagline: '150 BPM · Driven 4x4 rave kicks, raw leads & festival supersaws',
    bpm: 150,
    key: { root: 'G', scale: 'minor' },
    swing: 0,
    seedPocket: 'four-on-floor',
    rolePresets: {
      drums: 'drums-warehouse-rave',
      percussion: 'perc-industrial-clang',
      bass: 'bass-acid-303',
      lead: 'lead-festival-supersaw',
      chords: 'chords-rave-stab',
      pad: 'pad-euphoric-shimmer',
      arp: 'arp-trance-gate',
      sampler: 'sampler-amen-chop',
      texture: 'texture-festival-uplifter',
    },
    drumName: '909 Hardstyle Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.86, shape: 0.24, distort: 0.14, lpf: 13500 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 4: true, 8: true, 12: true } },
      { sound: 'cp', hits: { 4: true, 12: true } },
      { sound: 'oh', hits: { 2: { velocity: 0.88 }, 6: { velocity: 0.88 }, 10: { velocity: 0.88 }, 14: { velocity: 0.88 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.65 }, 4: { velocity: 0.65 }, 8: { velocity: 0.65 }, 12: { velocity: 0.65 }, 15: { velocity: 0.75 } } },
    ],
  },
  {
    id: 'breakbeat',
    projectId: 'sandbox_genre_breakbeat',
    name: 'Breakbeat',
    tagline: '130 BPM · Syncopated funk break, Reese/acid bass & rave stabs',
    bpm: 130,
    key: { root: 'E', scale: 'minor' },
    swing: 0.06,
    seedPocket: 'breakbeat',
    rolePresets: {
      drums: 'drums-909-club',
      percussion: 'perc-metallic',
      bass: 'bass-reese',
      lead: 'lead-saw',
      chords: 'chords-rave-stab',
      pad: 'pad-warm',
      arp: 'arp-melodic-techno',
      sampler: 'sampler-amen-chop',
      texture: 'texture-riser',
    },
    drumName: 'Syncopated Break Kit',
    drumBank: 'RolandTR909',
    drumParams: { gain: 0.84, clip: 0.9, lpf: 15000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 6: true, 10: true } },
      { sound: 'sd', hits: { 4: true, 7: { velocity: 0.46 }, 12: true, 15: { velocity: 0.42 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.82 }, 2: { velocity: 0.64 }, 4: { velocity: 0.82 }, 6: { velocity: 0.64 }, 8: { velocity: 0.82 }, 10: { velocity: 0.64 }, 12: { velocity: 0.82 }, 14: { velocity: 0.68 } } },
      { sound: 'oh', hits: { 14: { velocity: 0.72 } } },
    ],
  },
  {
    id: 'big-beat',
    projectId: 'sandbox_genre_big_beat',
    name: 'Big Beat',
    tagline: '112 BPM · Heavy stomping breaks, 303 acid lines & chunky stabs',
    bpm: 112,
    key: { root: 'E', scale: 'minor' },
    swing: 0.08,
    seedPocket: 'breakbeat',
    rolePresets: {
      drums: 'drums-boom-bap',
      percussion: 'perc-industrial-clang',
      bass: 'bass-acid-303',
      lead: 'lead-acid-scream',
      chords: 'chords-rave-stab',
      pad: 'pad-cyber-choir',
      arp: 'arp-bright',
      sampler: 'sampler-break-125',
      texture: 'texture-riser',
    },
    drumName: 'Big Beat Break Kit',
    drumBank: 'AkaiLinn',
    drumParams: { gain: 0.86, shape: 0.16, lpf: 12000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 3: { velocity: 0.86 }, 10: true } },
      { sound: 'sd', hits: { 4: true, 12: true } },
      { sound: 'cp', hits: { 4: { velocity: 0.72 }, 12: { velocity: 0.72 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.82 }, 2: { velocity: 0.65 }, 4: { velocity: 0.8 }, 6: { velocity: 0.65 }, 8: { velocity: 0.82 }, 10: { velocity: 0.65 }, 12: { velocity: 0.8 }, 14: { velocity: 0.72 } } },
    ],
  },
  {
    id: 'boom-bap',
    projectId: 'sandbox_genre_boom_bap',
    name: 'Boom Bap',
    tagline: '90 BPM · Crispy 12-bit swung Akai drums, Moog bass & dusty keys',
    bpm: 90,
    key: { root: 'D', scale: 'minor' },
    swing: 0.18,
    seedPocket: 'laidback',
    rolePresets: {
      drums: 'drums-boom-bap',
      percussion: 'perc-latin',
      bass: 'bass-moog-sample',
      lead: 'lead-fm-bell',
      chords: 'chords-house-piano',
      pad: 'pad-warm',
      arp: 'arp-soft',
      sampler: 'sampler-break-125',
      texture: 'texture-vinyl-crackle',
    },
    drumName: '12-Bit Boom Bap Kit',
    drumBank: 'AkaiLinn',
    drumParams: { gain: 0.84, lpf: 10500 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 7: { velocity: 0.78 }, 10: true } },
      { sound: 'sd', hits: { 4: true, 12: true } },
      { sound: 'hh', hits: { 0: { velocity: 0.82 }, 2: { velocity: 0.58 }, 4: { velocity: 0.78 }, 6: { velocity: 0.6 }, 8: { velocity: 0.82 }, 10: { velocity: 0.58 }, 12: { velocity: 0.78 }, 14: { velocity: 0.64 } } },
      { sound: 'oh', hits: { 14: { velocity: 0.55 } } },
    ],
  },
  {
    id: 'rnb',
    projectId: 'sandbox_genre_rnb',
    name: 'R&B',
    tagline: '88 BPM · Laid-back 808 pocket, silky rimshots & warm keys',
    bpm: 88,
    key: { root: 'Eb', scale: 'minor' },
    swing: 0.12,
    seedPocket: 'laidback',
    rolePresets: {
      drums: 'drums-808-deep',
      percussion: 'perc-808',
      bass: 'bass-sub-sine',
      lead: 'lead-fm-bell',
      chords: 'chords-warm-keys',
      pad: 'pad-glass',
      arp: 'arp-soft',
      sampler: 'sampler-tabla-slices',
      texture: 'texture-vinyl-crackle',
    },
    drumName: '808 R&B Pocket',
    drumBank: 'RolandTR808',
    drumParams: { gain: 0.82, decay: 0.45, release: 0.35, lpf: 12000 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 6: { velocity: 0.82 }, 10: true } },
      { sound: 'rim', hits: { 4: true, 12: true } },
      { sound: 'cp', hits: { 12: { velocity: 0.65 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.68 }, 2: { velocity: 0.48 }, 4: { velocity: 0.64 }, 6: { velocity: 0.5 }, 8: { velocity: 0.68 }, 10: { velocity: 0.48 }, 12: { velocity: 0.64 }, 14: { velocity: 0.52 } } },
    ],
  },
  {
    id: 'synthwave',
    projectId: 'sandbox_genre_synthwave',
    name: 'Synthwave',
    tagline: '108 BPM · Retro 80s snare, rolling bass & neon arpeggios',
    bpm: 108,
    key: { root: 'A', scale: 'minor' },
    swing: 0,
    seedPocket: 'four-on-floor',
    rolePresets: {
      drums: 'drums-boom-bap',
      percussion: 'perc-metallic',
      bass: 'bass-melodic-rolling',
      lead: 'lead-supersaw',
      chords: 'chords-super-stab',
      pad: 'pad-warm',
      arp: 'arp-bright',
      sampler: 'sampler-break-125',
      texture: 'texture-downlifter',
    },
    drumName: '80s Retro Drum Box',
    drumBank: 'OberheimDMX',
    drumParams: { gain: 0.84, room: 0.24, size: 2.2, lpf: 14500 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 8: true, 14: { velocity: 0.78 } } },
      { sound: 'sd', hits: { 4: true, 12: true } },
      { sound: 'hh', hits: { 0: { velocity: 0.78 }, 2: { velocity: 0.62 }, 4: { velocity: 0.78 }, 6: { velocity: 0.62 }, 8: { velocity: 0.78 }, 10: { velocity: 0.62 }, 12: { velocity: 0.78 }, 14: { velocity: 0.68 } } },
      { sound: 'oh', hits: { 14: { velocity: 0.65 } } },
    ],
  },
  {
    id: 'downtempo',
    projectId: 'sandbox_genre_downtempo',
    name: 'Downtempo',
    tagline: '94 BPM · Deep trip-hop groove, warm sub & glassy pads',
    bpm: 94,
    key: { root: 'D', scale: 'dorian' },
    swing: 0.1,
    seedPocket: 'laidback',
    rolePresets: {
      drums: 'drums-lofi-dust',
      percussion: 'perc-tribal-groove',
      bass: 'bass-sub-sine',
      lead: 'lead-fm-bell',
      chords: 'chords-dub-echo-stab',
      pad: 'pad-glass',
      arp: 'arp-soft',
      sampler: 'sampler-tabla-slices',
      texture: 'texture-wind',
    },
    drumName: 'Downtempo Kit',
    drumBank: 'RolandTR707',
    drumParams: { gain: 0.8, room: 0.22, lpf: 8500 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 10: true } },
      { sound: 'sd', hits: { 4: true, 12: true } },
      { sound: 'rim', hits: { 6: { velocity: 0.55 }, 14: { velocity: 0.58 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.66 }, 2: { velocity: 0.48 }, 4: { velocity: 0.64 }, 6: { velocity: 0.48 }, 8: { velocity: 0.66 }, 10: { velocity: 0.48 }, 12: { velocity: 0.64 }, 14: { velocity: 0.5 } } },
    ],
  },
  {
    id: 'lofi-chill',
    projectId: 'sandbox_genre_lofi',
    name: 'Lo-Fi Chill',
    tagline: '82 BPM · Dusty Boss DR-110 box, warm keys & vinyl crackle',
    bpm: 82,
    key: { root: 'F', scale: 'minor' },
    swing: 0.14,
    seedPocket: 'laidback',
    rolePresets: {
      drums: 'drums-lofi-dust',
      percussion: 'perc-latin',
      bass: 'bass-sub-sine',
      lead: 'lead-fm-bell',
      chords: 'chords-warm-keys',
      pad: 'pad-glass',
      arp: 'arp-soft',
      sampler: 'sampler-break-125',
      texture: 'texture-vinyl-crackle',
    },
    drumName: 'Lo-Fi Dust Box',
    drumBank: 'BossDR110',
    drumParams: { gain: 0.78, lpf: 5500, room: 0.18 },
    drumLanes: [
      { sound: 'bd', hits: { 0: true, 10: { velocity: 0.88 } } },
      { sound: 'sd', hits: { 4: { velocity: 0.86 }, 12: { velocity: 0.88 } } },
      { sound: 'hh', hits: { 0: { velocity: 0.64 }, 2: { velocity: 0.46 }, 4: { velocity: 0.62 }, 6: { velocity: 0.48 }, 8: { velocity: 0.64 }, 10: { velocity: 0.46 }, 12: { velocity: 0.62 }, 14: { velocity: 0.52 } } },
    ],
  },
] as const;

const PROFILE_BY_ID = new Map<string, GenreSoundProfile>(
  GENRE_SOUND_PROFILES.map((p) => [p.id, p]),
);

const PROFILE_BY_PROJECT_ID = new Map<string, GenreSoundProfile>(
  GENRE_SOUND_PROFILES.map((p) => [p.projectId, p]),
);

export const GENRE_SANDBOX_PROJECT_IDS: ReadonlySet<string> = new Set(
  GENRE_SOUND_PROFILES.map((p) => p.projectId),
);

export function getGenreProfileById(id: string | undefined): GenreSoundProfile | undefined {
  if (!id) return undefined;
  return PROFILE_BY_ID.get(id);
}

export function getGenreProfileByProjectId(projectId: string | undefined): GenreSoundProfile | undefined {
  if (!projectId) return undefined;
  return PROFILE_BY_PROJECT_ID.get(projectId);
}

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
  spec: GenreDrumLaneSpec,
): Lane {
  const cells: Cell[] = Array.from({ length: 16 }, (_, idx) => {
    const hit = spec.hits[idx];
    const cid = `${idPrefix}_${idx}`;
    if (!hit) return detEmpty(cid);
    if (hit === true) return detCell(cid, [spec.sound]);
    return detCell(cid, [spec.sound], hit);
  });
  return {
    id: `${idPrefix}_lane`,
    sound: spec.sound,
    cells,
    ...(spec.laneOpts ?? {}),
  };
}

function cloneFrames(frames: Frame[]): Frame[] {
  return JSON.parse(JSON.stringify(frames)) as Frame[];
}

function buildGenreSandboxProject(profile: GenreSoundProfile): StudioProject {
  const frameId = `frm_gs_${profile.id}_drums`;
  const drumFrame: Frame = {
    id: frameId,
    name: profile.drumName,
    color: roleColorToken('drums'),
    role: 'drums',
    presetId: profile.rolePresets.drums,
    muted: false,
    solo: false,
    stepsPerBar: 16,
    source: { sound: 'bd', bank: profile.drumBank },
    lanes: profile.drumLanes.map((laneSpec, idx) =>
      detDrumLane(`${frameId}_${laneSpec.sound}_${idx}`, laneSpec),
    ),
    params: createDefaultParams({
      sound: 'bd',
      bank: profile.drumBank,
      orbit: 1,
      ...(profile.drumParams ?? {}),
    }),
    transforms: createDefaultTransforms(),
    pitchInput: 'none',
    key: { mode: 'free' },
    octave: 3,
    rawMini: '',
    useRawMini: false,
    customCode: '',
  };

  const frames = [drumFrame];
  const snapId = `sc_gs_${profile.id}_main`;
  const snapshot: Snapshot = {
    id: snapId,
    name: '1 · Groove',
    color: roleColorToken('drums'),
    bpm: profile.bpm,
    key: { ...profile.key },
    loopBars: 1,
    grid: '1/16',
    ...(profile.swing > 0 ? { swing: profile.swing } : {}),
    frames: cloneFrames(frames),
  };

  return {
    schemaVersion: 3,
    id: profile.projectId,
    name: profile.name,
    bpm: profile.bpm,
    key: { ...profile.key },
    loopBars: 1,
    grid: '1/16',
    ...(profile.swing > 0 ? { swing: profile.swing } : {}),
    masterGain: 0.9,
    genreProfileId: profile.id,
    frames: cloneFrames(frames),
    activeSnapshotId: snapId,
    customCodeOverride: null,
    snapshots: [snapshot],
    songBlocks: [{ id: `blk_gs_${profile.id}_1`, snapshotId: snapId, bars: 4 }],
  };
}

/**
 * Returns all 16 genre sandbox starting projects (each opens with a standard 16-step drum pocket
 * and carries a `genreProfileId` that steers sounds & minimal seeds when clicking "+ Add Track").
 */
export function createGenreSandboxProjects(): StudioProject[] {
  return GENRE_SOUND_PROFILES.map(buildGenreSandboxProject);
}

/**
 * Returns the completely empty "Start from Scratch" project (0 tracks, `blankSlate: true`).
 * Always displayed as the very last option in the project picker.
 */
export function createBlankCanvasProject(): StudioProject {
  const key: ProjectKey = { root: 'C', scale: 'minor' };
  const snapId = 'sc_blank_main';
  return {
    schemaVersion: 3,
    id: BLANK_PROJECT_ID,
    name: 'Start from Scratch (Empty)',
    bpm: 120,
    key,
    loopBars: 1,
    grid: '1/16',
    masterGain: 0.9,
    blankSlate: true,
    frames: [],
    activeSnapshotId: snapId,
    customCodeOverride: null,
    snapshots: [
      {
        id: snapId,
        name: '1 · Blank',
        color: roleColorToken('custom'),
        bpm: 120,
        key: { ...key },
        loopBars: 1,
        grid: '1/16',
        frames: [],
      },
    ],
    songBlocks: [{ id: 'blk_blank_1', snapshotId: snapId, bars: 4 }],
  };
}
