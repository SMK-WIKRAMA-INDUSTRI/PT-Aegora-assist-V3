import { expireStalePendingBookings } from './lib/bookingExpiry';

const globalForCron = globalThis as unknown as {
  aegoraBookingExpiryInterval?: ReturnType<typeof setInterval>;
};

/**
 * Starts the Node.js background scheduled job (every 60s) to expire unpaid
 * `pending_payment` bookings after 15 minutes and release held room inventory.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') {
    return;
  }

  if (globalForCron.aegoraBookingExpiryInterval) {
    return;
  }

  const runSweep = async () => {
    try {
      const result = await expireStalePendingBookings();
      if (result.expiredCount > 0) {
        console.log(
          `[BookingExpiryCron] Expired ${result.expiredCount} unpaid booking(s): ${result.expiredCodes.join(', ')}`
        );
      }
    } catch (err) {
      console.error('[BookingExpiryCron] Sweep failed:', err);
    }
  };

  void runSweep();
  const timer = setInterval(runSweep, 60_000);
  if (typeof timer.unref === 'function') {
    timer.unref();
  }
  globalForCron.aegoraBookingExpiryInterval = timer;
}
