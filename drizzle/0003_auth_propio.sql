CREATE TABLE "auth_account" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_account_provider_uq" UNIQUE("provider_id","account_id")
);
--> statement-breakpoint
CREATE TABLE "auth_session" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"user_id" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth_user" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "auth_verification" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auth_account" ADD CONSTRAINT "auth_account_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth_session" ADD CONSTRAINT "auth_session_user_id_auth_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."auth_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_account_user_idx" ON "auth_account" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_session_user_idx" ON "auth_session" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "auth_verification_identifier_idx" ON "auth_verification" USING btree ("identifier");--> statement-breakpoint
-- Custom: copia quienes ya existían en Neon Auth (schema neon_auth) con el mismo id, para que sigan siendo
-- las mismas personas en users y trip_members, junto con su cuenta de Google. En una base sin neon_auth
-- (local, pruebas) no hace nada. ON CONFLICT DO NOTHING: se puede correr más de una vez sin duplicar.
DO $$
BEGIN
  IF to_regclass('neon_auth."user"') IS NOT NULL THEN
    INSERT INTO "auth_user" ("id", "name", "email", "email_verified", "image", "created_at", "updated_at")
    SELECT u."id"::text, u."name", lower(u."email"), u."emailVerified", u."image", u."createdAt", u."updatedAt"
    FROM neon_auth."user" u
    ON CONFLICT DO NOTHING;
  END IF;
  IF to_regclass('neon_auth.account') IS NOT NULL THEN
    INSERT INTO "auth_account" ("id", "account_id", "provider_id", "user_id", "scope", "created_at", "updated_at")
    SELECT a."id"::text, a."accountId", a."providerId", a."userId"::text, a."scope", a."createdAt", a."updatedAt"
    FROM neon_auth.account a
    JOIN "auth_user" au ON au."id" = a."userId"::text
    WHERE a."providerId" = 'google'
    ON CONFLICT DO NOTHING;
  END IF;
END $$;
