ALTER TYPE "public"."connection_type" ADD VALUE 'activity_partner';--> statement-breakpoint
ALTER TABLE "connections" ADD COLUMN "contact_lo" varchar(200);--> statement-breakpoint
ALTER TABLE "connections" ADD COLUMN "contact_hi" varchar(200);