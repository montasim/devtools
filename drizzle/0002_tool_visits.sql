CREATE TABLE IF NOT EXISTS "json_tools"."tool_visits" (
	"tool" text NOT NULL,
	"day" date NOT NULL,
	"visits" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "tool_visits_tool_day_pk" PRIMARY KEY("tool","day")
);
