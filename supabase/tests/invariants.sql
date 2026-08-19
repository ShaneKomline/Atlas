-- ─────────────────────────────────────────────────────────────────────────────
-- Does the database actually refuse what it claims to?
--
-- Every check below acts as a real signed-in user (by setting the JWT subject
-- claim and the `authenticated` role, the way Supabase does) and asserts that a
-- forbidden write raises. Run with:  npm run db:verify
-- ─────────────────────────────────────────────────────────────────────────────
\set ON_ERROR_STOP on
\timing off
\pset pager off

create or replace function test_report(label text, passed boolean, detail text default '')
returns void language plpgsql as $$
begin
  raise notice '%', (case when passed then 'PASS  ' else 'FAIL  ' end)
    || label
    || (case when detail = '' then '' else ' — ' || detail end);
  if not passed then
    raise exception 'ASSERTION FAILED: %', label;
  end if;
end $$;

-- ── Fixtures: one user per role ──────────────────────────────────────────────
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'director@komline.test'),
  ('00000000-0000-0000-0000-00000000000b', 'sales@komline.test'),
  ('00000000-0000-0000-0000-00000000000c', 'readonly@komline.test'),
  ('00000000-0000-0000-0000-00000000000d', 'admin@komline.test')
on conflict do nothing;

update profile set full_name = 'D. Director',  role = 'director'
  where id = '00000000-0000-0000-0000-00000000000a';
update profile set full_name = 'S. Seller',    role = 'sales'
  where id = '00000000-0000-0000-0000-00000000000b';
update profile set full_name = 'R. Reader',    role = 'readonly'
  where id = '00000000-0000-0000-0000-00000000000c';
update profile set full_name = 'A. Admin',     role = 'admin'
  where id = '00000000-0000-0000-0000-00000000000d';

insert into jurisdiction (id, name, kind, state_code, approval_env)
  values ('US-TX', 'Texas', 'state', 'TX', 'local') on conflict do nothing;
insert into product (id, name) values ('AS', 'Aqua-Swirl') on conflict do nothing;
insert into registry (id, short_name, agency_name, list_name, jurisdiction_id, type, official_url)
  values ('tceq', 'TCEQ', 'Texas Commission on Environmental Quality',
          'Edwards Aquifer addendum', 'US-TX', 'local', 'https://www.tceq.texas.gov/permitting/eapp')
  on conflict do nothing;

-- Helper: become a user the way Supabase does.
create or replace function become(uid text) returns void language plpgsql as $$
begin
  execute format('set local role authenticated');
  execute format('set local request.jwt.claim.sub = %L', uid);
end $$;

\echo ''
\echo '─── Invariant 1: only Regulatory/Admin may move an official status ───'

-- Sales attempts to confirm an official standing.
begin;
  select become('00000000-0000-0000-0000-00000000000b');
  do $$
  declare blocked boolean := false;
  begin
    begin
      insert into approval_record (registry_id, product_id, standing, confirmed_by)
      values ('tceq', 'AS', 'approved', 'S. Seller');
    exception when others then blocked := true;
    end;
    perform test_report('Sales cannot confirm an official standing', blocked);
  end $$;
rollback;

-- Read Only attempts the same.
begin;
  select become('00000000-0000-0000-0000-00000000000c');
  do $$
  declare blocked boolean := false;
  begin
    begin
      insert into approval_record (registry_id, product_id, standing, confirmed_by)
      values ('tceq', 'AS', 'approved', 'R. Reader');
    exception when others then blocked := true;
    end;
    perform test_report('Read Only cannot confirm an official standing', blocked);
  end $$;
rollback;

-- The Director confirming as somebody else.
begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare blocked boolean := false;
  begin
    begin
      insert into approval_record (registry_id, product_id, standing, confirmed_by)
      values ('tceq', 'AS', 'approved', 'Somebody Else');
    exception when others then blocked := true;
    end;
    perform test_report('Nobody can confirm a standing in another person''s name', blocked);
  end $$;
rollback;

