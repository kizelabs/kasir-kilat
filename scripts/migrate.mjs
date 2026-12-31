import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL belum diisi di .env.local");
  process.exit(1);
}

const schema = `
create table if not exists menu_items (
  id text primary key,
  kind text not null check (kind in ('item', 'sauce', 'topping', 'addon')),
  category text not null default '',
  name text not null,
  variant text not null default '',
  detail text not null default '',
  price integer not null default 0 check (price >= 0),
  has_options boolean not null default false,
  star boolean not null default false,
  active boolean not null default true,
  sort integer not null default 0
);
create table if not exists sales (
  id uuid primary key,
  number text not null,
  created_at timestamptz not null,
  total integer not null,
  method text not null check (method in ('cash', 'qris')),
  data jsonb not null,
  voided_at timestamptz,
  void_reason text not null default '',
  received_at timestamptz not null default now()
);
create index if not exists sales_created_at on sales (created_at);
create table if not exists app_pins (
  role text primary key check (role in ('owner', 'cashier')),
  salt text not null,
  hash text not null
);
create table if not exists sessions (
  token_hash text primary key,
  role text not null,
  expires_at timestamptz not null
);
create table if not exists login_attempts (
  ip text not null,
  at timestamptz not null default now()
);
`;

// [category, name, variant, has sauce and add-on options, [portion, price, best seller]]
const menu = [
  ["Dim Sum", "Dimsum", "Original", false, [["isi 3 pcs", 15000], ["isi 6 pcs", 30000, true], ["isi 10 pcs", 50000]]],
  ["Dim Sum", "Dimsum", "Varian", true, [["isi 4 pcs", 25000], ["isi 6 pcs", 35000, true], ["isi 8 pcs", 45000], ["isi 16 pcs", 90000]]],
  ["Dim Sum", "Dimsum", "Kuah Keju", false, [["isi 4 pcs", 23000, true]]],
  ["Dim Sum", "Wonton", "Kering", false, [["isi 5 pcs", 15000, true]]],
  ["Dim Sum", "Wonton", "Kuah", false, [["isi 5 pcs", 18000]]],
  ["Dim Sum", "Wonton", "Kuah Keju", false, [["isi 5 pcs", 20000]]],
  ["Dim Sum", "Wonton", "Pan Fried", false, [["isi 5 pcs", 15000]]],
  ["Dim Sum", "Wonton", "Varian", true, [["isi 5 pcs", 20000]]],
  ["Dim Sum", "Gyoza", "Pan Fried", false, [["isi 5 pcs", 15000, true]]],
  ["Dim Sum", "Gyoza", "Kuah Keju", false, [["isi 5 pcs", 20000]]],
  ["Dim Sum", "Gyoza", "Varian", true, [["isi 5 pcs", 20000]]],
  ["Dim Sum", "Mix Gyoza Wonton", "", true, [["isi 5 pcs", 20000, true]]],
  ["Dim Sum", "3 Dimsum + 2 Gyoza", "", true, [["isi 5 pcs", 25000, true]]],
  ["Dim Sum", "3 Dimsum + 2 Wonton", "", true, [["isi 5 pcs", 25000]]],
  ["Dim Sum", "Mie", "Kering Chili Oil", false, [["", 18000]]],
  ["Dim Sum", "Mie", "Kuah Creamy Keju", false, [["", 20000, true]]],
  ["Side Dish", "Tortilla Cheese Sandwich", "", false, [["", 15000]]],
  ["Side Dish", "Chicken Roll", "", false, [["", 20000]]],
  ["Minuman", "Air Mineral", "", false, [["", 5000]]],
  ["Minuman", "Es Batu Cup", "", false, [["", 2000]]],
];

const extras = [
  ["sauce", ["Mentai", 0], ["Truffle Mayo", 0], ["Mayo Cheese Boom", 0]],
  ["topping", ["Nori Flakes", 0], ["Wijen", 0], ["Chili Flake", 0], ["Katsuobushi", 0]],
  ["addon", ["Keju Slice", 3000], ["Pepperoni", 1000]],
];

// Seed ids follow the order of insertion, so menu added later goes here to keep existing ids unchanged.
const added = [["Minuman", "Es Teh", 8000]];

const client = new pg.Client({ connectionString: url });
await client.connect();
await client.query(schema);

const insert = `insert into menu_items (id, kind, category, name, variant, detail, price, has_options, star, sort)
  values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (id) do nothing`;
let sort = 0;
for (const [category, name, variant, hasOptions, portions] of menu) {
  for (const [detail, price, star = false] of portions) {
    sort += 10;
    await client.query(insert, [`menu-${sort}`, "item", category, name, variant, detail, price, hasOptions, star, sort]);
  }
}
for (const [kind, ...items] of extras) {
  for (const [name, price] of items) {
    sort += 10;
    await client.query(insert, [`menu-${sort}`, kind, "", name, "", "", price, false, false, sort]);
  }
}
for (const [category, name, price] of added) {
  sort += 10;
  await client.query(insert, [`menu-${sort}`, "item", category, name, "", "", price, false, false, sort]);
}
const { rows } = await client.query("select count(*)::int as n from menu_items");
await client.end();
console.log(`Tabel siap. ${rows[0].n} baris menu.`);
