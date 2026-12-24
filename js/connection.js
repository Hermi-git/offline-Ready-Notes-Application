// Works out whether the app is online and reports every change.

const CHECK_EVERY = 15000; // Milliseconds between checks while the app is visible.
const CHECK_TIMEOUT = 5000;

// navigator.onLine only says whether the device is connected to a network. That
// network may have no internet, so also ask the server for a tiny reply. HEAD
// requests skip the service worker, so a saved copy cannot answer this one.
async function canReachServer() {
  try {
    await fetch('sw.js', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(CHECK_TIMEOUT),
    });
    return true;
  } catch {
    return false;
  }
}

/** Calls onChange(true) or onChange(false) now and whenever the status changes. */
export function watchConnection(onChange) {
  let online = null; // Not known yet.
  let latestCheck = 0;

  async function check() {
    latestCheck += 1;
    const thisCheck = latestCheck;
    const result = navigator.onLine && (await canReachServer());

    // Ignore this answer if a newer check has started since.
    if (thisCheck !== latestCheck || result === online) return;
    online = result;
    onChange(online);
  }

  window.addEventListener('online', check);
  window.addEventListener('offline', check);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
  setInterval(() => {
    if (!document.hidden) check();
  }, CHECK_EVERY);

  check();
}
