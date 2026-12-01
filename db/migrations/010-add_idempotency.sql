CREATE TABLE idempotency_keys (
    key UUID PRIMARY KEY,
    order_id UUID REFERENCES orders(id),
    created_at TIMESTAMP DEFAULT NOW()
);