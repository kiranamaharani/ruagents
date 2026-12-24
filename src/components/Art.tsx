import type { CSSProperties } from 'react';

/** Avatar Kira (cewek, mauve) & Nofri (cowok, lime) */
export function Avatar({ who, size = 48 }: { who: 'kira' | 'nofri' | string | undefined; size?: number }) {
  const kira = who !== 'nofri';
  return (
    <span style={{ width: size, height: size, borderRadius: '50%', overflow: 'hidden', flex: 'none', display: 'inline-block', background: kira ? '#DBB0CF' : '#C6ED58' }}>
      {kira ? (
        <svg viewBox="0 0 64 64" width="100%" height="100%" style={{ display: 'block' }} role="img" aria-label="Kira">
          <circle cx="32" cy="13.5" r="6.2" fill="#3E2F59" />
          <path d="M12.5 37c0-13.5 8.7-22.5 19.5-22.5S51.5 23.5 51.5 37v19h-39z" fill="#3E2F59" />
          <path d="M13.5 64.5c1.5-9.2 8.6-14.5 18.5-14.5s17 5.3 18.5 14.5z" fill="#C6ED58" />
          <rect x="28" y="44" width="8" height="8.5" rx="3" fill="#EDBB97" />
          <ellipse cx="32" cy="34" rx="12.5" ry="13" fill="#F7D2B4" />
          <path d="M19.4 32.5c1.5-8.8 7-13.5 13-13.5s11.2 4.6 12.6 12.3c-6.2-.6-10.6-3.6-12.6-8.2-2.5 4.9-7.6 8.4-13 9.4z" fill="#3E2F59" />
          <circle cx="44.6" cy="21" r="2.4" fill="#DBB0CF" />
          <path d="M25.3 35.6q2.1 2.1 4.2 0M34.5 35.6q2.1 2.1 4.2 0" stroke="#3E2F59" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <circle cx="23.8" cy="39.6" r="2.5" fill="#F28DB2" opacity="0.6" />
          <circle cx="40.2" cy="39.6" r="2.5" fill="#F28DB2" opacity="0.6" />
          <path d="M29.4 41.2q2.6 2.3 5.2 0" stroke="#3E2F59" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" width="100%" height="100%" style={{ display: 'block' }} role="img" aria-label="Nofri">
          <path d="M13.5 64.5c1.5-9.2 8.6-14.5 18.5-14.5s17 5.3 18.5 14.5z" fill="#3E2F59" />
          <path d="M27 50.5l5 4.5 5-4.5" stroke="#DBB0CF" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="28" y="43.5" width="8" height="8" rx="3" fill="#E2AD86" />
          <circle cx="19.8" cy="35" r="2.8" fill="#EFC29C" />
          <circle cx="44.2" cy="35" r="2.8" fill="#EFC29C" />
          <ellipse cx="32" cy="34" rx="12" ry="12.8" fill="#EFC29C" />
          <path d="M19.6 31.5c0-9.3 5.6-14.8 12.6-14.8 4 0 6.6 1.4 8 2.9 3.6.6 5 4.2 4.4 10.8-2.6-3-6.1-4.6-10.1-4.6-6 0-11.4 2.1-14.9 5.7z" fill="#3E2F59" />
          <path d="M29.5 17.2c1-3.2 4.1-4.7 7.2-4.2-1.6 1-2.6 2.6-2.6 4.2z" fill="#3E2F59" />
          <path d="M24.6 31.6h4.2M35.2 31.6h4.2" stroke="#3E2F59" strokeWidth="1.7" strokeLinecap="round" />
          <circle cx="26.9" cy="35.6" r="1.8" fill="#3E2F59" />
          <circle cx="37.1" cy="35.6" r="1.8" fill="#3E2F59" />
          <circle cx="23.6" cy="39.8" r="2.4" fill="#F28DB2" opacity="0.55" />
          <circle cx="40.4" cy="39.8" r="2.4" fill="#F28DB2" opacity="0.55" />
          <path d="M28.4 40.6q3.6 3.1 7.2 0" stroke="#3E2F59" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      )}
    </span>
  );
}

const face = (cx1: number, cx2: number, cy: number, my: number, closed = false) => (
  <>
    {closed ? (
      <path d={`M${cx1 - 4} ${cy}q4-4 8 0M${cx2 - 4} ${cy}q4-4 8 0`} stroke="#3E2F59" strokeWidth="3" fill="none" strokeLinecap="round" />
    ) : (
      <>
        <circle cx={cx1} cy={cy} r="3.2" fill="#3E2F59" />
        <circle cx={cx2} cy={cy} r="3.2" fill="#3E2F59" />
      </>
    )}
    <path d={`M${(cx1 + cx2) / 2 - 6} ${my}q6 5 12 0`} stroke="#3E2F59" strokeWidth="3" fill="none" strokeLinecap="round" />
  </>
);

