import { useEffect, useRef } from 'react';
import { apiRequest } from '../../lib/serverConnection';

interface Turnstile {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (widgetId: string) => void;
}

const SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
let loading: Promise<Turnstile> | null = null;

function loadTurnstile(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SCRIPT;
    script.onload = () => resolve((window as unknown as { turnstile: Turnstile }).turnstile);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Turnstile did not load'));
    };
    document.head.append(script);
  });
  return loading;
}

interface TurnstileCheckProps {
  /** A token is good for one sign-in try; null means there is none right now. */
  onToken: (token: string | null) => void;
  onFail: () => void;
}

/** Cloudflare's "are you a person" check. Stays invisible unless Cloudflare wants a click. Remount it for a new token. */
export function TurnstileCheck({ onToken, onFail }: TurnstileCheckProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const handlers = useRef({ onToken, onFail });
  handlers.current = { onToken, onFail };

  useEffect(() => {
    let stopped = false;
    let remove = () => {};
    handlers.current.onToken(null);
    Promise.all([apiRequest<{ turnstileSiteKey: string }>('/api/auth/login-setup'), loadTurnstile()]).then(
      ([{ turnstileSiteKey }, turnstile]) => {
        if (stopped || !boxRef.current) return;
        const id = turnstile.render(boxRef.current, {
          sitekey: turnstileSiteKey,
          appearance: 'interaction-only',
          callback: (token: string) => handlers.current.onToken(token),
          'expired-callback': () => handlers.current.onToken(null),
          'error-callback': () => {
            handlers.current.onToken(null);
            handlers.current.onFail();
            return true;
          },
        });
        remove = () => turnstile.remove(id);
      },
      () => {
        if (!stopped) handlers.current.onFail();
      },
    );
    return () => {
      stopped = true;
      remove();
    };
  }, []);

  return <div ref={boxRef} style={{ display: 'flex', justifyContent: 'center' }} />;
}
