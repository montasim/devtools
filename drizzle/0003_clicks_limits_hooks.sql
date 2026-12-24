CREATE TABLE IF NOT EXISTS "json_tools"."link_clicks" (
	"code" text NOT NULL REFERENCES "json_tools"."shared_links"("code") ON DELETE CASCADE,
	"day" date NOT NULL,
	"clicks" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "link_clicks_code_day_pk" PRIMARY KEY("code","day")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "json_tools"."rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer NOT NULL,
	"reset_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "json_tools"."hook_inboxes" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "json_tools"."hook_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"inbox" text NOT NULL REFERENCES "json_tools"."hook_inboxes"("id") ON DELETE CASCADE,
	"caught_at" timestamp with time zone DEFAULT now() NOT NULL,
	"request" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "hook_requests_inbox_idx" ON "json_tools"."hook_requests" USING btree ("inbox","caught_at");
