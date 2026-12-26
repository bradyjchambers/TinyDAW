import { isLaneRole, makeCell } from './frameHelpers';
import type { EdmSectionRecipe } from './edmRecipes';
import type { Frame, Snapshot, SongBlock } from '../types/studio';

export interface SectionPreset {
  id: 'intro' | 'verse' | 'chorus' | 'bridge' | 'drop' | 'outro';
  name: string;
  color: string;
}

export interface SectionRecipeDescriptor {
  recipe: EdmSectionRecipe;
  label: string;
  sectionName: string;
  description: string;
  color: string;
}

/**
 * Friendly, sketchbook-colored section presets shared across Song mode and Make mode.
 */
export const SECTION_PRESETS: ReadonlyArray<SectionPreset> = [
  { id: 'intro', name: 'Intro', color: 'var(--role-texture)' },
  { id: 'verse', name: 'Verse', color: 'var(--role-drums)' },
  { id: 'chorus', name: 'Chorus', color: 'var(--role-lead)' },
  { id: 'bridge', name: 'Bridge', color: 'var(--role-chords)' },
  { id: 'drop', name: 'Drop', color: 'var(--role-bass)' },
  { id: 'outro', name: 'Outro', color: 'var(--role-pad)' },
];

/**
 * Plain-word descriptions for the 1-click arrangement recipes (`applyEdmRecipeToFrames`).
 */
export const SECTION_RECIPES: ReadonlyArray<SectionRecipeDescriptor> = [
  {
    recipe: 'breakdown',
    label: 'Quiet break',
    sectionName: 'Quiet Break',
    description: 'No drums, soft bass, open space',
    color: 'var(--role-pad)',
  },
  {
    recipe: 'buildup',
    label: 'Build tension',
    sectionName: 'Build',
    description: 'Rising energy & faster drums',
    color: 'var(--role-percussion)',
  },
  {
    recipe: 'dropPeak',
    label: 'Big drop',
    sectionName: 'Drop',
    description: 'Full drums, bright synths & bounce',
    color: 'var(--role-bass)',
  },
];

/**
 * Strips a leading numeric ordering prefix like `"2 · "` from a section name.
 */
export function cleanSectionName(raw: string): string {
  return raw.replace(/^\s*\d+\s*·\s*/, '').trim() || raw.trim();
}

function existingNameSet(existing: ReadonlyArray<Pick<Snapshot, 'name'>>): Set<string> {
  return new Set(existing.map((s) => cleanSectionName(s.name).toLowerCase()));
}

/**
 * Returns `baseName` if unused (case-insensitive against cleaned section names),
 * otherwise appends `2`, `3`, etc. until unique.
 */
export function uniqueSectionName(
  baseName: string,
  existing: ReadonlyArray<Pick<Snapshot, 'name'>>,
): string {
  const cleaned = cleanSectionName(baseName) || 'Section';
  const taken = existingNameSet(existing);
  if (!taken.has(cleaned.toLowerCase())) {
    return cleaned;
  }
  let n = 2;
  while (taken.has(`${cleaned} ${n}`.toLowerCase())) {
    n += 1;
  }
  return `${cleaned} ${n}`;
}

/**
 * Derives the next numbered variation name from a source section:
 * e.g. `"2 · Chorus"` -> `"Chorus 2"`, `"Chorus 2"` -> `"Chorus 3"`.
 */
export function nextVariationName(
  sourceName: string,
  existing: ReadonlyArray<Pick<Snapshot, 'name'>>,
): string {
  const stripped = cleanSectionName(sourceName).replace(/\s+\d+$/, '').trim() || 'Section';
  const taken = existingNameSet(existing);
  let n = 2;
  while (taken.has(`${stripped} ${n}`.toLowerCase())) {
    n += 1;
  }
  return `${stripped} ${n}`;
}

/**
 * Picks the first friendly preset name not yet used in `existing`, falling back to `Section N`.
 */
export function pickDefaultSectionPreset(
  existing: ReadonlyArray<Pick<Snapshot, 'name'>>,
): { name: string; color: string } {
  const taken = existingNameSet(existing);
  const unused = SECTION_PRESETS.find((preset) => !taken.has(preset.name.toLowerCase()));
  if (unused) {
    return { name: unused.name, color: unused.color };
  }
  return {
    name: uniqueSectionName('Section', existing),
    color: 'var(--role-arp)',
  };
}

/**
 * Deep-clones `frames` and applies a musical variation (drum turnaround fill,
 * hat groove twist, subtle bass/synth brightness & space lift) without mutating inputs.
 */
