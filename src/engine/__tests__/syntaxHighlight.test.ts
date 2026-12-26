import { describe, expect, it } from 'vitest';
import { createFactoryProjects } from '../../data/factoryProjects';
import { compileProject } from '../compiler';
import { computeHighlightedCodeLines, tokenizeStrudel } from '../syntaxHighlight';

describe('tokenizeStrudel', () => {
  it('losslessly round-trips arbitrary code and all factory project outputs', () => {
    const sample = `setcpm(30.5)\n\nstack(\n  // 909 Kick\n  s("bd*4").bank("RolandTR909").gain(0.85).every(4, x => x.rev())\n)`;
    const tokens = tokenizeStrudel(sample);
    expect(tokens.map((t) => t.text).join('')).toBe(sample);

    for (const proj of createFactoryProjects()) {
      const code = compileProject(proj);
      const projTokens = tokenizeStrudel(code);
      expect(projTokens.map((t) => t.text).join('')).toBe(code);
    }
  });

  it('classifies keywords, strings, functions/methods, numbers, comments, and punctuation', () => {
    const code = [
      '// comment here',
      'const pat = stack(',
      '  s("bd \\"cp\\" hh").bank(\'RolandTR909\').lpf(850).gain(0.75).every(4, x => x.jux(rev))',
      ')',
    ].join('\n');

    const tokens = tokenizeStrudel(code);

    expect(tokens).toContainEqual({ type: 'comment', text: '// comment here' });
    expect(tokens).toContainEqual({ type: 'keyword', text: 'const' });
    expect(tokens).toContainEqual({ type: 'keyword', text: 'stack' });
    expect(tokens).toContainEqual({ type: 'keyword', text: '=>' });
    expect(tokens).toContainEqual({ type: 'fn', text: 's' });
    expect(tokens).toContainEqual({ type: 'fn', text: 'bank' });
    expect(tokens).toContainEqual({ type: 'fn', text: 'lpf' });
    expect(tokens).toContainEqual({ type: 'fn', text: 'rev' });
    expect(tokens).toContainEqual({ type: 'string', text: '"bd \\"cp\\" hh"' });
    expect(tokens).toContainEqual({ type: 'string', text: "'RolandTR909'" });
    expect(tokens).toContainEqual({ type: 'number', text: '850' });
    expect(tokens).toContainEqual({ type: 'number', text: '0.75' });
    expect(tokens).toContainEqual({ type: 'number', text: '4' });
    expect(tokens).toContainEqual({ type: 'punct', text: '(' });
    expect(tokens).toContainEqual({ type: 'punct', text: '.' });
  });

  it('handles block comments, unterminated strings, and empty input safely', () => {
    expect(tokenizeStrudel('')).toEqual([]);

    const block = '/* multi\nline */ n("0 2")';
    const blockTokens = tokenizeStrudel(block);
    expect(blockTokens.map((t) => t.text).join('')).toBe(block);
    expect(blockTokens[0]).toEqual({ type: 'comment', text: '/* multi\nline */' });

    const unterminated = 's("bd';
    const unterminatedTokens = tokenizeStrudel(unterminated);
    expect(unterminatedTokens.map((t) => t.text).join('')).toBe(unterminated);
    expect(unterminatedTokens.some((t) => t.type === 'string' && t.text === '"bd')).toBe(true);
  });
});

describe('computeHighlightedCodeLines', () => {
  const multiTrack = [
    'setcpm(30)',
    '',
    'stack(',
    '  // Drums',
    '  stack(',
    '    s("bd ~ ~ ~")',
    '    .bank("RolandTR909")',
    '  ),',
    '',
    '  // Bass',
    '  n("0 ~ 0 2")',
    '    // Multi-bar loop scaling (.slow(loopBars)) runs before user .fast/.slow transforms',
    '    .slow(2)',
    '    .lpf(780)',
    ')',
  ].join('\n');

  it('highlights only the selected track block and sets isSelectedTrackStart on its first line', () => {
    const lines = computeHighlightedCodeLines(multiTrack, {
      selectedTrackName: 'Bass',
    });

    const selected = lines.filter((l) => l.isSelectedTrack);
    expect(selected.map((l) => l.line.trim())).toEqual([
      '// Bass',
      'n("0 ~ 0 2")',
      '// Multi-bar loop scaling (.slow(loopBars)) runs before user .fast/.slow transforms',
      '.slow(2)',
      '.lpf(780)',
    ]);

    const starts = lines.filter((l) => l.isSelectedTrackStart);
    expect(starts).toHaveLength(1);
    expect(starts[0].line.trim()).toBe('// Bass');
    expect(lines.find((l) => l.line.includes('// Drums'))?.isSelectedTrack).toBe(false);
  });

  it('works on single-track compiled output without stack()', () => {
    const single = [
      'setcpm(30)',
      '',
      '// Drums',
      's("bd*4")',
      '  .bank("RolandTR909")',
    ].join('\n');

    const lines = computeHighlightedCodeLines(single, {
      selectedTrackName: 'Drums',
    });

    expect(lines.filter((l) => l.isSelectedTrack).map((l) => l.line.trim())).toEqual([
      '// Drums',
      's("bd*4")',
      '.bank("RolandTR909")',
    ]);
    expect(lines.filter((l) => l.isSelectedTrackStart)).toHaveLength(1);
  });

  it('returns no selected lines when a track is muted/absent and preserves hovered method highlight', () => {
    const mutedLines = computeHighlightedCodeLines(multiTrack, {
      selectedTrackName: 'Chords',
      hoveredFrameName: 'Bass',
      hoveredMethod: '.lpf(cutoff)',
    });

    expect(mutedLines.every((l) => !l.isSelectedTrack)).toBe(true);
    expect(mutedLines.filter((l) => l.isMethodHighlight).map((l) => l.line.trim())).toEqual([
      '.lpf(780)',
    ]);
  });
});
