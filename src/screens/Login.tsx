import { useState } from 'react';
import { sb } from '../lib/supabase';
import { Avatar, Blob, Sparkles } from '../components/Art';

export default function Login() {
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setErr(null);
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pw });
    if (error) setErr(error.message === 'Invalid login credentials' ? 'Email atau password salah.' : /load failed|failed to fetch|network/i.test(error.message) ? 'Nggak bisa nyambung ke server. Cek internet, atau alamat Supabase di Vercel salah.' : error.message);
    setBusy(false);
  };

  return (
    <div className="center-screen" style={{ background: 'var(--bg)' }}>
      <form onSubmit={submit} style={{ width: '100%', maxWidth: 380 }} className="stack">
        <div style={{ position: 'relative', background: 'var(--mauve)', borderRadius: 32, padding: '28px 22px', overflow: 'hidden' }}>
          <Sparkles style={{ position: 'absolute', top: 14, right: 16 }} />
          <div className="h1" style={{ fontSize: 38 }}>RUAGENTS</div>
          <div className="b8" style={{ marginTop: 4 }}>Command center konten<br />Kira &amp; Nofri</div>
          <div className="row" style={{ marginTop: 18, gap: 6 }}>
            <Avatar who="kira" size={52} />
            <Avatar who="nofri" size={52} />
          </div>
          <Blob size={110} style={{ position: 'absolute', right: -18, bottom: -26 }} />
        </div>
        <label className="label" style={{ margin: 0 }}>Email
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={{ marginTop: 6 }} />
        </label>
        <label className="label" style={{ margin: 0 }}>Password
          <input className="input" type="password" autoComplete="current-password" required value={pw} onChange={(e) => setPw(e.target.value)} style={{ marginTop: 6 }} />
        </label>
        {err && <div className="tile b8" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>{err}</div>}
        <button className="btn btn-lime btn-block" disabled={busy}>{busy ? 'Masuk…' : 'Masuk'}</button>
        <div className="small muted b8" style={{ textAlign: 'center' }}>Akun dibuat Kira di Supabase. Lupa password? Reset dari dashboard Supabase.</div>
      </form>
    </div>
  );
}