-- The Director confirming properly: allowed, and stamped.
begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare rec approval_record;
  begin
    insert into approval_record (registry_id, product_id, standing, confirmed_by)
    values ('tceq', 'AS', 'approved', 'D. Director')
    returning * into rec;
    perform test_report('Director can confirm an official standing',
      rec.confirmed_at is not null, 'confirmed_at stamped by the database');
  end $$;
rollback;

-- Staging without confirmation is fine — it is simply not official.
begin;
  select become('00000000-0000-0000-0000-00000000000d');
  do $$
  declare rec approval_record;
  begin
    insert into approval_record (registry_id, product_id, standing, notes)
    values ('tceq', 'AS', 'pending', 'staged, unverified')
    returning * into rec;
    perform test_report('An unconfirmed record may be staged but is not official',
      rec.confirmed_by is null and rec.confirmed_at is null);
  end $$;
rollback;

\echo ''
\echo '─── Invariant 2: analysis blocked until every value is confirmed ───'

begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare sid uuid; blocked boolean := false; pending integer;
  begin
    insert into project_screening (project_name, created_by, created_by_name, intake_source)
    values ('SH 121 Frontage Road Drainage', auth.uid(), 'D. Director', 'constructconnect')
    returning id into sid;

    insert into screening_field (screening_id, field_name, value, source, confidence, confirmed)
    values (sid, 'Required TSS removal', '80% net annual', 'CC-2214807', 'medium', true);

    select count(*) into pending from screening_field
      where screening_id = sid and confirmed = false;
    perform test_report('An AI-supplied field cannot arrive pre-confirmed', pending = 1,
      'insert asked for confirmed=true; the trigger forced it to false');

    begin
      update project_screening set status = 'analyzed' where id = sid;
    exception when others then blocked := true;
    end;
    perform test_report('Analysis is refused while a value is unconfirmed', blocked);

    update screening_field set confirmed = true where screening_id = sid;
    update project_screening set status = 'analyzed' where id = sid;
    perform test_report('Analysis proceeds once every value is confirmed', true);

    perform test_report('Confirming stamps the confirming user',
      (select confirmed_by from screening_field where screening_id = sid limit 1) = 'D. Director');
  end $$;
rollback;

begin;
  select become('00000000-0000-0000-0000-00000000000c');
  do $$
  declare blocked boolean := false;
  begin
    begin
      insert into project_screening (project_name, created_by, created_by_name)
      values ('Should not exist', auth.uid(), 'R. Reader');
    exception when others then blocked := true;
    end;
    perform test_report('Read Only cannot open a screening', blocked);
  end $$;
rollback;

\echo ''
\echo '─── Invariant 3: disputed records cannot lose the guardrail ───'

begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare rec approval_record; warned text;
  begin
    insert into approval_record (registry_id, product_id, standing, do_not_represent)
    values ('tceq', 'AS', 'disputed', false)      -- caller tries to clear the flag
    returning * into rec;
    perform test_report('A disputed record is forced do_not_represent', rec.do_not_represent);

    select warning into warned from representation_guardrail
      where approval_record_id = rec.id;
    perform test_report('The Sales guardrail view explains why', warned is not null, warned);
  end $$;
rollback;

\echo ''
\echo '─── Invariant 4: audit is written automatically and is append-only ───'

begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare rec approval_record; ev audit_event; blocked boolean := false;
  begin
    insert into approval_record (registry_id, product_id, standing, confirmed_by)
    values ('tceq', 'AS', 'approved', 'D. Director') returning * into rec;

    select * into ev from audit_event
      where entity_type = 'approval_record' and entity_id = rec.id::text
      order by id desc limit 1;
    perform test_report('A status write produces an audit event', ev.id is not null);
    perform test_report('The audit event names the actor', ev.actor = 'D. Director', ev.actor);

    update approval_record set standing = 'conditions', confirmed_by = 'D. Director'
      where id = rec.id;
    select * into ev from audit_event
      where entity_type = 'approval_record' and entity_id = rec.id::text
      order by id desc limit 1;
    perform test_report('The audit event carries before and after',
      ev.before ->> 'standing' = 'approved' and ev.after ->> 'standing' = 'conditions',
      (ev.before ->> 'standing') || ' → ' || (ev.after ->> 'standing'));

    begin
      update audit_event set actor = 'tampered' where id = ev.id;
      -- An UPDATE with no matching policy affects zero rows rather than raising.
      blocked := not exists (select 1 from audit_event where id = ev.id and actor = 'tampered');
    exception when others then blocked := true;
    end;
    perform test_report('An audit event cannot be rewritten', blocked);

    begin
      delete from audit_event where id = ev.id;
      blocked := exists (select 1 from audit_event where id = ev.id);
    exception when others then blocked := true;
    end;
    perform test_report('An audit event cannot be deleted', blocked);
  end $$;
