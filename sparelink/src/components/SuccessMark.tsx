import React from 'react';

interface SuccessMarkProps {
  tone?: 'success' | 'error';
  size?: number;
}

const BURST_COLORS = ['#34d399', '#22d3ee', '#fbbf24', '#a78bfa', '#34d399', '#22d3ee', '#fbbf24', '#a78bfa'];

/** Animated tick (or cross): ripple rings, a popping circle, a drawn check and a small burst. */
export const SuccessMark: React.FC<SuccessMarkProps> = ({ tone = 'success', size = 104 }) => {
  const ok = tone === 'success';
  const color = ok ? '#10b981' : '#ef4444';
  const ring = ok ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)';
  const inner = Math.round(size * 0.62);

  return (
    <div
      role="img"
      aria-label={ok ? 'Success' : 'Failed'}
      className="relative flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <span
        className="sl-mark-ring absolute rounded-full"
        style={{ width: inner, height: inner, background: ring }}
      />
      <span
        className="sl-mark-ring-2 absolute rounded-full"
        style={{ width: inner, height: inner, background: ring }}
      />

      {ok &&
        BURST_COLORS.map((c, i) => (
          <span
            key={i}
            className="sl-burst-dot absolute rounded-full"
            style={{
              width: i % 2 ? 6 : 8,
              height: i % 2 ? 6 : 8,
              background: c,
              ['--a' as string]: `${i * 45}deg`,
            }}
          />
        ))}

      <span
        className="sl-mark-circle relative flex items-center justify-center rounded-full"
        style={{
          width: inner,
          height: inner,
          background: `radial-gradient(circle at 30% 25%, ${ok ? '#34d399' : '#f87171'}, ${color})`,
          boxShadow: `0 8px 28px ${ok ? 'rgba(16,185,129,0.45)' : 'rgba(239,68,68,0.45)'}`,
        }}
      >
        <svg width={inner * 0.5} height={inner * 0.5} viewBox="0 0 24 24" fill="none">
          {ok ? (
            <path
              className="sl-mark-path"
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="#fff"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <>
              <path className="sl-mark-path" d="M6 6l12 12" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
              <path className="sl-mark-path" d="M18 6L6 18" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
            </>
          )}
        </svg>
      </span>
    </div>
  );
};
