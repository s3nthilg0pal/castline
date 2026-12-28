-- Castline — Initial PostgreSQL Schema (Migration 0001)
-- Target: PostgreSQL 18+ (uses native uuidv7() and pg_trgm)

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- PostgreSQL 17 compatibility shim for RFC 9562 uuidv7() (native in PostgreSQL 18+)
DO $$
BEGIN
    IF current_setting('server_version_num')::int < 180000 THEN
        CREATE OR REPLACE FUNCTION uuidv7() RETURNS uuid
        LANGUAGE sql VOLATILE AS $fn$
            WITH ts AS (
                SELECT overlay(
                    uuid_send(gen_random_uuid())
                    placing substring(int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
                    from 1 for 6
                ) AS b
            )
            SELECT encode(
                set_byte(
                    set_byte(b, 6, (get_byte(b, 6) & 15) | 112),
                    8, (get_byte(b, 8) & 63) | 128
                ),
                'hex'
            )::uuid
            FROM ts;
        $fn$;
    END IF;
END
$$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

-- Prevent circular parent-child relationships in locations
CREATE OR REPLACE FUNCTION prevent_location_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    ancestor_id UUID;
BEGIN
    IF NEW.parent_id IS NULL THEN
        RETURN NEW;
    END IF;

    IF NEW.parent_id = NEW.id THEN
        RAISE EXCEPTION 'Location cannot be its own parent'
            USING ERRCODE = 'check_violation';
    END IF;

    SELECT l.id INTO ancestor_id
    FROM (
        WITH RECURSIVE tree AS (
            SELECT id, parent_id
            FROM locations
            WHERE id = NEW.parent_id
            UNION ALL
            SELECT p.id, p.parent_id
            FROM locations p
            INNER JOIN tree t ON t.parent_id = p.id
        )
        SELECT id FROM tree WHERE id = NEW.id
    ) l
    LIMIT 1;

    IF ancestor_id IS NOT NULL THEN
        RAISE EXCEPTION 'Circular location hierarchy detected'
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- Reference data tables
-- ---------------------------------------------------------------------------

CREATE TABLE vehicle_manufacturers (
    id          UUID PRIMARY KEY DEFAULT uuidv7(),
    name        TEXT NOT NULL CHECK (btrim(name) <> ''),
    country     TEXT,
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_vehicle_manufacturers_name_ci
    ON vehicle_manufacturers (lower(btrim(name)));
CREATE TRIGGER trg_vehicle_manufacturers_updated_at
    BEFORE UPDATE ON vehicle_manufacturers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE diecast_manufacturers (
    id          UUID PRIMARY KEY DEFAULT uuidv7(),
    name        TEXT NOT NULL CHECK (btrim(name) <> ''),
    country     TEXT,
    website     TEXT,
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_diecast_manufacturers_name_ci
    ON diecast_manufacturers (lower(btrim(name)));
CREATE TRIGGER trg_diecast_manufacturers_updated_at
    BEFORE UPDATE ON diecast_manufacturers
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE series (
    id                       UUID PRIMARY KEY DEFAULT uuidv7(),
    diecast_manufacturer_id  UUID NOT NULL REFERENCES diecast_manufacturers(id) ON DELETE RESTRICT,
    name                     TEXT NOT NULL CHECK (btrim(name) <> ''),
    description              TEXT,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_series_mfr_name_ci
    ON series (diecast_manufacturer_id, lower(btrim(name)));
CREATE INDEX idx_series_diecast_mfr ON series (diecast_manufacturer_id);
CREATE TRIGGER trg_series_updated_at
    BEFORE UPDATE ON series
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE scales (
    id          UUID PRIMARY KEY DEFAULT uuidv7(),
    label       TEXT NOT NULL CHECK (btrim(label) <> ''),
    sort_order  INTEGER NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_scales_label_ci ON scales (lower(btrim(label)));
CREATE TRIGGER trg_scales_updated_at
    BEFORE UPDATE ON scales
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE editions (
    id          UUID PRIMARY KEY DEFAULT uuidv7(),
    name        TEXT NOT NULL CHECK (btrim(name) <> ''),
    slug        TEXT NOT NULL CHECK (btrim(slug) <> ''),
    color       TEXT,
    is_system   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_editions_name_ci ON editions (lower(btrim(name)));
CREATE UNIQUE INDEX idx_editions_slug_ci ON editions (lower(btrim(slug)));
CREATE TRIGGER trg_editions_updated_at
    BEFORE UPDATE ON editions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE categories (
    id          UUID PRIMARY KEY DEFAULT uuidv7(),
    name        TEXT NOT NULL CHECK (btrim(name) <> ''),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_categories_name_ci ON categories (lower(btrim(name)));
CREATE TRIGGER trg_categories_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Physical storage locations
-- ---------------------------------------------------------------------------

CREATE TABLE locations (
    id             UUID PRIMARY KEY DEFAULT uuidv7(),
    parent_id      UUID REFERENCES locations(id) ON DELETE RESTRICT,
    name           TEXT NOT NULL CHECK (btrim(name) <> ''),
    location_type  TEXT NOT NULL DEFAULT 'custom'
        CHECK (location_type IN ('room', 'cabinet', 'shelf', 'drawer', 'box', 'display_case', 'custom')),
    description    TEXT,
    capacity       INTEGER CHECK (capacity IS NULL OR capacity >= 0),
    notes          TEXT,
    short_code     TEXT UNIQUE CHECK (short_code IS NULL OR btrim(short_code) <> ''),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX idx_locations_parent_id ON locations (parent_id);
CREATE INDEX idx_locations_name_trgm ON locations USING gin (name gin_trgm_ops);
CREATE TRIGGER trg_locations_no_cycle
    BEFORE INSERT OR UPDATE OF parent_id ON locations
    FOR EACH ROW EXECUTE FUNCTION prevent_location_cycle();
CREATE TRIGGER trg_locations_updated_at
    BEFORE UPDATE ON locations
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE location_images (
    id           UUID PRIMARY KEY DEFAULT uuidv7(),
    location_id  UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
    storage_key  TEXT NOT NULL UNIQUE CHECK (btrim(storage_key) <> ''),
    thumb_key    TEXT UNIQUE CHECK (thumb_key IS NULL OR btrim(thumb_key) <> ''),
    mime_type    TEXT NOT NULL CHECK (btrim(mime_type) <> ''),
    byte_size    BIGINT NOT NULL CHECK (byte_size > 0),
    width        INTEGER CHECK (width IS NULL OR width > 0),
    height       INTEGER CHECK (height IS NULL OR height > 0),
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_primary   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_location_images_location_id ON location_images (location_id, sort_order);
CREATE UNIQUE INDEX idx_location_images_one_primary
    ON location_images (location_id) WHERE is_primary = TRUE;

-- ---------------------------------------------------------------------------
-- Collection items (cars)
-- ---------------------------------------------------------------------------

CREATE TABLE cars (
    id                       UUID PRIMARY KEY DEFAULT uuidv7(),

    -- Required core fields
    vehicle_model            TEXT NOT NULL CHECK (btrim(vehicle_model) <> ''),
    diecast_manufacturer_id  UUID NOT NULL REFERENCES diecast_manufacturers(id) ON DELETE RESTRICT,

    -- Vehicle information
    vehicle_manufacturer_id  UUID REFERENCES vehicle_manufacturers(id) ON DELETE RESTRICT,
    vehicle_generation       TEXT,
    vehicle_year             INTEGER CHECK (vehicle_year IS NULL OR (vehicle_year >= 1880 AND vehicle_year <= 2100)),
    category_id              UUID REFERENCES categories(id) ON DELETE SET NULL,
    colour                   TEXT,
    livery                   TEXT,
    country_of_origin        TEXT,

    -- Diecast information
    scale_id                 UUID REFERENCES scales(id) ON DELETE RESTRICT,
    series_id                UUID REFERENCES series(id) ON DELETE SET NULL,
    casting_number           TEXT,
    product_number           TEXT,
    release_year             INTEGER CHECK (release_year IS NULL OR (release_year >= 1900 AND release_year <= 2100)),
    edition_id               UUID REFERENCES editions(id) ON DELETE SET NULL,
    variant                  TEXT,
    material                 TEXT,
    production_quantity      INTEGER CHECK (production_quantity IS NULL OR production_quantity > 0),
    production_number        INTEGER CHECK (production_number IS NULL OR production_number > 0),
    packaging_type           TEXT,

    -- Ownership information (optional purchase metadata only; no financial analytics)
    quantity                 INTEGER NOT NULL DEFAULT 1 CHECK (quantity >= 0),
    purchase_date            DATE,
    purchase_price           NUMERIC(12, 2) CHECK (purchase_price IS NULL OR purchase_price >= 0),
    purchase_currency        CHAR(3) NOT NULL DEFAULT 'NZD' CHECK (purchase_currency ~ '^[A-Z]{3}$'),
    purchased_from           TEXT,
    vehicle_condition        TEXT,
    packaging_condition      TEXT,
    ownership_status         TEXT NOT NULL DEFAULT 'owned'
        CHECK (ownership_status IN ('owned', 'lent', 'sold', 'gifted', 'archived')),
    location_id              UUID REFERENCES locations(id) ON DELETE SET NULL,

    -- Additional information
    notes                    TEXT,
    reference_links          JSONB NOT NULL DEFAULT '[]'::jsonb
        CHECK (jsonb_typeof(reference_links) = 'array'),
    custom_attributes        JSONB NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(custom_attributes) = 'object'),
    is_favourite             BOOLEAN NOT NULL DEFAULT FALSE,
    archived_at              TIMESTAMPTZ,
    short_code               TEXT UNIQUE CHECK (short_code IS NULL OR btrim(short_code) <> ''),

    -- Full-text search vector (maintained by trigger)
    search_document          TSVECTOR NOT NULL DEFAULT ''::tsvector,

    created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Common filter & cursor-pagination B-tree indexes
CREATE INDEX idx_cars_created_id ON cars (created_at DESC, id DESC);
CREATE INDEX idx_cars_updated_id ON cars (updated_at DESC, id DESC);
CREATE INDEX idx_cars_diecast_mfr ON cars (diecast_manufacturer_id);
CREATE INDEX idx_cars_vehicle_mfr ON cars (vehicle_manufacturer_id) WHERE vehicle_manufacturer_id IS NOT NULL;
CREATE INDEX idx_cars_scale ON cars (scale_id) WHERE scale_id IS NOT NULL;
CREATE INDEX idx_cars_series ON cars (series_id) WHERE series_id IS NOT NULL;
CREATE INDEX idx_cars_edition ON cars (edition_id) WHERE edition_id IS NOT NULL;
CREATE INDEX idx_cars_category ON cars (category_id) WHERE category_id IS NOT NULL;
CREATE INDEX idx_cars_location ON cars (location_id) WHERE location_id IS NOT NULL;
CREATE INDEX idx_cars_ownership_status ON cars (ownership_status);
CREATE INDEX idx_cars_release_year ON cars (release_year) WHERE release_year IS NOT NULL;
CREATE INDEX idx_cars_purchase_date ON cars (purchase_date) WHERE purchase_date IS NOT NULL;
CREATE INDEX idx_cars_active ON cars (created_at DESC, id DESC) WHERE archived_at IS NULL;
CREATE INDEX idx_cars_favourite ON cars (created_at DESC, id DESC) WHERE is_favourite = TRUE AND archived_at IS NULL;

-- Search & JSONB indexes
CREATE INDEX idx_cars_search_doc ON cars USING gin (search_document);
CREATE INDEX idx_cars_custom_attrs ON cars USING gin (custom_attributes jsonb_path_ops);
CREATE INDEX idx_cars_vehicle_model_trgm ON cars USING gin (vehicle_model gin_trgm_ops);
CREATE INDEX idx_cars_casting_number_trgm ON cars USING gin (casting_number gin_trgm_ops) WHERE casting_number IS NOT NULL;
CREATE INDEX idx_cars_product_number_trgm ON cars USING gin (product_number gin_trgm_ops) WHERE product_number IS NOT NULL;
CREATE INDEX idx_cars_colour_trgm ON cars USING gin (colour gin_trgm_ops) WHERE colour IS NOT NULL;
CREATE INDEX idx_cars_notes_trgm ON cars USING gin (notes gin_trgm_ops) WHERE notes IS NOT NULL;

CREATE TRIGGER trg_cars_updated_at
    BEFORE UPDATE ON cars
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Car images
-- ---------------------------------------------------------------------------

CREATE TABLE car_images (
    id           UUID PRIMARY KEY DEFAULT uuidv7(),
    car_id       UUID NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
    storage_key  TEXT NOT NULL UNIQUE CHECK (btrim(storage_key) <> ''),
    thumb_key    TEXT UNIQUE CHECK (thumb_key IS NULL OR btrim(thumb_key) <> ''),
    mime_type    TEXT NOT NULL CHECK (btrim(mime_type) <> ''),
    byte_size    BIGINT NOT NULL CHECK (byte_size > 0),
    width        INTEGER CHECK (width IS NULL OR width > 0),
    height       INTEGER CHECK (height IS NULL OR height > 0),
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_primary   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_car_images_car_id ON car_images (car_id, sort_order);
CREATE UNIQUE INDEX idx_car_images_one_primary
    ON car_images (car_id) WHERE is_primary = TRUE;

-- ---------------------------------------------------------------------------
-- Tags
-- ---------------------------------------------------------------------------

CREATE TABLE tags (
    id          UUID PRIMARY KEY DEFAULT uuidv7(),
    name        TEXT NOT NULL CHECK (btrim(name) <> ''),
    color       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_tags_name_ci ON tags (lower(btrim(name)));
CREATE TRIGGER trg_tags_updated_at
    BEFORE UPDATE ON tags
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE car_tags (
    car_id      UUID NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
    tag_id      UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (car_id, tag_id)
);
CREATE INDEX idx_car_tags_tag_id ON car_tags (tag_id);

-- ---------------------------------------------------------------------------
-- Full-text search document maintenance
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION compute_car_search_document(p_car_id UUID)
RETURNS TSVECTOR
LANGUAGE sql
STABLE
AS $$
    SELECT
        setweight(to_tsvector('english', coalesce(vm.name, '') || ' ' || coalesce(c.vehicle_model, '')), 'A') ||
        setweight(to_tsvector('english',
            coalesce(dm.name, '') || ' ' ||
            coalesce(s.name, '') || ' ' ||
            coalesce(e.name, '') || ' ' ||
            coalesce(c.casting_number, '') || ' ' ||
            coalesce(c.product_number, '')
        ), 'B') ||
        setweight(to_tsvector('english',
            coalesce(c.colour, '') || ' ' ||
            coalesce(c.livery, '') || ' ' ||
            coalesce(c.variant, '') || ' ' ||
            coalesce(tag_text.names, '')
        ), 'C') ||
        setweight(to_tsvector('english', coalesce(c.notes, '')), 'D')
    FROM cars c
    LEFT JOIN vehicle_manufacturers vm ON vm.id = c.vehicle_manufacturer_id
    LEFT JOIN diecast_manufacturers dm ON dm.id = c.diecast_manufacturer_id
    LEFT JOIN series s ON s.id = c.series_id
    LEFT JOIN editions e ON e.id = c.edition_id
    LEFT JOIN LATERAL (
        SELECT string_agg(t.name, ' ') AS names
        FROM car_tags ct
        INNER JOIN tags t ON t.id = ct.tag_id
        WHERE ct.car_id = c.id
    ) tag_text ON TRUE
    WHERE c.id = p_car_id;
$$;

CREATE OR REPLACE FUNCTION cars_update_search_doc()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_vm TEXT := '';
    v_dm TEXT := '';
    v_series TEXT := '';
    v_edition TEXT := '';
    v_tags TEXT := '';
BEGIN
    IF NEW.vehicle_manufacturer_id IS NOT NULL THEN
        SELECT name INTO v_vm FROM vehicle_manufacturers WHERE id = NEW.vehicle_manufacturer_id;
    END IF;
    SELECT name INTO v_dm FROM diecast_manufacturers WHERE id = NEW.diecast_manufacturer_id;
    IF NEW.series_id IS NOT NULL THEN
        SELECT name INTO v_series FROM series WHERE id = NEW.series_id;
    END IF;
    IF NEW.edition_id IS NOT NULL THEN
        SELECT name INTO v_edition FROM editions WHERE id = NEW.edition_id;
    END IF;
    IF TG_OP = 'UPDATE' THEN
        SELECT coalesce(string_agg(t.name, ' '), '') INTO v_tags
        FROM car_tags ct
        INNER JOIN tags t ON t.id = ct.tag_id
        WHERE ct.car_id = NEW.id;
    END IF;

    NEW.search_document :=
        setweight(to_tsvector('english', coalesce(v_vm, '') || ' ' || coalesce(NEW.vehicle_model, '')), 'A') ||
        setweight(to_tsvector('english',
            coalesce(v_dm, '') || ' ' ||
            coalesce(v_series, '') || ' ' ||
            coalesce(v_edition, '') || ' ' ||
            coalesce(NEW.casting_number, '') || ' ' ||
            coalesce(NEW.product_number, '')
        ), 'B') ||
        setweight(to_tsvector('english',
            coalesce(NEW.colour, '') || ' ' ||
            coalesce(NEW.livery, '') || ' ' ||
            coalesce(NEW.variant, '') || ' ' ||
            coalesce(v_tags, '')
        ), 'C') ||
        setweight(to_tsvector('english', coalesce(NEW.notes, '')), 'D');

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_cars_search_doc
    BEFORE INSERT OR UPDATE OF
        vehicle_model, vehicle_manufacturer_id, diecast_manufacturer_id,
        series_id, edition_id, casting_number, product_number,
        colour, livery, variant, notes
    ON cars
    FOR EACH ROW EXECUTE FUNCTION cars_update_search_doc();

CREATE OR REPLACE FUNCTION car_tags_refresh_search_doc()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    target_car UUID;
BEGIN
    target_car := CASE WHEN TG_OP = 'DELETE' THEN OLD.car_id ELSE NEW.car_id END;
    UPDATE cars
    SET search_document = coalesce(compute_car_search_document(target_car), ''::tsvector)
    WHERE id = target_car;
    RETURN NULL;
END;
$$;

CREATE TRIGGER trg_car_tags_search_doc
    AFTER INSERT OR DELETE ON car_tags
    FOR EACH ROW EXECUTE FUNCTION car_tags_refresh_search_doc();

-- ---------------------------------------------------------------------------
-- Custom attribute definitions
-- ---------------------------------------------------------------------------

CREATE TABLE custom_attribute_definitions (
    id           UUID PRIMARY KEY DEFAULT uuidv7(),
    key          TEXT NOT NULL CHECK (key ~ '^[a-z][a-z0-9_]*$'),
    label        TEXT NOT NULL CHECK (btrim(label) <> ''),
    value_type   TEXT NOT NULL
        CHECK (value_type IN ('text', 'number', 'boolean', 'date', 'single_select', 'multi_select')),
    options      JSONB NOT NULL DEFAULT '[]'::jsonb
        CHECK (jsonb_typeof(options) = 'array'),
    is_required  BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_custom_attr_defs_key ON custom_attribute_definitions (key);
CREATE TRIGGER trg_custom_attr_defs_updated_at
    BEFORE UPDATE ON custom_attribute_definitions
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Smart collections (saved dynamic filter JSON)
-- ---------------------------------------------------------------------------

CREATE TABLE smart_collections (
    id            UUID PRIMARY KEY DEFAULT uuidv7(),
    name          TEXT NOT NULL CHECK (btrim(name) <> ''),
    description   TEXT,
    filters       JSONB NOT NULL DEFAULT '{}'::jsonb
        CHECK (jsonb_typeof(filters) = 'object'),
    is_favourite  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_smart_collections_name_ci
    ON smart_collections (lower(btrim(name)));
CREATE TRIGGER trg_smart_collections_updated_at
    BEFORE UPDATE ON smart_collections
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Application settings
-- ---------------------------------------------------------------------------

CREATE TABLE settings (
    key         TEXT PRIMARY KEY CHECK (btrim(key) <> ''),
    value       JSONB NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TRIGGER trg_settings_updated_at
    BEFORE UPDATE ON settings
    FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- Migration ledger
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS schema_migrations (
    version     INTEGER PRIMARY KEY,
    name        TEXT NOT NULL,
    applied_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO schema_migrations (version, name)
VALUES (1, '0001_initial_schema')
ON CONFLICT (version) DO NOTHING;
