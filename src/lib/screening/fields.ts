/**
 * The screening intake's extracted-field contract — handoff §5.6, §6.
 *
 * Everything an automated path produces is a DRAFT: it carries a `source` and a
 * `confidence`, and `confirmed` is always false at creation. §6 invariant 2 then
 * blocks the screening from reaching `analyzed` while any field is unconfirmed.
 * Nothing in this module can mint a confirmed value — that is deliberate.
 */
import { z } from 'zod';

/** The fields the intake asks an automated reader to draft (§5.6). */
export const EXTRACTION_FIELDS = [
  'Project name',
  'City',
  'State',
  'Reviewing agency',
  'Required TSS removal',
  'Water quality flow (cfs)',
  'Available hydraulic head',
  'Basis of design / named system',
  'Trash / floatables requirement',
  'Estimated value',
] as const;

export const ConfidenceSchema = z.enum(['High', 'Medium', 'Low']);
export type Confidence = z.infer<typeof ConfidenceSchema>;

export const ExtractedFieldSchema = z.object({
  field: z.string(),
  value: z.string(),
  confidence: ConfidenceSchema,
});

/**
 * A drafted intake value. `source` is attached by the route once it knows which
 * path produced the draft, so every staged value names where it came from.
 */
export type ExtractedField = z.infer<typeof ExtractedFieldSchema> & { source?: string };

export const ExtractionSchema = z.object({
  fields: z.array(ExtractedFieldSchema),
});

/** What the intake UI receives. `confirmed` is never set here. */
export type ExtractionResult = {
  fields: ExtractedField[];
  /** Named source of the draft — a filename, a hostname, or a CC record id. */
  source: string;
  /** Whether a model actually read the document, or this is the demo dataset. */
  aiUsed: boolean;
  /** Present when the AI path was unavailable, so the UI can say so honestly. */
  note?: string;
};

export const CONFIDENCE_BADGE: Record<Confidence, [string, string]> = {
  High: ['#E7F3ED', '#0F7B4F'],
  Medium: ['#FDF1DF', '#B45309'],
  Low: ['#FBE9E9', '#B91C1C'],
};

/**
 * The design's worked example, used when no model is configured or no
 * machine-readable text was found. Labelled as demo output so the trust story
 * stays intact: the UI must never imply a document was read when it wasn't.
 */
export const DEMO_DOCUMENT_FIELDS: ExtractedField[] = [
  { field: 'Project name', value: 'SH 121 Frontage Road Drainage', confidence: 'High' },
  { field: 'Required TSS removal', value: '80% net annual', confidence: 'High' },
  { field: 'Water quality flow (cfs)', value: '4.1 cfs', confidence: 'High' },
  { field: 'Available hydraulic head', value: '1.45 ft', confidence: 'Medium' },
  { field: 'Basis of design / named system', value: 'Competitor HDS, 5 ft', confidence: 'Medium' },
  { field: 'Trash / floatables requirement', value: 'Required at outfall', confidence: 'Low' },
];

/** The demo dataset for a pasted agency / letting page. */
export const DEMO_URL_FIELDS: ExtractedField[] = [
  { field: 'Project name', value: 'SH 121 Frontage Road Drainage', confidence: 'High' },
  { field: 'City', value: 'Frisco', confidence: 'High' },
  { field: 'State', value: 'Texas', confidence: 'High' },
  { field: 'Reviewing agency', value: 'TxDOT district', confidence: 'Medium' },
  { field: 'Required TSS removal', value: '80% net annual', confidence: 'Medium' },
  { field: 'Water quality flow (cfs)', value: '4.1 cfs', confidence: 'Medium' },
  { field: 'Basis of design / named system', value: 'Competitor HDS named', confidence: 'Low' },
  { field: 'Estimated value', value: '$1,240,000', confidence: 'Medium' },
];

/** Maps an extracted field label onto the intake form's key (§5.6 steps 1–3). */
export function formKeyFor(fieldLabel: string): string | null {
  const f = fieldLabel.toLowerCase();
  if (f.includes('project name')) return 'pname';
  if (f.includes('city')) return 'city';
  if (f.includes('state')) return 'state';
  if (f.includes('agency')) return 'agency';
  if (f.includes('tss')) return 'tss';
  if (f.includes('flow')) return 'flow';
  if (f.includes('head')) return 'head';
  if (f.includes('basis')) return 'basis';
  if (f.includes('trash')) return 'trash';
  if (f.includes('value')) return 'value';
  return null;
}
