import React from 'react';
import { ArrowRight, BookOpen, X } from 'lucide-react';
import {
  INTRO_SANDBOX_META,
  getSandboxMeta,
  type IntroSandboxMeta,
} from '../data/introSandboxes';

export interface SandboxCoachBannerProps {
  meta: IntroSandboxMeta;
  onSelectProject: (projId: string) => void;
  onOpenStarterPicker: () => void;
  onAction: (action: 'jam' | 'song' | 'code') => void;
  onDismiss: () => void;
}

/**
 * Calm single-row starter tip shown while exploring one of the 7 two-minute sandboxes.
 */
export const SandboxCoachBanner: React.FC<SandboxCoachBannerProps> = ({
  meta,
  onSelectProject,
  onOpenStarterPicker,
  onAction,
  onDismiss,
}) => {
  const nextMeta = meta.nextId ? getSandboxMeta(meta.nextId) : undefined;

  return (
    <div className="sandbox-coach-banner" role="region" aria-label="Starter guide">
      <div className="sandbox-coach-main">
        <span className="sandbox-coach-step">
          {meta.stepNumber} / {INTRO_SANDBOX_META.length}
        </span>
        <strong className="sandbox-coach-title">{meta.shortTitle}</strong>
        <span className="sandbox-coach-tip">{meta.coachTip}</span>
      </div>

      <div className="sandbox-coach-actions">
        {meta.ctaLabel && meta.ctaAction && (
          <button
            type="button"
            className="mini-btn"
            onClick={() => onAction(meta.ctaAction!)}
          >
            <span>{meta.ctaLabel}</span>
          </button>
        )}

        {nextMeta ? (
          <button
            type="button"
            className="mini-btn accent"
            onClick={() => onSelectProject(nextMeta.id)}
            title={`Open starter ${nextMeta.stepNumber}: ${nextMeta.shortTitle}`}
          >
            <span>Next: {nextMeta.shortTitle}</span>
            <ArrowRight size={11} aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="mini-btn accent"
            onClick={onOpenStarterPicker}
            title="Browse full genre Examples"
          >
            <span>Browse Examples</span>
            <ArrowRight size={11} aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          className="mini-btn"
          onClick={onOpenStarterPicker}
          title="Open all 7 walkthrough guides and Full Examples"
        >
          <BookOpen size={11} aria-hidden="true" />
          <span>All Guides</span>
        </button>

        <button
          type="button"
          className="mini-icon-btn"
          onClick={onDismiss}
          aria-label="Hide starter tip"
          title="Hide tip"
        >
          <X size={12} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
