import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  Link2,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RotateCcw,
} from 'lucide-react';
import { tokenizeStrudel, type SyntaxToken } from '../engine/syntaxHighlight';

export interface CodeHighlightHint {
  frameName?: string;
  label: string;
  method: string;
}

interface CodeInspectorDrawerProps {
  open: boolean;
  width?: number;
  isOverlay?: boolean;
  compiledCode: string;
  customCodeOverride: string | null;
  evalError: string | null;
  highlightedHint?: CodeHighlightHint | null;
  onToggleOpen: () => void;
  onToggleOverride: (enabled: boolean) => void;
  onChangeCustomCode: (code: string) => void;
  onEvalCustomNow: () => void;
  onOpenImportStrudelUrl?: () => void;
}

const REFERENCE_SNIPPETS = [
  { fn: 's("bd sd")', desc: 'Play drum/sample mini-notation' },
  { fn: '.bank("RolandTR909")', desc: 'Switch drum machine kit' },
  { fn: 'n("0 2 4").scale("C2:minor")', desc: 'Scale-locked melodic degrees' },
  { fn: '.lpf(800).lpq(8).lpenv(4)', desc: 'Resonant 303 acid filter env' },
  { fn: '.every(4, rev)', desc: 'Apply transform every N cycles' },
  { fn: 'sine.range(300, 2400).slow(4)', desc: 'Continuous LFO signal modulation' },
];

function renderHighlightedTokens(tokens: SyntaxToken[]): React.ReactNode {
  return tokens.map((token, idx) =>
    token.type === 'plain' ? (
      token.text
    ) : (
      <span key={idx} className={`syntax-${token.type}`}>
        {token.text}
      </span>
    ),
  );
}

export const CodeInspectorDrawer: React.FC<CodeInspectorDrawerProps> = React.memo(({
  open,
  width,
  isOverlay = false,
  compiledCode,
  customCodeOverride,
  evalError,
  highlightedHint = null,
  onToggleOpen,
  onToggleOverride,
  onChangeCustomCode,
  onEvalCustomNow,
  onOpenImportStrudelUrl,
}) => {
  const [copied, setCopied] = useState(false);
  const highlightedSnippets = useMemo(
    () => REFERENCE_SNIPPETS.map((item) => ({ ...item, tokens: tokenizeStrudel(item.fn) })),
    [],
  );
  const hintMethods = useMemo(() => {
    if (!highlightedHint?.method) return [];
    const found: string[] = [];
    const re = /\.([a-zA-Z]+)\s*\(/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(highlightedHint.method)) !== null) {
      found.push(m[1].toLowerCase());
    }
    return found;
  }, [highlightedHint]);
  const highlightedLines = useMemo(() => {
    const lines = compiledCode.split('\n');
    const targetName = highlightedHint?.frameName?.trim().toLowerCase() ?? '';
    let currentFrame = '';
    const lineMeta = lines.map((line) => {
      const commentMatch = /^\s*\/\/\s*(.+?)\s*$/.exec(line);
      if (commentMatch) {
        currentFrame = commentMatch[1].toLowerCase();
      }
      const matchesMethod =
        hintMethods.length > 0 &&
        hintMethods.some((fn) => new RegExp(`\\.${fn}\\s*\\(`, 'i').test(line));
      return {
        line,
        tokens: tokenizeStrudel(line),
        inTargetFrame: Boolean(targetName && currentFrame === targetName),
        matchesMethod,
      };
    });
    const anyInTarget = lineMeta.some((l) => l.inTargetFrame && l.matchesMethod);
    return lineMeta.map((l) => ({
      ...l,
      isHighlighted: l.matchesMethod && (anyInTarget ? l.inTargetFrame : true),
    }));
  }, [compiledCode, highlightedHint?.frameName, hintMethods]);

  if (!open) {
    if (isOverlay) return null;
    return (
      <aside className="collapsed-rail right-rail" aria-label="Expand Code Panel">
        <button
          type="button"
          className="rail-expand-btn"
          onClick={onToggleOpen}
          title="Expand Code Panel"
        >
          <PanelRightOpen size={14} />
          <span className="rail-vertical-label">CODE</span>
        </button>
      </aside>
    );
  }

  const isOverride = customCodeOverride !== null;
  const activeCode = isOverride ? customCodeOverride : compiledCode;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownloadJs = () => {
    const blob = new Blob([activeCode], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'beatsketch-pattern.strudel.js';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  return (
    <aside
      className={isOverlay ? 'code-drawer is-overlay' : 'code-drawer'}
      style={!isOverlay && width ? { width } : undefined}
      aria-label="Code Panel"
    >
      <div className="drawer-head">
        <span className="panel-title">CODE</span>
        <div className="drawer-actions">
          {onOpenImportStrudelUrl && (
            <button
              type="button"
              className="mini-btn"
              onClick={onOpenImportStrudelUrl}
              title="Import a strudel.cc/# URL"
            >
              <Link2 size={12} />
              <span>Import URL</span>
            </button>
          )}
          <button type="button" className="mini-btn" onClick={handleCopy} title="Copy for strudel.cc">
            {copied ? <Check size={12} /> : <Copy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
          <button type="button" className="mini-btn" onClick={handleDownloadJs} title="Download .strudel.js">
            <FileCode2 size={12} />
          </button>
          <button
            type="button"
            className="mini-icon-btn"
            onClick={onToggleOpen}
            title="Collapse Code Panel"
            aria-label="Collapse Code Panel"
          >
            <PanelRightClose size={13} />
          </button>
        </div>
      </div>

      <div className="override-bar">
        <label className="override-toggle">
          <input
            id="code-override-toggle"
            name="code-override-toggle"
            type="checkbox"
            checked={isOverride}
            onChange={(e) => onToggleOverride(e.target.checked)}
          />
          <span>Code Override</span>
        </label>

        {isOverride && (
          <div className="override-btns">
            <button type="button" className="mini-btn accent" onClick={onEvalCustomNow} title="Evaluate (Ctrl+Enter)">
              <Play size={11} /> Eval
            </button>
            <button
              type="button"
              className="mini-btn"
              onClick={() => onToggleOverride(false)}
              title="Discard override & sync back to Visual UI"
            >
              <RotateCcw size={11} /> Sync UI
            </button>
          </div>
        )}
      </div>

      {evalError && <div className="eval-error-banner">{evalError}</div>}

      {!isOverride && highlightedHint && (
        <div className="code-learn-banner" role="status">
          Learning: <strong>{highlightedHint.label}</strong> → <code>{highlightedHint.method}</code>
        </div>
      )}

      {isOverride ? (
        <textarea
          id="code-override-editor"
          name="code-override-editor"
          className="code-editor"
          spellCheck={false}
          value={customCodeOverride}
          onChange={(e) => onChangeCustomCode(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              onEvalCustomNow();
            }
          }}
        />
      ) : (
        <pre className="code-readonly">
          <code>
            {highlightedLines.map((entry, idx) => (
              <span
                key={idx}
                className={entry.isHighlighted ? 'code-line is-highlighted' : 'code-line'}
              >
                {renderHighlightedTokens(entry.tokens)}
                {idx < highlightedLines.length - 1 ? '\n' : ''}
              </span>
            ))}
          </code>
        </pre>
      )}

      <div className="ref-section">
        <span className="panel-title">STRUDEL SYNTAX CHEAT SHEET</span>
        <div className="ref-list">
          {highlightedSnippets.map((item) => (
            <div key={item.fn} className="ref-item">
              <code>{renderHighlightedTokens(item.tokens)}</code>
              <span>{item.desc}</span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
});
