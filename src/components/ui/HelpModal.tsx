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
            <h2 id={headingId}>Beatsketch — Quick Start &amp; Shortcuts</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close help">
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
                <strong>MIDI Live Play:</strong> Open the <strong>⋯</strong> menu in the top bar
                to connect your MIDI controller (Chrome/Edge). Select any track and play immediately — keys sustain
                naturally with sustain pedal support, and drum kits wrap across any keyboard octave.
              </li>
              <li>
                <strong>Sound &amp; Jam Panel:</strong> Keep the 6 musical <strong>Macros</strong> and deeper
                controls handy in the <strong>Sound</strong> panel, or switch to <strong>Jam</strong> for the live
                keyboard, scale, chord, and drum pads (with optional <strong>Full Screen</strong> view). Click any
                melodic step (or double-click a drum step) to open the inline <strong>Step Inspector</strong>.
              </li>
              <li>
                <strong>Library &amp; Song Sections:</strong> Browse kits, synths, and samples ranked{' '}
                <strong>★ Best fit</strong> or <strong>○ Compatible</strong> for the selected track, pin{' '}
                <strong>♥ Favorites</strong>, save <strong>Sections</strong> (Intro, Verse, Chorus…), and arrange
                them into a full <strong>Song</strong>.
              </li>
              <li>
                <strong>Expression &amp; Sharing:</strong> Drag vertically on the bottom strip of any active step
                to adjust loudness. Use <strong>Step Inspector</strong> for 2/3/4-way alternating hits, use{' '}
                <strong>Follow Chords</strong> on Bass or Arp tracks, hover any knob with <strong>Code</strong>{' '}
                open to see what it writes, and import or copy strudel.cc links from <strong>Export</strong>.
              </li>
            </ul>
          </section>

          <section>
            <h3>Recording &amp; Try-It</h3>
            <ul>
              <li>
                <strong>Record Loop (<kbd>Enter</kbd> in Jam):</strong> Captures live keyboard, MIDI, or pad
                playing into the active track using <strong>Fill Rests</strong> (keeps existing hits),{' '}
                <strong>Overdub</strong>, or <strong>Replace</strong>. Each take undoes cleanly with{' '}
                <kbd>Backspace</kbd> or <kbd>Ctrl/Cmd+Z</kbd>. Use <strong>Export</strong> to bounce a{' '}
                <code>.webm</code> audio file.
              </li>
              <li>
                <strong>Trial (&ldquo;Try-it&rdquo;):</strong> Click or drag across drum steps to paint hits.
                To audition candidates in an empty step, <kbd>Alt+Click</kbd> it, click the sparkle{' '}
                <strong>Try</strong> button on a track, or press <kbd>Tab</kbd> in Jam. Use arrows (
                <kbd>←/→</kbd>, <kbd>↑/↓</kbd>) to audition, <kbd>Enter</kbd> to keep, or <kbd>Esc</kbd> to cancel.
              </li>
            </ul>
          </section>

          <section>
            <h3>Controls &amp; Shortcuts</h3>
            <div className="shortcut-grid">
              <div><kbd>Space</kbd> Play / Stop</div>
              <div><kbd>Esc</kbd> Stop All / Exit Jam Full Screen</div>
              <div><kbd>P</kbd> Toggle Jam Panel</div>
              <div><kbd>Ctrl/Cmd + Z</kbd> Undo (100 steps)</div>
              <div><kbd>Ctrl/Cmd + Shift + Z</kbd> Redo</div>
              <div><kbd>/</kbd> Focus Library Search</div>
              <div><kbd>1 – 6</kbd> Trigger Sections 1–6</div>
              <div><kbd>Enter</kbd> Arm/Disarm (Jam) · Select Step</div>
              <div><kbd>M</kbd> Mute / Activate Focused Step</div>
              <div><kbd>Tab</kbd> Toggle Trial on Empty Step</div>
              <div><kbd>[</kbd> / <kbd>]</kbd> Loop Bars − / + (Jam)</div>
              <div><kbd>Z</kbd> / <kbd>X</kbd> Octave − / + (Jam)</div>
              <div><kbd>Shift + Drag Knob</kbd> Fine Tune</div>
              <div><kbd>Double-Click / 0</kbd> Reset Knob to Default</div>
              <div><kbd>Arrows / Home / End</kbd> Adjust Focused Knob</div>
              <div><kbd>Ctrl + Enter</kbd> Evaluate Code Override</div>
            </div>
          </section>

          <section>
            <h3>Pattern Code Cheat Sheet</h3>
            <div className="cheat-grid">
              <code>bd sd hh sd</code> <span>Evenly spaced steps per loop</span>
              <code>~</code> <span>Rest / silence</span>
              <code>c3@4</code> <span>Hold step across 4 grid slots</span>
              <code>hh*4</code> <span>Repeat 4× inside step</span>
              <code>bd:2</code> <span>Sample variation #2</span>
              <code>sd?0.5</code> <span>50% chance to play</span>
              <code>&lt;0 3 5&gt;</code> <span>Alternates each loop</span>
              <code>bd(5,16,2)</code> <span>Euclidean rhythm (5 hits in 16, rot 2)</span>
              <code>[c3,eb3,g3]</code> <span>Chord stack</span>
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
