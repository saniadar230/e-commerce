-- ========================== customer credentials =============================
-- ========================== one to one with customers ========================\

create table customer_credentials (
    -- pk+fk together == one to one
    -- pk === only one row per customer 
    -- fk === must be an axisting customer
    customer_id     UUID primary key 
                    references customers(id),

    password_hash   TEXT not null,

    role            TEXT not null DEFAULT 'customer'
                    check (role IN ('customer', 'admin'))
);



-- CHECK (role = 'customer' OR role = 'admin')  same as upper query