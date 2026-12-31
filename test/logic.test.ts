import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { cashSuggestions, discountOf, lineTotal } from "../lib/calc.ts";
import { computeFlyArcPoints, springSamples } from "../lib/client/motion.ts";
import { filterHistorySales, findRecentDuplicate, isWithinCashierRange, totalPortions } from "../lib/history.ts";
import { lineOf, productsOf } from "../lib/menu.ts";
import { escpos, kitchenLines, receiptLines, WIDTH } from "../lib/receipt.ts";
import { sheetData, summarize } from "../lib/report.ts";
import { THERMER_SCHEME, thermerPrintUrl, toThermerJson } from "../lib/thermer.ts";
import { buildPublishRequest, REALTIME_CHANNEL, signChannelAuth } from "../lib/server/realtime.ts";
import { validSale } from "../lib/server/validate.ts";
import type { Line, MenuItem, Sale } from "../lib/types.ts";

const line: Line = {
  key: "a",
  itemId: "menu-20",
  name: "3 Dimsum + 2 Wonton",
  detail: "isi 5 pcs",
  price: 25000,
  qty: 2,
  sauces: ["Mentai", "Truffle Mayo"],
  toppings: ["Wijen"],
  addons: [{ name: "Keju Slice", price: 3000, qty: 2 }, { name: "Pepperoni", price: 1000, qty: 1 }],
};

const sale: Sale = {
  id: "0b0f6f0e-6f2a-4c57-9a55-1d2a3b4c5d6e",
  number: "261231-AB-001",
  queue: 1,
  createdAt: "2026-12-31T05:00:00.000Z",
  orderType: "dine_in",
  customer: "Budi Ñandú 🥟 dengan nama yang panjang sekali",
  lines: [line],
  subtotal: 64000,
  discountType: "percent",
  discountValue: 10,
  discount: 6400,
  total: 57600,
  method: "cash",
  paid: 100000,
  change: 42400,
  voidedAt: null,
  voidReason: "",
};

test("add-ons are priced per portion", () => {
  assert.equal(lineTotal(line), 64000);
});

test("discount never exceeds the subtotal", () => {
  assert.equal(discountOf(20000, "rp", 50000), 20000);
  assert.equal(discountOf(20000, "percent", 150), 20000);
  assert.equal(discountOf(20000, "rp", -1), 0);
});

test("cash suggestions are above the total, ordered and unique", () => {
  assert.deepEqual(cashSuggestions(57600), [60000, 100000, 200000]);
  assert.deepEqual(cashSuggestions(23000), [30000, 40000, 50000, 100000]);
  assert.deepEqual(cashSuggestions(250000), [260000, 300000]);
});

test("every receipt line fits 58mm paper and is plain ASCII", () => {
  const lines = receiptLines(sale, true);
  for (const { text } of lines) {
    assert.ok(text.length <= WIDTH, `too wide: ${text}`);
    assert.match(text, /^[\x20-\x7e]*$/);
  }
  assert.ok(lines.some((l) => l.text.startsWith("TOTAL") && l.text.endsWith("57.600")));
  assert.ok(lines.some((l) => l.text.startsWith("Kembali") && l.text.endsWith("42.400")));
});

test("the receipt and the kitchen ticket show the call number, the ticket without prices", () => {
  const called = { ...sale, queue: 42 };
  const ticket = kitchenLines(called);
  for (const lines of [receiptLines(called), ticket]) {
    assert.ok(lines.some((l) => l.text === "42" && l.huge));
    for (const { text } of lines) assert.ok(text.length <= WIDTH, `too wide: ${text}`);
  }
  const text = ticket.map((l) => l.text).join("\n");
  assert.match(text, /2 x 3 Dimsum \+ 2 Wonton/);
  assert.match(text, /\+ Keju Slice x2 per porsi/);
  assert.doesNotMatch(text, /\d\.\d{3}|TOTAL|Kembali/);
});

test("printer bytes start with reset and contain no other control codes from text", () => {
  const bytes = escpos([{ text: "a\u001b@b" }]);
  assert.deepEqual([...bytes.slice(0, 2)], [0x1b, 0x40]);
  assert.equal([...bytes].filter((b) => b === 0x1b).length, 4);
});

test("server rejects tampered totals", () => {
  assert.equal(validSale(sale), true);
  assert.equal(validSale({ ...sale, total: 1000 }), false);
  assert.equal(validSale({ ...sale, paid: 1000, change: -56600 }), false);
  assert.equal(validSale({ ...sale, lines: [] }), false);
  assert.equal(validSale({ ...sale, id: "1" }), false);
});

