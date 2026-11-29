import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface BrassPanelProps {
  children: ReactNode;
  className?: string;
  chamfer?: 'sm' | 'md';
  highlight?: boolean;
  rivets?: boolean;
  filigree?: boolean;
  tone?: 'navy' | 'crimson' | 'gold' | 'aether';
}

export function BrassPanel({
  children,
  className = '',
  chamfer = 'sm',
  highlight = false,
  rivets = true,
  filigree = true,
  tone = 'navy',
}: BrassPanelProps) {
  const chamferClass = chamfer === 'md' ? 'brass-chamfer-md' : 'brass-chamfer-sm';
  const borderGrad =
    tone === 'gold' || highlight
      ? 'bg-gradient-to-b from-[#fef08a] via-[#e0a843] to-[#7a5216]'
      : tone === 'crimson'
      ? 'bg-gradient-to-b from-[#fca5a5]/90 via-[#dc4c3b]/85 to-[#6b1c15]/90'
      : tone === 'aether'
      ? 'bg-gradient-to-b from-[#bae6fd]/90 via-[#38bdf8]/80 to-[#0c4a6e]/90'
      : 'bg-gradient-to-b from-[#ecc87c]/88 via-[#ab8039]/78 to-[#4e3612]/88';

  const innerSurface =
    tone === 'gold'
      ? 'from-[#2e2412]/96 via-[#1a1409]/97 to-[#0f0c06]/99'
      : tone === 'crimson'
      ? 'from-[#2d1618]/96 via-[#1a0d10]/97 to-[#11080a]/99'
      : tone === 'aether'
      ? 'from-[#122a3d]/96 via-[#0c1c2b]/97 to-[#07121d]/99'
      : 'from-[#1d2d40]/95 via-[#101a27]/97 to-[#091019]/99';

  return (
    <div
      className={`relative p-[1.5px] ${chamferClass} ${borderGrad} ${
        highlight
          ? 'shadow-[0_0_26px_rgba(244,198,104,0.22),0_14px_34px_rgba(4,9,16,0.74)]'
          : 'shadow-[0_12px_30px_rgba(4,9,16,0.7)]'
      } ${className}`}
    >
      <div
        className={`relative w-full h-full ${chamferClass} bg-gradient-to-b ${innerSurface} shadow-[inset_0_1px_0_rgba(255,246,220,0.22),inset_0_-2px_0_rgba(3,7,13,0.88)]`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-white/[0.06] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3.5px] border border-[#e0b868]/18"
        />
        {filigree && <BrassCornerFiligree highlight={highlight || tone === 'gold'} />}
        {rivets && <BrassCornerRivets />}
        <div className="relative z-10 w-full h-full">{children}</div>
      </div>
    </div>
  );
}

function BrassCornerFiligree({ highlight }: { highlight: boolean }) {
  const stroke = highlight ? '#fde68a' : '#d8ad5c';
  return (
    <>
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        className="pointer-events-none absolute top-[2px] left-[2px] w-3.5 h-3.5 opacity-80"
      >
        <path d="M1 12V4L4 1H12" fill="none" stroke={stroke} strokeWidth="1.5" />
        <path d="M4.5 9V5.5L5.5 4.5H9" fill="none" stroke={stroke} strokeWidth="0.9" opacity="0.6" />
      </svg>
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        className="pointer-events-none absolute top-[2px] right-[2px] w-3.5 h-3.5 opacity-80 -scale-x-100"
      >
        <path d="M1 12V4L4 1H12" fill="none" stroke={stroke} strokeWidth="1.5" />
        <path d="M4.5 9V5.5L5.5 4.5H9" fill="none" stroke={stroke} strokeWidth="0.9" opacity="0.6" />
      </svg>
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[2px] left-[2px] w-3.5 h-3.5 opacity-70 -scale-y-100"
      >
        <path d="M1 12V4L4 1H12" fill="none" stroke={stroke} strokeWidth="1.5" />
      </svg>
      <svg
        viewBox="0 0 18 18"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[2px] right-[2px] w-3.5 h-3.5 opacity-70 scale-x-[-1] scale-y-[-1]"
      >
        <path d="M1 12V4L4 1H12" fill="none" stroke={stroke} strokeWidth="1.5" />
      </svg>
    </>
  );
}

export function BrassCornerRivets() {
  const positions = [
    'top-1.5 left-1.5',
    'top-1.5 right-1.5',
    'bottom-1.5 left-1.5',
    'bottom-1.5 right-1.5',
  ];
  return (
    <>
      {positions.map((pos) => (
        <span
          key={pos}
          aria-hidden="true"
          className={`pointer-events-none absolute ${pos} w-1.5 h-1.5 rounded-full bg-gradient-to-br from-[#fef3c7] via-[#c79842] to-[#563a10] shadow-[0_1px_2px_rgba(0,0,0,0.9)]`}
        />
      ))}
    </>
  );
}

interface OrnateButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'crimson' | 'brass' | 'aether' | 'ghost';
  shimmer?: boolean;
  chamfer?: 'sm' | 'md';
}

