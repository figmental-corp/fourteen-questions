CREATE TYPE "public"."account_status" AS ENUM('active', 'suspended', 'banned', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."connection_type" AS ENUM('penpal', 'platonic', 'romantic');--> statement-breakpoint
CREATE TYPE "public"."deck_action" AS ENUM('shown', 'answered', 'saved', 'hidden', 'skipped', 'reported');--> statement-breakpoint
CREATE TYPE "public"."end_reason" AS ENUM('end_kindly', 'disconnect', 'block', 'report', 'moderation', 'account_deleted');--> statement-breakpoint
CREATE TYPE "public"."mark_kind" AS ENUM('save', 'hide');--> statement-breakpoint
CREATE TYPE "public"."message_kind" AS ENUM('answer', 'reply');--> statement-breakpoint
CREATE TYPE "public"."mod_status" AS ENUM('pending', 'approved', 'needs_edit', 'held', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."quest_state" AS ENUM('open', 'choosing', 'matched', 'closed_no_match', 'declined', 'ended', 'removed');--> statement-breakpoint
CREATE TYPE "public"."question_source" AS ENUM('custom', 'library', 'ai_assisted');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('open', 'reviewing', 'actioned', 'dismissed');--> statement-breakpoint
CREATE TABLE "domain_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid,
	"name" text NOT NULL,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"quest_id" uuid,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "surveys" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"survey_key" text NOT NULL,
	"quest_id" uuid,
	"answers" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "blocks" (
	"blocker_id" uuid NOT NULL,
	"blocked_id" uuid NOT NULL,
	"source" text DEFAULT 'block' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "blocks_blocker_id_blocked_id_pk" PRIMARY KEY("blocker_id","blocked_id")
);
--> statement-breakpoint
CREATE TABLE "deck_cards" (
	"viewer_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"deck_date" date NOT NULL,
	"position" smallint NOT NULL,
	"last_action" "deck_action" DEFAULT 'shown' NOT NULL,
	"shown_at" timestamp with time zone,
	"acted_at" timestamp with time zone,
	CONSTRAINT "deck_cards_viewer_id_deck_date_position_pk" PRIMARY KEY("viewer_id","deck_date","position")
);
--> statement-breakpoint
CREATE TABLE "discovery_pool" (
	"author_id" uuid PRIMARY KEY NOT NULL,
	"q1_id" uuid,
	"eligible" boolean DEFAULT false NOT NULL,
	"open_slots" smallint DEFAULT 5 NOT NULL,
	"pending_first_replies" smallint DEFAULT 0 NOT NULL,
	"impressions7d" integer DEFAULT 0 NOT NULL,
	"responsiveness" real DEFAULT 1 NOT NULL,
	"lat" real,
	"lng" real,
	"radius_miles" smallint DEFAULT 10 NOT NULL,
	"last_active_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pair_history" (
	"user_lo" uuid NOT NULL,
	"user_hi" uuid NOT NULL,
	"first_quest_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pair_history_user_lo_user_hi_pk" PRIMARY KEY("user_lo","user_hi"),
	CONSTRAINT "pair_history_ordered" CHECK ("pair_history"."user_lo" < "pair_history"."user_hi")
);
--> statement-breakpoint
CREATE TABLE "viewer_marks" (
	"viewer_id" uuid NOT NULL,
	"author_id" uuid NOT NULL,
	"kind" "mark_kind" NOT NULL,
	"question_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "viewer_marks_viewer_id_author_id_kind_pk" PRIMARY KEY("viewer_id","author_id","kind")
);
--> statement-breakpoint
CREATE TABLE "notification_outbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"channel" text NOT NULL,
	"payload" jsonb NOT NULL,
	"dedupe_key" text NOT NULL,
	"scheduled_for" timestamp with time zone NOT NULL,
	"sent_at" timestamp with time zone,
	"opened_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "notification_outbox_dedupeKey_unique" UNIQUE("dedupe_key")
);
--> statement-breakpoint
CREATE TABLE "notification_prefs" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"push_enabled" boolean DEFAULT true NOT NULL,
	"email_mode" text DEFAULT 'immediate' NOT NULL,
	"email_status" text DEFAULT 'ok' NOT NULL,
	"digest_hour" smallint DEFAULT 18 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"endpoint" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_success_at" timestamp with time zone,
	"failed_count" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "push_subscriptions_endpoint_unique" UNIQUE("endpoint")
);
--> statement-breakpoint
CREATE TABLE "profiles" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"clerk_user_id" text NOT NULL,
	"status" "account_status" DEFAULT 'active' NOT NULL,
	"birth_date" date,
	"phone_verified_at" timestamp with time zone,
	"zip" char(5),
	"radius_miles" smallint DEFAULT 10 NOT NULL,
	"lat" real,
	"lng" real,
	"open_to" "connection_type"[] DEFAULT '{penpal,platonic}'::connection_type[] NOT NULL,
	"interests" text[] DEFAULT '{}'::text[] NOT NULL,
	"first_name" varchar(40),
	"city" varchar(80),
	"photo_blob_key" text,
	"bio" varchar(300),
	"pronouns" varchar(30),
	"contact_methods" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"responsiveness" real DEFAULT 1 NOT NULL,
	"strikes" smallint DEFAULT 0 NOT NULL,
	"trust_level" smallint DEFAULT 0 NOT NULL,
	"last_active_at" timestamp with time zone,
	"onboarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone,
	CONSTRAINT "profiles_clerkUserId_unique" UNIQUE("clerk_user_id"),
	CONSTRAINT "radius_range" CHECK ("profiles"."radius_miles" BETWEEN 2 AND 50)
);
--> statement-breakpoint
CREATE TABLE "zcta" (
	"zip" char(5) PRIMARY KEY NOT NULL,
	"lat" real NOT NULL,
	"lng" real NOT NULL,
	"city" text,
	"state" char(2)
);
--> statement-breakpoint
CREATE TABLE "question_library" (
	"id" uuid PRIMARY KEY NOT NULL,
	"text" varchar(200) NOT NULL,
	"category" text NOT NULL,
	"depth" smallint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"answer_rate" real,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"text" varchar(200) NOT NULL,
	"source" "question_source" DEFAULT 'custom' NOT NULL,
	"library_id" uuid,
	"mod_status" "mod_status" DEFAULT 'pending' NOT NULL,
	"quality_score" real,
	"is_current" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"superseded_at" timestamp with time zone,
	CONSTRAINT "position_range" CHECK ("questions"."position" BETWEEN 1 AND 7)
);
--> statement-breakpoint
CREATE TABLE "drafts" (
	"user_id" uuid NOT NULL,
	"scope_key" text NOT NULL,
	"payload" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone,
	CONSTRAINT "drafts_user_id_scope_key_pk" PRIMARY KEY("user_id","scope_key")
);
--> statement-breakpoint
CREATE TABLE "ions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"quest_id" uuid NOT NULL,
	"ordinal" smallint NOT NULL,
	"asked_by" uuid NOT NULL,
	"question_text" varchar(200) NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	CONSTRAINT "ions_ordinal_range" CHECK ("ions"."ordinal" BETWEEN 1 AND 14)
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY NOT NULL,
	"ion_id" uuid NOT NULL,
	"quest_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"kind" "message_kind" NOT NULL,
	"body" text NOT NULL,
	"mod_status" "mod_status" DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	CONSTRAINT "messages_body_len" CHECK (char_length("messages"."body") BETWEEN 1 AND 2000)
);
--> statement-breakpoint
CREATE TABLE "quest_question_sets" (
	"quest_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"text" varchar(200) NOT NULL,
	"source_question_id" uuid,
	CONSTRAINT "quest_question_sets_quest_id_user_id_position_pk" PRIMARY KEY("quest_id","user_id","position"),
	CONSTRAINT "qqs_position_range" CHECK ("quest_question_sets"."position" BETWEEN 1 AND 7)
);
--> statement-breakpoint
CREATE TABLE "quests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"host_id" uuid NOT NULL,
	"guest_id" uuid NOT NULL,
	"user_lo" uuid NOT NULL,
	"user_hi" uuid NOT NULL,
	"host_alias" varchar(40) NOT NULL,
	"guest_alias" varchar(40) NOT NULL,
	"state" "quest_state" DEFAULT 'open' NOT NULL,
	"answered_count" smallint DEFAULT 0 NOT NULL,
	"waiting_on" uuid,
	"waiting_since" timestamp with time zone,
	"next_nudge_at" timestamp with time zone,
	"choice_deadline_at" timestamp with time zone,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"ended_at" timestamp with time zone,
	"ended_by" uuid,
	"end_reason" "end_reason",
	"removed_from_view_at" timestamp with time zone,
	"safety_purge_at" timestamp with time zone,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "quests_distinct_users" CHECK ("quests"."host_id" <> "quests"."guest_id"),
	CONSTRAINT "quests_pair_ordered" CHECK ("quests"."user_lo" < "quests"."user_hi"),
	CONSTRAINT "quests_answered_range" CHECK ("quests"."answered_count" BETWEEN 0 AND 14)
);
--> statement-breakpoint
CREATE TABLE "connection_choices" (
	"quest_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"choices" "connection_type"[] NOT NULL,
	"offered" "connection_type"[] NOT NULL,
	"sealed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connection_choices_quest_id_user_id_pk" PRIMARY KEY("quest_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "connections" (
	"id" uuid PRIMARY KEY NOT NULL,
	"quest_id" uuid NOT NULL,
	"user_lo" uuid NOT NULL,
	"user_hi" uuid NOT NULL,
	"types" "connection_type"[] NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	"removed_by" uuid,
	CONSTRAINT "connections_questId_unique" UNIQUE("quest_id"),
	CONSTRAINT "connections_pair_ordered" CHECK ("connections"."user_lo" < "connections"."user_hi"),
	CONSTRAINT "connections_types_nonempty" CHECK (cardinality("connections"."types") > 0)
);
--> statement-breakpoint
CREATE TABLE "coupons" (
	"id" uuid PRIMARY KEY NOT NULL,
	"venue_id" uuid NOT NULL,
	"title" varchar(120) NOT NULL,
	"terms" text,
	"code" varchar(40),
	"starts_at" timestamp with time zone,
	"ends_at" timestamp with time zone,
	"max_redemptions" integer,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meetups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"connection_id" uuid NOT NULL,
	"venue_id" uuid,
	"suggested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"accepted_by_lo" boolean DEFAULT false NOT NULL,
	"accepted_by_hi" boolean DEFAULT false NOT NULL,
	"met_reported_lo" boolean,
	"met_reported_hi" boolean,
	"coupon_id" uuid,
	"redeemed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "venue_impressions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"venue_id" uuid NOT NULL,
	"connection_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"is_partner" boolean NOT NULL,
	"shown_at" timestamp with time zone DEFAULT now() NOT NULL,
	"clicked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" varchar(120) NOT NULL,
	"place_id" text,
	"lat" real NOT NULL,
	"lng" real NOT NULL,
	"categories" text[] DEFAULT '{}'::text[] NOT NULL,
	"is_partner" boolean DEFAULT false NOT NULL,
	"partner_status" text,
	"boost_weight" real DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "venues_placeId_unique" UNIQUE("place_id")
);
--> statement-breakpoint
CREATE TABLE "enforcement_actions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"action" text NOT NULL,
	"reason" text NOT NULL,
	"report_id" uuid,
	"expires_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation_checks" (
	"id" uuid PRIMARY KEY NOT NULL,
	"subject_type" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"author_id" uuid,
	"layer" text NOT NULL,
	"model" text,
	"prompt_version" text,
	"categories" jsonb,
	"severity" smallint,
	"decision" text NOT NULL,
	"latency_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rate_limit_buckets" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limit_buckets_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"reporter_id" uuid NOT NULL,
	"reported_id" uuid NOT NULL,
	"quest_id" uuid,
	"reason" text NOT NULL,
	"details" varchar(1000),
	"evidence" jsonb NOT NULL,
	"status" "report_status" DEFAULT 'open' NOT NULL,
	"priority" smallint DEFAULT 2 NOT NULL,
	"reviewed_by" uuid,
	"resolution" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "domain_events" ADD CONSTRAINT "domain_events_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "surveys" ADD CONSTRAINT "surveys_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blocker_id_profiles_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "blocks" ADD CONSTRAINT "blocks_blocked_id_profiles_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_cards" ADD CONSTRAINT "deck_cards_viewer_id_profiles_user_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_cards" ADD CONSTRAINT "deck_cards_author_id_profiles_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_cards" ADD CONSTRAINT "deck_cards_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_pool" ADD CONSTRAINT "discovery_pool_author_id_profiles_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "discovery_pool" ADD CONSTRAINT "discovery_pool_q1_id_questions_id_fk" FOREIGN KEY ("q1_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pair_history" ADD CONSTRAINT "pair_history_user_lo_profiles_user_id_fk" FOREIGN KEY ("user_lo") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pair_history" ADD CONSTRAINT "pair_history_user_hi_profiles_user_id_fk" FOREIGN KEY ("user_hi") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "viewer_marks" ADD CONSTRAINT "viewer_marks_viewer_id_profiles_user_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "viewer_marks" ADD CONSTRAINT "viewer_marks_author_id_profiles_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "viewer_marks" ADD CONSTRAINT "viewer_marks_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_outbox" ADD CONSTRAINT "notification_outbox_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification_prefs" ADD CONSTRAINT "notification_prefs_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profiles" ADD CONSTRAINT "profiles_zip_zcta_zip_fk" FOREIGN KEY ("zip") REFERENCES "public"."zcta"("zip") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_library_id_question_library_id_fk" FOREIGN KEY ("library_id") REFERENCES "public"."question_library"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drafts" ADD CONSTRAINT "drafts_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ions" ADD CONSTRAINT "ions_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ions" ADD CONSTRAINT "ions_asked_by_profiles_user_id_fk" FOREIGN KEY ("asked_by") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_ion_id_ions_id_fk" FOREIGN KEY ("ion_id") REFERENCES "public"."ions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_sender_id_profiles_user_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quest_question_sets" ADD CONSTRAINT "quest_question_sets_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quest_question_sets" ADD CONSTRAINT "quest_question_sets_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quest_question_sets" ADD CONSTRAINT "quest_question_sets_source_question_id_questions_id_fk" FOREIGN KEY ("source_question_id") REFERENCES "public"."questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_host_id_profiles_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_guest_id_profiles_user_id_fk" FOREIGN KEY ("guest_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_user_lo_profiles_user_id_fk" FOREIGN KEY ("user_lo") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_user_hi_profiles_user_id_fk" FOREIGN KEY ("user_hi") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_waiting_on_profiles_user_id_fk" FOREIGN KEY ("waiting_on") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_ended_by_profiles_user_id_fk" FOREIGN KEY ("ended_by") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connection_choices" ADD CONSTRAINT "connection_choices_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connection_choices" ADD CONSTRAINT "connection_choices_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_user_lo_profiles_user_id_fk" FOREIGN KEY ("user_lo") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_user_hi_profiles_user_id_fk" FOREIGN KEY ("user_hi") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connections" ADD CONSTRAINT "connections_removed_by_profiles_user_id_fk" FOREIGN KEY ("removed_by") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coupons" ADD CONSTRAINT "coupons_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetups" ADD CONSTRAINT "meetups_connection_id_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetups" ADD CONSTRAINT "meetups_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meetups" ADD CONSTRAINT "meetups_coupon_id_coupons_id_fk" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_impressions" ADD CONSTRAINT "venue_impressions_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venue_impressions" ADD CONSTRAINT "venue_impressions_connection_id_connections_id_fk" FOREIGN KEY ("connection_id") REFERENCES "public"."connections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enforcement_actions" ADD CONSTRAINT "enforcement_actions_user_id_profiles_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enforcement_actions" ADD CONSTRAINT "enforcement_actions_report_id_reports_id_fk" FOREIGN KEY ("report_id") REFERENCES "public"."reports"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "enforcement_actions" ADD CONSTRAINT "enforcement_actions_created_by_profiles_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "moderation_checks" ADD CONSTRAINT "moderation_checks_author_id_profiles_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reporter_id_profiles_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reported_id_profiles_user_id_fk" FOREIGN KEY ("reported_id") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_reviewed_by_profiles_user_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."profiles"("user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "domain_events_name_idx" ON "domain_events" USING btree ("name","occurred_at");--> statement-breakpoint
CREATE INDEX "domain_events_user_idx" ON "domain_events" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE UNIQUE INDEX "surveys_once_uq" ON "surveys" USING btree ("user_id","survey_key","quest_id");--> statement-breakpoint
CREATE INDEX "blocks_blocked_idx" ON "blocks" USING btree ("blocked_id");--> statement-breakpoint
CREATE UNIQUE INDEX "deck_cards_viewer_day_author_uq" ON "deck_cards" USING btree ("viewer_id","deck_date","author_id");--> statement-breakpoint
CREATE INDEX "deck_cards_author_shown_idx" ON "deck_cards" USING btree ("author_id","shown_at");--> statement-breakpoint
CREATE INDEX "discovery_pool_eligible_idx" ON "discovery_pool" USING btree ("eligible") WHERE "discovery_pool"."eligible";--> statement-breakpoint
CREATE INDEX "viewer_marks_viewer_kind_idx" ON "viewer_marks" USING btree ("viewer_id","kind","created_at");--> statement-breakpoint
CREATE INDEX "outbox_due_idx" ON "notification_outbox" USING btree ("scheduled_for") WHERE "notification_outbox"."sent_at" IS NULL;--> statement-breakpoint
CREATE INDEX "profiles_status_active_idx" ON "profiles" USING btree ("status","last_active_at");--> statement-breakpoint
CREATE UNIQUE INDEX "questions_current_position_uq" ON "questions" USING btree ("user_id","position") WHERE "questions"."is_current";--> statement-breakpoint
CREATE INDEX "questions_user_current_idx" ON "questions" USING btree ("user_id") WHERE "questions"."is_current";--> statement-breakpoint
CREATE UNIQUE INDEX "ions_quest_ordinal_uq" ON "ions" USING btree ("quest_id","ordinal");--> statement-breakpoint
CREATE UNIQUE INDEX "messages_one_answer_per_ion_uq" ON "messages" USING btree ("ion_id") WHERE "messages"."kind" = 'answer';--> statement-breakpoint
CREATE INDEX "messages_ion_created_idx" ON "messages" USING btree ("ion_id","created_at");--> statement-breakpoint
CREATE INDEX "messages_quest_created_idx" ON "messages" USING btree ("quest_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "quests_pair_uq" ON "quests" USING btree ("user_lo","user_hi");--> statement-breakpoint
CREATE INDEX "quests_waiting_on_idx" ON "quests" USING btree ("waiting_on") WHERE "quests"."state" = 'open';--> statement-breakpoint
CREATE INDEX "quests_next_nudge_idx" ON "quests" USING btree ("next_nudge_at") WHERE "quests"."next_nudge_at" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "quests_host_state_idx" ON "quests" USING btree ("host_id","state");--> statement-breakpoint
CREATE INDEX "quests_guest_state_idx" ON "quests" USING btree ("guest_id","state");--> statement-breakpoint
CREATE INDEX "connections_lo_idx" ON "connections" USING btree ("user_lo");--> statement-breakpoint
CREATE INDEX "connections_hi_idx" ON "connections" USING btree ("user_hi");--> statement-breakpoint
CREATE INDEX "venue_impressions_venue_idx" ON "venue_impressions" USING btree ("venue_id","shown_at");--> statement-breakpoint
CREATE INDEX "venues_partner_idx" ON "venues" USING btree ("is_partner");--> statement-breakpoint
CREATE INDEX "enforcement_user_idx" ON "enforcement_actions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "mod_checks_subject_idx" ON "moderation_checks" USING btree ("subject_type","subject_id");--> statement-breakpoint
CREATE INDEX "mod_checks_author_idx" ON "moderation_checks" USING btree ("author_id","created_at");--> statement-breakpoint
CREATE INDEX "mod_checks_queue_idx" ON "moderation_checks" USING btree ("decision","created_at") WHERE "moderation_checks"."decision" IN ('hold','block','crisis');--> statement-breakpoint
CREATE INDEX "reports_queue_idx" ON "reports" USING btree ("status","priority","created_at");--> statement-breakpoint
CREATE INDEX "reports_reported_idx" ON "reports" USING btree ("reported_id");