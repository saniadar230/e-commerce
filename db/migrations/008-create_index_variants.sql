CREATE UNIQUE INDEX unique_variant_attribute
ON attributes (variant_id, LOWER(name));