import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTenantScope, TenantIsolationError } from '../src/lib/tenant';

test('unauthenticated user is rejected with 401', () => {
  assert.throws(
    () => resolveTenantScope(null),
    (err: unknown) => err instanceof TenantIsolationError && err.statusCode === 401
  );
});

test('guest user is rejected with 403', () => {
  assert.throws(
    () =>
      resolveTenantScope({
        id: 10,
        email: 'tamu@aegora.com',
        role: 'guest',
        hotelId: null,
      }),
    (err: unknown) => err instanceof TenantIsolationError && err.statusCode === 403
  );
});

test('hotel_admin without hotelId is rejected with 403', () => {
  assert.throws(
    () =>
      resolveTenantScope({
        id: 11,
        email: 'orphan@aegora.com',
        role: 'hotel_admin',
        hotelId: null,
      }),
    (err: unknown) => err instanceof TenantIsolationError && err.statusCode === 403
  );
});

test('hotel_admin for Hotel #1 is strictly scoped to hotelId=1 even if overrideHotelId=2 is passed', () => {
  const scope = resolveTenantScope(
    {
      id: 2,
      email: 'admin@aegora.com',
      role: 'hotel_admin',
      hotelId: 1,
    },
    2
  );
  assert.equal(scope.where.hotelId, 1);
  assert.equal(scope.isSuperAdmin, false);
});

test('hotel_admin for Hotel #2 is strictly scoped to hotelId=2', () => {
  const scope = resolveTenantScope({
    id: 3,
    email: 'admin.santorini@aegora.com',
    role: 'hotel_admin',
    hotelId: 2,
  });
  assert.equal(scope.where.hotelId, 2);
  assert.equal(scope.isSuperAdmin, false);
});

test('superadmin can switch between Hotel #1 and Hotel #2 explicitly', () => {
  const superadmin = {
    id: 1,
    email: 'superadmin@aegora.com',
    role: 'superadmin',
    hotelId: null,
  };
  assert.equal(resolveTenantScope(superadmin, 1).where.hotelId, 1);
  assert.equal(resolveTenantScope(superadmin, 2).where.hotelId, 2);
});
