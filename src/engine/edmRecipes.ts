import { applyPresetToFrame, buildStarterFrame } from '../data/roleCatalog';
import { makeCell, makeEmptyCell, resolveEffectiveKey, roleColorToken } from './frameHelpers';
import { expandChordSymbol, midiToNearestScaleDegree } from './musicTheory';
import type {
  Cell,
  Frame,
  GridResolution,
  LoopBars,
  ProjectKey,
  Snapshot,
  SongBlock,
} from '../types/studio';

export type EdmSectionRecipe = 'breakdown' | 'buildup' | 'dropPeak';

/**
 * Generates a default 4-bar-per-section Song Block arrangement from existing snapshots.
 */
export function buildDefaultSongBlocks(snapshots: Snapshot[]): SongBlock[] {
  return snapshots.map((sc, idx) => ({
    id: `blk_${idx + 1}_${sc.id}`,
    snapshotId: sc.id,
    bars: 4,
  }));
}

/**
 * Deep-clones project frames and applies a 1-click EDM arrangement recipe
 * (`breakdown`, `buildup`, or `dropPeak`) without mutating inputs.
 */
export function applyEdmRecipeToFrames(
  frames: Frame[],
  recipe: EdmSectionRecipe,
  loopBars: LoopBars,
  grid: GridResolution,
  projectKey: ProjectKey,
): { name: string; color: string; frames: Frame[] } {
  const cloned = JSON.parse(JSON.stringify(frames)) as Frame[];

  if (recipe === 'breakdown') {
    const nextFrames = cloned.map((f) => {
      if (f.role === 'drums') {
        return { ...f, muted: true };
      }
      if (f.role === 'bass') {
        return {
          ...f,
          params: {
            ...f.params,
            lpf: Math.min(f.params.lpf, 480),
            gain: Math.max(0.35, Number((f.params.gain * 0.8).toFixed(2))),
          },
        };
      }
      if (f.role === 'chords' || f.role === 'pad' || f.role === 'lead') {
        return {
          ...f,
          params: {
            ...f.params,
            room: Math.max(f.params.room, 0.58),
            size: Math.max(f.params.size, 2.8),
          },
        };
      }
      return f;
    });
    return {
      name: 'Breakdown',
      color: roleColorToken('pad'),
      frames: nextFrames,
    };
  }

  if (recipe === 'buildup') {
    const hasTexture = cloned.some((f) => f.role === 'texture');
    const nextFrames = cloned.map((f) => {
      if (f.role === 'bass' || f.role === 'chords' || f.role === 'pad') {
        return {
          ...f,
          params: {
            ...f.params,
            mods: {
              ...f.params.mods,
              hpf: {
                enabled: true,
                wave: 'saw' as const,
                min: 160,
                max: 2200,
                cycles: 4,
              },
            },
          },
        };
      }
      if (f.role === 'drums' || f.role === 'percussion') {
        return {
          ...f,
          transforms: {
            ...f.transforms,
            every: { enabled: true, cycles: 2, action: 'fast2' as const },
          },
        };
      }
      return f;
    });

    if (!hasTexture) {
      const starterTex = buildStarterFrame('texture', nextFrames.length, loopBars, grid, projectKey);
      const riser = applyPresetToFrame(starterTex, 'texture-riser');
      nextFrames.push({ ...riser, name: 'Build Riser' });
    }

    return {
      name: 'Buildup',
      color: roleColorToken('texture'),
      frames: nextFrames,
    };
  }

  // dropPeak
  const hasLeadOrArp = cloned.some((f) => f.role === 'lead' || f.role === 'arp');
  const nextFrames = cloned.map((f) => {
    if (f.role === 'drums' || f.role === 'bass') {
      const nextMods = { ...f.params.mods };
      if (f.role === 'bass') {
        delete nextMods.hpf;
      }
      return {
        ...f,
        muted: false,
        params: {
          ...f.params,
          ...(f.role === 'bass'
            ? {
                pump: Math.max(f.params.pump ?? 0, 0.45),
                mods: nextMods,
              }
            : {}),
        },
        transforms:
          !hasLeadOrArp && f.role === 'bass'
            ? {
                ...f.transforms,
                every: { enabled: true, cycles: 4, action: 'add12' as const },
              }
            : f.transforms,
      };
    }

    if (f.role === 'chords' || f.role === 'pad') {
      const nextMods = { ...f.params.mods };
      delete nextMods.hpf;
      return {
        ...f,
        muted: false,
        params: {
          ...f.params,
          lpf: f.role === 'chords' ? Math.max(f.params.lpf, 3600) : f.params.lpf,
          pump: Math.max(f.params.pump ?? 0, 0.45),
          mods: nextMods,
        },
      };
    }

    if (f.role === 'lead' || f.role === 'arp') {
      return {
        ...f,
        muted: false,
        params: {
          ...f.params,
          lpf: Math.max(f.params.lpf, 3600),
        },
        transforms: {
          ...f.transforms,
          every: { enabled: true, cycles: 4, action: 'add12' as const },
        },
      };
    }

    return f;
  });

  return {
    name: 'Drop Peak',
    color: roleColorToken('lead'),
    frames: nextFrames,
  };
}

