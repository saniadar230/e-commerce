-- supports upto 10 trillion
ALTER TABLE products
ALTER COLUMN price TYPE NUMERIC(18,2);