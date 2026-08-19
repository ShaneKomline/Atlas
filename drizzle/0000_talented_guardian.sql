CREATE TYPE "public"."approval_env" AS ENUM('verif', 'list', 'dotqpl', 'local', 'recip', 'none');--> statement-breakpoint
CREATE TYPE "public"."confidence" AS ENUM('high', 'medium', 'low');--> statement-breakpoint
CREATE TYPE "public"."registry_type" AS ENUM('verif', 'trash', 'list', 'dotqpl', 'local');--> statement-breakpoint
CREATE TYPE "public"."standing" AS ENUM('approved', 'conditions', 'denied', 'expired', 'disputed', 'pending', 'research', 'reciprocity', 'pathway');--> statement-breakpoint
CREATE TABLE "approval_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registry_id" text,
	"product_id" text,
	"standing" "standing" NOT NULL,
	"status_text" text,
	"letter_date" date,
	"listed_date" date,
	"effective_date" date,
	"expires_at" date,
	"conditions" text,
	"notes" text,
	"do_not_represent" boolean DEFAULT false,
	"confirmed_by" text,
	"confirmed_at" timestamp with time zone,
	"source_document_id" uuid,
	"version" integer DEFAULT 1
);
--> statement-breakpoint
CREATE TABLE "audit_event" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"entity_type" text,
	"entity_id" text,
	"action" text,
	"before" jsonb,
	"after" jsonb,
	"actor" text NOT NULL,
	"source" text,
	"occurred_at" timestamp with time zone DEFAULT now(),
	"reason" text
);
--> statement-breakpoint
CREATE TABLE "competitor_presence" (
	"registry_id" text,
	"manufacturer" text,
	"presence" text,
	"note" text,
	"checked_at" timestamp with time zone,
	CONSTRAINT "competitor_presence_registry_id_manufacturer_pk" PRIMARY KEY("registry_id","manufacturer")
);
--> statement-breakpoint
CREATE TABLE "document" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text NOT NULL,
	"kind" text,
	"issuing_body" text,
	"doc_date" date,
	"storage_url" text,
	"source_url" text,
	"jurisdiction_id" text,
	"registry_id" text,
	"product_id" text
);
--> statement-breakpoint
CREATE TABLE "jurisdiction" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"state_code" char(2),
	"parent_id" text,
	"approval_env" "approval_env" DEFAULT 'none' NOT NULL,
	"posture_note" text
);
--> statement-breakpoint
CREATE TABLE "meeting" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" text,
	"occurred_at" timestamp with time zone,
	"participants" text[],
	"recording_url" text,
	"transcript_url" text,
	"summary" text
);
--> statement-breakpoint
CREATE TABLE "meeting_fact" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"meeting_id" uuid,
	"claim" text,
	"kind" text,
	"affects_record_id" uuid,
	"state" text DEFAULT 'staged',
	"confirmed_by" text,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "opportunity" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subtitle" text,
	"tier" integer,
	"registry_id" text,
	"product_id" text,
	"standing" "standing",
	"annual_value_usd" numeric,
	"next_action" text,
	"due_date" date,
	"owner" text,
	"why" text,
	"status" text
);
--> statement-breakpoint
CREATE TABLE "opportunity_task" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"opportunity_id" text,
	"label" text,
	"detail" text,
	"priority" text,
	"done" boolean DEFAULT false,
	"owner" text,
	"due_date" date
);
--> statement-breakpoint
CREATE TABLE "product" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"family" text,
	"superseded_by" text,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "project_screening" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_name" text,
	"city" text,
	"state_code" char(2),
	"reviewing_agency" text,
	"jurisdiction_id" text,
	"required_tss" text,
	"wq_flow_cfs" numeric,
	"basis_of_design" text,
	"estimated_value_usd" numeric,
	"intake_source" text,
	"source_ref" text,
	"external_id" text,
	"salesforce_opportunity_id" text,
	"status" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "rd_gate_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"program_id" text,
	"gate" text,
	"decided_at" timestamp with time zone,
	"decision" text,
	"decided_by" text,
	"note" text
);
--> statement-breakpoint
CREATE TABLE "rd_program" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text,
	"product_id" text,
	"track" text,
	"stage" text,
	"gate_status" text,
	"pain" text,
	"outcome" text,
	"deliverable" text,
	"risk" text,
	"annual_value_usd" numeric,
	"target_complete" date,
	"owner" text
);
--> statement-breakpoint
CREATE TABLE "rd_program_market" (
	"program_id" text,
	"registry_id" text,
	"annual_value_usd" numeric,
	CONSTRAINT "rd_program_market_program_id_registry_id_pk" PRIMARY KEY("program_id","registry_id")
);
--> statement-breakpoint
CREATE TABLE "registry" (
	"id" text PRIMARY KEY NOT NULL,
	"short_name" text NOT NULL,
	"agency_name" text NOT NULL,
	"list_name" text NOT NULL,
	"jurisdiction_id" text,
	"type" "registry_type" NOT NULL,
	"official_url" text NOT NULL,
	"url_label" text,
	"governs" text,
	"watch_enabled" boolean DEFAULT true,
	"watch_selector" text,
	"last_checked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "screening_conclusion" (
	"screening_id" uuid,
	"kind" text,
	"verdict" text,
	"rationale" text,
	"cited_record_ids" uuid[],
	CONSTRAINT "screening_conclusion_screening_id_kind_pk" PRIMARY KEY("screening_id","kind")
);
--> statement-breakpoint
CREATE TABLE "screening_field" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"screening_id" uuid,
	"field_name" text,
	"value" text,
	"source" text,
	"confidence" "confidence",
	"confirmed" boolean DEFAULT false,
	"confirmed_by" text,
	"confirmed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "watch_diff" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registry_id" text,
	"detected_at" timestamp with time zone,
	"severity" text,
	"summary" text NOT NULL,
	"raw_before" text,
	"raw_after" text,
	"affects_product_id" text,
	"affects_manufacturer" text,
	"state" text DEFAULT 'staged',
	"reviewed_by" text,
	"reviewed_at" timestamp with time zone,
	"review_reason" text
);
--> statement-breakpoint
CREATE TABLE "watch_run" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registry_id" text,
	"ran_at" timestamp with time zone,
	"http_status" integer,
	"content_hash" text,
	"ok" boolean,
	"error" text
);
--> statement-breakpoint
ALTER TABLE "approval_record" ADD CONSTRAINT "approval_record_registry_id_registry_id_fk" FOREIGN KEY ("registry_id") REFERENCES "public"."registry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_record" ADD CONSTRAINT "approval_record_product_id_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."product"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_record" ADD CONSTRAINT "approval_record_source_document_id_document_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "public"."document"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "competitor_presence" ADD CONSTRAINT "competitor_presence_registry_id_registry_id_fk" FOREIGN KEY ("registry_id") REFERENCES "public"."registry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_fact" ADD CONSTRAINT "meeting_fact_meeting_id_meeting_id_fk" FOREIGN KEY ("meeting_id") REFERENCES "public"."meeting"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opportunity_task" ADD CONSTRAINT "opportunity_task_opportunity_id_opportunity_id_fk" FOREIGN KEY ("opportunity_id") REFERENCES "public"."opportunity"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rd_program_market" ADD CONSTRAINT "rd_program_market_program_id_rd_program_id_fk" FOREIGN KEY ("program_id") REFERENCES "public"."rd_program"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rd_program_market" ADD CONSTRAINT "rd_program_market_registry_id_registry_id_fk" FOREIGN KEY ("registry_id") REFERENCES "public"."registry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registry" ADD CONSTRAINT "registry_jurisdiction_id_jurisdiction_id_fk" FOREIGN KEY ("jurisdiction_id") REFERENCES "public"."jurisdiction"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "screening_conclusion" ADD CONSTRAINT "screening_conclusion_screening_id_project_screening_id_fk" FOREIGN KEY ("screening_id") REFERENCES "public"."project_screening"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "screening_field" ADD CONSTRAINT "screening_field_screening_id_project_screening_id_fk" FOREIGN KEY ("screening_id") REFERENCES "public"."project_screening"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_diff" ADD CONSTRAINT "watch_diff_registry_id_registry_id_fk" FOREIGN KEY ("registry_id") REFERENCES "public"."registry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "watch_run" ADD CONSTRAINT "watch_run_registry_id_registry_id_fk" FOREIGN KEY ("registry_id") REFERENCES "public"."registry"("id") ON DELETE no action ON UPDATE no action;