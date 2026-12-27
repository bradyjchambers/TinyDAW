import {
  DEFAULT_PALETTE,
  contrastRatio,
  ensureMinContrast,
  hexToRgb,
  hexWithAlpha,
  hslToHex,
  mixHex,
  rgbToHsl,
  sanitizePalette,
  type StudioPalette,
} from './palette';

export interface ContrastCheckResult {
  id: string;
  label: string;
  category: 'text' | 'ui';
  fg: string;
  bg: string;
  fgToken: string;
  bgToken: string;
  ratio: number;
  minRatio: number;
  pass: boolean;
}

const TOKEN_SCALE_AND_TYPE: Readonly<Record<string, string>> = Object.freeze({
  '--space-1': '4px',
  '--space-2': '8px',
  '--space-3': '12px',
  '--space-4': '16px',
  '--space-6': '24px',
  '--space-8': '32px',
  '--radius-panel': '10px',
  '--radius-control': '6px',
  '--radius-pill': '999px',
  '--motion-fast': '120ms',
  '--motion-base': '200ms',
  '--ease-out': 'cubic-bezier(0.16, 1, 0.3, 1)',
  '--font-display': "'Fraunces', 'Iowan Old Style', 'Palatino Linotype', Georgia, serif",
  '--font-sans': "system-ui, -apple-system, 'Segoe UI', sans-serif",
  '--font-mono': "ui-monospace, 'Cascadia Code', 'Fira Code', Consolas, monospace",
});

function deriveNeutralScale(quaternaryHex: string, quinaryHex: string) {
  const rgb = hexToRgb(quaternaryHex);
  const { h, s } = rgbToHsl(rgb.r, rgb.g, rgb.b);
  const surface = quinaryHex;
  const bg = mixHex(quinaryHex, hslToHex(h, Math.min(55, Math.max(18, s * 1.15)), 88), 0.42);
  const raised = mixHex(quinaryHex, hslToHex(h, Math.min(50, Math.max(16, s * 1.05)), 90), 0.30);
  const hover = mixHex(quinaryHex, hslToHex(h, Math.min(62, Math.max(20, s * 1.3)), 82), 0.45);
  const border = mixHex(quinaryHex, hslToHex(h, Math.min(44, Math.max(14, s * 0.95)), 72), 0.56);
  const borderStrong = ensureMinContrast(
    hslToHex(h, Math.min(38, Math.max(12, s * 0.85)), 56),
    surface,
    3.05,
    'darker'
  );
  const darkerBg = mixHex(quinaryHex, hslToHex(h, Math.min(54, Math.max(18, s * 1.15)), 86), 0.50);
  const deepestBg = mixHex(quinaryHex, hslToHex(h, Math.min(48, Math.max(14, s)), 92), 0.45);
  const shadowBase = hslToHex(h, Math.min(48, s), 18);
  const padSharp = hslToHex(h, Math.min(45, s), 26);

  return {
    deepestBg,
    darkerBg,
    bg,
    surface,
    raised,
    hover,
    border,
    borderStrong,
    shadowBase,
    padSharp,
  };
}

