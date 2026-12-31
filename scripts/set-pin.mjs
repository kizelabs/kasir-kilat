import { randomBytes, scryptSync } from "node:crypto";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import pg from "pg";

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL belum diisi di .env.local");
  process.exit(1);
}

let hidden = false;
const output = new Writable({
  write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk, encoding);
    done();
  },
});
const rl = createInterface({ input: process.stdin, output, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();

async function ask(label) {
  process.stdout.write(label);
  hidden = true;
  const { value = "" } = await lines.next();
  hidden = false;
  process.stdout.write("\n");
  if (!/^\d{6}$/.test(value)) {
    console.error("PIN harus 6 angka.");
    process.exit(1);
  }
  return value;
}

const owner = await ask("PIN pemilik (6 angka): ");
const cashier = await ask("PIN kasir (6 angka): ");
rl.close();
if (owner === cashier) {
  console.error("PIN pemilik dan kasir harus berbeda.");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
for (const [role, pin] of [["owner", owner], ["cashier", cashier]]) {
  const salt = randomBytes(16).toString("hex");
  await client.query(
    `insert into app_pins (role, salt, hash) values ($1, $2, $3)
     on conflict (role) do update set salt = $2, hash = $3`,
    [role, salt, scryptSync(pin, salt, 32).toString("hex")],
  );
}
await client.query("delete from sessions");
await client.end();
console.log("PIN tersimpan. Semua sesi lama dikeluarkan.");
