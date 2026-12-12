CREATE TABLE "calendar_source_snapshot" (
	"source_key" text PRIMARY KEY,
	"data" jsonb NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL
);