rollback;

\echo ''
\echo '─── Watcher and meeting paths stage only ───'

begin;
  select become('00000000-0000-0000-0000-00000000000b');
  do $$
  declare d watch_diff; blocked boolean := false;
  begin
    insert into watch_diff (registry_id, summary, state)
    values ('tceq', 'List changed', 'applied')     -- caller tries to auto-apply
    returning * into d;
    perform test_report('A watcher diff cannot be inserted as applied', d.state = 'staged',
      'forced to ' || d.state);

    begin
      update watch_diff set state = 'applied' where id = d.id;
      blocked := not exists (select 1 from watch_diff where id = d.id and state = 'applied');
    exception when others then blocked := true;
    end;
    perform test_report('Sales cannot apply a staged diff', blocked);
  end $$;
rollback;

begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare d watch_diff; blocked boolean := false;
  begin
    insert into watch_diff (registry_id, summary) values ('tceq', 'List changed')
      returning * into d;
    begin
      update watch_diff set state = 'dismissed' where id = d.id;   -- no reason given
    exception when others then blocked := true;
    end;
    perform test_report('Dismissing a diff requires a written reason', blocked);

    update watch_diff set state = 'dismissed', review_reason = 'Duplicate of last pass'
      where id = d.id;
    perform test_report('A diff dismissed with a reason records the reviewer',
      (select reviewed_by from watch_diff where id = d.id) = 'D. Director');
  end $$;
rollback;

\echo ''
\echo '─── Invariant 5: expiring records generate Tier-1 work ───'

begin;
  select become('00000000-0000-0000-0000-00000000000d');
  do $$
  declare made integer; again integer; opp opportunity;
  begin
    insert into approval_record (registry_id, product_id, standing, expires_at)
    values ('tceq', 'AS', 'approved', current_date + 90);
    insert into approval_record (registry_id, product_id, standing, expires_at)
    values ('tceq', 'AS', 'approved', current_date + 400);   -- beyond the horizon

    select generate_expiry_opportunities() into made;
    perform test_report('Only the record inside the 180-day horizon generates work', made = 1,
      made || ' opportunity created');

    select * into opp from opportunity where auto_generated order by created_at desc limit 1;
    perform test_report('The generated opportunity is Tier 1', opp.tier = 1);

    select generate_expiry_opportunities() into again;
    perform test_report('The sweep is idempotent', again = 0, 're-run created ' || again);
  end $$;
rollback;

\echo ''
\echo '─── A milestone date becomes a commitment only when a person makes it ───'

begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare wid text := 'test-ws'; mid uuid; blocked boolean := false; basis date_basis;
  begin
    insert into rd_workstream (id, name, status) values (wid, 'Test workstream', 'early_stage');
    insert into rd_milestone (workstream_id, label, target_date, date_basis)
      values (wid, 'Design sprint', '2026-09-10', 'estimate') returning id into mid;

    -- A date with no date at all cannot be committed.
    begin
      update rd_milestone set date_basis = 'committed', target_date = null, committed_by = 'D. Director'
        where id = mid;
    exception when others then blocked := true;
    end;
    perform test_report('A milestone cannot be committed without a date', blocked);

    -- Committing in someone else's name is refused.
    blocked := false;
    begin
      update rd_milestone set date_basis = 'committed', committed_by = 'Someone Else' where id = mid;
    exception when others then blocked := true;
    end;
    perform test_report('A date cannot be committed in another person''s name', blocked);

    -- Properly committed by a role that holds advance_gate.
    update rd_milestone set date_basis = 'committed', committed_by = 'D. Director' where id = mid;
    perform test_report('Director can commit a milestone date',
      (select committed_at from rd_milestone where id = mid) is not null,
      'committed_at stamped by the database');

    -- Downgrading to an estimate is always allowed and clears the commitment.
    update rd_milestone set date_basis = 'estimate' where id = mid;
    select date_basis into basis from rd_milestone where id = mid;
    perform test_report('Admitting a date is soft is always allowed',
      basis = 'estimate'
      and (select committed_by from rd_milestone where id = mid) is null,
      'commitment cleared');
  end $$;
