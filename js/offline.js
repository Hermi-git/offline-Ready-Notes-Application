// Registers the service worker (sw.js) and reports when an update is waiting.

function activateUpdate(worker) {
  // Another tab may already have switched to the new version.
  if (worker.state === 'activated') {
    location.reload();
    return;
  }
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => location.reload(),
    { once: true },
  );
  worker.postMessage({ type: 'ACTIVATE_UPDATE' });
}

/**
 * Turns on offline support. When a new version has been downloaded,
 * onUpdateReady receives a function that switches to it and reloads the page.
 */
export async function registerServiceWorker(onUpdateReady) {
  // Without service workers the app still works, but only while online.
  if (!('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.register('sw.js', {
      updateViaCache: 'none',
    });

    const reportUpdate = (worker) => {
      // With no controller this is the first install, not an update.
      if (navigator.serviceWorker.controller) {
        onUpdateReady(() => activateUpdate(worker));
      }
    };

    if (registration.waiting) reportUpdate(registration.waiting);

    registration.addEventListener('updatefound', () => {
      const worker = registration.installing;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') reportUpdate(worker);
      });
    });
  } catch (error) {
    console.error('Offline support could not be turned on', error);
  }
}
