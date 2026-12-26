import { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

const VAPID_PUBLIC_KEY = 'BCoMdGSOpt9S2PvO-GeisBqc-ce6fPLgOxXvMQbUQaMOxZX4QWSyngpDUCrRtXw5eDwv0QEtqwWeOEo7DTY0JKg';

function applicationServerKey(value: string) {
  const padding = '='.repeat((4 - value.length % 4) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  return Uint8Array.from(raw, character => character.charCodeAt(0));
}

type PushState = 'checking' | 'prompt' | 'install' | 'denied' | 'enabled' | 'unsupported' | 'hidden' | 'error';

export default function PushNotifications({ userId, isInstalled }: { userId: string; isInstalled: boolean }) {
  const [state, setState] = useState<PushState>('checking');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isIOS = typeof navigator !== 'undefined' &&
    (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        if (active) setState('unsupported');
        return;
      }
      const client = supabase;
      if (!client) {
        if (active) {
          setError('WORDSMITH is temporarily unable to connect to its notification service.');
          setState('error');
        }
        return;
      }
      if (Notification.permission === 'denied') {
        if (active) setState('denied');
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      const { data, error: lookupError } = await client
        .from('push_subscriptions')
        .select('id')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();
      if (!active) return;
      if (subscription && data && !lookupError) setState('enabled');
      else if (isIOS && !isInstalled) setState('install');
      else setState('prompt');
    };
    void check().catch(() => { if (active) setState(isIOS && !isInstalled ? 'install' : 'prompt'); });
    return () => { active = false; };
  }, [userId, isInstalled, isIOS]);

  const enable = async () => {
    if (isIOS && !isInstalled) {
      setState('install');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const client = supabase;
      if (!client) throw new Error('WORDSMITH is temporarily unable to connect to its notification service.');
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setState(permission === 'denied' ? 'denied' : 'prompt');
        return;
      }
      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey(VAPID_PUBLIC_KEY),
        });
      }
      const value = subscription.toJSON();
      if (!value.keys?.p256dh || !value.keys.auth) throw new Error('The browser did not return the encryption keys needed for secure notifications.');
      const { error: saveError } = await client.from('push_subscriptions').upsert({
        user_id: userId,
        endpoint: subscription.endpoint,
        p256dh: value.keys.p256dh,
        auth: value.keys.auth,
        user_agent: navigator.userAgent.slice(0, 500),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'endpoint' });
      if (saveError) throw saveError;
      setState('enabled');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Notifications could not be enabled on this device.');
      setState('error');
    } finally {
      setBusy(false);
    }
  };

  if (!userId || state === 'checking' || state === 'enabled' || state === 'unsupported' || state === 'hidden') return null;

  return <aside className="push-permission-banner" aria-live="polite">
    <div className="push-permission-copy">
      <span className="push-permission-icon"><Bell size={18}/></span>
      <div>
        <strong>{state === 'denied' ? 'Notifications are blocked' : state === 'install' ? 'Install WORDSMITH to receive alerts' : 'Stay updated on WORDSMITH'}</strong>
        <p>{state === 'denied'
          ? 'Notifications were blocked in your browser. Open this site’s settings, change Notifications to Allow, then return here.'
          : state === 'install'
            ? 'On iPhone, add WORDSMITH to your Home Screen and open it from the new icon. Then enable notifications.'
            : error || 'Receive alerts when someone sends you a direct message or a new work is published.'}</p>
      </div>
    </div>
    <div className="push-permission-actions">
      {state !== 'denied' && state !== 'install' && <button type="button" className="push-enable-button" onClick={() => void enable()} disabled={busy}>{busy ? 'Enabling…' : state === 'error' ? 'Try again' : 'Enable notifications'}</button>}
      <button type="button" className="push-dismiss-button" onClick={() => setState('hidden')} aria-label="Dismiss notification invitation"><X size={16}/><span>Not now</span></button>
    </div>
  </aside>;
}
