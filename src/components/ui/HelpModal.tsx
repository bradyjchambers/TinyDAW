import React, { useEffect, useId, useRef } from 'react';
import { BookOpen, Keyboard, ListMusic, Palette, Sliders, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenStyleLab?: () => void;
  onOpenStarterPicker?: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  open,
  onClose,
  onOpenStyleLab,
  onOpenStarterPicker,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    else if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="studio-dialog"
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
            <BrandLogo size={28} />
            <h2 id={headingId}>Beatsketch — Quick Start</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close help">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="dialog-content">
          <div className="help-steps-grid">
            <section className="help-step-card">
              <div className="help-step-badge">1</div>
              <h3>
                <Sliders size={14} aria-hidden="true" /> Make a beat
              </h3>
              <p>
                Click dots on any track to add drum hits or notes, then shape the sound with the 6
                knobs underneath. Click <strong>+ Add Track</strong> to bring in bass, chords, or
                leads. Open <strong>Library</strong> or <strong>More sound controls</strong> whenever
                you want to dig deeper.
              </p>
            </section>

            <section className="help-step-card">
              <div className="help-step-badge">2</div>
              <h3>
                <Keyboard size={14} aria-hidden="true" /> Jam live
              </h3>
              <p>
                Switch to <strong>Jam</strong> in the top bar (or press <kbd>P</kbd>) to play drum
                pads or keys with your computer keyboard or MIDI controller. Hit{' '}
                <strong>Arm</strong> to record straight into empty steps — existing hits stay safe.
              </p>
            </section>

            <section className="help-step-card">
              <div className="help-step-badge">3</div>
              <h3>
                <ListMusic size={14} aria-hidden="true" /> Build a song
              </h3>
              <p>
                Save variations as <strong>Sections</strong> (Verse, Chorus, Drop…) in{' '}
                <strong>Make</strong> mode. Switch to <strong>Song</strong> to line them up into a
                full timeline, click any bar length to resize, then hit <strong>Play Song</strong> or{' '}
                <strong>Export Song</strong>.
              </p>
            </section>
          </div>

          <details className="help-shortcuts-details">
            <summary>Keyboard shortcuts</summary>
            <div className="shortcut-grid">
              <div><kbd>Space</kbd> Play / Stop</div>
              <div><kbd>P</kbd> Switch to / from Jam</div>
              <div><kbd>Esc</kbd> Stop All / Exit Jam</div>
              <div><kbd>Ctrl/Cmd + Z</kbd> Undo</div>
              <div><kbd>Ctrl/Cmd + Shift + Z</kbd> Redo</div>
              <div><kbd>/</kbd> Search Library</div>
              <div><kbd>1 – 6</kbd> Switch Sections 1–6</div>
              <div><kbd>Enter</kbd> Arm / Disarm in Jam</div>
              <div><kbd>M</kbd> Mute / Activate Step</div>
              <div><kbd>Tab</kbd> Try-it on Empty Step</div>
              <div><kbd>Z</kbd> / <kbd>X</kbd> Octave Down / Up (Jam)</div>
              <div><kbd>Double-Click Knob</kbd> Reset Knob</div>
            </div>
          </details>

          <footer className="dialog-footer">
            <span>
              Licensed under <strong>AGPL-3.0-or-later</strong> · Powered by{' '}
              <a href="https://codeberg.org/uzu/strudel" target="_blank" rel="noreferrer">
                Strudel
              </a>
            </span>
            <div className="dialog-footer-actions">
              {onOpenStarterPicker && (
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => {
                    onClose();
                    onOpenStarterPicker();
                  }}
                >
                  <BookOpen size={13} aria-hidden="true" />
                  <span>Guided Walkthroughs</span>
                </button>
              )}
              {onOpenStyleLab && (
                <button
                  type="button"
                  className="mini-btn accent"
                  onClick={() => {
                    onClose();
                    onOpenStyleLab();
                  }}
                >
                  <Palette size={13} aria-hidden="true" />
                  <span>Style Lab</span>
                </button>
              )}
              {import.meta.env.VITE_REPO_URL && (
                <a href={import.meta.env.VITE_REPO_URL} target="_blank" rel="noreferrer">
                  Source Code (GitHub)
                </a>
              )}
            </div>
          </footer>
        </div>
      </div>
    </dialog>
  );
};
