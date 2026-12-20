import { applyPresetToFrame, buildStarterFrame } from '../data/roleCatalog';
import { roleColorToken } from './frameHelpers';
import type {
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
