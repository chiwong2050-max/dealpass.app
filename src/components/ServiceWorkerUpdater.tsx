import { useEffect } from 'react';

/**
 * Reload the page once when a newly deployed service worker takes control, so a
 * visitor is not stuck on an old version. It never clears storage, so a saved
 * list or form input is not wiped.
 */
const ServiceWorkerUpdater = () => {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    let refreshed = false;
    const onControllerChange = () => {
      if (refreshed) return;
      refreshed = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  return null;
};

export default ServiceWorkerUpdater;
