CREATE SCHEMA IF NOT EXISTS "json_tools";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "json_tools"."shared_links" (
	"code" text PRIMARY KEY NOT NULL,
	"task" text NOT NULL,
	"title" text,
	"content" text NOT NULL,
	"content_b" text,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"password_hash" text,
	"owner_token_hash" text NOT NULL,
	"views" integer DEFAULT 0 NOT NULL,
	"revoked" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "shared_links_expires_idx" ON "json_tools"."shared_links" USING btree ("expires_at");