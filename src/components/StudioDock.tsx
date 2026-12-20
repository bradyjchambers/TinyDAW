import React from 'react';
import { ChevronDown, ChevronUp, Grid3X3, Keyboard, Maximize2, Sliders } from 'lucide-react';
import { roleColorToken } from '../engine/frameHelpers';
import type { DockTab } from '../storage/prefs';
import type { Frame, StudioProject } from '../types/studio';
import { RoleIcon } from './ui/RoleIcon';

export interface StudioDockProps {
  project: StudioProject;
  selectedFrame: Frame | undefined;
  activeTab: DockTab;
  open: boolean;
  height: number;
  isResizing?: boolean;
  midiConnected?: boolean;
  onSelectTab: (tab: DockTab) => void;
  onToggleOpen: () => void;
  onStartResize?: (e: React.PointerEvent) => void;
  onSelectFrame: (frameId: string) => void;
  onExpandStage?: () => void;
  soundContent: React.ReactNode;
  playContent: React.ReactNode;
  stepsContent: React.ReactNode;
}

const DOCK_TABS: ReadonlyArray<{ id: DockTab; label: string; title: string }> = [
  { id: 'sound', label: 'Sound', title: 'Macros, synth, filter, FX & track controls' },
  { id: 'play', label: 'Play', title: 'Live keyboard, scale pads, chord pads & drum pads (P)' },
  { id: 'steps', label: 'Steps', title: 'Step stamper & per-step inspector' },
];

export const StudioDock: React.FC<StudioDockProps> = ({
  project,
  selectedFrame,
  activeTab,
  open,
  height,
  isResizing = false,
  midiConnected = false,
  onSelectTab,
  onToggleOpen,
  onStartResize,
  onSelectFrame,
  onExpandStage,
  soundContent,
  playContent,
  stepsContent,
}) => {
  const roleColor = selectedFrame ? roleColorToken(selectedFrame.role) : 'var(--accent)';

  return (
    <section
      className={`studio-dock ${open ? 'is-open' : 'is-collapsed'}`}
      style={open ? { height } : undefined}
      aria-label="Studio Dock"
    >
      {open && onStartResize && (
        <div
          className={`resize-handle-y ${isResizing ? 'is-dragging' : ''}`}
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize Studio Dock"
          onPointerDown={onStartResize}
        />
      )}

      <div className="studio-dock-header">
        <div className="studio-dock-tabs" role="tablist" aria-label="Studio Dock Views">
          {DOCK_TABS.map((tab) => {
            const isActive = open && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`studio-dock-tab ${isActive ? 'active' : ''}`}
                title={tab.title}
                onClick={() => onSelectTab(tab.id)}
              >
                {tab.id === 'sound' && <Sliders size={12} aria-hidden="true" />}
                {tab.id === 'play' && <Keyboard size={12} aria-hidden="true" />}
                {tab.id === 'steps' && <Grid3X3 size={12} aria-hidden="true" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="studio-dock-track-wrap">
          {selectedFrame && (
            <span
              className="studio-dock-role-dot"
              style={{ color: roleColor }}
              aria-hidden="true"
            >
              <RoleIcon role={selectedFrame.role} size={13} />
            </span>
          )}
          <select
            className="studio-select studio-dock-track-select"
            value={selectedFrame?.id ?? ''}
            disabled={project.frames.length === 0}
            onChange={(e) => onSelectFrame(e.target.value)}
            aria-label="Active Track"
            title="Switch active track for Sound, Play, Steps & MIDI"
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
          {open && activeTab === 'play' && onExpandStage && selectedFrame && (
            <button
              type="button"
              className="mini-btn"
              onClick={onExpandStage}
              title="Expand Play surface to full-stage Focus view"
            >
              <Maximize2 size={12} aria-hidden="true" />
              <span>Focus</span>
            </button>
          )}
          <button
            type="button"
            className="mini-icon-btn"
            onClick={onToggleOpen}
            title={open ? 'Collapse Studio Dock' : 'Expand Studio Dock'}
            aria-label={open ? 'Collapse Studio Dock' : 'Expand Studio Dock'}
          >
            {open ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="studio-dock-body">
          {activeTab === 'sound' && soundContent}
          {activeTab === 'play' && playContent}
          {activeTab === 'steps' && stepsContent}
        </div>
      )}
    </section>
  );
};
