import { DEMO } from '@demo';
import { sb } from './supabase';

const VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
const SB_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isAndroid = () => /android/i.test(navigator.userAgent);
export const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

export type PushState = 'unsupported' | 'needs-install' | 'no-key' | 'denied' | 'off' | 'on';

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function supported(): PushState | null {
  if (isIOS() && !isStandalone()) return 'needs-install';
  if (DEMO) return 'unsupported';
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!VAPID) return 'no-key';
  return null;
}

export async function pushState(): Promise<PushState> {
  const s = supported();
  if (s) return s;
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

async function saveSub(userId: string, sub: PushSubscription) {
  const j = sub.toJSON() as any;
  const { error } = await sb.from('push_subscriptions').upsert(
    { user_id: userId, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) },
    { onConflict: 'endpoint' }
  );
  if (error) throw error;
}

/**
 * PENTING (iPhone): panggil fungsi ini LANGSUNG di handler tap, tanpa `await` apa pun sebelumnya.
 * iOS hanya menampilkan pop-up izin notifikasi kalau diminta langsung dari gesture user.
 */
export function enablePush(userId: string): Promise<PushState> {
  const s = supported();
  if (s) return Promise.resolve(s);
  const perm: Promise<NotificationPermission> = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
  return perm.then(async (p) => {
    if (p !== 'granted') return p === 'denied' ? 'denied' : 'off';
    const reg = await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (sub && (sub as any).options?.applicationServerKey) {
      // kunci server beda (mis. VAPID diganti) → langganan ulang
      const cur = new Uint8Array((sub as any).options.applicationServerKey);
      const want = b64ToBytes(VAPID!);
      if (cur.length !== want.length || cur.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null; }
    }
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID!) });
    await saveSub(userId, sub);
    return 'on' as PushState;
  });
}

/** Dipanggil saat app dibuka: pastikan langganan di HP ini tercatat di server. */
export async function syncPush(userId: string) {
  try {
    if (supported() || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) await saveSub(userId, sub);
  } catch { /* diam saja */ }
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await sb.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  }
  return 'off';
}

export async function testLocalNotification() {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification('RUAGENTS', { body: 'Notifikasi di HP ini udah nyala!', icon: '/icons/icon-192.png', badge: '/icons/badge-96.png', tag: 'test' });
}

export type ServerTest = { ok: boolean; devices?: number; results?: { device: string; ok: boolean; status?: number; error?: string }[]; error?: string };

/** Minta server (Edge Function send-push) kirim push tes ke semua perangkat akun ini. */
export async function testServerPush(): Promise<ServerTest> {
  const { data } = await sb.auth.getSession();
  try {
    const r = await fetch(`${SB_URL}/functions/v1/send-push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY || '', Authorization: 'Bearer ' + data.session?.access_token },
      body: JSON.stringify({ mode: 'test' })
    });
    const j = await r.json().catch(() => ({}));
    if (r.status === 403 && j?.error === 'forbidden') return { ok: false, error: 'Edge Function send-push masih versi lama. Update kodenya dulu (lihat README bagian Update).' };
    if (!r.ok) return { ok: false, error: j?.error || 'Server error ' + r.status };
    return j as ServerTest;
  } catch {
    return { ok: false, error: 'Server push nggak bisa dihubungi (Edge Function versi lama atau belum di-deploy).' };
  }
}
