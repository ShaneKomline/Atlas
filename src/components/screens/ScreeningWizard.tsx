'use client';

/**
 * Project screening — handoff §5.6. "Can we play, with what, at what size."
 *
 * Step 1 offers three ways in: a real drag-and-drop dropzone, a URL bar that
 * detects ConstructConnect hosts and routes to the API path, and the
 * ConstructConnect connector chip that opens the live feed.
 *
 * Step 4 is the confirmation gate, and it is the point of the screen: every
 * extracted value is a row with its source and confidence, and **analysis stays
 * disabled until every row is confirmed** (§1, §5.6, §6 invariant 2). The gate is
 * enforced here and again on the analyze action — a disabled button is a
 * courtesy, not a control.
 */
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useRef, useState } from 'react';
import { CC_FEED, WIZARD_GROUPS, WIZARD_STEPS } from '@/data';
import type { Field, FieldGroup } from '@/data/types';
import {
  CONFIDENCE_BADGE, formKeyFor, type ExtractedField, type ExtractionResult,
} from '@/lib/screening/fields';
import { can, roleById } from '@/lib/roles';
import { ROUTES } from '@/lib/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

const DEFAULT_FORM: Record<string, string> = {
  pname: 'SH 121 Frontage Road Drainage', pnum: 'P-2416', city: 'Frisco', state: 'Texas',
  agency: 'TxDOT district', stage: 'Design / specification', tss: '80% net annual',
  flow: '4.1 cfs', head: '1.45 ft', basis: 'Competitor named (basis of design)',
  trash: 'Capture required at outfall', value: '$1,240,000',
};

const ACCEPT = '.pdf,.txt,.md,.csv';
const TEXTUAL = /\.(txt|md|csv)$/i;