function deriveRoleShades(palette: StudioPalette, ink: string) {
  const tRgb = hexToRgb(palette.tertiary);
  const tHsl = rgbToHsl(tRgb.r, tRgb.g, tRgb.b);
  const qRgb = hexToRgb(palette.quaternary);
  const qHsl = rgbToHsl(qRgb.r, qRgb.g, qRgb.b);

  const drums = ensureMinContrast(palette.secondary, ink, 4.6, 'lighter');
  const percussion = ensureMinContrast(
    mixHex(palette.secondary, palette.quinary, 0.35),
    ink,
    4.6,
    'lighter'
  );
  const sampler = ensureMinContrast(
    mixHex(palette.primary, palette.quinary, 0.22),
    ink,
    4.6,
    'lighter'
  );

  const bass = ensureMinContrast(
    mixHex(palette.quaternary, palette.quinary, 0.28),
    ink,
    4.6,
    'lighter'
  );
  const lead = ensureMinContrast(palette.tertiary, ink, 4.6, 'lighter');
  const arp = ensureMinContrast(
    mixHex(palette.tertiary, palette.quinary, 0.36),
    ink,
    4.6,
    'lighter'
  );

  const chords = ensureMinContrast(
    mixHex(palette.tertiary, palette.quinary, 0.54),
    ink,
    4.6,
    'lighter'
  );
  const pad = ensureMinContrast(
    hslToHex((tHsl.h - 18 + 360) % 360, Math.min(82, tHsl.s * 0.72), 72),
    ink,
    4.6,
    'lighter'
  );
  const texture = ensureMinContrast(
    mixHex(palette.quaternary, palette.quinary, 0.62),
    ink,
    4.6,
    'lighter'
  );
  const custom = hexWithAlpha(palette.quaternary, 0.16);

  return {
    drums,
    percussion,
    sampler,
    bass,
    lead,
    arp,
    chords,
    pad,
    texture,
    custom,
    qHsl,
    tHsl,
  };
}

/**
 * Derives the complete CSS custom property dictionary from a 5-colour `StudioPalette`.
 * Includes all new semantic/role/scale tokens as well as every legacy token used by
 * existing CSS and components, mapped strictly to the palette + derived airy neutrals.
 */