rollback;

begin;
  select become('00000000-0000-0000-0000-00000000000b');
  do $$
  declare wid text := 'test-ws2'; mid uuid; blocked boolean := false;
  begin
    set local role postgres;                      -- set up as owner
    insert into rd_workstream (id, name, status) values (wid, 'Test 2', 'early_stage');
    insert into rd_milestone (workstream_id, label, target_date, date_basis)
      values (wid, 'Sprint', '2026-09-10', 'estimate') returning id into mid;
    perform become('00000000-0000-0000-0000-00000000000b');

    begin
      update rd_milestone set date_basis = 'committed', committed_by = 'S. Seller' where id = mid;
      blocked := not exists (select 1 from rd_milestone where id = mid and date_basis = 'committed');
    exception when others then blocked := true;
    end;
    perform test_report('Sales cannot commit a milestone date', blocked);
  end $$;
rollback;

begin;
  do $$
  declare wid text := 'test-ws3'; mid uuid; blocked boolean := false;
  begin
    insert into rd_workstream (id, name, status) values (wid, 'Test 3', 'early_stage');
    -- No auth.uid() at all — an unattended job trying to commit a date.
    begin
      insert into rd_milestone (workstream_id, label, target_date, date_basis, committed_by)
        values (wid, 'Sprint', '2026-09-10', 'committed', 'automation');
    exception when others then blocked := true;
    end;
    perform test_report('An unattended job cannot commit a date', blocked);
  end $$;
rollback;

\echo ''
\echo '─── A transcript proposes; it never commits ───'

begin;
  select become('00000000-0000-0000-0000-00000000000a');
  do $$
  declare wid text := 'test-ws4'; mid uuid; mtg uuid; fid uuid; f meeting_fact; basis date_basis;
  begin
    insert into rd_workstream (id, name, status) values (wid, 'Test 4', 'early_stage');
    insert into rd_milestone (workstream_id, label, state, date_basis)
      values (wid, 'Rig setup', 'active', 'not_baselined') returning id into mid;
    insert into meeting (title, source) values ('XP huddle', 'plaud') returning id into mtg;

    insert into meeting_fact
      (meeting_id, claim, kind, affects_workstream_id, affects_milestone_id, proposed_change, state)
    values (mtg, 'Stuart said the rig will be ready Sep 2', 'status_claim', wid, mid,
            '{"target_date":"2026-09-02","state":"done"}'::jsonb, 'confirmed')
    returning id into fid;

    select * into f from meeting_fact where id = fid;
    perform test_report('A meeting fact arrives staged, whatever the caller asked for',
      f.state = 'staged', 'forced to ' || f.state);

    update meeting_fact set state = 'confirmed' where id = fid;
    perform apply_meeting_fact(fid);

    select date_basis into basis from rd_milestone where id = mid;
    perform test_report('A confirmed transcript fact can move a date only to estimate',
      basis = 'estimate', 'basis is now ' || basis);
    perform test_report('The proposed state change was applied',
      (select state from rd_milestone where id = mid) = 'done');
  end $$;
rollback;

\echo ''
\echo '─── Anonymous access ───'

begin;
  set local role anon;
  do $$
  declare visible integer;
  begin
    select count(*) into visible from registry;
    perform test_report('An unauthenticated caller sees no register rows', visible = 0);
  end $$;
rollback;

\echo ''
\echo 'All database invariant checks passed.'
