import { describe, expect, it } from 'vitest';

import { stackLabels } from './geometry';

describe('stackLabels', () => {
  it('leaves labels that are already apart where they are', () => {
    expect(stackLabels([20, 60, 100], 13, 10, 190)).toEqual([20, 60, 100]);
  });

  it('pushes crowded labels apart', () => {
    expect(stackLabels([50, 52, 54], 13, 10, 190)).toEqual([50, 63, 76]);
  });

  it('keeps the bottom label above the axis by stacking upward from the bottom', () => {
    expect(stackLabels([200, 200, 200], 13, 10, 190)).toEqual([164, 177, 190]);
    expect(stackLabels([185, 188, 195], 13, 10, 190)).toEqual([164, 177, 190]);
  });
});
