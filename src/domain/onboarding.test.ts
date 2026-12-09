import { describe, expect, it } from 'vitest';

import type { GuideEvent, GuideStep } from './onboarding';
import { GUIDE_STEPS, guideTransition, isNumberedStep, parseGuideStep, stepNumber, visibleStep } from './onboarding';

const STEPS: GuideStep[] = ['intro', 'cash', 'instrument', 'plan', 'done'];
const EVENTS: GuideEvent[] = ['start', 'next', 'skip', 'dismiss', 'sample', 'hasData'];
const run = (from: GuideStep, events: GuideEvent[]) => events.reduce(guideTransition, from);

describe('first-run guide', () => {
  it('walks intro → cash → instrument → plan → done', () => {
    expect(run('intro', ['start'])).toBe('cash');
    expect(run('intro', ['start', 'next'])).toBe('instrument');
    expect(run('intro', ['start', 'next', 'next'])).toBe('plan');
    expect(run('intro', ['start', 'next', 'next', 'next'])).toBe('done');
  });

  it('lets every step be skipped, and skipping all three ends the guide', () => {
    expect(run('intro', ['start', 'skip', 'skip', 'skip'])).toBe('done');
    expect(run('intro', ['start', 'next', 'skip', 'next'])).toBe('done');
  });

  it('can be closed or replaced by sample data from any step', () => {
    for (const step of STEPS) {
      expect(guideTransition(step, 'dismiss')).toBe('done');
      expect(guideTransition(step, 'sample')).toBe('done');
    }
  });

  it('never comes back once done', () => {
    for (const event of EVENTS) expect(guideTransition('done', event)).toBe('done');
  });

  it('ends at the intro when records already exist, but not in the middle of the guide', () => {
    expect(guideTransition('intro', 'hasData')).toBe('done');
    // Adding the first instrument creates data; the guide goes on to the plan step.
    expect(guideTransition('instrument', 'hasData')).toBe('instrument');
    expect(guideTransition('cash', 'hasData')).toBe('cash');
    expect(guideTransition('plan', 'hasData')).toBe('plan');
  });

  it('ignores events that do not belong to a step', () => {
    expect(guideTransition('intro', 'next')).toBe('intro');
    expect(guideTransition('intro', 'skip')).toBe('intro');
    expect(guideTransition('cash', 'start')).toBe('cash');
  });

  it('every step can reach done', () => {
    for (const step of STEPS) expect(run(step, ['dismiss'])).toBe('done');
  });

  it('shows an existing user no guide, even before the change is saved', () => {
    expect(visibleStep('intro', true)).toBe('done');
    expect(visibleStep('intro', false)).toBe('intro');
    expect(visibleStep('plan', true)).toBe('plan');
  });

  it('numbers only the three steps', () => {
    expect(GUIDE_STEPS).toHaveLength(3);
    expect(GUIDE_STEPS.map(stepNumber)).toEqual([1, 2, 3]);
    expect(stepNumber('intro')).toBe(0);
    expect(stepNumber('done')).toBe(0);
    expect(isNumberedStep('cash')).toBe(true);
    expect(isNumberedStep('intro')).toBe(false);
  });

  it('reads a persisted step, and starts at the intro for anything else', () => {
    for (const step of STEPS) expect(parseGuideStep(step)).toBe(step);
    expect(parseGuideStep(undefined)).toBe('intro');
    expect(parseGuideStep('welcome')).toBe('intro');
    expect(parseGuideStep(3)).toBe('intro');
  });
});
