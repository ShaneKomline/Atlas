import 'server-only';

import { cache } from 'react';
import {
  REGISTRIES, REGISTRY_DATES, WATCHER, statusMeta,
} from '@/data';
import type { Registry, WatcherDiff } from '@/data/types';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

/**
 * The register, read from Supabase when connected and from the design dataset
 * when not.
 *
 * Every reader returns the same shape either way, so the screens do not branch
 * on deployment mode. `source` travels with the result because the UI has to be
 * able to say which one it is showing — a demo row and a real row must never
 * look alike.
 */
export type Sourced<T> = { rows: T; source: 'database' | 'design-dataset' };

/** One registry plus the standing the register currently records for it. */
export type RegistryRow = Registry & {
  approvedLabel: string;
  /** Null until a reviewer confirms it — an unconfirmed standing is not official. */
  confirmedBy: string | null;
  confirmedAt: string | null;
};

function fromDesignDataset(): RegistryRow[] {
  return REGISTRIES.map((registry) => ({
    ...registry,
    approvedLabel: REGISTRY_DATES[registry.id] ?? '—',
    confirmedBy: null,
    confirmedAt: null,
  }));
}

export const getRegistries = cache(async (): Promise<Sourced<RegistryRow[]>> => {
  if (!isSupabaseConfigured()) {
    return { rows: fromDesignDataset(), source: 'design-dataset' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('registry')
    .select(`
      id, short_name, agency_name, list_name, type, official_url, url_label,
      governs, last_checked_at, approved_label,
      jurisdiction:jurisdiction_id ( state_code, name ),
      approval_record ( standing, status_text, confirmed_by, confirmed_at, notes ),
      competitor_presence ( manufacturer )
    `)
    .order('short_name');

  if (error || !data) {
    // A read failure must not silently masquerade as an empty register.
    throw new Error(`Could not read the registry directory: ${error?.message ?? 'no data'}`);
  }

  const rows: RegistryRow[] = data.map((r) => {
    const record = r.approval_record?.[0];
    const jurisdiction = Array.isArray(r.jurisdiction) ? r.jurisdiction[0] : r.jurisdiction;

    return {
      id: r.id,
      short: r.short_name,
      name: r.agency_name,
      list: r.list_name,
      juris: jurisdiction?.name ?? '—',
      st: jurisdiction?.state_code ?? '',
      type: r.type,
      url: r.official_url,
      urlLabel: r.url_label ?? new URL(r.official_url).hostname.replace(/^www\./, ''),
      kom: record?.standing ?? 'research',
      checked: r.last_checked_at
        ? new Date(r.last_checked_at).toLocaleDateString('en-GB', {
            day: '2-digit', month: 'short', year: 'numeric',
          })
        : 'not yet checked',
      komNote: record?.status_text ?? record?.notes ?? 'No record in the register yet.',
      also: r.competitor_presence?.map((c) => c.manufacturer).filter(Boolean).join(' · ') || '—',
      docs: [],
      governs: r.governs ?? '',
      approvedLabel: r.approved_label ?? '—',
      confirmedBy: record?.confirmed_by ?? null,
      confirmedAt: record?.confirmed_at ?? null,
    };
  });

  return { rows, source: 'database' };
});

export const getWatcherDiffs = cache(async (): Promise<Sourced<WatcherDiff[]>> => {
  if (!isSupabaseConfigured()) {
    return { rows: [...WATCHER], source: 'design-dataset' };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('watch_diff')
    .select('id, summary, detected_at, severity, state, official_url, registry:registry_id ( short_name, official_url )')
    .eq('state', 'staged')
    .order('detected_at', { ascending: false })
    .limit(6);

  if (error || !data) {
    throw new Error(`Could not read staged watcher diffs: ${error?.message ?? 'no data'}`);
  }

  const SEVERITY_DOT: Record<string, string> = {
    win: '#4ADE80', warning: '#FBBF24', critical: '#F87171', info: '#94A3B8',
  };

  const rows: WatcherDiff[] = data.map((d) => {
    const registry = Array.isArray(d.registry) ? d.registry[0] : d.registry;
    return {
      id: d.id,
      list: registry?.short_name ?? 'Unknown list',
      when: new Date(d.detected_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
      dot: SEVERITY_DOT[d.severity ?? 'info'] ?? SEVERITY_DOT.info!,
      url: d.official_url ?? registry?.official_url ?? '#',
      change: d.summary,
      act: null,
    };
  });

  return { rows, source: 'database' };
});

/**
 * Records that Sales must not represent (§6 invariant 3). Read from the
 * database's own guardrail view when connected, so the app and the policies
 * agree on which records are dangerous.
 */
export type Guardrail = { registryId: string; stateCode: string | null; warning: string };

export const getRepresentationGuardrails = cache(async (): Promise<Guardrail[]> => {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('representation_guardrail')
    .select('registry_id, state_code, warning');

  if (error || !data) return [];
  return data.map((g) => ({
    registryId: g.registry_id,
    stateCode: g.state_code,
    warning: g.warning ?? '',
  }));
});

/** Label + badge colors for a standing, shared by both modes. */
export function standingBadge(standing: string): [string, string, string] {
  return statusMeta(standing);
}
