import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { INTRO_SANDBOX_IDS, INTRO_SANDBOX_META } from '../../data/introSandboxes';
import type { StudioProject } from '../../types/studio';
import { BrandLogo } from './BrandLogo';

export interface StarterPickerModalProps {
  open: boolean;
  projects: StudioProject[];
  activeProjectId: string;
  onSelectProject: (projId: string) => void;
  onClose: () => void;
}

export const StarterPickerModal: React.FC<StarterPickerModalProps> = ({
  open,
  projects,
  activeProjectId,
  onSelectProject,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  const examples = projects.filter(
    (p) => !INTRO_SANDBOX_IDS.has(p.id) && p.id !== 'proj_start_here',
  );

  return (
    <dialog
      ref={dialogRef}
      className="studio-dialog starter-picker-dialog"
      aria-labelledby={headingId}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="dialog-card">
        <div className="dialog-head">
          <div className="dialog-brand-title">
            <BrandLogo size={26} />
            <div className="starter-picker-head-text">
              <h2 id={headingId}>2-Minute Starters</h2>
              <p className="starter-picker-sub">
                Pick one idea to try — or jump into a full example.
              </p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close starters">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="dialog-content starter-picker-content">
          <div className="starter-cards-grid" role="list" aria-label="Intro sandboxes">
            {INTRO_SANDBOX_META.map((meta) => {
              const isActive = activeProjectId === meta.id;
              return (
                <button
                  key={meta.id}
                  type="button"
                  role="listitem"
                  className={`starter-card ${isActive ? 'is-active' : ''}`}
                  onClick={() => {
                    onSelectProject(meta.id);
                    onClose();
                  }}
                >
                  <div className="starter-card-top">
                    <span className="starter-card-badge">{meta.stepNumber}</span>
                    <span className="starter-card-title">{meta.shortTitle}</span>
                    <span className="starter-card-meta">
                      {meta.optional && <span className="starter-opt-tag">Optional</span>}
                      <span className="starter-time-pill">{meta.minutes}</span>
                    </span>
                  </div>
                  <p className="starter-card-desc">{meta.summary}</p>
                </button>
              );
            })}
          </div>

          <section className="starter-examples-bar" aria-label="Full Examples">
            <span className="starter-examples-label">Full Examples</span>
            <div className="starter-examples-list">
              {examples.map((ex) => {
                const isActive = activeProjectId === ex.id;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    className={`mini-btn ${isActive ? 'accent' : ''}`}
                    onClick={() => {
                      onSelectProject(ex.id);
                      onClose();
                    }}
                  >
                    <span>{ex.name}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </dialog>
  );
};