export function Blob({ size = 70, style, closed }: { size?: number; style?: CSSProperties; closed?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={style}>
      <path d="M40 6c14 0 30 10 32 26s-6 34-24 38S10 68 8 48 26 6 40 6z" fill="#C6ED58" />
      {face(31, 49, 36, 44, closed)}
      <circle cx="24" cy="44" r="4" fill="#F28DB2" opacity="0.6" />
      <circle cx="56" cy="44" r="4" fill="#F28DB2" opacity="0.6" />
    </svg>
  );
}

export function CameraBuddy({ size = 96, style }: { size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size * 0.9} viewBox="0 0 96 86" aria-hidden="true" style={style}>
      <path d="M74 6l4-5M84 12l6-3M86 24h6" stroke="#3E2F59" strokeWidth="3" strokeLinecap="round" />
      <rect x="6" y="26" width="70" height="50" rx="16" fill="#DBB0CF" />
      <rect x="20" y="16" width="22" height="14" rx="6" fill="#DBB0CF" />
      <circle cx="54" cy="50" r="15" fill="#FCFBFB" />
      <circle cx="54" cy="50" r="9" fill="#3E2F59" />
      <circle cx="57" cy="47" r="3" fill="#FCFBFB" />
      <path d="M15 46q3-3 6 0M25 46q3-3 6 0" stroke="#3E2F59" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <path d="M19 55q4 4 8 0" stroke="#3E2F59" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="14" cy="53" r="3" fill="#F28DB2" opacity="0.7" />
    </svg>
  );
}

export function HeartBuddy({ size = 92 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.87} viewBox="0 0 92 80" aria-hidden="true">
      <path d="M8 18l-6-4M14 8l-3-6M84 18l6-4M78 8l3-6" stroke="#C6ED58" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M46 74C20 58 12 44 12 32c0-10 8-18 17-18 7 0 13 4 17 10 4-6 10-10 17-10 9 0 17 8 17 18 0 12-8 26-34 42z" fill="#DBB0CF" />
      <path d="M34 38q4-4 8 0M50 38q4-4 8 0" stroke="#3E2F59" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 47q6 5 12 0" stroke="#3E2F59" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function StarBuddy({ size = 64, style }: { size?: number; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" aria-hidden="true" style={style}>
      <path d="M40 4l9 14 16-4-4 16 14 10-14 10 4 16-16-4-9 14-9-14-16 4 4-16L1 40l14-10-4-16 16 4z" fill="#C6ED58" />
      {face(33, 47, 38, 46)}
    </svg>
  );
}

export function TagBuddy({ size = 52 }: { size?: number }) {
  return (
    <svg width={size} height={size * 0.92} viewBox="0 0 80 74" aria-hidden="true">
      <path d="M8 30 36 4h36v36L44 68a6 6 0 0 1-8.5 0L8 39.5a6 6 0 0 1 0-9.5z" fill="#DBB0CF" />
      <circle cx="60" cy="16" r="5" fill="#FCFBFB" />
      <path d="M30 38q3-3 6 0M42 38q3-3 6 0" stroke="#3E2F59" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M35 46q4 4 8 0" stroke="#3E2F59" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function Sparkles({ color = '#FCFBFB', style }: { color?: string; style?: CSSProperties }) {
  return (
    <svg width="34" height="28" viewBox="0 0 34 28" aria-hidden="true" style={style}>
      <path d="M6 20 12 8M17 22l6-16M26 24l4-8" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

const PATHS: Record<string, string> = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  tasks: 'M9 11l3 3 8-8M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9',
  cal: 'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18',
  stats: 'M5 20V11M12 20V5M19 20v-8',
  send: 'M22 2 11 13M22 2l-7 20-4-9-9-4z',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12l5 5L20 7',
  x: 'M18 6 6 18M6 6l12 12',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  trash: 'M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14',
  left: 'M15 18l-6-6 6-6',
  right: 'M9 18l6-6-6-6',
  gear: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  tag: 'M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01',
  edit: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  spark: 'M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  wallet: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M16 15h2',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6',
  swap: 'M4 8h15l-4-4M20 16H5l4 4',
  bulb: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
  doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  undo: 'M9 14L4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3',
  film: 'M4 4h16v16H4zM8 4v16M16 4v16M4 8h4M4 12h4M4 16h4M16 8h4M16 12h4M16 16h4'
};

export function Icon({ name, size = 20, stroke = 2, color = 'currentColor' }: { name: keyof typeof PATHS | string; size?: number; stroke?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] || ''} />
    </svg>
  );
}
