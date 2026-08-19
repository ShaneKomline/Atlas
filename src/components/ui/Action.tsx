'use client';

/**
 * Renders one resolved design intent (§8) as the right kind of control:
 * an internal link, an external link to the agency's own page, or a button that
 * fires the demo confirmation toast.
 *
 * The prototype expressed all three as `onClick`. Splitting them matters for
 * real use: internal navigation must be a real `<a>` so it is keyboard- and
 * middle-click-friendly, and outbound agency links must be marked as leaving
 * Atlas, because the agency page is the controlling source (§1).
 */
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Intent } from '@/data/types';
import { resolveIntent } from '@/lib/routes';
import { useUi } from './UiProvider';

export function Action({
  intent, className, style, children, title, disabled,
}: {
  intent: Intent | null | undefined;
  className?: string;
  style?: React.CSSProperties;
  children: ReactNode;
  title?: string;
  disabled?: boolean;
}) {
  const { say } = useUi();
  const action = resolveIntent(intent);

  if (disabled || action.kind === 'none' || action.kind === 'toggle') {
    return <span className={className} style={style} title={title}>{children}</span>;
  }

  if (action.kind === 'link') {
    return (
      <Link href={action.href} className={className} style={style} title={title}>
        {children}
      </Link>
    );
  }

  if (action.kind === 'external') {
    return (
      <a
        href={action.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
        title={title ?? 'Opens the source system in a new tab'}
      >
        {children}
      </a>
    );
  }

  return (
    <button type="button" onClick={() => say(action.message)} className={className} style={style} title={title}>
      {children}
    </button>
  );
}