const ROOT_TO_MIDI_PC: Record<string, number> = {
  c: 0, 'c#': 1, db: 1, d: 2, 'd#': 3, eb: 3, e: 4, f: 5,
  'f#': 6, gb: 6, g: 7, 'g#': 8, ab: 8, a: 9, 'a#': 10, bb: 10, b: 11,
};

function extractRootStrudel(rawToken: string): string | null {
  const clean = rawToken.trim().replace(/^\[|\]$/g, '');
  if (!clean || clean === '~') return null;
  const first = clean.split(',')[0].trim();
  const match = /^([A-Ga-g])([#b]?)/.exec(first);
  if (!match) return null;
  const raw = `${match[1].toLowerCase()}${match[2].toLowerCase()}`;
  const flatMap: Record<string, string> = {
    'c#': 'db', 'd#': 'eb', 'f#': 'gb', 'g#': 'ab', 'a#': 'bb',
  };
  return flatMap[raw] ?? raw;
}

/**
 * Generates an energetic EDM bassline (`Cell[]`) locked to the root notes of a Chords/Pad track.
 * Supports both `notes` and `degrees` pitchInput modes.
 */
export function generateBassFromChords(
  bassFrame: Frame,
  chordsFrame: Frame,
  projectKey: ProjectKey,
): Cell[] {
  const targetCount = Math.max(4, bassFrame.cells?.length || 16);
  const chordCells = chordsFrame.cells ?? [];
  const effKey = resolveEffectiveKey(bassFrame.key, projectKey) ?? projectKey;
  const octave = Math.max(0, Math.min(4, Math.round(bassFrame.octave ?? bassFrame.params.noteOctave ?? 1)));

  // Build proportional chord-root timeline across targetCount steps, holding across rests
  let lastRoot: string | null = extractRootStrudel(effKey.root) ?? 'c';
  const timeline: string[] = [];

  if (chordCells.length === 0) {
    for (let i = 0; i < targetCount; i += 1) {
      timeline.push(lastRoot);
    }
  } else {
    for (let i = 0; i < targetCount; i += 1) {
      const srcIdx = Math.min(chordCells.length - 1, Math.floor((i * chordCells.length) / targetCount));
      const cCell = chordCells[srcIdx];
      if (cCell && cCell.active && cCell.notes.length > 0) {
        const expanded = expandChordSymbol(cCell.notes[0], octave);
        const extracted = extractRootStrudel(expanded) ?? extractRootStrudel(cCell.notes[0]);
        if (extracted) {
          lastRoot = extracted;
        }
      }
      timeline.push(lastRoot);
    }
  }

  const GROOVE_VELS: Record<number, number> = {
    0: 1.0,
    2: 0.72,
    3: 0.88,
    6: 0.78,
  };

  return Array.from({ length: targetCount }, (_, i) => {
    const pos = i % 8;
    const isHit = targetCount <= 4 ? true : pos in GROOVE_VELS;
    if (!isHit) return makeEmptyCell();

    const root = timeline[i];
    const isOctaveBounce = targetCount > 4 && pos === 6;
    const noteOct = isOctaveBounce ? octave + 1 : octave;
    const vel = targetCount <= 4 ? 1.0 : GROOVE_VELS[pos];

    let token: string;
    if (bassFrame.pitchInput === 'degrees') {
      const pc = ROOT_TO_MIDI_PC[root] ?? 0;
      const midi = (noteOct + 1) * 12 + pc;
      token = String(midiToNearestScaleDegree(midi, effKey.root, effKey.scale, octave));
    } else {
      token = `${root}${noteOct}`;
    }

    return makeCell([token], {
      ...(vel < 0.99 ? { velocity: vel } : {}),
    });
  });
}
