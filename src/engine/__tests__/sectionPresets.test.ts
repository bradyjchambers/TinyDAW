import { describe, expect, it } from 'vitest';
import { createFactoryProjects } from '../../data/factoryProjects';
import { compileProject } from '../compiler';
import {
  SECTION_PRESETS,
  SECTION_RECIPES,
  applySongTimelineDrop,
  buildVariationFrames,
  cleanSectionName,
  nextVariationName,
  pickDefaultSectionPreset,
  uniqueSectionName,
} from '../sectionPresets';
import type { SongBlock } from '../../types/studio';

describe('sectionPresets', () => {
  it('defines 6 friendly section presets with token-only colors and 3 plain-word recipes', () => {
    expect(SECTION_PRESETS.map((p) => p.name)).toEqual([
      'Intro',
      'Verse',
      'Chorus',
      'Bridge',
      'Drop',
      'Outro',
    ]);
    for (const preset of SECTION_PRESETS) {
      expect(preset.color.startsWith('var(--')).toBe(true);
    }

    expect(SECTION_RECIPES.map((r) => r.label)).toEqual([
      'Quiet break',
      'Build tension',
      'Big drop',
    ]);
    expect(SECTION_RECIPES.map((r) => r.recipe)).toEqual([
      'breakdown',
      'buildup',
      'dropPeak',
    ]);
    for (const rec of SECTION_RECIPES) {
      expect(rec.color.startsWith('var(--')).toBe(true);
      expect(rec.description.length).toBeGreaterThan(0);
    }
  });

  it('cleans and deduplicates section names and computes variation names', () => {
    expect(cleanSectionName('2 · Chorus')).toBe('Chorus');
    expect(cleanSectionName('Intro')).toBe('Intro');

    const existing = [{ name: '1 · Intro' }, { name: '2 · Chorus' }];
    expect(uniqueSectionName('Bridge', existing)).toBe('Bridge');
    expect(uniqueSectionName('Chorus', existing)).toBe('Chorus 2');
    expect(uniqueSectionName('intro', existing)).toBe('intro 2');

    expect(nextVariationName('2 · Chorus', existing)).toBe('Chorus 2');
    expect(
      nextVariationName('Chorus 2', [...existing, { name: '3 · Chorus 2' }]),
    ).toBe('Chorus 3');
  });

  it('picks the first unused friendly section preset and falls back to Section N', () => {
    expect(pickDefaultSectionPreset([{ name: '1 · Verse' }])).toEqual({
      name: 'Intro',
      color: 'var(--role-texture)',
    });
    expect(
      pickDefaultSectionPreset(SECTION_PRESETS.map((p, i) => ({ name: `${i + 1} · ${p.name}` }))),
    ).toEqual({
      name: 'Section',
      color: 'var(--role-arp)',
    });
  });

  it('builds non-mutating musical variations on Start here and Berlin 909 Peak Techno that compile cleanly', () => {
    const projects = createFactoryProjects();

    const startHere = projects.find((p) => p.id === 'proj_start_here')!;
    const startOrigSnare = startHere.frames[0].lanes!.find((l) => l.sound === 'cp')!.cells[14].active;
    const startOrigBassLpf = startHere.frames[1].params.lpf;
    const startVar = buildVariationFrames(startHere.frames);

    expect(startHere.frames[0].lanes!.find((l) => l.sound === 'cp')!.cells[14].active).toBe(
      startOrigSnare,
    );
    expect(startHere.frames[1].params.lpf).toBe(startOrigBassLpf);

    // Drum turnaround fill added on cp step 15 (index 14) and pickup on hh step 16 (index 15)
    expect(startVar[0].lanes!.find((l) => l.sound === 'cp')!.cells[14].active).toBe(true);
    expect(startVar[0].lanes!.find((l) => l.sound === 'hh')!.cells[15].active).toBe(true);
    expect(startVar[1].params.lpf).toBeGreaterThan(startOrigBassLpf);
    expect(startVar[1].params.pump).toBeGreaterThan(startHere.frames[1].params.pump ?? 0);

    const startCompiled = compileProject({ ...startHere, frames: startVar });
    expect(startCompiled).not.toContain('undefined');
    expect(startCompiled).not.toContain('NaN');

    const techno = projects.find((p) => p.id === 'proj_techno_909')!;
    const techOrigHatActive = techno.frames[0]
      .lanes!.find((l) => l.sound === 'hh')!
      .cells.filter((c) => c.active).length;
    const techOrigChordRoom = techno.frames.find((f) => f.role === 'chords')!.params.room;
    const techOrigArpLpf = techno.frames.find((f) => f.role === 'lead' || f.role === 'arp')!.params.lpf;
    const techVar = buildVariationFrames(techno.frames);

    const techVarHatActive = techVar[0]
      .lanes!.find((l) => l.sound === 'hh')!
      .cells.filter((c) => c.active).length;
    expect(techVarHatActive).toBeLessThan(techOrigHatActive);
    expect(techVar.find((f) => f.role === 'chords')!.params.room).toBeGreaterThan(
      techOrigChordRoom,
    );
    expect(techVar.find((f) => f.role === 'lead' || f.role === 'arp')!.params.lpf).toBeGreaterThan(
      techOrigArpLpf,
    );

    const techCompiled = compileProject({ ...techno, frames: techVar });
    expect(techCompiled).not.toContain('undefined');
    expect(techCompiled).not.toContain('NaN');
  });

  it('inserts from palette and reorders blocks cleanly via applySongTimelineDrop', () => {
    const base: SongBlock[] = [
      { id: 'b1', snapshotId: 's1', bars: 4 },
      { id: 'b2', snapshotId: 's2', bars: 4 },
      { id: 'b3', snapshotId: 's3', bars: 8 },
    ];

    // Insert from palette at start, middle, end
    const atStart = applySongTimelineDrop(base, { kind: 'section', snapshotId: 'sX' }, 0, () => 'new');
    expect(atStart.map((b) => b.id)).toEqual(['new', 'b1', 'b2', 'b3']);

    const atMid = applySongTimelineDrop(base, { kind: 'section', snapshotId: 'sX' }, 1, () => 'new');
    expect(atMid.map((b) => b.id)).toEqual(['b1', 'new', 'b2', 'b3']);

    const atEnd = applySongTimelineDrop(base, { kind: 'section', snapshotId: 'sX' }, 99, () => 'new');
    expect(atEnd.map((b) => b.id)).toEqual(['b1', 'b2', 'b3', 'new']);

    // Reorder left-to-right and right-to-left
    const moveRight = applySongTimelineDrop(base, { kind: 'block', blockId: 'b1', fromIndex: 0 }, 3);
    expect(moveRight.map((b) => b.id)).toEqual(['b2', 'b3', 'b1']);

    const moveLeft = applySongTimelineDrop(base, { kind: 'block', blockId: 'b3', fromIndex: 2 }, 0);
    expect(moveLeft.map((b) => b.id)).toEqual(['b3', 'b1', 'b2']);

    // Dropping on own slot is a no-op returning the original reference
    expect(applySongTimelineDrop(base, { kind: 'block', blockId: 'b2', fromIndex: 1 }, 1)).toBe(base);
    expect(applySongTimelineDrop(base, { kind: 'block', blockId: 'b2', fromIndex: 1 }, 2)).toBe(base);
  });
});
