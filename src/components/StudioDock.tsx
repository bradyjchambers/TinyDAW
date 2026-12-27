import React from 'react';
import { ChevronDown, ChevronUp, Sliders } from 'lucide-react';
import { roleColorToken } from '../engine/frameHelpers';
import type { Frame, StudioProject } from '../types/studio';
import { RoleIcon } from './ui/RoleIcon';

export interface StudioDockProps {
  project: StudioProject;
  selectedFrame: Frame | undefined;
  open: boolean;
  detailsOpen: boolean;
  height: number;
  isResizing?: boolean;
  midiConnected?: boolean;
  onToggleOpen: () => void;
  onToggleDetails: () => void;
  onStartResize?: (e: React.PointerEvent) => void;
  onSelectFrame: (frameId: string) => void;
  soundContent: React.ReactNode;
  stepEditButton?: React.ReactNode;
}

export const StudioDock: React.FC<StudioDockProps> = ({
  project,
  selectedFrame,
  open,
  detailsOpen,
  height,
  isResizing = false,
  midiConnected = false,
  onToggleOpen,
  onToggleDetails,
  onStartResize,
  onSelectFrame,
  soundContent,
  stepEditButton,
}) => {
  const roleColor = selectedFrame ? roleColorToken(selectedFrame.role) : 'var(--accent-secondary)';
  const showResize = open && detailsOpen && Boolean(onStartResize);

  return (
    <section
      className={`studio-dock ${open ? 'is-open' : 'is-collapsed'} ${open && !detailsOpen ? 'is-compact' : ''}`}
      style={open && detailsOpen ? { height } : undefined}
      aria-label="Sound Panel"
    >
      {showResize && (
        <div
          className={`resize-handle-y ${isResizing ? 'is-dragging' : ''}`}
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize Sound Panel"
          onPointerDown={onStartResize}
        />
      )}

      <div className="studio-dock-header">
        <div className="studio-dock-track-wrap">
          <span className="studio-dock-title">
            <Sliders size={12} aria-hidden="true" />
            <span>SOUND</span>
          </span>
          {selectedFrame && (
            <span
              className="studio-dock-role-dot"
              style={{ background: roleColor }}
              aria-hidden="true"
            >
              <RoleIcon role={selectedFrame.role} size={13} />
            </span>
          )}
          <select
            id="studio-dock-active-track"
            name="studio-dock-active-track"
            className="studio-select studio-dock-track-select"
            value={selectedFrame?.id ?? ''}
            disabled={project.frames.length === 0}
            onChange={(e) => onSelectFrame(e.target.value)}
            aria-label="Active Track"
            title="Switch active track for Sound & MIDI"
          >
            {project.frames.length === 0 ? (
              <option value="">No tracks</option>
            ) : (
              project.frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))
            )}
          </select>
          {midiConnected && selectedFrame && (
            <span
              className="midi-target-badge"
              title="Web MIDI keyboard is routed to this track"
            >
              MIDI → {selectedFrame.name}
            </span>
          )}
        </div>

        <div className="studio-dock-actions">
          {stepEditButton}
          {open && (
            <button
              type="button"
              className={`mini-btn sound-more-btn ${detailsOpen ? 'is-active' : ''}`}
              aria-expanded={detailsOpen}
              onClick={onToggleDetails}
              title={detailsOpen ? 'Hide detailed sound tabs' : 'Show detailed sound tabs (Envelope, Filter, Space, FX…)'}
            >
              {detailsOpen ? <ChevronDown size={12} aria-hidden="true" /> : <ChevronUp size={12} aria-hidden="true" />}
              <span>{detailsOpen ? 'Fewer sound controls' : 'More sound controls'}</span>
            </button>
          )}
          <button
            type="button"
            className="mini-icon-btn"
            onClick={onToggleOpen}
            title={open ? 'Collapse Sound Panel' : 'Expand Sound Panel'}
            aria-label={open ? 'Collapse Sound Panel' : 'Expand Sound Panel'}
          >
            {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="studio-dock-body">
          {soundContent}
        </div>
      )}
    </section>
  );
};
