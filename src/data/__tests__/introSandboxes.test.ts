import { describe, expect, it } from 'vitest';
import { compileProject } from '../../engine/compiler';
import { migrateProject } from '../../storage/projectSchema';
import {
  INTRO_SANDBOX_IDS,
  INTRO_SANDBOX_META,
  createIntroSandboxes,
  getSandboxMeta,
} from '../introSandboxes';

describe('introSandboxes', () => {
  const sandboxes = createIntroSandboxes();

  it('defines 7 ordered intro sandboxes with a valid chained lesson sequence', () => {
    expect(sandboxes).toHaveLength(7);
    expect(INTRO_SANDBOX_META).toHaveLength(7);
    expect(sandboxes.map((s) => s.id)).toEqual(INTRO_SANDBOX_META.map((m) => m.id));
    expect(INTRO_SANDBOX_IDS.size).toBe(7);

    for (let i = 0; i < INTRO_SANDBOX_META.length; i += 1) {
      const meta = INTRO_SANDBOX_META[i];
      expect(meta.stepNumber).toBe(i + 1);
      expect(getSandboxMeta(meta.id)).toBe(meta);
      if (i < INTRO_SANDBOX_META.length - 1) {
        expect(meta.nextId).toBe(INTRO_SANDBOX_META[i + 1].id);
      } else {
        expect(meta.nextId).toBeNull();
        expect(meta.optional).toBe(true);
      }
    }
  });

  it('passes lossless schema validation and deterministic compilation for every sandbox', () => {
    const secondRun = createIntroSandboxes();
    for (let i = 0; i < sandboxes.length; i += 1) {
      const sb = sandboxes[i];
      expect(sb.schemaVersion).toBe(3);
      expect(sb.frames.length).toBeGreaterThanOrEqual(1);
      expect(sb.snapshots.length).toBeGreaterThanOrEqual(1);
      expect(sb.songBlocks && sb.songBlocks.length).toBeGreaterThanOrEqual(1);

      const migrated = migrateProject(JSON.parse(JSON.stringify(sb)));
      expect(migrated.ok).toBe(true);
      if (migrated.ok) {
        expect(migrated.migratedFrom).toBe(3);
        expect(compileProject(migrated.project)).toBe(compileProject(sb));
      }

      const code1 = compileProject(sb);
      const code2 = compileProject(secondRun[i]);
      expect(code1).toBe(code2);
      expect(code1.trim().length).toBeGreaterThan(0);
      expect(code1).not.toContain('undefined');
      expect(code1).not.toContain('NaN');
    }
  });

  it('matches the intended lesson layout for each key sandbox', () => {
    const byId = new Map(sandboxes.map((s) => [s.id, s]));

    // #1: 1 Drums track
    const sb1 = byId.get('sandbox_first_beat')!;
    expect(sb1.frames).toHaveLength(1);
    expect(sb1.frames[0].role).toBe('drums');

    // #4: 4 chord cells
    const sb4 = byId.get('sandbox_chords')!;
    const chords = sb4.frames.find((f) => f.role === 'chords')!;
    expect(chords.cells?.filter((c) => c.active)).toHaveLength(4);

    // #5: 2 contrasting sections (Intro & Chorus)
    const sb5 = byId.get('sandbox_intro_chorus')!;
    expect(sb5.snapshots).toHaveLength(2);
    expect(sb5.snapshots.map((s) => s.name)).toEqual(['1 · Intro', '2 · Chorus']);
    expect(sb5.activeSnapshotId).toBe(sb5.snapshots[0].id);

    // #6: 3 sections, 28 bars, suggestedMode: song
    const sb6 = byId.get('sandbox_full_song')!;
    expect(sb6.snapshots).toHaveLength(3);
    expect((sb6.songBlocks ?? []).reduce((sum, b) => sum + b.bars, 0)).toBe(28);
    expect(getSandboxMeta('sandbox_full_song')?.suggestedMode).toBe('song');

    // #7: 2 clean tracks, auto-opens Code panel
    const sb7 = byId.get('sandbox_peek_code')!;
    expect(sb7.frames).toHaveLength(2);
    expect(getSandboxMeta('sandbox_peek_code')?.openCodeOnLoad).toBe(true);
  });
});
