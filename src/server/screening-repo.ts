import 'server-only';

import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import type { Confidence, ExtractedField } from '@/lib/screening/fields';

/**
 * Project screenings — the flow that has to accumulate.
 *
 * A screening is the unit of work that "builds off everything": its intake
 * values are staged, confirmed by a named person, and then frozen into
 * conclusions and a memo. Every one of those steps is a row, so the Project
 * Decisions queue grows and the audit trail behind each decision survives.
 */

export type ScreeningStatus = 'draft' | 'confirmed' | 'analyzed' | 'memo_issued';

export type ScreeningField = ExtractedField & {
  id: string;
  source: string;
  confirmed: boolean;
  confirmedBy: string | null;
};

export type Screening = {
  id: string;
  projectName: string;
  projectNumber: string | null;
  city: string | null;
  stateCode: string | null;
  reviewingAgency: string | null;
  estimatedValueUsd: number | null;
  intakeSource: string | null;
  externalId: string | null;
  status: ScreeningStatus;
  createdByName: string | null;
  createdAt: string;
  fields: ScreeningField[];
};

const STATUS_LABEL: Record<ScreeningStatus, string> = {
  draft: 'Intake drafted',
  confirmed: 'Values confirmed',
  analyzed: 'Analyzed — awaiting review',
  memo_issued: 'Memo issued',
};

export function screeningStatusLabel(status: ScreeningStatus): string {
  return STATUS_LABEL[status] ?? status;
}

/** The Project Decisions queue (§5.9). Empty in demo mode — nothing is stored. */
export const listScreenings = cache(async (): Promise<Screening[]> => {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('project_screening')
    .select(`
      id, project_name, project_number, city, state_code, reviewing_agency,
      estimated_value_usd, intake_source, external_id, status, created_by_name, created_at,
      screening_field ( id, field_name, value, source, confidence, confirmed, confirmed_by, sort_order )
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !data) {
    throw new Error(`Could not read project screenings: ${error?.message ?? 'no data'}`);
  }

  return data.map(mapScreening);
});

export const getScreening = cache(async (id: string): Promise<Screening | null> => {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('project_screening')
    .select(`
      id, project_name, project_number, city, state_code, reviewing_agency,
      estimated_value_usd, intake_source, external_id, status, created_by_name, created_at,
      screening_field ( id, field_name, value, source, confidence, confirmed, confirmed_by, sort_order )
    `)
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(`Could not read screening ${id}: ${error.message}`);
  return data ? mapScreening(data) : null;
});

/* eslint-disable @typescript-eslint/no-explicit-any -- shape comes from the query above */
function mapScreening(row: any): Screening {
  const fields: ScreeningField[] = (row.screening_field ?? [])
    .slice()
    .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((f: any) => ({
      id: f.id,
      field: f.field_name,
      value: f.value ?? '',
      confidence: capitalize(f.confidence) as Confidence,
      source: f.source,
      confirmed: Boolean(f.confirmed),
      confirmedBy: f.confirmed_by ?? null,
    }));

  return {
    id: row.id,
    projectName: row.project_name ?? 'Untitled project',
    projectNumber: row.project_number ?? null,
    city: row.city ?? null,
    stateCode: row.state_code ?? null,
    reviewingAgency: row.reviewing_agency ?? null,
    estimatedValueUsd: row.estimated_value_usd ? Number(row.estimated_value_usd) : null,
    intakeSource: row.intake_source ?? null,
    externalId: row.external_id ?? null,
    status: row.status as ScreeningStatus,
    createdByName: row.created_by_name ?? null,
    createdAt: row.created_at,
    fields,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** The database stores confidence lowercase; the UI shows it capitalised. */
function capitalize(value: string | null): string {
  if (!value) return 'Low';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** How many intake values still need a person — the gate, for display (§6). */
export function pendingConfirmations(screening: Screening): number {
  return screening.fields.filter((f) => !f.confirmed).length;
}
