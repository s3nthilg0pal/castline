-- Castline — Development Seed Data (0001)
-- Representative brands, scales, editions, categories, storage hierarchy, tags,
-- custom attribute definitions, smart collections, settings, and sample cars.

-- Default settings
INSERT INTO settings (key, value) VALUES
    ('defaultCurrency', '"NZD"'::jsonb),
    ('collectionView', '"gallery"'::jsonb),
    ('galleryDensity', '"comfortable"'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Diecast manufacturers (Section 5.3)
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

-- Editions and classifications (Section 5.6)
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

-- Product series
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

-- Tags
INSERT INTO tags (name, color) VALUES
    ('JDM', 'red'),
    ('Le Mans', 'blue'),
    ('Liberty Walk', 'purple'),
    ('Opening Doors', 'green'),
    ('Carded', 'amber'),
    ('Loose', 'stone'),
    ('Signed', 'rose'),
    ('Grail', 'yellow')
ON CONFLICT DO NOTHING;

-- Custom attribute definitions
INSERT INTO custom_attribute_definitions (key, label, value_type, options, sort_order) VALUES
    ('wheel_type', 'Wheel Type', 'single_select', '["Plastic", "Real Riders", "Rubber", "Aero Disc"]'::jsonb, 10),
    ('card_type', 'Card Type', 'single_select', '["Long Card", "Short Card", "Boxed", "Acrylic Case"]'::jsonb, 20),
    ('case_code', 'Case Code', 'text', '[]'::jsonb, 30),
    ('steering_position', 'Steering Position', 'single_select', '["LHD", "RHD", "Center"]'::jsonb, 40),
    ('opening_doors', 'Opening Doors', 'boolean', '[]'::jsonb, 50)
ON CONFLICT DO NOTHING;

-- Hierarchical storage locations
DO $$
DECLARE
    loc_home UUID;
    loc_cab1 UUID;
    loc_cab2 UUID;
    loc_boxes UUID;
BEGIN
    INSERT INTO locations (name, location_type, description, short_code)
    VALUES ('Home', 'room', 'Main collection room', 'LOC-HOME')
    ON CONFLICT (short_code) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO loc_home;

    INSERT INTO locations (parent_id, name, location_type, description, capacity, short_code)
    VALUES (loc_home, 'Display Cabinet 1', 'cabinet', 'Glass wall cabinet — JDM & Porsche', 90, 'LOC-CAB1')
    ON CONFLICT (short_code) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO loc_cab1;

    INSERT INTO locations (parent_id, name, location_type, description, capacity, short_code)
    VALUES (loc_home, 'Display Cabinet 2', 'cabinet', 'Glass floor cabinet — Motorsport & Supercars', 60, 'LOC-CAB2')
    ON CONFLICT (short_code) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO loc_cab2;

    INSERT INTO locations (parent_id, name, location_type, description, short_code)
    VALUES (loc_home, 'Storage Boxes', 'custom', 'Climate-controlled closet storage', 'LOC-BOXES')
    ON CONFLICT (short_code) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO loc_boxes;

    INSERT INTO locations (parent_id, name, location_type, capacity, short_code) VALUES
        (loc_cab1, 'Shelf 1', 'shelf', 30, 'LOC-C1S1'),
        (loc_cab1, 'Shelf 2', 'shelf', 30, 'LOC-C1S2'),
        (loc_cab1, 'Shelf 3', 'shelf', 30, 'LOC-C1S3'),
        (loc_cab2, 'Shelf 1', 'shelf', 30, 'LOC-C2S1'),
        (loc_cab2, 'Shelf 2', 'shelf', 30, 'LOC-C2S2'),
        (loc_boxes, 'Box 1', 'box', 50, 'LOC-BOX1'),
        (loc_boxes, 'Box 2', 'box', 50, 'LOC-BOX2')
    ON CONFLICT (short_code) DO NOTHING;
END $$;

-- Smart collections
INSERT INTO smart_collections (name, description, filters, is_favourite) VALUES
    ('All Porsche Models', 'Every Porsche across all scales and brands', '{"vehicleManufacturer": "Porsche"}'::jsonb, TRUE),
    ('Mini GT 1:64', 'All Mini GT releases in 1:64 scale', '{"diecastManufacturer": "Mini GT", "scale": "1:64"}'::jsonb, TRUE),
    ('Treasure & Chase', 'Treasure Hunts, Super Treasure Hunts, and Chase pieces', '{"editions": ["Treasure Hunt", "Super Treasure Hunt", "Chase"]}'::jsonb, FALSE),
    ('Missing Photographs', 'Catalogued entries awaiting studio photos', '{"hasImages": false}'::jsonb, FALSE)
ON CONFLICT DO NOTHING;

-- Sample collection items (15 representative cars)
INSERT INTO cars (
    vehicle_manufacturer_id, vehicle_model, vehicle_generation, vehicle_year, category_id,
    colour, livery, country_of_origin,
    diecast_manufacturer_id, scale_id, series_id, casting_number, product_number,
    release_year, edition_id, variant, material, production_quantity, production_number,
    packaging_type, quantity, purchase_date, purchase_price, purchase_currency,
    purchased_from, vehicle_condition, packaging_condition, ownership_status,
    location_id, notes, custom_attributes, is_favourite, archived_at, short_code
)
SELECT
    vm.id, v.model, v.gen, v.vyear, cat.id,
    v.colour, v.livery, v.origin,
    dm.id, sc.id, ser.id, v.casting, v.prodno,
    v.ryear, ed.id, v.variant, v.material, v.pqty, v.pnum,
    v.pkg, v.qty, v.pdate::date, v.pprice, 'NZD',
    v.seller, v.vcond, v.pcond, v.status,
    loc.id, v.notes, v.attrs::jsonb, v.fav,
    CASE WHEN v.status = 'archived' THEN now() ELSE NULL END,
    v.code
FROM (VALUES
    ('Porsche', '911 GT3 RS', '992', 2023, 'Sports Car', 'Guards Red', NULL, 'Germany',
     'Mini GT', '1:64', 'Standard Release', NULL, 'MGT00641', 2024, 'Limited Edition', 'Weissach Package', 'Diecast', 3000, 1245,
     'Box', 1, '2025-03-14', 28.00, 'Hobby Lobby NZ', 'Mint', 'Mint', 'owned',
     'LOC-C1S1', 'Crisp tampo work and carbon wing weave.', '{"steering_position":"LHD","card_type":"Boxed"}', TRUE, 'CAR-0001'),

    ('Nissan', 'Skyline GT-R', 'BNR34', 1999, 'JDM', 'Bayside Blue', NULL, 'Japan',
     'Hot Wheels', '1:64', 'Car Culture', 'GRJ92', 'FPY86-959', 2024, 'Premium', 'Mountain Drifters', 'Metal/Metal', NULL, NULL,
     'Carded', 2, '2025-01-22', 12.99, 'The Warehouse', 'Mint', 'Near Mint', 'owned',
     'LOC-C1S1', 'Doubled up — one opened for display.', '{"wheel_type":"Real Riders","card_type":"Long Card","case_code":"2024-C"}', TRUE, 'CAR-0002'),

    ('Porsche', '911 Carrera RS 2.7', 'F-Series', 1973, 'Classic', 'Grand Prix White', 'Carrera Green', 'Germany',
     'Hot Wheels', '1:64', 'Mainline', 'HYX12', 'HTC18', 2025, 'Super Treasure Hunt', 'Spectraflame', 'Diecast/Plastic', NULL, NULL,
     'Carded', 1, '2025-04-02', 4.50, 'Kmart', 'Mint', 'Mint', 'owned',
     'LOC-BOX1', 'Peg hunt find in fresh case.', '{"wheel_type":"Real Riders","card_type":"Short Card","case_code":"2025-A"}', TRUE, 'CAR-0003'),

    ('Mazda', 'RX-7', 'FD3S', 1997, 'JDM', 'Competition Yellow', NULL, 'Japan',
     'Inno64', '1:64', 'Special Edition', NULL, 'IN64-RX7-YLW', 2024, 'Limited Edition', 'Spirit R Type A', 'Diecast', NULL, NULL,
     'Acrylic Case', 1, '2025-02-10', 39.00, 'Diecast NZ', 'Mint', 'Mint', 'owned',
     'LOC-C1S2', 'Includes display plinth and clear cover.', '{"card_type":"Acrylic Case","steering_position":"RHD"}', FALSE, 'CAR-0004'),

    ('Toyota', 'GR Supra', 'A90', 2022, 'GT / Touring', 'Matte White', 'HKS', 'Japan',
     'Tarmac Works', '1:64', 'Global64', NULL, 'T64G-024-HKS', 2024, 'Exclusive', 'Tokyo Auto Salon', 'Diecast', 1992, 412,
     'Box', 1, '2024-11-18', 32.50, 'Trade Me', 'Mint', 'Mint', 'owned',
     'LOC-C1S2', NULL, '{"steering_position":"RHD","card_type":"Boxed"}', FALSE, 'CAR-0005'),

    ('Ferrari', 'F40', 'F40', 1987, 'Supercar', 'Rosso Corsa', NULL, 'Italy',
     'Tomica', '1:64', 'Tomica Premium', NULL, 'TP-31', 2023, 'Regular', NULL, 'Diecast', NULL, NULL,
     'Box', 1, '2024-09-05', 14.00, 'Tokyo Import', 'Mint', 'Good', 'owned',
     'LOC-C2S1', 'Classic wedge profile, slight box corner wear.', '{"steering_position":"LHD","card_type":"Boxed"}', TRUE, 'CAR-0006'),

    ('Lamborghini', 'Countach LP5000 QV', 'Countach', 1985, 'Supercar', 'Bianco', NULL, 'Italy',
     'Autoart', '1:18', NULL, NULL, '74646', 2022, 'Limited Edition', NULL, 'Composite/Diecast', NULL, NULL,
     'Box', 1, '2024-06-12', 320.00, 'Model Cars NZ', 'Mint', 'Mint', 'owned',
     'LOC-C2S2', 'Full opening scissor doors and engine bay.', '{"opening_doors":true,"card_type":"Boxed"}', TRUE, 'CAR-0007'),

    ('Honda', 'Civic Type R', 'EK9', 1998, 'JDM', 'Championship White', NULL, 'Japan',
     'Mini GT', '1:64', 'Standard Release', NULL, 'MGT00412', 2023, 'Regular', NULL, 'Diecast', NULL, NULL,
     'Box', 1, '2024-08-21', 24.00, 'Hobby Lobby NZ', 'Mint', 'Mint', 'owned',
     'LOC-C1S3', NULL, '{"steering_position":"RHD","card_type":"Boxed"}', FALSE, 'CAR-0008'),

    ('McLaren', 'F1 GTR', 'F1', 1995, 'GT / Touring', 'Papaya Orange', 'Harrods #51', 'United Kingdom',
     'Kyosho', '1:64', NULL, NULL, 'K064-F1-51', 2019, 'Vintage', 'Le Mans 1995', 'Diecast', NULL, NULL,
     'Loose', 1, '2023-12-01', 45.00, 'Collector Swap', 'Near Mint', NULL, 'owned',
     'LOC-C2S1', 'Picked up loose at Auckland swap meet.', '{"steering_position":"Center"}', TRUE, 'CAR-0009'),

    ('BMW', 'M3', 'E30', 1989, 'GT / Touring', 'Alpinweiss', 'Warsteiner DTM', 'Germany',
     'Mini GT', '1:64', 'Standard Release', NULL, 'MGT00518', 2024, 'Chase', 'Mijo Exclusive Chase', 'Diecast', NULL, NULL,
     'Box', 1, '2025-05-01', 65.00, 'Diecast NZ', 'Mint', 'Mint', 'owned',
     'LOC-C2S1', 'Raw silver chase finish.', '{"card_type":"Boxed","steering_position":"LHD"}', TRUE, 'CAR-0010'),

    ('Ford', 'GT40 Mk II', 'Mk II', 1966, 'GT / Touring', 'Black', '#2 Le Mans', 'USA',
     'Hot Wheels', '1:64', 'Boulevard', 'HKF15', 'BLV-88', 2024, 'Premium', NULL, 'Metal/Metal', NULL, NULL,
     'Carded', 1, '2024-10-15', 14.50, 'Farmers', 'Mint', 'Mint', 'owned',
     'LOC-C2S1', NULL, '{"wheel_type":"Real Riders","card_type":"Long Card"}', FALSE, 'CAR-0011'),

    ('Porsche', '956', 'Group C', 1982, 'GT / Touring', 'White/Blue', 'Rothmans #1', 'Germany',
     'Matchbox', '1:64', 'Moving Parts', 'MB1291', 'FWD28', 2024, 'Regular', NULL, 'Diecast', NULL, NULL,
     'Carded', 1, '2025-01-05', 8.99, 'The Warehouse', 'Mint', 'Mint', 'owned',
     'LOC-BOX1', NULL, '{"opening_doors":false,"card_type":"Long Card"}', FALSE, 'CAR-0012'),

    ('Nissan', 'Fairlady Z', 'S30', 1971, 'JDM', 'Metallic Green', 'Kaido Racer', 'Japan',
     'Mini GT', '1:64', 'Kaido House', NULL, 'KHMG072', 2024, 'Limited Edition', 'V1', 'Diecast', NULL, NULL,
     'Box', 1, '2025-02-28', 38.00, 'Hobby Lobby NZ', 'Mint', 'Mint', 'owned',
     'LOC-C1S3', 'Opening hood with detailed L28 engine.', '{"opening_doors":true,"steering_position":"RHD"}', FALSE, 'CAR-0013'),

    ('Mercedes-Benz', '190E 2.5-16 Evo II', 'W201', 1990, 'GT / Touring', 'Blue Black Metallic', NULL, 'Germany',
     'Bburago', '1:24', NULL, NULL, 'BB-21098', 2023, 'Regular', NULL, 'Diecast', NULL, NULL,
     'Box', 1, '2024-04-11', 59.00, 'Model Cars NZ', 'Mint', 'Good', 'owned',
     'LOC-C2S2', NULL, '{"opening_doors":true}', FALSE, 'CAR-0014'),

    ('Chevrolet', 'Corvette C8.R', 'C8', 2021, 'GT / Touring', 'Yellow', '#3 Pratt & Miller', 'USA',
     'Maisto', '1:24', NULL, NULL, 'MS-31526', 2022, 'Regular', NULL, 'Diecast', NULL, NULL,
     'Box', 1, '2023-07-19', 48.00, 'Farmers', 'Near Mint', 'Good', 'archived',
     'LOC-BOX2', 'Archived example for filter testing.', '{"opening_doors":true}', FALSE, 'CAR-0015')
) AS v(
    vmfr, model, gen, vyear, cat, colour, livery, origin,
    dmfr, scale, series, casting, prodno, ryear, edition, variant, material, pqty, pnum,
    pkg, qty, pdate, pprice, seller, vcond, pcond, status,
    loc_code, notes, attrs, fav, code
)
JOIN vehicle_manufacturers vm ON vm.name = v.vmfr
JOIN diecast_manufacturers dm ON dm.name = v.dmfr
JOIN scales sc ON sc.label = v.scale
LEFT JOIN categories cat ON cat.name = v.cat
LEFT JOIN series ser ON ser.diecast_manufacturer_id = dm.id AND ser.name = v.series
LEFT JOIN editions ed ON ed.name = v.edition
LEFT JOIN locations loc ON loc.short_code = v.loc_code
ON CONFLICT (short_code) DO NOTHING;

-- Attach a few tags to sample cars
INSERT INTO car_tags (car_id, tag_id)
SELECT c.id, t.id
FROM (VALUES
    ('CAR-0001', 'Grail'),
    ('CAR-0002', 'JDM'),
    ('CAR-0002', 'Carded'),
    ('CAR-0003', 'Carded'),
    ('CAR-0004', 'JDM'),
    ('CAR-0006', 'Grail'),
    ('CAR-0009', 'Le Mans'),
    ('CAR-0009', 'Loose'),
    ('CAR-0011', 'Le Mans'),
    ('CAR-0013', 'JDM')
) AS pair(car_code, tag_name)
JOIN cars c ON c.short_code = pair.car_code
JOIN tags t ON t.name = pair.tag_name
ON CONFLICT DO NOTHING;
