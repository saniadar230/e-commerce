-- ========================== add timestamps to customer_credentials ==========================

alter table customer_credentials
    -- when the credentials row was created
    add column created_at timestamptz not null default now(),

    -- when it was last changed (e.g. password change)
    add column updated_at timestamptz not null default now();