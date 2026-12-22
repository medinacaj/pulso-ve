CREATE TABLE "engine_runs" (
	"window_start" timestamp with time zone PRIMARY KEY NOT NULL,
	"window_minutes" integer NOT NULL,
	"services_with_reports" integer DEFAULT 0 NOT NULL,
	"finished_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "engine_runs_finished_at_idx" ON "engine_runs" USING btree ("finished_at");--> statement-breakpoint
CREATE INDEX "reports_created_at_idx" ON "reports" USING btree ("created_at");--> statement-breakpoint
-- Ventanas ya procesadas por la versión anterior (una fila por servicio y ventana).
INSERT INTO "engine_runs" ("window_start", "window_minutes", "services_with_reports", "finished_at")
SELECT "window_start",
  GREATEST(1, round(extract(epoch FROM max("window_end") - "window_start") / 60))::int,
  (count(*) FILTER (WHERE "total_reports" > 0))::int,
  max("created_at")
FROM "aggregated_windows"
WHERE "state_id" IS NULL
GROUP BY "window_start"
ON CONFLICT ("window_start") DO NOTHING;--> statement-breakpoint
-- Las filas sin reportes ya no aportan información: "procesada y con cero" se deduce de engine_runs.
DELETE FROM "aggregated_windows" WHERE "total_reports" = 0;
