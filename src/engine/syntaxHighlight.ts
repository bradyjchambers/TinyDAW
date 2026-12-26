export type SyntaxTokenType =
  | 'keyword'
  | 'string'
  | 'fn'
  | 'number'
  | 'comment'
  | 'punct'
  | 'plain';

export interface SyntaxToken {
  type: SyntaxTokenType;
  text: string;
}

const KEYWORDS = new Set([
  'const',
  'let',
  'var',
  'function',
  'return',
  'if',
  'else',
  'for',
  'while',
  'switch',
  'case',
  'break',
  'default',
  'new',
  'typeof',
  'void',
  'async',
  'await',
  'import',
  'export',
  'from',
  'true',
  'false',
  'null',
  'undefined',
  'stack',
  'cat',
  'seq',
  'setcpm',
  'setcps',
  'silence',
]);

const STRUDEL_FNS = new Set([
  's',
  'n',
  'note',
  'sound',
  'rev',
  'sine',
  'tri',
  'saw',
  'square',
  'perlin',
  'rand',
  'hush',
  'irand',
  'run',
  'choose',
]);

const PUNCT_RE = /[().,{}\[\];:+\-*/=<>!&|?~]/;

function pushToken(tokens: SyntaxToken[], type: SyntaxTokenType, text: string) {
  if (!text) return;
  const prev = tokens[tokens.length - 1];
  if (prev && prev.type === type && type === 'plain') {
    prev.text += text;
  } else {
    tokens.push({ type, text });
  }
}

/**
 * Losslessly tokenizes compiled Strudel / JavaScript code for syntax highlighting.
 * Joining all returned token `.text` fields always reconstructs the exact input string.
 */
export function tokenizeStrudel(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < len && /\s/.test(code[j])) j++;
      pushToken(tokens, 'plain', code.slice(i, j));
      i = j;
      continue;
    }

    // Line comment
    if (ch === '/' && code[i + 1] === '/') {
      let j = i + 2;
      while (j < len && code[j] !== '\n') j++;
      pushToken(tokens, 'comment', code.slice(i, j));
      i = j;
      continue;
    }

    // Block comment
    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const j = end === -1 ? len : end + 2;
      pushToken(tokens, 'comment', code.slice(i, j));
      i = j;
      continue;
    }

    // Strings ("...", '...', `...`)
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (code[j] === '\\') {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      pushToken(tokens, 'string', code.slice(i, j));
      i = j;
      continue;
    }

    // Arrow =>
    if (ch === '=' && code[i + 1] === '>') {
      pushToken(tokens, 'keyword', '=>');
      i += 2;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[0-9]/.test(code[j])) j++;
      if (code[j] === '.' && j + 1 < len && /[0-9]/.test(code[j + 1])) {
        j += 2;
        while (j < len && /[0-9]/.test(code[j])) j++;
      }
      pushToken(tokens, 'number', code.slice(i, j));
      i = j;
      continue;
    }

    // Identifiers
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < len && /[a-zA-Z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      const prevChar = i > 0 ? code[i - 1] : '';
      let k = j;
      while (k < len && (code[k] === ' ' || code[k] === '\t')) k++;
      const nextIsCall = code[k] === '(';

      let type: SyntaxTokenType = 'plain';
      if (KEYWORDS.has(word)) {
        type = 'keyword';
      } else if (prevChar === '.' || nextIsCall || STRUDEL_FNS.has(word)) {
        type = 'fn';
      }
      pushToken(tokens, type, word);
      i = j;
      continue;
    }

    // Punctuation
    if (PUNCT_RE.test(ch)) {
      pushToken(tokens, 'punct', ch);
      i += 1;
      continue;
    }

    // Any other character
    pushToken(tokens, 'plain', ch);
    i += 1;
  }

  return tokens;
}

export interface HighlightedCodeLine {
  line: string;
  tokens: SyntaxToken[];
  trackName: string | null;
  isSelectedTrack: boolean;
  isSelectedTrackStart: boolean;
  isMethodHighlight: boolean;
}

const INTERNAL_COMPILER_COMMENT_RE = /^\s*\/\/\s*Multi-bar loop scaling/i;
const TRACK_COMMENT_RE = /^\s*\/\/\s*(.+?)\s*$/;
const STACK_CLOSE_RE = /^\)(?:\.swingBy.*)?$/;

function extractHintMethods(hoveredMethod?: string | null): string[] {
  if (!hoveredMethod) return [];
  const found: string[] = [];
  const re = /\.([a-zA-Z]+)\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(hoveredMethod)) !== null) {
    found.push(m[1].toLowerCase());
  }
  return found;
}

/**
 * Tokenizes compiled Strudel code line by line and marks lines belonging to
 * the currently selected track as well as optional knob-hover method matches.
 */
export function computeHighlightedCodeLines(
  compiledCode: string,
  opts?: {
    selectedTrackName?: string | null;
    hoveredFrameName?: string | null;
    hoveredMethod?: string | null;
  },
): HighlightedCodeLine[] {
  const lines = compiledCode.split('\n');
  const selectedNorm = opts?.selectedTrackName?.trim().toLowerCase() ?? '';
  const hoveredNorm = opts?.hoveredFrameName?.trim().toLowerCase() ?? '';
  const hintMethods = extractHintMethods(opts?.hoveredMethod);

  let currentTrack: string | null = null;
  let sawSelectedStart = false;

  const meta = lines.map((line) => {
    if (INTERNAL_COMPILER_COMMENT_RE.test(line)) {
      // Keep currentTrack intact across internal compiler annotations
    } else {
      const commentMatch = TRACK_COMMENT_RE.exec(line);
      if (commentMatch) {
        currentTrack = commentMatch[1].trim();
      } else if (/^\s*$/.test(line) || STACK_CLOSE_RE.test(line)) {
        currentTrack = null;
      }
    }

    const trackNorm = currentTrack ? currentTrack.toLowerCase() : '';
    const isSelectedTrack = Boolean(selectedNorm && trackNorm === selectedNorm);
    const isSelectedTrackStart = isSelectedTrack && !sawSelectedStart;
    if (isSelectedTrackStart) {
      sawSelectedStart = true;
    }

    const matchesMethod =
      hintMethods.length > 0 &&
      hintMethods.some((fn) => new RegExp(`\\.${fn}\\s*\\(`, 'i').test(line));
    const inHoveredFrame = Boolean(hoveredNorm && trackNorm === hoveredNorm);

    return {
      line,
      tokens: tokenizeStrudel(line),
      trackName: currentTrack,
      isSelectedTrack,
      isSelectedTrackStart,
      matchesMethod,
      inHoveredFrame,
    };
  });

  const anyInHovered = meta.some((l) => l.inHoveredFrame && l.matchesMethod);

  return meta.map(({ matchesMethod, inHoveredFrame, ...rest }) => ({
    ...rest,
    isMethodHighlight: matchesMethod && (anyInHovered ? inHoveredFrame : true),
  }));
}
