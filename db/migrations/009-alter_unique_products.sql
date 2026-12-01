CREATE UNIQUE INDEX products_name_unique
ON products (LOWER(name))
WHERE is_deleted = false;