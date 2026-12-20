CREATE TYPE "public"."availability_status" AS ENUM('available', 'maybe');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('organizer', 'member');--> statement-breakpoint
CREATE TYPE "public"."place_category" AS ENUM('attraction', 'museum', 'food', 'nightlife', 'nature', 'shopping', 'event', 'lodging', 'other');--> statement-breakpoint
CREATE TYPE "public"."place_kind" AS ENUM('city', 'place');--> statement-breakpoint
CREATE TYPE "public"."vote_value" AS ENUM('like', 'must');--> statement-breakpoint
CREATE TYPE "public"."wish_kind" AS ENUM('city', 'place', 'activity', 'experience');--> statement-breakpoint
CREATE TYPE "public"."wish_priority" AS ENUM('must', 'would_like', 'if_possible');--> statement-breakpoint
CREATE TABLE "activity_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"verb" text NOT NULL,
	"entity_type" text,
	"entity_id" uuid,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "availability" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"status" "availability_status" NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "availability_range_chk" CHECK ("availability"."end_date" >= "availability"."start_date")
);
--> statement-breakpoint
CREATE TABLE "comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"author_id" text NOT NULL,
	"body" text NOT NULL,
	"place_id" uuid,
	"wish_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "comments_one_target_chk" CHECK (num_nonnulls("comments"."place_id", "comments"."wish_id") = 1),
	CONSTRAINT "comments_body_chk" CHECK (char_length("comments"."body") between 1 and 2000)
);
--> statement-breakpoint
CREATE TABLE "places" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"kind" "place_kind" NOT NULL,
	"category" "place_category",
	"title" text NOT NULL,
	"note" text,
	"url" text,
	"photo_url" text,
	"google_place_id" text,
	"lat" double precision,
	"lng" double precision,
	"coords_cached_at" timestamp with time zone,
	"city_id" uuid,
	"country_code" char(2),
	"timezone" text,
	"event_start" date,
	"event_end" date,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "places_trip_id_uq" UNIQUE("trip_id","id"),
	CONSTRAINT "places_trip_gplace_uq" UNIQUE("trip_id","google_place_id"),
	CONSTRAINT "places_kind_chk" CHECK (("places"."kind" = 'city' and "places"."category" is null and "places"."city_id" is null) or ("places"."kind" = 'place' and "places"."category" is not null)),
	CONSTRAINT "places_coords_chk" CHECK (("places"."lat" is null) = ("places"."lng" is null)),
	CONSTRAINT "places_event_chk" CHECK (("places"."event_start" is null and "places"."event_end" is null) or ("places"."category" = 'event' and "places"."event_start" is not null and ("places"."event_end" is null or "places"."event_end" >= "places"."event_start"))),
	CONSTRAINT "places_title_chk" CHECK (char_length("places"."title") between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "trip_members" (
	"trip_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"role" "member_role" DEFAULT 'member' NOT NULL,
	"color" text NOT NULL,
	"avatar_emoji" text,
	"arrive_from_label" text,
	"arrive_from_place_id" text,
	"return_to_label" text,
	"return_to_place_id" text,
	"availability_done_at" timestamp with time zone,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trip_members_pk" PRIMARY KEY("trip_id","user_id"),
	CONSTRAINT "trip_members_color_uq" UNIQUE("trip_id","color")
);
--> statement-breakpoint
CREATE TABLE "trips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"year" smallint DEFAULT 2027 NOT NULL,
	"base_currency" char(3) DEFAULT 'EUR' NOT NULL,
	"invite_code" text NOT NULL,
	"invite_enabled" boolean DEFAULT true NOT NULL,
	"version" bigint DEFAULT 0 NOT NULL,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "trips_invite_code_uq" UNIQUE("invite_code"),
	CONSTRAINT "trips_name_chk" CHECK (char_length("trips"."name") between 1 and 80),
	CONSTRAINT "trips_year_chk" CHECK ("trips"."year" between 2024 and 2100)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"image_url" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "votes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"value" "vote_value" NOT NULL,
	"place_id" uuid,
	"wish_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "votes_user_place_uq" UNIQUE("user_id","place_id"),
	CONSTRAINT "votes_user_wish_uq" UNIQUE("user_id","wish_id"),
	CONSTRAINT "votes_one_target_chk" CHECK (num_nonnulls("votes"."place_id", "votes"."wish_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "wishlist_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"trip_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"kind" "wish_kind" NOT NULL,
	"priority" "wish_priority" NOT NULL,
	"note" text,
	"place_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_trip_id_uq" UNIQUE("trip_id","id"),
	CONSTRAINT "wishlist_title_chk" CHECK (char_length("wishlist_items"."title") between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "wishlist_plus_ones" (
	"wish_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"trip_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wishlist_plus_ones_pk" PRIMARY KEY("wish_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "availability" ADD CONSTRAINT "availability_member_fk" FOREIGN KEY ("trip_id","user_id") REFERENCES "public"."trip_members"("trip_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_author_id_users_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_place_fk" FOREIGN KEY ("trip_id","place_id") REFERENCES "public"."places"("trip_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comments" ADD CONSTRAINT "comments_wish_fk" FOREIGN KEY ("trip_id","wish_id") REFERENCES "public"."wishlist_items"("trip_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "places" ADD CONSTRAINT "places_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_members" ADD CONSTRAINT "trip_members_trip_id_trips_id_fk" FOREIGN KEY ("trip_id") REFERENCES "public"."trips"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_members" ADD CONSTRAINT "trip_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_member_fk" FOREIGN KEY ("trip_id","user_id") REFERENCES "public"."trip_members"("trip_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_place_fk" FOREIGN KEY ("trip_id","place_id") REFERENCES "public"."places"("trip_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "votes" ADD CONSTRAINT "votes_wish_fk" FOREIGN KEY ("trip_id","wish_id") REFERENCES "public"."wishlist_items"("trip_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_items" ADD CONSTRAINT "wishlist_member_fk" FOREIGN KEY ("trip_id","user_id") REFERENCES "public"."trip_members"("trip_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_plus_ones" ADD CONSTRAINT "plus_ones_wish_fk" FOREIGN KEY ("trip_id","wish_id") REFERENCES "public"."wishlist_items"("trip_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wishlist_plus_ones" ADD CONSTRAINT "plus_ones_member_fk" FOREIGN KEY ("trip_id","user_id") REFERENCES "public"."trip_members"("trip_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_trip_created_idx" ON "activity_log" USING btree ("trip_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "availability_trip_user_idx" ON "availability" USING btree ("trip_id","user_id","start_date");--> statement-breakpoint
CREATE INDEX "comments_trip_idx" ON "comments" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "places_trip_idx" ON "places" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "places_city_idx" ON "places" USING btree ("city_id");--> statement-breakpoint
CREATE INDEX "places_coords_refresh_idx" ON "places" USING btree ("coords_cached_at") WHERE "places"."google_place_id" is not null;--> statement-breakpoint
CREATE INDEX "trip_members_user_idx" ON "trip_members" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "votes_trip_idx" ON "votes" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "wishlist_trip_idx" ON "wishlist_items" USING btree ("trip_id");--> statement-breakpoint
CREATE INDEX "plus_ones_trip_idx" ON "wishlist_plus_ones" USING btree ("trip_id");