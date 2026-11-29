import hudConfig from '../game/hudConfig.json';
import { getCardinalLabel } from '../game/rules';
import type { WeatherKind, WindRelation, WindStratum } from '../game/types';

interface WindCompassProps {
  angle: number;
  nextAngle: number;
  strength: number;
  timer: number;
  cycleDuration: number;
  isWarning: boolean;
  shiftFlash: number;
  relation: WindRelation;
  stratum: WindStratum;
  upperAngle: number | null;
  lowerAngle: number | null;
  speedKnots: number;
  weather: WeatherKind;
  weatherLabel: string;
  weatherEffect: string;
}

const WEATHER_TINT: Record<WeatherKind, string> = {
  clear: 'text-[#fde68a]',
  rain: 'text-[#93c5fd]',
  storm: 'text-[#7dd3fc]',
  snow: 'text-[#e2f1ff]',
  fog: 'text-[#cbd5e1]',
};

export function WindCompass({
  angle,
  nextAngle,
  timer,
  cycleDuration,
  isWarning,
  shiftFlash,
  relation,
  stratum,
  upperAngle,
  lowerAngle,
  speedKnots,
  weather,
  weatherLabel,
  weatherEffect,
}: WindCompassProps) {
  const deg = (angle * 180) / Math.PI;
  const nextDeg = (nextAngle * 180) / Math.PI;
  const upperDeg = upperAngle !== null ? (upperAngle * 180) / Math.PI : null;
  const lowerDeg = lowerAngle !== null ? (lowerAngle * 180) / Math.PI : null;
  const currentCardinal = getCardinalLabel(angle);
  const nextCardinal = getCardinalLabel(nextAngle);
  const countdownSec = Math.max(0, Math.ceil(timer));
  const progress = Math.max(0, Math.min(1, timer / Math.max(1, cycleDuration)));
  const stanceMeta = hudConfig.windStances[relation];
  const stratumMeta = hudConfig.windStrata[stratum];

  const { sizePx, ringRadius, shiftFlashThreshold } = hudConfig.compass;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progress);
  const isFlashing = shiftFlash > shiftFlashThreshold;

  return (
    <div
      className="flex flex-col items-center gap-1 select-none"
      aria-label={`Wind ${currentCardinal}, shift in ${countdownSec} seconds`}
    >
      <div
        className="relative drop-shadow-[0_6px_16px_rgba(4,10,18,0.68)]"
        style={{ width: `${sizePx}px`, height: `${sizePx}px` }}
      >
        <svg viewBox="0 0 112 112" className="w-full h-full overflow-visible">
          <defs>
            <radialGradient id="wind-rose-glass" cx="50%" cy="42%" r="60%">
              <stop offset="0%" stopColor="rgba(26, 44, 64, 0.62)" />
              <stop offset="72%" stopColor="rgba(11, 21, 33, 0.74)" />
              <stop offset="100%" stopColor="rgba(6, 12, 20, 0.86)" />
            </radialGradient>
            <linearGradient id="wind-rose-brass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="50%" stopColor="#c8943c" />
              <stop offset="100%" stopColor="#694816" />
            </linearGradient>
          </defs>

          <circle
            cx="56"
            cy="56"
            r="52"
            fill="none"
            stroke={isFlashing ? '#7dd3fc' : stanceMeta.color}
            strokeWidth="1.6"
            opacity={isFlashing ? 0.95 : 0.68}
          />
          <circle cx="56" cy="56" r="49" fill="url(#wind-rose-glass)" stroke="url(#wind-rose-brass)" strokeWidth="1.5" />

          <circle
            cx="56"
            cy="56"
            r={ringRadius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="2.8"
          />
          <circle
            cx="56"
            cy="56"
            r={ringRadius}
            fill="none"
            stroke={isWarning ? '#fbbf24' : isFlashing ? '#7dd3fc' : stanceMeta.color}
            strokeWidth="2.8"
            strokeDasharray={ringCircumference}
            strokeDashoffset={ringDashOffset}
            strokeLinecap="round"
            transform="rotate(-90 56 56)"
          />

          <polygon
            points="56,22 59,53 90,56 59,59 56,90 53,59 22,56 53,53"
            fill="rgba(230, 190, 108, 0.14)"
          />

          {Array.from({ length: 12 }).map((_, idx) => {
            const a = idx * 30;
            const isMajor = idx % 3 === 0;
            const innerR = isMajor ? 36 : 39;
            return (
              <line
                key={a}
                x1={56 + Math.cos((a * Math.PI) / 180) * innerR}
                y1={56 + Math.sin((a * Math.PI) / 180) * innerR}
                x2={56 + Math.cos((a * Math.PI) / 180) * 42}
                y2={56 + Math.sin((a * Math.PI) / 180) * 42}
                stroke={isMajor ? '#f3cf7a' : 'rgba(231, 196, 122, 0.28)'}
                strokeWidth={isMajor ? 1.6 : 1}
              />
            );
          })}

          <text x="56" y="21" textAnchor="middle" fill="#fde68a" fontSize="8.5" fontWeight="800" fontFamily="var(--font-display)">
            N
          </text>
          <text x="56" y="96" textAnchor="middle" fill="#8ea4ba" fontSize="7.5" fontWeight="700" fontFamily="var(--font-display)">
            S
          </text>
          <text x="93" y="59" textAnchor="middle" fill="#8ea4ba" fontSize="7.5" fontWeight="700" fontFamily="var(--font-display)">
            E
          </text>
          <text x="19" y="59" textAnchor="middle" fill="#8ea4ba" fontSize="7.5" fontWeight="700" fontFamily="var(--font-display)">
            W
          </text>

          {upperDeg !== null && (
            <g transform={`rotate(${upperDeg} 56 56)`} opacity="0.46">
              <line x1="56" y1="56" x2="82" y2="56" stroke={hudConfig.windStrata.jet.color} strokeWidth="1.5" strokeDasharray="3 2" />
              <polygon points="86,56 78,52 78,60" fill={hudConfig.windStrata.jet.color} />
            </g>
          )}

          {lowerDeg !== null && (
            <g transform={`rotate(${lowerDeg} 56 56)`} opacity="0.46">
              <line x1="56" y1="56" x2="82" y2="56" stroke={hudConfig.windStrata.low.color} strokeWidth="1.5" strokeDasharray="2 2" />
              <polygon points="86,56 78,52 78,60" fill={hudConfig.windStrata.low.color} />
            </g>
          )}

          {isWarning && (
            <g transform={`rotate(${nextDeg} 56 56)`} className="animate-wind-warn">
              <line
                x1="56"
                y1="56"
                x2="86"
                y2="56"
                stroke="#fbbf24"
                strokeWidth="2.4"
                strokeDasharray="4 3"
              />
              <polygon points="90,56 79,50 79,62" fill="#fbbf24" />
            </g>
          )}

          <g transform={`rotate(${deg} 56 56)`}>
            <polygon points="25,56 36,51 34,56 36,61" fill="#7dd3fc" stroke="#09111a" strokeWidth="0.9" />
            <line x1="30" y1="56" x2="78" y2="56" stroke="#fbf5e6" strokeWidth="2.6" strokeLinecap="round" />
            <polygon points="90,56 73,49 77,56 73,63" fill="#e54835" stroke="#09111a" strokeWidth="1" />
          </g>

          <circle cx="56" cy="56" r="4.6" fill="url(#wind-rose-brass)" stroke="#09111a" strokeWidth="1.4" />
          <circle cx="55" cy="55" r="1.4" fill="#fffbeb" opacity="0.9" />
        </svg>
      </div>

      <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-bold hud-text-soft">
        <span className={isWarning ? 'text-[#fbbf24]' : 'text-[#f8f3e6]'}>
          {isWarning ? `${countdownSec}s→${nextCardinal}` : `${countdownSec}s`}
        </span>
        <span className="text-[#8ba2b8]/65">·</span>
        <span style={{ color: stanceMeta.color }}>{speedKnots}kt</span>
        <span
          className={`inline-flex items-center pointer-events-auto ${WEATHER_TINT[weather]}`}
          title={`${weatherLabel}: ${weatherEffect}`}
        >
          <WeatherIcon kind={weather} />
        </span>
      </div>

      <div
        className="flex items-center gap-1.5 font-mono-num text-[10px] font-extrabold tracking-wider uppercase hud-text-soft pointer-events-auto"
        title={`${stratumMeta.label} · ${stanceMeta.hint}`}
      >
        <span style={{ color: stratumMeta.color }}>{stratumMeta.code}</span>
        <span className="text-[#8ba2b8]/55">·</span>
        <span style={{ color: stanceMeta.color }}>{stanceMeta.label}</span>
      </div>
    </div>
  );
}

function WeatherIcon({ kind }: { kind: WeatherKind }) {
  if (kind === 'clear') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41" />
      </svg>
    );
  }
  if (kind === 'rain') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 14a4 4 0 0 0-1-7.87 5.5 5.5 0 0 0-10.6 1.2A3.5 3.5 0 0 0 7 14h11z" />
        <path d="M8 18l-1 3m5-3l-1 3m5-3l-1 3" />
      </svg>
    );
  }
  if (kind === 'storm') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 13a4 4 0 0 0-1-7.87 5.5 5.5 0 0 0-10.6 1.2A3.5 3.5 0 0 0 7 13h11z" />
        <path d="M13 13l-2.5 5H14l-2 4" />
      </svg>
    );
  }
  if (kind === 'snow') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h16M3 13h18M6 17h12" />
    </svg>
  );
}