export function deriveThemeTokens(
  palette: StudioPalette = DEFAULT_PALETTE
): Record<string, string> {
  const p = sanitizePalette(palette);
  const {
    deepestBg,
    darkerBg,
    bg,
    surface,
    raised,
    hover,
    border,
    borderStrong,
    shadowBase,
    padSharp,
  } = deriveNeutralScale(p.quaternary, p.quinary);

  const qRgb = hexToRgb(p.quaternary);
  const qHsl = rgbToHsl(qRgb.r, qRgb.g, qRgb.b);

  const accentUi = ensureMinContrast(p.primary, surface, 3.05, 'darker');
  const accentText = ensureMinContrast(
    ensureMinContrast(
      ensureMinContrast(p.primary, raised, 4.6, 'darker'),
      bg,
      4.6,
      'darker'
    ),
    surface,
    4.6,
    'darker'
  );

  const accentSecondary = ensureMinContrast(
    ensureMinContrast(p.tertiary, bg, 3.05, 'darker'),
    surface,
    3.05,
    'darker'
  );
  const accentSecondaryText = ensureMinContrast(
    ensureMinContrast(
      ensureMinContrast(p.tertiary, raised, 4.6, 'darker'),
      bg,
      4.6,
      'darker'
    ),
    surface,
    4.6,
    'darker'
  );

  const selectFill = p.secondary;
  const selectText = ensureMinContrast(
    ensureMinContrast(
      ensureMinContrast(p.secondary, raised, 4.6, 'darker'),
      bg,
      4.6,
      'darker'
    ),
    surface,
    4.6,
    'darker'
  );

  const ink = ensureMinContrast(
    ensureMinContrast(
      ensureMinContrast(
        hslToHex(qHsl.h, Math.min(56, qHsl.s * 1.2), 14),
        p.primary,
        4.6,
        'darker'
      ),
      p.tertiary,
      4.6,
      'darker'
    ),
    accentSecondary,
    4.6,
    'darker'
  );
  const inkInverse = ensureMinContrast(
    ensureMinContrast(p.quinary, p.quaternary, 4.6, 'lighter'),
    padSharp,
    4.6,
    'lighter'
  );

  const roles = deriveRoleShades(p, ink);
  const { tHsl } = roles;

  const text = ensureMinContrast(
    ensureMinContrast(
      hslToHex(qHsl.h, Math.min(52, qHsl.s * 1.15), 18),
      bg,
      10.0,
      'darker'
    ),
    surface,
    10.0,
    'darker'
  );
  const textDim = ensureMinContrast(
    ensureMinContrast(
      ensureMinContrast(p.quaternary, raised, 4.6, 'darker'),
      bg,
      4.6,
      'darker'
    ),
    surface,
    4.6,
    'darker'
  );
  const mutedSeed = hslToHex(qHsl.h, Math.min(34, qHsl.s * 0.8), 46);
  const textMuted = ensureMinContrast(
    ensureMinContrast(
      ensureMinContrast(mutedSeed, raised, 4.6, 'darker'),
      surface,
      4.6,
      'darker'
    ),
    bg,
    4.6,
    'darker'
  );

  const pRgb = hexToRgb(p.primary);
  const pHsl = rgbToHsl(pRgb.r, pRgb.g, pRgb.b);
  const vizHueStart = Math.round(tHsl.h);
  const vizHueSpan = Math.round(((pHsl.h - tHsl.h + 540) % 360) - 180);
  const vizSat = `${Math.round((tHsl.s + pHsl.s) / 2)}%`;
  const vizLight = `${Math.round((tHsl.l + pHsl.l) / 2)}%`;

  return {
    // New semantic neutrals & text
    '--bg': bg,
    '--surface': surface,
    '--raised': raised,
    '--border': border,
    '--border-strong': borderStrong,
    '--hover': hover,
    '--text': text,
    '--text-dim': textDim,
    '--text-muted': textMuted,
    '--ink': ink,
    '--ink-inverse': inkInverse,

    // Palette identity & semantic actions
    '--primary': p.primary,
    '--secondary': p.secondary,
    '--tertiary': p.tertiary,
    '--quaternary': p.quaternary,
    '--quinary': p.quinary,
    '--accent': accentUi,
    '--accent-text': accentText,
    '--accent-secondary': accentSecondary,
    '--accent-secondary-text': accentSecondaryText,
    '--select': accentSecondary,
    '--select-fill': selectFill,
    '--select-text': selectText,
    '--soft': hexWithAlpha(p.tertiary, 0.14),
    '--status-ok': textDim,
    '--status-warn': selectText,
    '--status-err': accentText,

    // Role colours
    '--role-drums': roles.drums,
    '--role-percussion': roles.percussion,
    '--role-sampler': roles.sampler,
    '--role-bass': roles.bass,
    '--role-lead': roles.lead,
    '--role-arp': roles.arp,
    '--role-chords': roles.chords,
    '--role-pad': roles.pad,
    '--role-texture': roles.texture,
    '--role-custom': roles.custom,

    // Code syntax highlighting
    '--syntax-keyword': accentText,
    '--syntax-string': selectText,
    '--syntax-fn': accentSecondaryText,
    '--syntax-number': textDim,
    '--syntax-comment': textMuted,
    '--syntax-punct': hexWithAlpha(text, 0.62),

    // Analyser tokens
    '--viz-bar-low': p.tertiary,
    '--viz-bar-high': p.primary,
    '--viz-peak': selectText,
    '--viz-wave': accentSecondary,
    '--viz-idle-line': hexWithAlpha(p.quaternary, 0.25),
    '--viz-bar-hue-start': String(vizHueStart),
    '--viz-bar-hue-span': String(vizHueSpan),
    '--viz-bar-sat': vizSat,
    '--viz-bar-light': vizLight,

    // Scale, motion & typography
    ...TOKEN_SCALE_AND_TYPE,

    // Legacy surface & border tokens remapped to airy light neutrals
    '--bg-deep': bg,
    '--bg-panel': surface,
    '--bg-surface': raised,
    '--bg-elevated': hover,
    '--bg-hover': hover,
    '--bg-transport': `linear-gradient(180deg, ${surface} 0%, ${raised} 100%)`,
    '--bg-lcd': darkerBg,
    '--bg-led-off': border,
    '--bg-viz': deepestBg,
    '--bg-input-dark': darkerBg,
    '--bg-chip': mixHex(bg, surface, 0.35),
    '--bg-step-led-off': border,
    '--bg-notation': raised,
    '--bg-code-input': darkerBg,
    '--bg-euclid': raised,
    '--bg-pad-sharp': padSharp,
    '--bg-rack': bg,
    '--bg-adsr': darkerBg,
    '--bg-popover': surface,
    '--bg-code-editor': deepestBg,
    '--scrollbar-thumb-hover': borderStrong,
    '--border-subtle': border,

    // Legacy text tokens remapped to palette text
    '--text-primary': text,
    '--text-secondary': textDim,
    '--text-on-accent': ink,
    '--text-on-accent-dark': ink,
    '--color-white': p.quinary,

    // Legacy accent & status tokens remapped strictly to the 5-colour palette
    '--accent-cyan': accentSecondary,
    '--accent-amber': selectText,
    '--accent-green': textDim,
    '--accent-red': accentText,
    '--accent-gold': selectText,
    '--accent-magenta': roles.sampler,
    '--accent-lime': roles.pad,
    '--accent-violet': roles.bass,
    '--accent-coral': accentUi,
    '--accent-teal': accentSecondaryText,
    '--accent-pink': p.primary,
    '--accent-green-bright': accentSecondary,
    '--accent-yellow': selectText,
    '--accent-amber-mute': mixHex(selectText, surface, 0.2),
    '--accent-red-soft': roles.sampler,
    '--accent-red-light': mixHex(p.primary, p.quinary, 0.35),

    // Legacy alpha tints, borders & shadows derived from palette colours
    '--tint-cyan-04': hexWithAlpha(p.tertiary, 0.05),
    '--tint-cyan-06': hexWithAlpha(p.tertiary, 0.08),
    '--tint-cyan-08': hexWithAlpha(p.tertiary, 0.10),
    '--tint-cyan-12': hexWithAlpha(p.tertiary, 0.13),
    '--tint-cyan-14': hexWithAlpha(p.tertiary, 0.15),
    '--tint-cyan-15': hexWithAlpha(p.tertiary, 0.16),
    '--tint-cyan-16': hexWithAlpha(p.tertiary, 0.18),
    '--tint-cyan-18': hexWithAlpha(p.tertiary, 0.20),
    '--tint-cyan-25': hexWithAlpha(p.tertiary, 0.28),
    '--border-cyan-35': hexWithAlpha(accentSecondary, 0.38),
    '--border-cyan-45': hexWithAlpha(accentSecondary, 0.50),

    '--tint-red-12': hexWithAlpha(p.primary, 0.12),
    '--tint-red-16': hexWithAlpha(p.primary, 0.15),
    '--tint-red-20': hexWithAlpha(p.primary, 0.18),
    '--tint-red-24': hexWithAlpha(p.primary, 0.22),
    '--tint-red-25': hexWithAlpha(p.primary, 0.25),
    '--border-red-45': hexWithAlpha(accentUi, 0.48),
    '--border-red-50': hexWithAlpha(accentUi, 0.55),
    '--rec-pulse-shadow-start': `0 0 0 0 ${hexWithAlpha(p.primary, 0.45)}`,
    '--rec-pulse-shadow-end': `0 0 0 5px ${hexWithAlpha(p.primary, 0)}`,

    '--tint-green-12': hexWithAlpha(p.quaternary, 0.10),
    '--tint-green-18': hexWithAlpha(p.quaternary, 0.15),
    '--tint-green-28': hexWithAlpha(p.quaternary, 0.22),
    '--border-green-35': hexWithAlpha(p.quaternary, 0.35),
    '--border-green-55': hexWithAlpha(p.quaternary, 0.55),

    '--tint-yellow-12': hexWithAlpha(selectFill, 0.28),
    '--border-yellow-35': hexWithAlpha(selectText, 0.35),

    '--tint-amber-22': hexWithAlpha(selectFill, 0.38),
    '--tint-amber-24': hexWithAlpha(selectFill, 0.45),
    '--border-amber-70': hexWithAlpha(selectText, 0.65),
    '--shadow-drop-target': `0 0 0 2px ${hexWithAlpha(accentSecondary, 0.55)}, 0 6px 16px ${hexWithAlpha(shadowBase, 0.14)}`,

    '--border-gold-55': hexWithAlpha(selectText, 0.45),

    '--tint-white-02': hexWithAlpha(p.quinary, 0.4),
    '--tint-black-10': hexWithAlpha(shadowBase, 0.08),
    '--tint-black-40': hexWithAlpha(shadowBase, 0.16),
    '--shadow-popover': `0 10px 28px ${hexWithAlpha(shadowBase, 0.16)}`,
    '--shadow-dialog': `0 20px 52px ${hexWithAlpha(shadowBase, 0.24)}`,
    '--backdrop-dialog': hexWithAlpha(shadowBase, 0.34),

    // Rotary knob
    '--knob-body-fill': surface,
    '--knob-body-stroke': borderStrong,
    '--knob-track-stroke': border,
    '--knob-pointer': text,
    '--knob-pointer-mod': selectText,

    // Sketchbook logo mark tokens
    '--brand-paper': p.quinary,
    '--brand-paper-edge': mixHex(p.tertiary, p.quinary, 0.45),
    '--brand-rule': mixHex(p.quaternary, p.quinary, 0.78),
    '--brand-step-fill': p.primary,
    '--brand-step-empty': mixHex(p.secondary, p.quinary, 0.45),
    '--brand-step-stroke': p.quaternary,
    '--brand-wave': p.tertiary,

    // Track role colour palette
    '--frame-color-0': roles.drums,
    '--frame-color-1': roles.lead,
    '--frame-color-2': roles.chords,
    '--frame-color-3': roles.percussion,
    '--frame-color-4': roles.arp,
    '--frame-color-5': roles.pad,
    '--frame-color-6': roles.sampler,
    '--frame-color-7': roles.bass,

    // Drum hit pad palette (strictly palette + role shades)
    '--hit-bd': roles.drums,
    '--hit-sd': roles.percussion,
    '--hit-cp': p.secondary,
    '--hit-hh': roles.lead,
    '--hit-oh': roles.arp,
    '--hit-rim': roles.chords,
    '--hit-lt': roles.sampler,
    '--hit-mt': roles.bass,
    '--hit-ht': roles.pad,
    '--hit-cb': roles.texture,
    '--hit-rd': raised,
    '--hit-cr': ensureMinContrast(mixHex(p.primary, p.secondary, 0.5), ink, 4.6, 'lighter'),
  };
}