export function ScreeningWizard({ initialStep }: { initialStep: number }) {
  const router = useRouter();
  const { role, say, openModal, closeModal } = useUi();

  const [step, setStep] = useState(Math.min(Math.max(initialStep, 1), 4));
  const [form, setForm] = useState(DEFAULT_FORM);
  const [extracted, setExtracted] = useState<ExtractedField[]>([]);
  const [confirmed, setConfirmed] = useState<Record<number, boolean>>({});
  const [source, setSource] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [files, setFiles] = useState<string[]>([]);
  const [busy, setBusy] = useState('');
  const [dragging, setDragging] = useState(false);
  const [urlError, setUrlError] = useState('');

  const fileInput = useRef<HTMLInputElement>(null);
  const urlInput = useRef<HTMLInputElement>(null);

  const mayConfirm = can(role, 'confirmScreening');
  const allConfirmed = extracted.length > 0 && extracted.every((_, i) => confirmed[i]);

  /** Applies a draft: fills the form, stages the rows unconfirmed, jumps to the gate. */
  const applyExtraction = useCallback((result: ExtractionResult, sourceNames: string[]) => {
    setForm((prev) => {
      const next = { ...prev };
      for (const { field, value } of result.fields) {
        if (!value || value === 'Not stated') continue;
        const key = formKeyFor(field);
        if (key) next[key] = value;
      }
      return next;
    });
    setExtracted(result.fields);
    setConfirmed({});            // every draft starts unconfirmed, always
    setSource(result.source);
    setNote(result.note ?? null);
    setFiles(sourceNames);
    setBusy('');
    setStep(4);
    say(
      `${result.aiUsed ? 'AI drafted' : 'Staged'} ${result.fields.length} values from ` +
      `${result.source} — confirm each before analysis.`,
    );
  }, [say]);

  const runExtraction = useCallback(async (
    kind: 'upload' | 'url' | 'constructconnect',
    sourceName: string,
    text: string | undefined,
    sourceNames: string[],
  ) => {
    try {
      const response = await fetch('/api/screening/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, sourceName, text }),
      });
      if (!response.ok) throw new Error(String(response.status));
      applyExtraction((await response.json()) as ExtractionResult, sourceNames);
    } catch {
      setBusy('');
      say('The document reader could not be reached — enter the intake manually.');
    }
  }, [applyExtraction, say]);

  const handleFiles = useCallback((picked: File[]) => {
    if (picked.length === 0) return;
    const names = picked.map((f) => f.name);
    const first = picked[0];
    if (!first) return;

    setFiles(names);
    setBusy(`Reading ${names.length} document${names.length > 1 ? 's' : ''} with AI…`);

    // Only text-shaped files can be read in the browser; a PDF needs server-side
    // parsing or OCR, and the route says so rather than inventing values.
    if (TEXTUAL.test(first.name)) {
      const reader = new FileReader();
      reader.onload = () => {
        void runExtraction('upload', first.name, String(reader.result ?? '').slice(0, 60_000), names);
      };
      reader.onerror = () => void runExtraction('upload', first.name, undefined, names);
      reader.readAsText(first);
    } else {
      void runExtraction('upload', first.name, undefined, names);
    }
  }, [runExtraction]);

  const handleUrl = useCallback((raw: string) => {
    const value = raw.trim();
    setUrlError('');
    if (!value) {
      setUrlError('Paste a project link first — ConstructConnect, Dodge or an agency letting page.');
      return;
    }
    let host: string;
    try {
      host = new URL(value.includes('://') ? value : `https://${value}`).hostname.replace(/^www\./, '');
    } catch {
      setUrlError('That doesn’t look like a URL — check the link and try again.');
      return;
    }
    const isCc = host.includes('constructconnect');
    setBusy(isCc ? 'ConstructConnect API — pulling project record…' : `AI reading ${host}…`);
    void runExtraction(
      isCc ? 'constructconnect' : 'url',
      isCc ? (CC_FEED[0]?.id ?? host) : host,
      undefined,
      [host],
    );
  }, [runExtraction]);

  const browseFeed = () => {
    openModal({
      title: 'ConstructConnect — Live Opportunity Feed',
      sub: 'Project Intelligence API · the same connector the Power BI report reads, alongside Salesforce · read-only mirror (demo data)',
      width: '800px',
      blocks: [
        {
          p: 'Import a project to pre-fill the intake. Imported values stage as AI drafts with ConstructConnect as the named source — a person still confirms every value before analysis.',
        },
        {
          h: 'Matched to Salesforce',
          p: 'When an imported project matches an open Salesforce opportunity by name or number, Atlas links the two records and writes the screening conclusion back to the opportunity as a note — the same SF + CC pairing the Power BI report uses.',
        },
      ],
      actions: [{ label: 'Close', onClick: { handler: 'noop' } }],
    });
  };

  const importCc = (id: string) => {
    closeModal();
    setBusy(`ConstructConnect API — pulling ${id}…`);
    void runExtraction('constructconnect', id, undefined, ['constructconnect.com']);
  };

  const groups = (WIZARD_GROUPS[String(step)] ?? []) as FieldGroup[];

  const validMessage = useMemo(() => {
    if (step < 4) return `Step ${step} of 4 · required fields marked * · draft autosaved`;
    if (extracted.length === 0) {
      return 'Drop a document above to let AI draft the intake — or skip and analyze the form as entered.';
    }
    const done = extracted.filter((_, i) => confirmed[i]).length;
    return allConfirmed
      ? `All ${extracted.length} extracted values confirmed. Ready to analyze.`
      : `${extracted.length - done} value(s) still need human confirmation before analysis.`;
  }, [step, extracted, confirmed, allConfirmed]);

  const analyze = () => {
    // The gate, enforced rather than merely displayed.
    if (extracted.length > 0 && !allConfirmed) {
      say('Confirm every extracted value before analysis.');
      return;
    }
    if (!mayConfirm) {
      say('Your role has view-only access to this action.');
      return;
    }
    router.push(ROUTES.result());
    say('Screening complete · preliminary recommendation generated (demo)');
  };

  return (
    <>
      <nav aria-label="Screening steps">
        <ol className="flex flex-wrap gap-[6px]">
          {WIZARD_STEPS.map((definition) => {
            const current = definition.num === step;
            return (
              <li key={definition.num} className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setStep(definition.num)}
                  aria-current={current ? 'step' : undefined}
                  className="flex w-full items-center gap-[8px] rounded-chip border-t-[3px] px-[10px] py-[8px] text-left"
                  style={{
                    borderTopColor: current ? '#0E7490' : 'transparent',
                    backgroundColor: current ? '#F4FAFB' : '#FFFFFF',
                    boxShadow: 'inset 0 0 0 1px #E2E8F0',
                  }}
                >
                  <span className="text-[15px] font-extrabold" style={{ color: definition.numFg }}>
                    {definition.num}
                  </span>
                  <span
                    className="min-w-0 flex-1 text-meta leading-[1.4]"
                    style={{ color: definition.fg, fontWeight: definition.weight }}
                  >
                    {definition.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {step === 1 ? (
        <section className="flex flex-col gap-[10px] rounded-panel border border-line-200 bg-surface px-[14px] py-[13px]">
          <h2 className="text-panel font-bold text-ink-900">Three ways in</h2>

          <div
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFiles([...event.dataTransfer.files]);
            }}
            className="rounded-chip border-2 border-dashed px-[16px] py-[20px] text-center transition-colors duration-200"
            style={{
              borderColor: dragging || busy ? '#0E7490' : '#B9CBDA',
              backgroundColor: dragging || busy ? '#F4FAFB' : '#FFFFFF',
            }}
          >
            <p className="text-panel font-bold text-ink-900">
              Drop project documents here — AI drafts the intake for you
            </p>
            <p className="mx-auto mt-[5px] max-w-[620px] text-meta leading-[1.6] text-ink-400">
              PDF, TXT, CSV or MD · spec, drainage report, approved product list, correspondence.
              Extraction is staged; a person confirms every value before analysis.
            </p>
            <div className="mt-[11px]">
              <Button onClick={() => fileInput.current?.click()}>Choose files</Button>
            </div>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept={ACCEPT}
              className="sr-only"
              onChange={(event) => handleFiles([...(event.target.files ?? [])])}
            />
            {busy ? (
              <p role="status" className="mt-[10px] text-meta font-semibold text-teal-600">
                {busy}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-start gap-[8px]">
            <span className="mt-[8px] shrink-0 text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
              Link
            </span>
            <div className="min-w-[240px] flex-1">
              <input
                ref={urlInput}
                type="url"
                placeholder="Paste a ConstructConnect or agency letting page…"
                aria-invalid={Boolean(urlError)}
                aria-describedby={urlError ? 'url-error' : undefined}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleUrl(event.currentTarget.value);
                }}
                className="w-full rounded-[5px] border border-[#DCE3EA] px-[10px] py-[7px] text-cell text-ink-900 placeholder:text-ink-400"
              />
              {urlError ? (
                <p id="url-error" className="mt-[4px] text-meta text-status-conditions">{urlError}</p>
              ) : null}
            </div>
            <Button onClick={() => handleUrl(urlInput.current?.value ?? '')}>Fetch &amp; draft</Button>
          </div>

          <div className="flex flex-wrap items-center gap-[10px] rounded-chip border border-info-bd bg-info-bg px-[11px] py-[9px]">
            <span className="flex items-center gap-[6px] text-meta font-bold text-info-fg">
              <span aria-hidden className="size-[8px] rounded-full bg-[#16A34A]" />
              ConstructConnect · connected
            </span>
            <button
              type="button"
              onClick={browseFeed}
              className="text-meta font-bold text-teal-600 hover:underline"
            >
              Browse the live opportunity feed →
            </button>
          </div>

          {/* The feed table lives inline so its rows stay real controls. */}
          <FeedTable onImport={importCc} />
        </section>
      ) : null}

      {step === 4 ? (
        <ConfirmationGate
          extracted={extracted}
          confirmed={confirmed}
          source={source}
          note={note}
          files={files}
          mayConfirm={mayConfirm}
          roleLabel={roleById(role).label}
          onToggle={(index) => setConfirmed((prev) => ({ ...prev, [index]: !prev[index] }))}
          onConfirmAll={() => {
            setConfirmed(Object.fromEntries(extracted.map((_, i) => [i, true])));
            say(`All extracted values confirmed by ${roleById(role).label} (demo)`);
          }}
        />
      ) : null}

      {groups.map((group) => (
        <section key={group.title} className="rounded-panel border border-line-200 bg-surface px-[14px] py-[13px]">
          <h2 className="text-panel font-bold text-ink-900">{group.title}</h2>
          <div className="mt-[11px] grid gap-[10px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
            {group.fields.map((field) => (
              <FieldControl
                key={field.label}
                field={field}
                value={form[fieldKey(field)] ?? ''}
                onChange={(next) => setForm((prev) => ({ ...prev, [fieldKey(field)]: next }))}
              />
            ))}
          </div>
        </section>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-[10px] rounded-panel border border-line-200 bg-surface px-[14px] py-[11px]">
        <p
          className="min-w-0 text-meta"
          style={{ color: step === 4 && extracted.length > 0 && !allConfirmed ? '#B45309' : '#64748B' }}
        >
          {validMessage}
        </p>
        <div className="flex flex-wrap gap-[8px]">
          {step > 1 ? <Button onClick={() => setStep(step - 1)}>Back</Button> : null}
          <Button onClick={() => say(`Draft saved · ${form.pnum} (demo)`)}>Save Draft</Button>
          {step < 4 ? (
            <Button kind="primary" onClick={() => setStep(step + 1)}>Continue</Button>
          ) : (
            <Button
              kind={extracted.length > 0 && !allConfirmed ? 'danger' : 'primary'}
              onClick={analyze}
              disabled={(extracted.length > 0 && !allConfirmed) || !mayConfirm}
              title={
                extracted.length > 0 && !allConfirmed
                  ? 'Every extracted value must be confirmed by a person before analysis.'
                  : !mayConfirm
                    ? 'Your role has view-only access to this action.'
                    : undefined
              }
            >
              Analyze Project
            </Button>
          )}
        </div>
      </div>
    </>
  );
}

/** The prototype keyed fields by a short name; derive it from the label. */
function fieldKey(field: Field): string {
  return field.key ?? field.label.toLowerCase().replace(/[^a-z]/g, '');
}

function FieldControl({
  field, value, onChange,
}: { field: Field; value: string; onChange: (next: string) => void }) {
  const id = `f-${fieldKey(field)}`;
  const wide = field.span === 'span 2';
  const warn = Boolean(field.hint) && field.hint !== undefined;

  return (
    <div className="min-w-0" style={wide ? { gridColumn: 'span 2' } : undefined}>
      <label htmlFor={id} className="block text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">
        {field.label}
      </label>
      {field.opts && field.opts.length > 0 ? (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] bg-surface px-[9px] py-[7px] text-cell text-ink-900"
        >
          {field.opts.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      ) : (
        <input
          id={id}
          type="text"
          value={value}
          placeholder={field.ph}
          onChange={(event) => onChange(event.target.value)}
          className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] px-[9px] py-[7px] text-cell text-ink-900 placeholder:text-ink-400"
        />
      )}
      {field.hint ? (
        <p className="mt-[4px] text-meta" style={{ color: warn ? '#B45309' : '#94A3B8' }}>
          {field.hint}
        </p>
      ) : null}
    </div>
  );
}

function FeedTable({ onImport }: { onImport: (id: string) => void }) {
  return (
    <div className="table-scroll rounded-chip border border-line-200">
      <table className="w-full border-collapse text-cell">
        <caption className="sr-only">ConstructConnect live opportunity feed</caption>
        <thead>
          <tr>
            {['Project', 'Location & agency', 'Value / stage', 'Record', ''].map((label) => (
              <th
                key={label}
                scope="col"
                className="border-b border-line-200 bg-surface-alt px-[11px] py-[6px] text-left text-thead font-bold tracking-[0.4px] whitespace-nowrap text-ink-300 uppercase"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CC_FEED.map((project) => (
            <tr key={project.id} className="hover:bg-surface-hover">
              <td className="border-b border-line-050 px-[11px] py-[7px] align-top font-semibold text-ink-900">
                {project.title}
              </td>
              <td className="border-b border-line-050 px-[11px] py-[7px] align-top text-ink-600">{project.sub}</td>
              <td className="border-b border-line-050 px-[11px] py-[7px] align-top whitespace-nowrap text-ink-600">{project.meta}</td>
              <td className="border-b border-line-050 px-[11px] py-[7px] align-top whitespace-nowrap text-ink-400">{project.id}</td>
              <td className="border-b border-line-050 px-[11px] py-[7px] align-top">
                <button
                  type="button"
                  onClick={() => onImport(project.id)}
                  className="rounded-[5px] border border-[#D8E0E8] px-[8px] py-[4px] text-meta font-bold whitespace-nowrap text-teal-600 hover:border-teal-600"
                >
                  Import
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Step 4 — the confirmation gate (§5.6). */
function ConfirmationGate({
  extracted, confirmed, source, note, files, mayConfirm, roleLabel, onToggle, onConfirmAll,
}: {
  extracted: ExtractedField[];
  confirmed: Record<number, boolean>;
  source: string | null;
  note: string | null;
  files: string[];
  mayConfirm: boolean;
  roleLabel: string;
  onToggle: (index: number) => void;
  onConfirmAll: () => void;
}) {
  return (
    <section className="rounded-panel border border-line-200 bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-[10px] border-b border-line-100 px-[14px] py-[11px]">
        <div className="min-w-0 max-w-[680px]">
          <h2 className="text-panel font-bold text-ink-900">
            Confirm extracted values — AI has no approval authority
          </h2>
          <p className="mt-[4px] text-meta leading-[1.6] text-ink-400">
            Every value below is a draft with its named source and a confidence level. Analysis is
            blocked until a person confirms each one; confirming records you, {roleLabel}, as the
            confirming user.
          </p>
        </div>
        {extracted.length > 0 && mayConfirm ? (
          <Button onClick={onConfirmAll}>Confirm all</Button>
        ) : null}
      </header>

      {note ? (
        <p className="border-b border-line-100 bg-[#FFF9EC] px-[14px] py-[8px] text-meta text-[#7A4A08]">
          {note}
        </p>
      ) : null}

      {extracted.length === 0 ? (
        <p className="px-[14px] py-[13px] text-cell text-ink-400">
          Nothing has been extracted yet. Return to step 1 to drop a document, paste a project link,
          or import from ConstructConnect — or enter the intake by hand on steps 1–3.
        </p>
      ) : (
        <div className="table-scroll">
          <table className="w-full border-collapse text-cell">
            <thead>
              <tr>
                {['Field', 'Extracted value', 'Source', 'Confidence', 'Confirmation'].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="border-b border-line-200 px-[14px] py-[7px] text-left text-thead font-bold tracking-[0.4px] whitespace-nowrap text-ink-300 uppercase"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {extracted.map((row, index) => {
                const ok = Boolean(confirmed[index]);
                const [bg, fg] = CONFIDENCE_BADGE[row.confidence];
                return (
                  <tr key={`${row.field}-${index}`}>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top font-semibold text-ink-900">{row.field}</td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top">{row.value}</td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top text-meta text-ink-400">
                      {source ?? files[0] ?? 'upload'}
                    </td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                      <Badge bg={bg} fg={fg}>{row.confidence}</Badge>
                    </td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                      <button
                        type="button"
                        onClick={() => onToggle(index)}
                        disabled={!mayConfirm}
                        aria-pressed={ok}
                        title={mayConfirm ? undefined : 'Your role cannot confirm intake values.'}
                        className="rounded-[5px] border px-[9px] py-[4px] text-meta font-bold whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45"
                        style={{
                          borderColor: ok ? '#CDE6DA' : '#0E7490',
                          backgroundColor: ok ? '#F4FAF7' : '#FFFFFF',
                          color: ok ? '#0F7B4F' : '#0E7490',
                        }}
                      >
                        {ok ? '✓ Confirmed' : 'Confirm'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
