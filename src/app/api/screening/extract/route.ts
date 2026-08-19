/**
 * Draft a project-screening intake from a document or a page — handoff §5.6, §9.
 *
 * This is the "AI drafts, humans commit" boundary (§1). The route may only
 * produce staged values carrying a source and a confidence; it cannot confirm
 * anything, and it never touches an approval record. §8 asks that the faked
 * latency of the prototype be replaced with real request states while keeping
 * the source-specific copy, "it's part of the trust story" — so the response
 * reports which path actually ran.
 *
 * With no model credentials configured the route still works: it returns the
 * design's demo dataset and says so via `aiUsed: false`, rather than pretending
 * a document was read.
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { CC_FEED } from '@/data';
import {
  DEMO_DOCUMENT_FIELDS, DEMO_URL_FIELDS, EXTRACTION_FIELDS, ExtractionSchema,
  type ExtractedField, type ExtractionResult,
} from '@/lib/screening/fields';

const RequestSchema = z.object({
  kind: z.enum(['upload', 'url', 'constructconnect']),
  /** Machine-readable document text, when the browser could extract any. */
  text: z.string().max(200_000).optional(),
  /** Filename, hostname or ConstructConnect record id. */
  sourceName: z.string().min(1).max(400),
});

const MODEL = 'claude-opus-5';

/** Extraction is a short, bounded read — low effort is the right setting. */
async function draftWithClaude(text: string, sourceName: string): Promise<ExtractedField[] | null> {
  const client = new Anthropic();

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 4096,
    output_config: { format: zodOutputFormat(ExtractionSchema), effort: 'low' },
    system:
      'You are a stormwater project intake assistant for AquaShield, a manufacturer of ' +
      'stormwater treatment devices. You extract facts from project documents so a human ' +
      'reviewer can confirm them. You have no approval authority: never infer, never round, ' +
      'and never soften a requirement. If a field is not stated in the document, return the ' +
      'value "Not stated" with confidence "Low". Report confidence honestly — "High" only ' +
      'when the document states the value explicitly.',
    messages: [
      {
        role: 'user',
        content:
          `Extract these fields for a treatment-device screening: ${EXTRACTION_FIELDS.join(', ')}.\n\n` +
          `Document ("${sourceName}"):\n\n${text}`,
      },
    ],
  });

  return response.parsed_output?.fields ?? null;
}

export async function POST(request: Request): Promise<NextResponse<ExtractionResult | { error: string }>> {
  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid extraction request.' }, { status: 400 });
  }

  const { kind, text, sourceName } = body;

  // ConstructConnect is a record pull, not a document read (§9): the feed is the
  // structured source, so there is nothing for a model to interpret.
  if (kind === 'constructconnect') {
    const project = CC_FEED.find((p) => sourceName.includes(p.id)) ?? CC_FEED[0];
    if (!project) {
      return NextResponse.json({ error: 'Unknown ConstructConnect record.' }, { status: 404 });
    }
    return NextResponse.json({
      fields: project.rows.map(([field, value, confidence]) => ({
        field,
        value,
        confidence: confidence as ExtractedField['confidence'],
      })),
      source: `ConstructConnect · ${project.id}`,
      aiUsed: false,
    });
  }

  const demoFields = kind === 'url' ? DEMO_URL_FIELDS : DEMO_DOCUMENT_FIELDS;

  // No text to read — say so rather than implying a document was parsed.
  if (!text?.trim()) {
    return NextResponse.json({
      fields: demoFields,
      source: sourceName,
      aiUsed: false,
      note:
        kind === 'url'
          ? 'Page fetching is not enabled in this build — showing the demo intake for this source.'
          : 'No machine-readable text was found in this file (scanned PDFs need OCR) — showing the demo intake.',
    });
  }

  if (!hasModelCredentials()) {
    return NextResponse.json({
      fields: demoFields,
      source: sourceName,
      aiUsed: false,
      note: 'No model credentials are configured — showing the demo intake instead of reading the document.',
    });
  }

  try {
    const fields = await draftWithClaude(text, sourceName);
    if (fields?.length) {
      return NextResponse.json({ fields, source: sourceName, aiUsed: true });
    }
    return NextResponse.json({
      fields: demoFields,
      source: sourceName,
      aiUsed: false,
      note: 'The reader returned nothing usable — showing the demo intake. Confirm every value.',
    });
  } catch (error) {
    const message =
      error instanceof Anthropic.APIError
        ? `Document reader unavailable (${error.status}).`
        : 'Document reader unavailable.';
    return NextResponse.json({
      fields: demoFields,
      source: sourceName,
      aiUsed: false,
      note: `${message} Showing the demo intake — confirm every value.`,
    });
  }
}

/**
 * Mirrors the SDK's own credential resolution order closely enough to decide
 * whether to attempt a call at all.
 */
function hasModelCredentials(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}
