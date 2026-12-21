import React, { useEffect, useId, useRef } from 'react';
import { Palette, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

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
          <div className="dialog-brand-title">
            <BrandLogo size={28} />
            <h2 id={headingId}>TinyDAW — Quick Start &amp; Shortcuts</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close guide">
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="dialog-content">
          <section>
            <h3>Pick Up &amp; Play Workflow</h3>
            <ul>
              <li>
                <strong>Tracks &amp; 10 Musical Roles:</strong> The center <strong>Tracks</strong> view holds your
                live looping instruments. Click <strong>+ Add Track</strong> to add <strong>Drums</strong>,{' '}
                <strong>Percussion</strong>, <strong>Bass</strong>, <strong>Lead Synth</strong>,{' '}
                <strong>Chords</strong>, <strong>Pad</strong>, <strong>Arp</strong>,{' '}
                <strong>Sampler / Breaks</strong>, <strong>Texture / FX</strong>, or <strong>Custom</strong>{' '}
                code tracks.
              </li>
              <li>
                <strong>Always-On MIDI Liveplay:</strong> Click the <strong>MIDI</strong> pill in the top bar
                to connect your controller (Chrome/Edge). Select any track and play immediately — keys sustain
                naturally with CC64 sustain pedal support, and drum kits auto-wrap across any keyboard octave.
              </li>
              <li>
                <strong>Unified Studio Dock (Shape · Jam):</strong> Keep the 6 musical{' '}
                <strong>Macros</strong> and deep synth controls visible in <strong>Shape</strong>, or switch to{' '}
                <strong>Jam</strong> for the live keyboard / scale / chord / drum pads (with optional{' '}
                <strong>Focus Stage</strong> expand). Click any melodic step (or double-click a drum step) to
                open the inline <strong>Step Inspector</strong> for quick pitches, length, ratchet, probability,
                and cycle alternates.
              </li>
              <li>
                <strong>Sound Library &amp; Sections:</strong> Browse curated <strong>EDM Presets</strong>, kits,
                synths, and samples ranked <strong>★ Best fit</strong> or <strong>○ Compatible</strong> for the
                selected track, pin <strong>♥ Favorites</strong>, and arrange full tracks in the{' '}
                <strong>Song Strip</strong> (Loop or Song mode).
              </li>
              <li>
                <strong>Expressive Craft &amp; Ecosystem:</strong> Drag vertically on the bottom strip of any
                active step to shape velocity (louder accents / soft ghost notes). Open the{' '}
                <strong>Step Inspector</strong> for visual <strong>2/3/4-Way Cycle Splits</strong>{' '}
                (<code>&lt;a b&gt;</code>) and in-key chord-tone picks (★). Use <strong>Follow Chords</strong>{' '}
                on Bass or Arp tracks, hover any knob with the <strong>Code</strong> drawer open to highlight its
                Strudel method, import/copy <strong>strudel.cc/#</strong> links from <strong>Export</strong>, and
                add custom <code>samples()</code> packs inside <strong>Studio Settings</strong>.
              </li>
            </ul>
          </section>

          <section>
            <h3>Live Recording &amp; Trial</h3>
            <ul>
              <li>
                <strong>Record Loop (<kbd>Enter</kbd> in Play):</strong> Captures live keyboard/MIDI/pad
                performances into the active track loop using <strong>Fill Rests</strong> (never overwrites
                existing hits), <strong>Overdub</strong>, or <strong>Replace</strong>. Each pass is one
                undoable take (<kbd>Backspace</kbd> or <kbd>Ctrl/Cmd+Z</kbd>). Use <strong>Bounce</strong> in
                the top bar to export a <code>.webm</code> audio file.
              </li>
              <li>
                <strong>Trial (&ldquo;Try-it&rdquo;):</strong> Click drum steps (or drag across) to toggle
                hits instantly. For Trial (&ldquo;Try-it&rdquo;), <kbd>Alt+Click</kbd> any empty step, click
                the sparkle <strong>Try</strong> button on a track, or press <kbd>Tab</kbd> in Play. Use arrow
                keys (<kbd>←/→</kbd>, <kbd>↑/↓</kbd>) to audition candidates in context, <kbd>Enter</kbd> to
                keep, or <kbd>Esc</kbd> to cancel.
              </li>
            </ul>
          </section>

          <section>
            <h3>Controls &amp; Shortcuts</h3>
            <div className="shortcut-grid">
              <div><kbd>Space</kbd> Play / Stop Transport</div>
              <div><kbd>Esc</kbd> Stop All / Exit Play Focus</div>
              <div><kbd>P</kbd> Toggle Play Dock</div>
              <div><kbd>Ctrl/Cmd + Z</kbd> Global Undo (100 steps)</div>
              <div><kbd>Ctrl/Cmd + Shift + Z</kbd> Global Redo</div>
              <div><kbd>/</kbd> Focus Sound Library Search</div>
              <div><kbd>1 – 6</kbd> Trigger Sections 1–6</div>
              <div><kbd>Enter</kbd> Arm/Disarm (Play) · Select Step</div>
              <div><kbd>M</kbd> Mute / Activate Focused Step</div>
              <div><kbd>Tab</kbd> Toggle Trial on Empty Slot</div>
              <div><kbd>[</kbd> / <kbd>]</kbd> Loop Bars − / + (Play)</div>
              <div><kbd>Z</kbd> / <kbd>X</kbd> Octave − / + (Play)</div>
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