export function OrnateButton({
  variant = 'brass',
  shimmer = false,
  chamfer = 'sm',
  className = '',
  children,
  disabled,
  ...rest
}: OrnateButtonProps) {
  const radiusClass = chamfer === 'md' ? 'rounded-xl' : 'rounded-lg';
  const variantClass = disabled
    ? 'bg-[#0d1621]/90 text-[#5e7184] border border-white/10 cursor-not-allowed'
    : variant === 'crimson'
    ? 'crimson-cta text-[#09131f] cursor-pointer'
    : variant === 'aether'
    ? 'aether-cta text-[#f0f9ff] cursor-pointer'
    : variant === 'ghost'
    ? 'ghost-button text-[#c8d6e4] hover:text-[#faf4e6] cursor-pointer'
    : 'brass-button text-[#e2eef8] hover:text-[#ffffff] cursor-pointer';

  return (
    <button
      type="button"
      disabled={disabled}
      className={`${radiusClass} ${variantClass} ${
        shimmer && !disabled ? 'shimmer-sweep' : ''
      } focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7dd3fc] ${className}`}
      {...rest}
    >
      <span className="relative z-10 inline-flex items-center justify-center gap-2 w-full">
        {children}
      </span>
    </button>
  );
}

export function OrnamentalDivider({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 w-full ${className}`} aria-hidden="true">
      <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#d8ad5c]/45 to-[#d8ad5c]/75" />
      <svg viewBox="0 0 20 12" className="w-5 h-3 shrink-0">
        <polygon points="10,1 16,6 10,11 4,6" fill="#e6be6c" opacity="0.85" />
        <polygon points="10,3 13,6 10,9 7,6" fill="#0d1622" />
      </svg>
      <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#d8ad5c]/45 to-[#d8ad5c]/75" />
    </div>
  );
}

export function KeycapBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded-[3px] bg-gradient-to-b from-[#24364b] to-[#111c29] border border-[#d8ad5c]/55 shadow-[inset_0_1px_0_rgba(255,244,214,0.22),0_2px_4px_rgba(0,0,0,0.65)] font-mono-num text-[10px] font-bold tracking-wide text-[#f6e4ba] leading-none">
      {label}
    </span>
  );
}

export function StatGauge({
  label,
  ratio,
  color = '#f4c668',
}: {
  label: string;
  ratio: number;
  color?: string;
}) {
  const clamped = Math.max(0.12, Math.min(1, ratio));
  return (
    <div className="flex items-center gap-1.5 w-full">
      <span className="text-[9px] font-bold uppercase tracking-wider text-[#9db1c4] w-7 text-left shrink-0">
        {label}
      </span>
      <div className="relative flex-1 h-1.5 rounded-xs gauge-glass-track border border-[#d6ab5c]/25 overflow-hidden">
        <div
          className="h-full transition-[width] duration-200"
          style={{
            width: `${Math.round(clamped * 100)}%`,
            background: `linear-gradient(90deg, ${color}aa, ${color})`,
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 gauge-glass-sheen" />
      </div>
    </div>
  );
}

export function CoinIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="#facc15" stroke="#713f12" strokeWidth="2" />
      <circle cx="12" cy="12" r="6" fill="none" stroke="#fef08a" strokeWidth="1.4" />
      <path d="M12 8v8M9.5 10.5h5" stroke="#854d0e" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function CrystalIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <polygon
        points="12,2 19,9 15,21 9,21 5,9"
        fill="#38bdf8"
        stroke="#0c4a6e"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <polygon points="12,2 15,9 12,21 9,9" fill="#bae6fd" opacity="0.65" />
    </svg>
  );
}

export function AirshipHullIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        d="M3 13c0-3.5 4.2-6 9-6s9 2.5 9 6l-2.2 3.2H5.2L3 13z"
        fill="#e2aa54"
        stroke="#0f1722"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M7 16.5h10l-1.5 2.5h-7L7 16.5z" fill="#92622a" />
      <path d="M12 4v3M9 7l3-3 3 3" stroke="#fef3c7" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function AltimeterIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />
    </svg>
  );
}

export function DashThrusterIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M13.5 2L5 13h6l-1.5 9L19 10h-6l.5-8z" />
    </svg>
  );
}

export function CrossedSwordsIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2" />
      <path d="M9.5 17.5L21 6V3h-3L6.5 14.5M11 19l-6-6M8 16l-4 4M5 21l-2-2" />
    </svg>
  );
}

export function FlameIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d="M12 2c.6 3.5-2 5.7-2 8.5 0 1.6 1 2.8 2.4 2.8 1.6 0 2.6-1.4 2.6-3.1 0-1.1-.4-2.1-1-3 2.8 1.5 5 4.4 5 7.8 0 3.9-3.1 7-7 7s-7-3.1-7-7c0-4.4 3.4-7.9 7-13z" />
    </svg>
  );
}

export function TrophyCrestIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4h12v4a6 6 0 0 1-12 0V4z" fill="currentColor" fillOpacity="0.2" />
      <path d="M6 6H3v2a3 3 0 0 0 3 3M18 6h3v2a3 3 0 0 1-3 3M12 14v5M8 21h8" />
    </svg>
  );
}

export function RerollIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-15.4-6.3L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 15.4 6.3L21 16" />
      <path d="M16 16h5v5" />
    </svg>
  );
}

export function HangarWrenchIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}
