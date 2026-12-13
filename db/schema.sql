DROP TABLE IF EXISTS courier_locations, orders, couriers, customers, restaurants CASCADE;

CREATE TABLE restaurants (
  id serial PRIMARY KEY,
  name text NOT NULL,
  cuisine text NOT NULL,
  place_id int NOT NULL,
  address text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  menu jsonb NOT NULL
);

CREATE TABLE customers (
  id serial PRIMARY KEY,
  name text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  address text NOT NULL,
  place_id int NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE couriers (
  id serial PRIMARY KEY,
  name text NOT NULL,
  phone text NOT NULL,
  vehicle text NOT NULL,
  active boolean NOT NULL DEFAULT true
);

CREATE TABLE orders (
  id serial PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customers(id),
  restaurant_id int NOT NULL REFERENCES restaurants(id),
  courier_id int REFERENCES couriers(id),
  status text NOT NULL DEFAULT 'placed',
  items jsonb NOT NULL,
  total_cents int NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz
);

CREATE TABLE courier_locations (
  id bigserial PRIMARY KEY,
  courier_id int NOT NULL REFERENCES couriers(id),
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX orders_status_idx ON orders(status);
