'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { resolveIntent } from '@/lib/routes';
import type { Intent } from '@/data/types';
import { useUi } from './UiProvider';

export type ButtonKind = 'primary' | 'default' | 'danger';

/** Button — radius 5px; primary is teal filled and darkens to teal-700 (§3, §8). */
const STYLES: Record<ButtonKind, string> = {
  primary:
    'bg-teal-600 text-white border-teal-600 hover:bg-teal-700 hover:border-teal-700',
  default:
    'bg-surface text-ink-900 border-[#D8E0E8] hover:bg-surface-hover',
  danger:
    'bg-surface text-status-denied border-[#E3C0C0] hover:bg-[#FDECEC]',
};

const BASE =
  'inline-flex items-center gap-[6px] rounded-[5px] border px-[11px] py-[7px] text-cell font-semibold ' +
  'transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-45';

export function Button({
  kind = 'default', children, onClick, type = 'button', disabled, title, className = '',
}: {
  kind?: ButtonKind;
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`${BASE} ${STYLES[kind]} ${className}`}
    >
      {children}
    </button>
  );
}

/** A button whose behavior comes from an extracted design intent. */
export function IntentButton({
  intent, kind = 'default', label, disabled, title,
}: {
  intent: Intent;
  kind?: ButtonKind;
  label: string;
  disabled?: boolean;
  title?: string;
}) {
  const { say } = useUi();
  const action = resolveIntent(intent);

  if (action.kind === 'link' && !disabled) {
    return (
      <Link href={action.href} className={`${BASE} ${STYLES[kind]}`} title={title}>
        {label}
      </Link>
    );
  }
  if (action.kind === 'external' && !disabled) {
    return (
      <a
        href={action.href}
        target="_blank"
        rel="noopener noreferrer"
        className={`${BASE} ${STYLES[kind]}`}
        title={title ?? 'Opens in a new tab'}
      >
        {label}
      </a>
    );
  }
  return (
    <Button
      kind={kind}
      disabled={disabled}
      title={title}
      onClick={action.kind === 'toast' ? () => say(action.message) : undefined}
    >
      {label}
    </Button>
  );
}
