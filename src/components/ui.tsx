import { useEffect, type ReactNode } from 'react';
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
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true">
      <button className="sheet-close" aria-label="Tutup" onClick={onClose} />
      <div className="sheet" style={wide ? { maxWidth: 680 } : undefined}>
        <div className="handle" />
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