/** Formats derived CSS variables into a `:root` stylesheet with reduced-motion support. */
export function formatTokensCss(tokens: Record<string, string>): string {
  const lines = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`);
  return [
    ':root {',
    ...lines,
    '}',
    '',
    '@media (prefers-reduced-motion: reduce) {',
    '  :root {',
    '    --motion-fast: 0ms;',
    '    --motion-base: 0ms;',
    '  }',
    '}',
    '',
  ].join('\n');
}

/** Applies derived theme tokens to `target` (defaults to `document.documentElement`). */
export function applyThemeTokensToRoot(
  palette: StudioPalette = DEFAULT_PALETTE,
  target?: HTMLElement
): Record<string, string> {
  const tokens = deriveThemeTokens(palette);
  const root =
    target ?? (typeof document !== 'undefined' ? document.documentElement : undefined);
  if (root) {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (const [name, value] of Object.entries(tokens)) {
      const resolved =
        prefersReducedMotion && (name === '--motion-fast' || name === '--motion-base')
          ? '0ms'
          : value;
      root.style.setProperty(name, resolved);
    }
  }
  return tokens;
}

/** Evaluates WCAG 2.1 contrast pairs for text (`>= 4.5`) and UI controls/roles (`>= 3.0`). */
export function evaluateThemeContrast(
  palette: StudioPalette = DEFAULT_PALETTE
): ContrastCheckResult[] {
  const tokens = deriveThemeTokens(palette);
  const pairs: Array<{
    id: string;
    label: string;
    category: 'text' | 'ui';
    fgToken: string;
    bgToken: string;
    minRatio: number;
  }> = [
    { id: 'text-on-bg', label: 'Primary text on bg', category: 'text', fgToken: '--text', bgToken: '--bg', minRatio: 4.5 },
    { id: 'text-on-surface', label: 'Primary text on surface', category: 'text', fgToken: '--text', bgToken: '--surface', minRatio: 4.5 },
    { id: 'text-on-raised', label: 'Primary text on raised', category: 'text', fgToken: '--text', bgToken: '--raised', minRatio: 4.5 },
    { id: 'text-dim-on-bg', label: 'Secondary text on bg', category: 'text', fgToken: '--text-dim', bgToken: '--bg', minRatio: 4.5 },
    { id: 'text-dim-on-surface', label: 'Secondary text on surface', category: 'text', fgToken: '--text-dim', bgToken: '--surface', minRatio: 4.5 },
    { id: 'text-dim-on-raised', label: 'Secondary text on raised', category: 'text', fgToken: '--text-dim', bgToken: '--raised', minRatio: 4.5 },
    { id: 'text-muted-on-bg', label: 'Muted text on bg', category: 'text', fgToken: '--text-muted', bgToken: '--bg', minRatio: 4.5 },
    { id: 'text-muted-on-surface', label: 'Muted text on surface', category: 'text', fgToken: '--text-muted', bgToken: '--surface', minRatio: 4.5 },
    { id: 'text-muted-on-raised', label: 'Muted text on raised', category: 'text', fgToken: '--text-muted', bgToken: '--raised', minRatio: 4.5 },
    { id: 'ink-on-primary', label: 'Ink text on Primary', category: 'text', fgToken: '--ink', bgToken: '--primary', minRatio: 4.5 },
    { id: 'ink-on-secondary', label: 'Ink text on Secondary', category: 'text', fgToken: '--ink', bgToken: '--secondary', minRatio: 4.5 },
    { id: 'ink-on-tertiary', label: 'Ink text on Tertiary', category: 'text', fgToken: '--ink', bgToken: '--tertiary', minRatio: 4.5 },
    { id: 'ink-on-accent-secondary', label: 'Ink text on Sky UI', category: 'text', fgToken: '--ink', bgToken: '--accent-secondary', minRatio: 4.5 },
    { id: 'ink-inverse-on-quaternary', label: 'Inverse ink on Quaternary', category: 'text', fgToken: '--ink-inverse', bgToken: '--quaternary', minRatio: 4.5 },
    { id: 'ink-inverse-on-pad-sharp', label: 'Inverse ink on black keys', category: 'text', fgToken: '--ink-inverse', bgToken: '--bg-pad-sharp', minRatio: 4.5 },
    { id: 'accent-text-on-surface', label: 'Accent text on surface', category: 'text', fgToken: '--accent-text', bgToken: '--surface', minRatio: 4.5 },
    { id: 'accent-text-on-bg', label: 'Accent text on bg', category: 'text', fgToken: '--accent-text', bgToken: '--bg', minRatio: 4.5 },
    { id: 'accent-secondary-text-on-surface', label: 'Sky text on surface', category: 'text', fgToken: '--accent-secondary-text', bgToken: '--surface', minRatio: 4.5 },
    { id: 'accent-secondary-text-on-bg', label: 'Sky text on bg', category: 'text', fgToken: '--accent-secondary-text', bgToken: '--bg', minRatio: 4.5 },
    { id: 'select-text-on-surface', label: 'Highlight text on surface', category: 'text', fgToken: '--select-text', bgToken: '--surface', minRatio: 4.5 },
    { id: 'select-text-on-bg', label: 'Highlight text on bg', category: 'text', fgToken: '--select-text', bgToken: '--bg', minRatio: 4.5 },
    { id: 'status-ok-on-surface', label: 'OK status on surface', category: 'text', fgToken: '--status-ok', bgToken: '--surface', minRatio: 4.5 },
    { id: 'status-ok-on-bg', label: 'OK status on bg', category: 'text', fgToken: '--status-ok', bgToken: '--bg', minRatio: 4.5 },
    { id: 'status-warn-on-surface', label: 'Warn status on surface', category: 'text', fgToken: '--status-warn', bgToken: '--surface', minRatio: 4.5 },
    { id: 'status-warn-on-bg', label: 'Warn status on bg', category: 'text', fgToken: '--status-warn', bgToken: '--bg', minRatio: 4.5 },
    { id: 'status-err-on-surface', label: 'Error status on surface', category: 'text', fgToken: '--status-err', bgToken: '--surface', minRatio: 4.5 },
    { id: 'status-err-on-bg', label: 'Error status on bg', category: 'text', fgToken: '--status-err', bgToken: '--bg', minRatio: 4.5 },
    { id: 'quaternary-on-surface', label: 'Quaternary on surface', category: 'text', fgToken: '--quaternary', bgToken: '--surface', minRatio: 4.5 },
    { id: 'quaternary-on-bg', label: 'Quaternary on bg', category: 'text', fgToken: '--quaternary', bgToken: '--bg', minRatio: 4.5 },
    { id: 'ink-on-role-drums', label: 'Ink on Drums role fill', category: 'text', fgToken: '--ink', bgToken: '--role-drums', minRatio: 4.5 },
    { id: 'ink-on-role-percussion', label: 'Ink on Percussion role fill', category: 'text', fgToken: '--ink', bgToken: '--role-percussion', minRatio: 4.5 },
    { id: 'ink-on-role-sampler', label: 'Ink on Sampler role fill', category: 'text', fgToken: '--ink', bgToken: '--role-sampler', minRatio: 4.5 },
    { id: 'ink-on-role-bass', label: 'Ink on Bass role fill', category: 'text', fgToken: '--ink', bgToken: '--role-bass', minRatio: 4.5 },
    { id: 'ink-on-role-lead', label: 'Ink on Lead role fill', category: 'text', fgToken: '--ink', bgToken: '--role-lead', minRatio: 4.5 },
    { id: 'ink-on-role-arp', label: 'Ink on Arp role fill', category: 'text', fgToken: '--ink', bgToken: '--role-arp', minRatio: 4.5 },
    { id: 'ink-on-role-chords', label: 'Ink on Chords role fill', category: 'text', fgToken: '--ink', bgToken: '--role-chords', minRatio: 4.5 },
    { id: 'ink-on-role-pad', label: 'Ink on Pad role fill', category: 'text', fgToken: '--ink', bgToken: '--role-pad', minRatio: 4.5 },
    { id: 'ink-on-role-texture', label: 'Ink on Texture role fill', category: 'text', fgToken: '--ink', bgToken: '--role-texture', minRatio: 4.5 },

    { id: 'border-strong-on-surface', label: 'Strong border on surface', category: 'ui', fgToken: '--border-strong', bgToken: '--surface', minRatio: 3.0 },
    { id: 'primary-on-surface', label: 'Primary fill on surface', category: 'ui', fgToken: '--primary', bgToken: '--surface', minRatio: 3.0 },
    { id: 'accent-secondary-on-surface', label: 'Sky UI on surface', category: 'ui', fgToken: '--accent-secondary', bgToken: '--surface', minRatio: 3.0 },
    { id: 'accent-secondary-on-bg', label: 'Sky UI on bg', category: 'ui', fgToken: '--accent-secondary', bgToken: '--bg', minRatio: 3.0 },
    { id: 'accent-secondary-on-raised', label: 'Sky UI on raised', category: 'ui', fgToken: '--accent-secondary', bgToken: '--raised', minRatio: 3.0 },
    { id: 'select-on-surface', label: 'Selection ring on surface', category: 'ui', fgToken: '--select', bgToken: '--surface', minRatio: 3.0 },
    { id: 'select-on-bg', label: 'Selection ring on bg', category: 'ui', fgToken: '--select', bgToken: '--bg', minRatio: 3.0 },
    { id: 'select-on-raised', label: 'Selection ring on raised', category: 'ui', fgToken: '--select', bgToken: '--raised', minRatio: 3.0 },
  ];

  return pairs.map((pair) => {
    const fg = tokens[pair.fgToken];
    const bg = tokens[pair.bgToken];
    const ratio = contrastRatio(fg, bg);
    return {
      id: pair.id,
      label: pair.label,
      category: pair.category,
      fg,
      bg,
      fgToken: pair.fgToken,
      bgToken: pair.bgToken,
      ratio,
      minRatio: pair.minRatio,
      pass: ratio >= pair.minRatio,
    };
  });
}
