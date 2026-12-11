ALTER TABLE categories
ADD COLUMN code VARCHAR(30)
CHECK (LENGTH(code) >= 1)
CHECK (code ~ '^[a-zA-Z0-9_-]+$')
CHECK (code = LOWER(code));


CREATE UNIQUE INDEX unique_code
ON categories (LOWER(code));