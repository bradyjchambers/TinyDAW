import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../engine/strudelRuntime', () => ({
  strudelRuntime: {
    isSoundAvailable: () => true,
    audition: vi.fn(),
  },
}));

import { createIntroSandboxes } from '../../data/introSandboxes';
import { resizeCellsToCount } from '../../engine/frameHelpers';
import type { Frame } from '../../types/studio';
import { FrameRow } from '../FrameRow';

function renderDrumFrame(frame: Frame): string {
  return renderToStaticMarkup(
    <FrameRow
      frame={frame}
      isSelected={true}
      selectedLaneId={frame.lanes?.[0]?.id ?? null}
      selectedCellId={null}
      activePlayheadStep={-1}
      sampleStatus="ready"
      projectKey={{ root: 'C', scale: 'minor' }}
      loopBars={1}
      grid="1/16"
      canDelete={true}
      onSelectFrame={vi.fn()}
      onSelectCell={vi.fn()}
      onToggleCellActive={vi.fn()}
      onUpdateFrame={vi.fn()}
      onApplyPreset={vi.fn()}
      onChangeFrameRole={vi.fn()}
      onDuplicateFrame={vi.fn()}
      onDeleteFrame={vi.fn()}
      onAddLane={vi.fn()}
      onDeleteLane={vi.fn()}
      onUpdateLane={vi.fn()}
    />,
  );
}

describe('FrameRow drum step & lane removal UI', () => {
  it('renders ÷2 alongside ×2 and per-lane remove buttons on multi-lane drum frames', () => {
    const sb1 = createIntroSandboxes()[0];
    const drums = sb1.frames[0];
    const html = renderDrumFrame(drums);

    expect(html).toContain('aria-label="Halve step count"');
    expect(html).toContain('÷2');
    expect(html).toContain('aria-label="Double step count"');
    expect(html).toContain('×2');
    expect(html).toContain('aria-label="Remove lane bd"');
    expect(html).toContain('aria-label="Remove lane cp"');
    expect(html).toContain('aria-label="Remove lane hh"');
    // Single 16-step row should not show per-row remove buttons
    expect(html).not.toContain('step-row-remove-btn');
  });

  it('renders per-row remove buttons when drum lanes wrap onto multiple step rows (e.g. after +4 or ×2)', () => {
    const sb1 = createIntroSandboxes()[0];
    const baseDrums = sb1.frames[0];
    const drums20: Frame = {
      ...baseDrums,
      lanes: baseDrums.lanes!.map((lane) => ({
        ...lane,
        cells: resizeCellsToCount(lane.cells, 20),
      })),
    };

    const html = renderDrumFrame(drums20);
    expect(html).toContain('step-row-remove-btn');
    expect(html).toContain('aria-label="Remove row 1 (steps 1 to 16)"');
    expect(html).toContain('aria-label="Remove row 2 (steps 17 to 20)"');
  });
});
