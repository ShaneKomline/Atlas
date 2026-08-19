import type { ReactNode } from 'react';
import { statusMeta } from '@/data';

/** Badge — 10–10.5px/700, radius 4px (§3). Colors come from the record's standing. */
export function Badge({
  children, bg, fg, title,
}: { children: ReactNode; bg: string; fg: string; title?: string }) {
  return (
    <span
      className="inline-block shrink-0 rounded-[4px] px-[6px] py-[2px] text-badge leading-[1.35] font-bold whitespace-nowrap"
      style={{ backgroundColor: bg, color: fg }}
      title={title}
    >
      {children}
    </span>
  );
}

/** Badge for an approval standing, looked up from the status token table (§3). */
export function StatusBadge({ standing, label }: { standing: string; label?: string }) {
  const [text, bg, fg] = statusMeta(standing);
  return <Badge bg={bg} fg={fg}>{label ?? text}</Badge>;
}

/** Uppercase eyebrow — 10px/800, letter-spacing 0.6px (§3). */
export function Kicker({
  children, color = '#0E7490', className = '',
}: { children: ReactNode; color?: string; className?: string }) {
  return (
    <div
      className={`text-kicker font-extrabold tracking-[0.6px] uppercase ${className}`}
      style={{ color }}
    >
      {children}
    </div>
  );
}
