import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  PanelRightClose,
  PanelRightOpen,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  computeHighlightedCodeLines,
  tokenizeStrudel,
  type SyntaxToken,
} from '../engine/syntaxHighlight';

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
  selectedTrackName?: string | null;
  selectedTrackColor?: string | null;
  selectedTrackMuted?: boolean;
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
  selectedTrackName = null,
  selectedTrackColor = null,
  selectedTrackMuted = false,
  onToggleOpen,
  onToggleOverride,
  onChangeCustomCode,
  onEvalCustomNow,
}) => {
  const [copied, setCopied] = useState(false);
  const selectedStartRef = useRef<HTMLSpanElement | null>(null);
  const isOverride = customCodeOverride !== null;

  const highlightedSnippets = useMemo(
    () => REFERENCE_SNIPPETS.map((item) => ({ ...item, tokens: tokenizeStrudel(item.fn) })),
    [],
  );

  const highlightedLines = useMemo(
    () =>
      computeHighlightedCodeLines(compiledCode, {
        selectedTrackName,
        hoveredFrameName: highlightedHint?.frameName,
        hoveredMethod: highlightedHint?.method,
      }),
    [compiledCode, selectedTrackName, highlightedHint?.frameName, highlightedHint?.method],
  );

  const hasSelectedLines = useMemo(
    () => highlightedLines.some((l) => l.isSelectedTrack),
    [highlightedLines],
  );

  useEffect(() => {
    if (!open || isOverride || !selectedTrackName) return;
    const el = selectedStartRef.current;
    if (!el || typeof el.scrollIntoView !== 'function') return;
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({
      block: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    });
  }, [open, isOverride, selectedTrackName, compiledCode]);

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

  const accentStyle = selectedTrackColor
    ? ({ '--frame-color': selectedTrackColor } as React.CSSProperties)
    : undefined;

  return (
    <aside
      className={isOverlay ? 'code-drawer is-overlay' : 'code-drawer'}
      style={!isOverlay && width ? { width } : undefined}
      aria-label="Code Panel"
    >
      <div className="drawer-head">
        <span className="panel-title">CODE</span>
        <div className="drawer-actions">
          <button type="button" className="mini-btn" onClick={handleCopy} title="Copy code for strudel.cc">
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

      {!isOverride && selectedTrackName && (
        <div className="code-track-pill" style={accentStyle} role="status">
          <span className="code-track-dot" aria-hidden="true" />
          <span>
            Track: <strong>{selectedTrackName}</strong>
          </span>
          <span className="code-track-status">
            {selectedTrackMuted || !hasSelectedLines
              ? 'Muted — unmute to see its code'
              : 'Highlighted below'}
          </span>
        </div>
      )}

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
        <pre className="code-readonly" style={accentStyle}>
          <code>
            {highlightedLines.map((entry, idx) => {
              const classes = ['code-line'];
              if (entry.isSelectedTrack) classes.push('is-selected-track');
              if (entry.isSelectedTrackStart) classes.push('is-selected-track-start');
              if (entry.isMethodHighlight) classes.push('is-highlighted');
              return (
                <span
                  key={idx}
                  ref={entry.isSelectedTrackStart ? selectedStartRef : undefined}
                  className={classes.join(' ')}
                >
                  {renderHighlightedTokens(entry.tokens)}
                  {idx < highlightedLines.length - 1 ? '\n' : ''}
                </span>
              );
            })}
          </code>
        </pre>
      )}

      <details className="code-cheatsheet-details">
        <summary>Strudel syntax cheat sheet</summary>
        <div className="ref-list">
          {highlightedSnippets.map((item) => (
            <div key={item.fn} className="ref-item">
              <code>{renderHighlightedTokens(item.tokens)}</code>
              <span>{item.desc}</span>
            </div>
          ))}
        </div>
      </details>
    </aside>
  );
});
