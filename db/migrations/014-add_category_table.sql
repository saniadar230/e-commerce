CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    parent_id UUID references categories(id),
    name VARCHAR(100) NOT NULL CHECK (name ~ '^[a-zA-Z0-9 ''&-]+$'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_deleted  BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX categories_unique_name 
ON categories(LOWER(name)) WHERE is_deleted = false;

CREATE FUNCTION update_updated_at ()
RETURNS TRIGGER
AS $$
    BEGIN 
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
    END;
$$ LANGUAGE plpgsql; 

