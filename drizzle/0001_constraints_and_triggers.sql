-- FK compuestas con ON DELETE SET NULL (columna) — sintaxis de Postgres 15+ que Drizzle no genera.
-- Borrar una ciudad deja a sus lugares "sin ciudad"; borrar un pin desvincula los deseos que lo apuntaban.
ALTER TABLE "places"
  ADD CONSTRAINT "places_city_fk" FOREIGN KEY ("trip_id", "city_id")
  REFERENCES "places" ("trip_id", "id") ON DELETE SET NULL ("city_id");
--> statement-breakpoint
ALTER TABLE "wishlist_items"
  ADD CONSTRAINT "wishlist_place_fk" FOREIGN KEY ("trip_id", "place_id")
  REFERENCES "places" ("trip_id", "id") ON DELETE SET NULL ("place_id");
--> statement-breakpoint
-- Sync por polling: cualquier cambio en una tabla del viaje incrementa trips.version.
-- El cliente consulta GET /api/trips/:id/version y recarga los datos solo si cambió.
CREATE OR REPLACE FUNCTION bump_trip_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE trips SET version = version + 1 WHERE id = OLD.trip_id;
  ELSE
    UPDATE trips SET version = version + 1 WHERE id = NEW.trip_id;
    IF TG_OP = 'UPDATE' AND OLD.trip_id IS DISTINCT FROM NEW.trip_id THEN
      UPDATE trips SET version = version + 1 WHERE id = OLD.trip_id;
    END IF;
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
-- Cambios directos en trips (nombre, invitación…) también cuentan. Es idempotente con el trigger
-- anterior: ambos dejan version = OLD.version + 1.
CREATE OR REPLACE FUNCTION trips_touch_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.version := OLD.version + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER trips_touch_version BEFORE UPDATE ON trips FOR EACH ROW EXECUTE FUNCTION trips_touch_version();
--> statement-breakpoint
CREATE TRIGGER trip_members_bump_version AFTER INSERT OR UPDATE OR DELETE ON trip_members FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
--> statement-breakpoint
CREATE TRIGGER availability_bump_version AFTER INSERT OR UPDATE OR DELETE ON availability FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
--> statement-breakpoint
CREATE TRIGGER places_bump_version AFTER INSERT OR UPDATE OR DELETE ON places FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
--> statement-breakpoint
CREATE TRIGGER wishlist_items_bump_version AFTER INSERT OR UPDATE OR DELETE ON wishlist_items FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
--> statement-breakpoint
CREATE TRIGGER wishlist_plus_ones_bump_version AFTER INSERT OR UPDATE OR DELETE ON wishlist_plus_ones FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
--> statement-breakpoint
CREATE TRIGGER votes_bump_version AFTER INSERT OR UPDATE OR DELETE ON votes FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
--> statement-breakpoint
CREATE TRIGGER comments_bump_version AFTER INSERT OR UPDATE OR DELETE ON comments FOR EACH ROW EXECUTE FUNCTION bump_trip_version();