export function buildVariationFrames(frames: Frame[]): Frame[] {
  const cloned = JSON.parse(JSON.stringify(frames)) as Frame[];

  return cloned.map((frame) => {
    if (isLaneRole(frame.role) && frame.lanes && frame.lanes.length > 0) {
      let modifiedSnare = false;
      let modifiedHat = false;

      const nextLanes = frame.lanes.map((lane) => {
        const token = lane.sound.toLowerCase();
        const len = lane.cells.length;

        if (!modifiedSnare && (token === 'cp' || token === 'sd') && len >= 8) {
          modifiedSnare = true;
          const cells = lane.cells.slice();
          const fillIdx = len - 2;
          const fillCell = cells[fillIdx];
          if (!fillCell || !fillCell.active || fillCell.notes.length === 0) {
            cells[fillIdx] = makeCell([lane.sound], { velocity: 0.85 });
          } else {
            let lastActiveIdx = -1;
            for (let i = len - 1; i >= 0; i -= 1) {
              if (cells[i].active && cells[i].notes.length > 0) {
                lastActiveIdx = i;
                break;
              }
            }
            if (lastActiveIdx >= 0) {
              cells[lastActiveIdx] = { ...cells[lastActiveIdx], subdiv: 2 };
            }
          }
          return { ...lane, cells };
        }

        if (!modifiedHat && token === 'hh' && len >= 8) {
          modifiedHat = true;
          const cells = lane.cells.slice();
          const activeIndices: number[] = [];
          for (let i = 0; i < len; i += 1) {
            if (cells[i].active && cells[i].notes.length > 0) {
              activeIndices.push(i);
            }
          }
          if (activeIndices.length >= 6) {
            for (let k = 3; k < activeIndices.length; k += 4) {
              const idx = activeIndices[k];
              cells[idx] = { ...cells[idx], active: false };
            }
          } else {
            const pickupIdx = len - 1;
            const pickupCell = cells[pickupIdx];
            if (!pickupCell || !pickupCell.active || pickupCell.notes.length === 0) {
              cells[pickupIdx] = makeCell([lane.sound], { velocity: 0.65 });
            }
          }
          return { ...lane, cells };
        }

        return lane;
      });

      return { ...frame, lanes: nextLanes };
    }

    if (frame.role === 'bass') {
      return {
        ...frame,
        params: {
          ...frame.params,
          lpf: Math.min(6000, Math.round(frame.params.lpf * 1.25)),
          pump: Math.min(0.65, Number(((frame.params.pump ?? 0) + 0.1).toFixed(2))),
        },
      };
    }

    if (frame.role === 'chords' || frame.role === 'pad') {
      return {
        ...frame,
        params: {
          ...frame.params,
          room: Math.min(0.75, Number((frame.params.room + 0.12).toFixed(2))),
        },
      };
    }

    if (frame.role === 'lead' || frame.role === 'arp') {
      return {
        ...frame,
        params: {
          ...frame.params,
          lpf: Math.min(12000, Math.round(frame.params.lpf * 1.18)),
        },
      };
    }

    return frame;
  });
}

export type SongTimelineDrag =
  | { kind: 'section'; snapshotId: string }
  | { kind: 'block'; blockId: string; fromIndex: number };

/**
 * Pure helper applying a palette-to-timeline insert or block-to-block reorder.
 * Returns the original `blocks` reference when a drop produces no change.
 */
export function applySongTimelineDrop(
  blocks: SongBlock[],
  drag: SongTimelineDrag,
  insertIndex: number,
  makeId: () => string = () => `blk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
): SongBlock[] {
  if (drag.kind === 'section') {
    const clamped = Math.max(0, Math.min(blocks.length, insertIndex));
    const next = blocks.slice();
    next.splice(clamped, 0, {
      id: makeId(),
      snapshotId: drag.snapshotId,
      bars: 4,
    });
    return next;
  }

  const fromIndex =
    blocks[drag.fromIndex]?.id === drag.blockId
      ? drag.fromIndex
      : blocks.findIndex((b) => b.id === drag.blockId);
  if (fromIndex < 0) return blocks;

  const adjusted = fromIndex < insertIndex ? insertIndex - 1 : insertIndex;
  const targetIndex = Math.max(0, Math.min(blocks.length - 1, adjusted));
  if (targetIndex === fromIndex) return blocks;

  const next = blocks.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(targetIndex, 0, moved);
  return next;
}
