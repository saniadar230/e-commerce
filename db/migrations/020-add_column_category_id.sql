ALTER TABLE products
ADD COLUMN category_id UUID NOT NULL
REFERENCES categories(id);
