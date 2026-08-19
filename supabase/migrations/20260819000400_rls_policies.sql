-- ─────────────────────────────────────────────────────────────────────────────
-- Row Level Security.
--
-- Supabase exposes the database directly, so RLS is not defence in depth here —
-- it is the boundary. Every table gets it, and a table with no policy for an
-- operation denies that operation. audit_event deliberately has no update or
-- delete policy: that is what makes it append-only (§6 invariant 4).
--
-- Read access is broad on purpose: the register is meant to be readable by
-- everyone who signs in, including Executive and Read Only. Write access is
-- narrow and keyed on the capability model.
-- ─────────────────────────────────────────────────────────────────────────────

alter table jurisdiction          enable row level security;
alter table product               enable row level security;
alter table document              enable row level security;
alter table registry              enable row level security;
alter table approval_record       enable row level security;
alter table competitor_presence   enable row level security;
alter table watch_run             enable row level security;
alter table watch_diff            enable row level security;
alter table opportunity           enable row level security;
alter table opportunity_task      enable row level security;
alter table rd_program            enable row level security;
alter table rd_program_market     enable row level security;
alter table rd_gate_event         enable row level security;
alter table project_screening     enable row level security;
alter table screening_field       enable row level security;
alter table screening_conclusion  enable row level security;
alter table meeting               enable row level security;
alter table meeting_fact          enable row level security;
alter table audit_event           enable row level security;

-- ── Reference data: everyone signed in reads; only an administrator writes ───

do $$
declare t text;
begin
  foreach t in array array['jurisdiction','product','document','registry',
                           'competitor_presence','rd_program','rd_program_market',
                           'meeting','watch_run']
  loop
    execute format(
      'create policy %1$s_select on %1$s for select to authenticated using (true)', t);
    execute format(
      'create policy %1$s_admin on %1$s for all to authenticated
         using (has_capability(''administer'')) with check (has_capability(''administer''))', t);
  end loop;
end $$;

-- ── approval_record — the narrowest gate ─────────────────────────────────────

create policy approval_record_select on approval_record
  for select to authenticated using (true);

/**
 * Inserting or updating requires 'write_standing'. The trigger from the previous
 * migration is what checks that `confirmed_by` is the caller's own name; the
 * policy decides who may attempt the write at all.
 */
create policy approval_record_write on approval_record
  for insert to authenticated
  with check (has_capability('write_standing'));

create policy approval_record_update on approval_record
  for update to authenticated
  using (has_capability('write_standing'))
  with check (has_capability('write_standing'));

-- No delete policy: official records are superseded, never deleted (§6).

-- ── Watcher diffs — anyone signed in reads, only committers review ───────────

create policy watch_diff_select on watch_diff
  for select to authenticated using (true);

/**
 * Diffs are normally inserted by the watcher job under the service role, which
 * bypasses RLS. A signed-in user may also file one ("Flag a change"), and the
 * staging trigger forces state='staged' either way.
 */
create policy watch_diff_insert on watch_diff
  for insert to authenticated with check (true);

create policy watch_diff_review on watch_diff
  for update to authenticated
  using (has_capability('commit'))
  with check (has_capability('commit'));

-- ── Opportunity backlog ──────────────────────────────────────────────────────

create policy opportunity_select on opportunity
  for select to authenticated using (true);

create policy opportunity_write on opportunity
  for all to authenticated
  using (has_capability('commit'))
  with check (has_capability('commit'));

create policy opportunity_task_select on opportunity_task
  for select to authenticated using (true);

create policy opportunity_task_write on opportunity_task
  for all to authenticated
  using (has_capability('commit'))
  with check (has_capability('commit'));

-- ── R&D gate decisions ───────────────────────────────────────────────────────

create policy rd_gate_event_select on rd_gate_event
  for select to authenticated using (true);

create policy rd_gate_event_write on rd_gate_event
  for insert to authenticated
  with check (has_capability('advance_gate'));

-- ── Project screening — the author's own work, plus reviewers ────────────────

/**
 * A screening is visible to everyone signed in: reviewers have to be able to
 * find the queue (§5.9). Writes are the author's, or anyone who can confirm.
 */
create policy project_screening_select on project_screening
  for select to authenticated using (true);

create policy project_screening_insert on project_screening
  for insert to authenticated
  with check (has_capability('confirm_screening') and created_by = auth.uid());

create policy project_screening_update on project_screening
  for update to authenticated
  using (created_by = auth.uid() or has_capability('commit'))
  with check (created_by = auth.uid() or has_capability('commit'));

create policy screening_field_select on screening_field
  for select to authenticated using (true);

create policy screening_field_insert on screening_field
  for insert to authenticated
  with check (
    exists (
      select 1 from project_screening s
       where s.id = screening_field.screening_id
         and (s.created_by = auth.uid() or has_capability('commit'))
    )
  );

create policy screening_field_confirm on screening_field
  for update to authenticated
  using (has_capability('confirm_screening'))
  with check (has_capability('confirm_screening'));

create policy screening_conclusion_select on screening_conclusion
  for select to authenticated using (true);

create policy screening_conclusion_write on screening_conclusion
  for all to authenticated
  using (has_capability('confirm_screening'))
  with check (has_capability('confirm_screening'));

-- ── Meeting facts — staged reads for all, confirmation for committers ────────

create policy meeting_fact_select on meeting_fact
  for select to authenticated using (true);

create policy meeting_fact_insert on meeting_fact
  for insert to authenticated with check (true);

create policy meeting_fact_confirm on meeting_fact
  for update to authenticated
  using (has_capability('commit'))
  with check (has_capability('commit'));

-- ── audit_event — append-only ────────────────────────────────────────────────

create policy audit_event_select on audit_event
  for select to authenticated using (true);

create policy audit_event_insert on audit_event
  for insert to authenticated with check (true);

-- Deliberately no update or delete policy. With RLS enabled and no policy for an
-- operation, that operation is denied for every non-superuser role — which is
-- exactly what "append-only" has to mean to be worth anything.

-- The triggers that write audit rows are SECURITY DEFINER, so they insert
-- regardless of the caller's own rights.
