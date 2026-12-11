import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ANATOMY_DISCLAIMER,
  ANATOMY_PRESETS,
  ANATOMY_REGIONS,
  ANATOMY_STRUCTURES,
  ANATOMY_STRUCTURE_LIST,
  CAMERA_ANGLE_PRESETS,
  type AnatomyRegionId,
} from '../features/anatomy/anatomyData';
import { AnatomyFallback2D } from '../features/anatomy/AnatomyFallback2D';

describe('AnatomyFallback2D & Educational Region/Structure Metadata', () => {
  it('defines all five anatomical regions and detailed structures with non-diagnostic copy', () => {
    const keys: AnatomyRegionId[] = ['head', 'chest', 'abdomen', 'arms', 'legs'];
    for (const key of keys) {
      expect(ANATOMY_REGIONS[key].label).toBeTruthy();
      expect(ANATOMY_REGIONS[key].educationalPoints.length).toBeGreaterThan(0);
    }

    expect(ANATOMY_STRUCTURE_LIST.length).toBeGreaterThanOrEqual(8);
    expect(ANATOMY_STRUCTURES.heart.region).toBe('chest');
    expect(ANATOMY_STRUCTURES.brain.region).toBe('head');
    expect(ANATOMY_STRUCTURES.kidneys.layer).toBe('organs');
    expect(Object.keys(ANATOMY_PRESETS)).toEqual(
      expect.arrayContaining(['full', 'xray', 'cardio', 'skeletal', 'organs'])
    );
    expect(Object.keys(CAMERA_ANGLE_PRESETS)).toEqual(
      expect.arrayContaining(['front', 'left', 'right', 'back', 'top'])
    );
    expect(ANATOMY_DISCLAIMER.toLowerCase()).toContain('never diagnoses');
  });

  it('renders accessible 2D anatomy fallback and emits region selections', () => {
    const onSelect = vi.fn();
    render(
      <AnatomyFallback2D
        selectedRegion="chest"
        onSelectRegion={onSelect}
        heartRateBpm={76}
        reasonLabel="2D accessible mode active"
      />
    );

    expect(screen.getByText(/76 bpm/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /select head and cranium/i }));
    expect(onSelect).toHaveBeenCalledWith('head');
  });
});