test("voided sales are left out of revenue", () => {
  const report = summarize([sale, { ...sale, id: "x", method: "qris", voidedAt: sale.createdAt }]);
  assert.equal(report.revenue, 57600);
  assert.equal(report.count, 1);
  assert.equal(report.voided, 1);
  assert.equal(report.qris, 0);
  assert.deepEqual(report.best, [{ name: "3 Dimsum + 2 Wonton isi 5 pcs", qty: 2, total: 64000 }]);
});

test("Excel rows keep amounts as numbers and typed text as text", () => {
  const [header, row] = sheetData([{ ...sale, customer: "=1+1" }]);
  assert.equal(row.length, header.length);
  assert.deepEqual(row[1], { type: Number, value: 1 });
  assert.deepEqual(row[5], { type: String, value: "=1+1" });
  assert.deepEqual(row[9], { type: Number, value: 57600 });
});

const item = (id: string, name: string, variant: string, detail = "isi 5 pcs", active = true): MenuItem => ({
  id, kind: "item", category: "Dim Sum", name, variant, detail, price: 20000, hasOptions: false, star: false, active, sort: 1,
});
const menu = [
  item("a", "Wonton", "Kering"),
  item("b", "Wonton", "Kuah Keju"),
  item("c", "Gyoza", "Pan Fried"),
  item("d", "Gyoza", "Kuah Keju", "isi 5 pcs", false),
];

test("rows with the same name become one product and hidden rows are left out", () => {
  const products = productsOf(menu);
  assert.deepEqual(products.map((p) => [p.name, p.rows.map((r) => r.id)]), [["Wonton", ["a", "b"]], ["Gyoza", ["c"]]]);
});

test("a line carries the variant in its name and ignores the order options were picked", () => {
  const first = lineOf(menu[0], 1, ["Mentai", "Truffle Mayo"]);
  assert.equal(first.name, "Wonton Kering");
  assert.equal(first.key, lineOf(menu[0], 3, ["Truffle Mayo", "Mentai"]).key);
  assert.notEqual(first.key, lineOf(menu[1], 1, ["Mentai", "Truffle Mayo"]).key);
});

test("cashier history range allows recent 14 days and blocks older or invalid ranges", () => {
  const now = Date.parse("2026-12-31T10:00:00.000Z");
  const dayMs = 86_400_000;
  assert.equal(isWithinCashierRange(now - dayMs, now, now), true);
  assert.equal(isWithinCashierRange(now - 14 * dayMs, now, now), true);
  assert.equal(isWithinCashierRange(now - 20 * dayMs, now, now), false);
  assert.equal(isWithinCashierRange(now, now - dayMs, now), false);
});

test("history filter supports print status and search by queue, customer, or menu item", () => {
  const second: Sale = {
    ...sale,
    id: "1b0f6f0e-6f2a-4c57-9a55-1d2a3b4c5d6f",
    number: "261231-AB-002",
    queue: 2,
    customer: "Siti",
    orderType: "take_away",
    method: "qris",
    lines: [{ ...line, name: "Gyoza Pan Fried", detail: "isi 5 pcs", sauces: [], toppings: [], addons: [] }],
  };
  const voided: Sale = {
    ...sale,
    id: "2b0f6f0e-6f2a-4c57-9a55-1d2a3b4c5d60",
    number: "261231-AB-003",
    queue: 3,
    customer: "Andi",
    voidedAt: sale.createdAt,
    voidReason: "Salah ketik",
  };
  const printed = {
    [sale.id]: { nota: true, dapur: false },
  };
  const list = [voided, second, sale];

  assert.deepEqual(
    filterHistorySales(list, { query: "", printFilter: "unprinted", printed }).map((s) => s.queue),
    [2],
  );
  assert.deepEqual(
    filterHistorySales(list, { query: "", printFilter: "kitchen", printed }).map((s) => s.queue),
    [2, 1],
  );
  assert.deepEqual(
    filterHistorySales(list, { query: "#2", printFilter: "all", printed }).map((s) => s.queue),
    [2],
  );
  assert.deepEqual(
    filterHistorySales(list, { query: "gyoza", printFilter: "all", printed }).map((s) => s.queue),
    [2],
  );
  assert.deepEqual(
    filterHistorySales(list, { query: "mentai", printFilter: "all", printed }).map((s) => s.queue),
    [3, 1],
  );
  assert.equal(totalPortions(sale), 2);
});

