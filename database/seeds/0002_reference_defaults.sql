-- Castline — Production Reference Defaults (0002)
-- Idempotent starter reference data only (no sample cars, locations, or tags).

-- Default settings
INSERT INTO settings (key, value) VALUES
    ('defaultCurrency', '"NZD"'::jsonb),
    ('collectionView', '"gallery"'::jsonb),
    ('galleryDensity', '"comfortable"'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Diecast manufacturers
INSERT INTO diecast_manufacturers (name, country, website) VALUES
    ('Hot Wheels', 'USA', 'https://creations.mattel.com'),
    ('Matchbox', 'USA', 'https://creations.mattel.com'),
    ('Mini GT', 'Hong Kong', 'https://minigt.tsm-models.com'),
    ('Tomica', 'Japan', 'https://www.takaratomy.co.jp/products/tomica'),
    ('Inno64', 'Hong Kong', 'https://www.inno-models.com'),
    ('Tarmac Works', 'Hong Kong', 'https://www.tarmacworks.com'),
    ('Autoart', 'Hong Kong', 'https://autoartmodels.com'),
    ('Kyosho', 'Japan', 'https://dc.kyosho.com'),
    ('Bburago', 'Italy', 'https://www.bburago.com'),
    ('Maisto', 'USA', 'https://www.maisto.com')
ON CONFLICT DO NOTHING;

-- Vehicle manufacturers
INSERT INTO vehicle_manufacturers (name, country) VALUES
    ('Porsche', 'Germany'),
    ('Nissan', 'Japan'),
    ('Toyota', 'Japan'),
    ('Honda', 'Japan'),
    ('Mazda', 'Japan'),
    ('Ferrari', 'Italy'),
    ('Lamborghini', 'Italy'),
    ('McLaren', 'United Kingdom'),
    ('BMW', 'Germany'),
    ('Mercedes-Benz', 'Germany'),
    ('Ford', 'USA'),
    ('Chevrolet', 'USA')
ON CONFLICT DO NOTHING;

-- Scales
INSERT INTO scales (label, sort_order) VALUES
    ('1:64', 10),
    ('1:43', 20),
    ('1:24', 30),
    ('1:18', 40),
    ('1:12', 50)
ON CONFLICT DO NOTHING;

-- Editions and classifications
INSERT INTO editions (name, slug, color, is_system) VALUES
    ('Regular', 'regular', 'zinc', TRUE),
    ('Premium', 'premium', 'slate', TRUE),
    ('Limited Edition', 'limited-edition', 'amber', TRUE),
    ('Chase', 'chase', 'rose', TRUE),
    ('Treasure Hunt', 'treasure-hunt', 'emerald', TRUE),
    ('Super Treasure Hunt', 'super-treasure-hunt', 'yellow', TRUE),
    ('Exclusive', 'exclusive', 'indigo', TRUE),
    ('Convention Exclusive', 'convention-exclusive', 'violet', TRUE),
    ('Custom', 'custom', 'cyan', TRUE),
    ('Vintage', 'vintage', 'stone', TRUE)
ON CONFLICT DO NOTHING;

-- Categories
INSERT INTO categories (name) VALUES
    ('Sports Car'),
    ('Supercar'),
    ('GT / Touring'),
    ('JDM'),
    ('Muscle'),
    ('Rally'),
    ('Formula / Open Wheel'),
    ('Classic'),
    ('Off-Road / 4x4'),
    ('Concept')
ON CONFLICT DO NOTHING;

-- Popular product series
INSERT INTO series (diecast_manufacturer_id, name, description)
SELECT dm.id, v.name, v.descr
FROM (VALUES
    ('Hot Wheels', 'Mainline', 'Annual numbered mainline assortment'),
    ('Hot Wheels', 'Car Culture', 'Metal/metal premium series with Real Riders'),
    ('Hot Wheels', 'Boulevard', 'Premium pop-culture and collector castings'),
    ('Mini GT', 'Standard Release', 'Boxed 1:64 collector releases'),
    ('Mini GT', 'Kaido House', 'Kaido House collaboration series'),
    ('Tomica', 'Tomica Premium', 'Higher-detail 1:64/various Japanese releases'),
    ('Inno64', 'Special Edition', 'Detailed resin/diecast display models'),
    ('Tarmac Works', 'Global64', 'Licensed 1:64 global diecast line'),
    ('Matchbox', 'Moving Parts', 'Mainline castings with opening features')
) AS v(mfr, name, descr)
JOIN diecast_manufacturers dm ON dm.name = v.mfr
ON CONFLICT DO NOTHING;
