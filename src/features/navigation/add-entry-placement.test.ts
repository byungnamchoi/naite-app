import { describe, expect, it } from 'vitest';

import { addEntryPlacement } from './add-entry-placement';

describe('addEntryPlacement', () => {
  it('uses the tab bar accessory from iOS 26', () => {
    expect(addEntryPlacement('ios', '26.0')).toBe('accessory');
    expect(addEntryPlacement('ios', '27.2')).toBe('accessory');
  });

  it('floats above the tab bar before iOS 26 and on Android', () => {
    expect(addEntryPlacement('ios', '18.6')).toBe('floating');
    expect(addEntryPlacement('ios', '16.4')).toBe('floating');
    expect(addEntryPlacement('android', 24)).toBe('floating');
    expect(addEntryPlacement('android', 36)).toBe('floating');
  });

  it('is a bar above the navigation on web, whatever the switch says', () => {
    expect(addEntryPlacement('web', '')).toBe('bar');
    expect(addEntryPlacement('web', '', 'floating')).toBe('bar');
  });

  it('floats on iOS 26 and later only when the development switch says so', () => {
    expect(addEntryPlacement('ios', '27.2', 'floating')).toBe('floating');
    expect(addEntryPlacement('ios', '27.2', 'accessory')).toBe('accessory');
    expect(addEntryPlacement('ios', '27.2', '')).toBe('accessory');
  });

  it('treats an unreadable iOS version as older', () => {
    expect(addEntryPlacement('ios', '')).toBe('floating');
  });
});
