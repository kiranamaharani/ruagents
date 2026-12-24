// PROTOTYPE: bar kecil buat ganti akun Kira/Nofri + AI mode sederhana di browser.
import { useState } from 'react';
import { demoReset, demoSwitchUser, demoWho } from './fake-supabase';
import { simplePlan } from '../../api/_simple';

export const DEMO = true;

export function DemoBar() {
  const [who, setWho] = useState(demoWho());
  return (
    <div style={{ display: 'flex', justifyContent: 'center', padding: 'calc(8px + env(safe-area-inset-top)) 12px 0' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, alignItems: 'center', background: '#3E2F59', color: '#fff', borderRadius: 999, padding: '6px 6px 6px 12px', fontSize: 12, fontWeight: 800, boxShadow: '0 6px 20px rgba(0,0,0,.18)' }}>
        <span>Prototype · kamu: {who}</span>
        <button onClick={() => { demoSwitchUser(); setWho(demoWho()); }} style={{ border: 0, borderRadius: 999, padding: '6px 10px', background: '#C9F26B', color: '#2A2140', fontWeight: 800, fontSize: 12 }}>Jadi {who === 'Kira' ? 'Nofri' : 'Kira'}</button>
        <button onClick={() => { demoReset(); location.reload(); }} style={{ border: 0, borderRadius: 999, padding: '6px 10px', background: 'rgba(255,255,255,.15)', color: '#fff', fontWeight: 800, fontSize: 12 }}>Reset</button>
      </div>
    </div>
  );
}

export async function demoAsk(text: string, context: any) {
  await new Promise((r) => setTimeout(r, 500));
  const p = simplePlan(text, context);
  if (p) return { reply: p.reply, actions: p.actions as any[], model: 'prototype' };
  return {
    reply: 'Di prototype ini aku cuma ngerti perintah umum, misalnya: "deal sama brand Glowly 2 post per hari, Nofri talent", "udah kelar sama Picsart, apus dari board", "Yope balik lagi", "Fabs Co jadi 3 post seminggu", "hapus semua yang overdue". Di app asli (pakai AI) bisa jauh lebih bebas.',
    actions: [], model: 'prototype'
  };
}
