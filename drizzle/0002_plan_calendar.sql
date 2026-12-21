CREATE TYPE "public"."plan_kind" AS ENUM('destination', 'activity');--> statement-breakpoint
CREATE TABLE "plan_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"kind" "plan_kind" NOT NULL,
	"title" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"start_time" time(0),
	"place_id" uuid,
	"note" text,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_items_title_chk" CHECK (char_length("plan_items"."title") between 1 and 120),
	CONSTRAINT "plan_items_note_chk" CHECK ("plan_items"."note" is null or char_length("plan_items"."note") <= 1000),
	CONSTRAINT "plan_items_range_chk" CHECK ("plan_items"."end_date" >= "plan_items"."start_date"),
	CONSTRAINT "plan_items_activity_day_chk" CHECK ("plan_items"."kind" = 'destination' or "plan_items"."end_date" = "plan_items"."start_date"),
	CONSTRAINT "plan_items_time_chk" CHECK ("plan_items"."start_time" is null or "plan_items"."kind" = 'activity')
);
--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "start_date" date;--> statement-breakpoint
ALTER TABLE "trips" ADD COLUMN "end_date" date;--> statement-breakpoint
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plan_items" ADD CONSTRAINT "plan_items_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "plan_items_trip_date_idx" ON "plan_items" USING btree ("trip_id","start_date");--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_period_chk" CHECK (("trips"."start_date" is null and "trips"."end_date" is null) or ("trips"."start_date" is not null and "trips"."end_date" is not null and "trips"."end_date" >= "trips"."start_date"));--> statement-breakpoint
-- Borrar un pin deja la actividad o el destino del calendario sin pin (Drizzle no genera SET NULL (columna)).
ALTER TABLE "plan_items"
  ADD CONSTRAINT "plan_items_place_fk" FOREIGN KEY ("trip_id", "place_id")
  REFERENCES "places" ("trip_id", "id") ON DELETE SET NULL ("place_id");
--> statement-breakpoint
-- Sync por polling: los cambios del calendario también suben trips.version.
CREATE TRIGGER plan_items_bump_version AFTER INSERT OR UPDATE OR DELETE ON plan_items FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
