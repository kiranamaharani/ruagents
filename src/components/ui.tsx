import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Art';
import { STATUS_LABEL, STATUS_STYLE } from '../lib/derive';
import type { EffStatus } from '../lib/types';

export function Check({ on, onClick, label = 'Tandai selesai' }: { on: boolean; onClick: () => void; label?: string }) {
  return (
    <button className={'check' + (on ? ' on' : '')} onClick={(e) => { e.stopPropagation(); onClick(); }} aria-label={label} aria-pressed={on}>
      {on && <Icon name="check" size={14} stroke={3.2} color="#FCFBFB" />}
    </button>
  );
}

export function StatusPill({ s }: { s: EffStatus }) {
  const [bg, fg] = STATUS_STYLE[s];
  return <span className="pill" style={{ background: bg, color: fg }}>{STATUS_LABEL[s]}</span>;
}

export function Ring({ pct, size = 64, stroke = 8, color = '#3E2F59', track = '#F3EFF7', children }: { pct: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2 - 1;
  const c = 2 * Math.PI * r;
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${(c * Math.max(0, Math.min(100, pct))) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{children}</div>
    </div>
  );
}

export function Switch({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return <button className={'switch' + (on ? ' on' : '')} role="switch" aria-checked={on} aria-label={label} onClick={onClick}><span /></button>;
}

export function Sheet({ onClose, children, wide }: { onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; dy: number; on: boolean } | null>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  // geser ke bawah buat nutup (kalau isi sheet lagi di paling atas)
  const start = (e: React.TouchEvent) => {
    const el = ref.current;
    if (!el || el.scrollTop > 0) { drag.current = null; return; }
    drag.current = { y: e.touches[0].clientY, dy: 0, on: false };
  };
  const move = (e: React.TouchEvent) => {
    const d = drag.current, el = ref.current;
    if (!d || !el) return;
    d.dy = e.touches[0].clientY - d.y;
    if (d.dy > 6 && el.scrollTop <= 0) { d.on = true; el.style.transition = 'none'; el.style.transform = `translateY(${d.dy}px)`; }
  };
  const end = () => {
    const d = drag.current, el = ref.current;
    drag.current = null;
    if (!d || !el || !d.on) return;
    if (d.dy > 110) { onClose(); return; }
    el.style.transition = 'transform .18s ease'; el.style.transform = '';
  };
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true">
      <button className="sheet-close" aria-label="Tutup" onClick={onClose} />
      <div ref={ref} className="sheet" style={wide ? { maxWidth: 680 } : undefined} onTouchStart={start} onTouchMove={move} onTouchEnd={end} onTouchCancel={end}>
        <div className="sheet-top">
          <div className="handle" />
          <button className="sheet-x" aria-label="Tutup" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Chips<T extends string>({ options, value, onChange, dark }: { options: { v: T; l: string; dot?: string }[]; value: T; onChange: (v: T) => void; dark?: boolean }) {
  return (
    <div className="row wrap" style={{ gap: 6 }}>
      {options.map((o) => (
        <button key={o.v} className={'chip' + (dark ? ' dark' : '') + (o.v === value ? ' on' : '')} onClick={() => onChange(o.v)}>
          {o.dot && <span className="dot" style={{ background: o.dot }} />}{o.l}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, label }: { value: number; onChange: (n: number) => void; min?: number; label: string }) {
  return (
    <div className="row card" style={{ padding: 4, borderRadius: 16, justifyContent: 'space-between', flex: 1 }}>
      <button className="btn btn-soft" style={{ width: 40, height: 40, padding: 0, fontSize: 18 }} aria-label={'Kurangi ' + label} onClick={() => onChange(Math.max(min, value - 1))}>−</button>
      <span style={{ textAlign: 'center' }}>
        <span className="fd" style={{ display: 'block', fontSize: 20, lineHeight: 1 }}>{value}</span>
        <span className="tiny b8 muted">{label.toUpperCase()}</span>
      </span>
      <button className="btn btn-soft" style={{ width: 40, height: 40, padding: 0, fontSize: 18 }} aria-label={'Tambah ' + label} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="tile b8" style={{ background: 'var(--lime-soft)', textAlign: 'center' }}>{children}</div>;
}