test("every icon name in Icon.tsx exists in public/icons.svg", () => {
  const iconSource = fs.readFileSync(new URL("../components/Icon.tsx", import.meta.url), "utf8");
  const sprite = fs.readFileSync(new URL("../public/icons.svg", import.meta.url), "utf8");
  const names = [...iconSource.matchAll(/\|\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.ok(names.length > 0);
  for (const name of names) {
    assert.ok(sprite.includes(`id="${name}"`), `missing symbol id="${name}" in public/icons.svg`);
  }
});

test("spring samples start at 0, overshoot slightly, and settle at 1", () => {
  const samples = springSamples({ stiffness: 320, damping: 22, mass: 1, steps: 36 });
  assert.equal(samples[0], 0);
  assert.equal(samples[samples.length - 1], 1);
  assert.ok(Math.max(...samples) > 1, "expected slight spring overshoot");
});

test("fly-to-cart arc lifts above the straight line and ends on target", () => {
  const points = computeFlyArcPoints({ x: 100, y: 400 }, { x: 40, y: 760 }, 20);
  assert.equal(points[0].x, 100);
  assert.equal(points[0].y, 400);
  assert.equal(points[points.length - 1].x, 40);
  assert.equal(points[points.length - 1].y, 760);
  assert.ok(points.some((p) => p.y < 400), "expected parabolic lift above start point");
});

test("thermer iOS schema encodes receipt lines as keyed PrintEntry JSON under thermer://?data=", () => {
  const lines = kitchenLines({ ...sale, queue: 7 });
  const json = toThermerJson(lines);
  assert.equal(json["0"].type, 0);
  assert.equal(json["0"].content, "TIKET DAPUR");
  assert.equal(json["0"].bold, 1);
  assert.equal(json["0"].align, 1);
  const callEntry = Object.values(json).find((e) => e.content === "7");
  assert.ok(callEntry);
  assert.equal(callEntry.format, 2);

  const url = thermerPrintUrl(lines);
  assert.ok(url.startsWith(`${THERMER_SCHEME}?data=`));
  const decoded = JSON.parse(decodeURIComponent(url.slice(`${THERMER_SCHEME}?data=`.length)));
  assert.deepEqual(decoded, json);
});

test("pusher auth and event publish signatures match Pusher Channels specification", () => {
  const auth = signChannelAuth("1234.5678", REALTIME_CHANNEL, "appkey", "appsecret");
  assert.match(auth, /^appkey:[0-9a-f]{64}$/);
  assert.equal(auth, signChannelAuth("1234.5678", REALTIME_CHANNEL, "appkey", "appsecret"));

  const req = buildPublishRequest(
    { appId: "2223564", key: "appkey", secret: "appsecret", cluster: "ap1" },
    "sales:updated",
    { count: 2 },
    1700000000,
  );
  assert.ok(req.url.startsWith("https://api-ap1.pusher.com/apps/2223564/events?"));
  assert.match(req.url, /auth_key=appkey&auth_timestamp=1700000000&auth_version=1\.0&body_md5=[0-9a-f]{32}&auth_signature=[0-9a-f]{64}$/);
  assert.deepEqual(JSON.parse(req.body), {
    name: "sales:updated",
    channels: [REALTIME_CHANNEL],
    data: JSON.stringify({ count: 2 }),
  });
});

test("duplicate guard catches identical recent orders within 2 minutes and ignores voided or older ones", () => {
  const baseMs = Date.parse("2027-01-01T00:05:30.000Z");
  const recentSale: Sale = { ...sale, createdAt: new Date(baseMs).toISOString() };
  const voidedSale: Sale = { ...recentSale, id: "v", voidedAt: new Date(baseMs + 5000).toISOString() };

  // Same cart + total 45s later -> flagged
  assert.equal(findRecentDuplicate([recentSale], [line], sale.total, baseMs + 45_000)?.id, recentSale.id);
  // Voided sale -> ignored
  assert.equal(findRecentDuplicate([voidedSale], [line], sale.total, baseMs + 45_000), null);
  // Different total -> ignored
  assert.equal(findRecentDuplicate([recentSale], [line], sale.total + 1000, baseMs + 45_000), null);
  // Older than 2 minutes -> ignored
  assert.equal(findRecentDuplicate([recentSale], [line], sale.total, baseMs + 125_000), null);
});
