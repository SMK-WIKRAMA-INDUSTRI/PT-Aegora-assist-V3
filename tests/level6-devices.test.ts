import test from 'node:test';
import assert from 'node:assert/strict';
import { isSensitiveMenuAllowed, shouldPlayTaskChime } from '../src/lib/device';

test('Spa tablet only chimes for Spa and Complaints tasks', () => {
  assert.equal(shouldPlayTaskChime('spa', 'spa'), true);
  assert.equal(shouldPlayTaskChime('spa', 'complaints'), true);
  assert.equal(shouldPlayTaskChime('spa', 'housekeeping'), false);
  assert.equal(shouldPlayTaskChime('spa', 'restaurant'), false);
  assert.equal(shouldPlayTaskChime('spa', 'bookings'), false);
});

test('Complaints alert chimes on ALL department devices', () => {
  for (const dept of ['overview', 'bookings', 'housekeeping', 'spa', 'restaurant', 'guest_chat']) {
    assert.equal(shouldPlayTaskChime(dept, 'complaints'), true);
  }
});

test('Sensitive Menu Guard blocks non-primary devices without step-up verification', () => {
  assert.equal(
    isSensitiveMenuAllowed({ role: 'hotel_admin', isPrimaryDevice: false, hasStepUp: false }),
    false
  );
  assert.equal(
    isSensitiveMenuAllowed({ role: 'hotel_admin', isPrimaryDevice: true, hasStepUp: false }),
    true
  );
  assert.equal(
    isSensitiveMenuAllowed({ role: 'hotel_admin', isPrimaryDevice: false, hasStepUp: true }),
    true
  );
  assert.equal(
    isSensitiveMenuAllowed({ role: 'superadmin', isPrimaryDevice: false, hasStepUp: false }),
    true
  );
});
