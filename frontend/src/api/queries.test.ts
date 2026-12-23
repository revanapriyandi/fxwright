import { expect, test } from 'vitest';

import { ApiError } from './client';
import { isLocked } from './queries';

test('nothing is asked again while the login page waits for a password', () => {
  expect(isLocked({ state: { error: new ApiError(401, {}) } })).toBe(true);
  expect(isLocked({ state: { error: new ApiError(500, {}) } })).toBe(false);
  expect(isLocked({ state: { error: null } })).toBe(false);
});
