import { useEffect, useState } from 'react';

const CHECK_EVERY_MS = 5 * 60_000;

/** True once a newer version of the app has been published than the one open on this screen. */
export function useUpdateReady(): boolean {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    // Every build gives the main script a new file name
    const running = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]');
    const file = running?.src.split('/').pop();
    if (!file) return;

    const check = async () => {
      if (document.hidden) return;
      const html = await fetch('/', { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''), () => '');
      if (html.includes('assets/index-') && !html.includes(file)) setUpdateReady(true);
    };
    const timer = window.setInterval(() => void check(), CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return updateReady;
}
