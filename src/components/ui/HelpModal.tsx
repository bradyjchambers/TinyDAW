import React, { useEffect, useId, useRef } from 'react';
import { Palette, X } from 'lucide-react';

interface HelpModalProps {
  open: boolean;
  onClose: () => void;
  onOpenStyleLab?: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({ open, onClose, onOpenStyleLab }) => {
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
          <h2 id={headingId}>STRUDEL STUDIO — Producer Guide</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close guide">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="dialog-content">
          <section>
            <h3>Role-First Workstation Workflow</h3>
            <ul>
              <li>
                <strong>Scene &amp; 10 Musical Roles:</strong> The center <strong>Scene</strong> holds your
                live looping frames wrapped in <code>stack(...)</code>. Click <strong>+ Add Frame</strong> to
                create <strong>Drums</strong>, <strong>Percussion</strong>, <strong>Bass</strong>,{' '}
                <strong>Lead Synth</strong>, <strong>Chords</strong>, <strong>Pad</strong>,{' '}
                <strong>Arp</strong>, <strong>Sampler / Breaks</strong>, <strong>Texture / FX</strong>, or{' '}
                <strong>Custom</strong> raw Strudel frames.
              </li>
              <li>
                <strong>Explorer &amp; Soft Guardrails:</strong> Browse kits, synths, and samples ranked{' '}
                <strong>★ Best fit</strong> or <strong>○ Compatible</strong> for the selected frame&apos;s
                role, pin <strong>♥ Favorites</strong>, or toggle <strong>Show all</strong>. Any sound works on
                any frame.
              </li>
              <li>
                <strong>Multi-Bar Loops &amp; Snapshots:</strong> Set global <strong>Loop</strong> length
                (<code>1B–8B</code>) and <strong>Grid</strong> (<code>1/4–1/16T</code>) in the top bar, or
                override steps-per-bar per frame for polyrhythms. Switch full arrangements with{' '}
                <strong>Snapshots 1–6</strong>.
              </li>
              <li>
                <strong>Sound Designer &amp; Signal LFOs (~):</strong> Shape the selected frame with 6
                role-tailored <strong>Macros</strong> and 8 detailed tabs (<code>Source · Envelope · Filter ·
                Drive · Space · Modulation · Pattern FX · Frame</code>). Click <code>~</code> on any supported
                knob to attach a live <code>sine</code>, <code>tri</code>, <code>saw</code>,{' '}
                <code>square</code>, <code>perlin</code>, or <code>rand</code> LFO.
              </li>
            </ul>
          </section>

          <section>
            <h3>Perform Mode, Recording &amp; Trial</h3>
            <ul>
              <li>
                <strong>Perform Mode (<kbd>P</kbd>):</strong> Play 4×4 drum/slice pads, a 2-octave piano,
                scale degree pads, or diatonic chord pads from your computer keyboard or Web MIDI controller
                (Chrome/Edge). Instant pad/key audition uses static resolved parameters without LFOs or pattern
                transforms.
              </li>
              <li>
                <strong>Smart Recording (<kbd>Enter</kbd> to Arm):</strong> Defaults to{' '}
                <strong>Fill Rests</strong> (never overwrites existing hits), with <strong>Overdub</strong> and{' '}
                <strong>Replace</strong> modes available. Every pass is one undoable take (<kbd>Backspace</kbd>{' '}
                or <kbd>Ctrl/Cmd+Z</kbd>). Calibrate input timing and MIDI in <strong>Settings (⚙)</strong>.
              </li>
              <li>
                <strong>Trial (&ldquo;Try-it&rdquo;):</strong> Select any empty step (or press <kbd>Tab</kbd> in
                Perform Mode) and use arrow keys (<kbd>←/→</kbd>, <kbd>↑/↓</kbd>) to audition candidates in
                context. Press <kbd>Enter</kbd> to keep or <kbd>Esc</kbd> to cancel.
              </li>
            </ul>
          </section>

          <section>
            <h3>Controls &amp; Shortcuts</h3>
            <div className="shortcut-grid">
              <div><kbd>Space</kbd> Play / Stop Transport</div>
              <div><kbd>Esc</kbd> HUSH (Stop) / Exit Perform</div>
              <div><kbd>P</kbd> Toggle Perform Mode</div>
              <div><kbd>Ctrl/Cmd + Z</kbd> Global Undo (100 steps)</div>
              <div><kbd>Ctrl/Cmd + Shift + Z</kbd> Global Redo</div>
              <div><kbd>/</kbd> Focus Explorer Search</div>
              <div><kbd>1 – 6</kbd> Trigger Snapshots 1–6</div>
              <div><kbd>Enter</kbd> Arm/Disarm (Perform) · Select Step</div>
              <div><kbd>M</kbd> Mute / Activate Focused Step</div>
              <div><kbd>Tab</kbd> Toggle Trial on Empty Slot</div>
              <div><kbd>[</kbd> / <kbd>]</kbd> Loop Bars − / + (Perform)</div>
              <div><kbd>Z</kbd> / <kbd>X</kbd> Octave − / + (Perform)</div>
              <div><kbd>Shift + Drag Knob</kbd> Fine Tune</div>
              <div><kbd>Double-Click / 0</kbd> Reset Knob to Default</div>
              <div><kbd>Arrows / Home / End</kbd> Adjust Focused Knob</div>
              <div><kbd>Ctrl + Enter</kbd> Evaluate Live Code Override</div>
            </div>
          </section>

          <section>
            <h3>Mini-Notation Cheat Sheet</h3>
            <div className="cheat-grid">
              <code>bd sd hh sd</code> <span>Evenly spaced steps per cycle</span>
              <code>~</code> <span>Rest / silence</span>
              <code>c3@4</code> <span>Hold step across 4 grid slots</span>
              <code>hh*4</code> <span>Ratchet / repeat 4× inside step</span>
              <code>bd:2</code> <span>Sample bank variation #2</span>
              <code>sd?0.5</code> <span>50% probability trigger</span>
              <code>&lt;0 3 5&gt;</code> <span>Cycle alternation (1 per loop)</span>
              <code>bd(5,16,2)</code> <span>Euclidean 5 pulses in 16 steps, rot 2</span>
              <code>[c3,eb3,g3]</code> <span>Polyphonic chord stack</span>
            </div>
          </section>

          <footer className="dialog-footer">
            <span>
              Licensed under <strong>AGPL-3.0-or-later</strong> · Powered by{' '}
              <a href="https://codeberg.org/uzu/strudel" target="_blank" rel="noreferrer">
                Strudel
              </a>
            </span>
            <div className="dialog-footer-actions">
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
