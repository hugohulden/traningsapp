import { client } from './client';
import { loadSettings, saveSettings } from './store';

export type PushState = 'ok' | 'nekad' | 'stöds-inte' | 'fel';

const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function toBytes(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Måste anropas från ett tryck (iPhone kräver det). */
export async function enablePush(): Promise<PushState> {
  if (!supported()) return 'stöds-inte';
  if ((await Notification.requestPermission()) !== 'granted') return 'nekad';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const { member } = await loadSettings();
    if (!reg || !member) return 'fel';
    const sb = await client();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const { data, error } = await sb.functions.invoke('notify', { body: { type: 'key' } });
      if (error || !data?.key) return 'fel';
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(data.key) });
    }
    const { error } = await sb.from('push_subs').insert({ user_id: member.userId, subscription: sub.toJSON() });
    if (error && error.code !== '23505') return 'fel';
    await saveSettings({ pushOn: true });
    return 'ok';
  } catch {
    return 'fel';
  }
}

export async function disablePush(): Promise<void> {
  await saveSettings({ pushOn: false });
  try {
    const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription();
    if (!sub) return;
    await (await client()).from('push_subs').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } catch {
    /* nätet saknas – servern städar bort prenumerationen när den slutat gälla */
  }
}
