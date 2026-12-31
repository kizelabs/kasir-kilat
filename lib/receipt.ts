import { lineTotal, unitPrice } from "./calc.ts";
import { SHOP } from "./shop.ts";
import type { Line, Sale } from "./types.ts";

export const WIDTH = 32;

export interface PrintLine {
  text: string;
  center?: boolean;
  bold?: boolean;
  big?: boolean;
  tall?: boolean;
  huge?: boolean;
}

// Thermal printers only get printable ASCII; anything else would print as garbage.
const ascii = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");

function wrap(text: string, width: number) {
  const out: string[] = [];
  let current = "";
  for (let word of ascii(text).split(/\s+/).filter(Boolean)) {
    while (word.length > width) {
      if (current) out.push(current);
      current = "";
      out.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (!current) current = word;
    else if (current.length + 1 + word.length <= width) current += " " + word;
    else {
      out.push(current);
      current = word;
    }
  }
  if (current) out.push(current);
  return out;
}

function row(left: string, right: string): PrintLine[] {
  const parts = wrap(left, WIDTH - right.length - 1);
  const last = parts.pop() ?? "";
  return [
    ...parts.map((text) => ({ text })),
    { text: last.padEnd(WIDTH - right.length) + right },
  ];
}

const num = (n: number) => n.toLocaleString("id-ID");

const rule: PrintLine = { text: "-".repeat(WIDTH) };

function when(sale: Sale) {
  const date = new Date(sale.createdAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const orderType = (sale: Sale) => (sale.orderType === "dine_in" ? "Makan di tempat" : "Bawa pulang");

const callNumber = (sale: Sale): PrintLine => ({ text: String(sale.queue), center: true, bold: true, huge: true });

const customerLines = (sale: Sale) =>
  (sale.customer ? wrap(`Pelanggan: ${sale.customer}`, WIDTH) : []).map((text) => ({ text }));

function optionLines(line: Line, perPortion = "") {
  const options = [
    line.sauces.length ? `Saus: ${line.sauces.join(" + ")}` : "",
    line.toppings.length ? `Topping: ${line.toppings.join(", ")}` : "",
    ...line.addons.map((a) => `+ ${a.name} x${a.qty}${perPortion}`),
  ].filter(Boolean);
  return options.flatMap((option) => wrap(option, WIDTH - 2).map((text) => ({ text: "  " + text })));
}

export function kitchenLines(sale: Sale, reprint = false): PrintLine[] {
  const out: PrintLine[] = [{ text: "TIKET DAPUR", center: true, bold: true }];
  if (sale.voidedAt) out.push({ text: "*** DIBATALKAN ***", center: true, bold: true });
  if (reprint) out.push({ text: "(CETAK ULANG)", center: true, bold: true });
  out.push(callNumber(sale), { text: orderType(sale).toUpperCase(), center: true, bold: true });
  out.push(...customerLines(sale), { text: when(sale) }, rule);
  for (const line of sale.lines) {
    for (const text of wrap(`${line.qty} x ${line.name} ${line.detail}`, WIDTH)) out.push({ text, bold: true, tall: true });
    out.push(...optionLines(line, " per porsi"));
  }
  out.push(rule, { text: `Total: ${sale.lines.reduce((sum, l) => sum + l.qty, 0)} porsi` });
  return out;
}

export function receiptLines(sale: Sale, reprint = false): PrintLine[] {
  const out: PrintLine[] = [
    { text: SHOP.name, center: true, bold: true, big: true },
    { text: SHOP.tagline, center: true },
  ];
  if (sale.voidedAt) out.push({ text: "*** DIBATALKAN ***", center: true, bold: true });
  if (reprint) out.push({ text: "(cetak ulang)", center: true });
  out.push(rule, { text: "NOMOR PANGGILAN", center: true, bold: true }, callNumber(sale), rule);
  out.push({ text: `No: ${sale.number}` }, { text: when(sale) }, { text: orderType(sale) });
  out.push(...customerLines(sale), rule);
  for (const line of sale.lines) {
    for (const text of wrap(`${line.name} ${line.detail}`, WIDTH)) out.push({ text });
    out.push(...row(`  ${line.qty} x ${num(unitPrice(line))}`, num(lineTotal(line))));
    out.push(...optionLines(line));
  }
  out.push(rule);
  if (sale.discount) {
    out.push(...row("Subtotal", num(sale.subtotal)));
    const label = sale.discountType === "percent" ? `Diskon ${sale.discountValue}%` : "Diskon";
    out.push(...row(label, "-" + num(sale.discount)));
  }
  out.push(...row("TOTAL", num(sale.total)).map((l) => ({ ...l, bold: true })));
  if (sale.method === "cash") {
    out.push(...row("Tunai", num(sale.paid)), ...row("Kembali", num(sale.change)));
  } else {
    out.push(...row("QRIS", num(sale.total)));
  }
  out.push(
    rule,
    { text: "Terima kasih!", center: true },
    { text: SHOP.social, center: true },
    { text: SHOP.whatsapp, center: true },
  );
  return out;
}

export function escpos(lines: PrintLine[]) {
  const bytes: number[] = [0x1b, 0x40];
  for (const line of lines) {
    bytes.push(0x1b, 0x61, line.center ? 1 : 0);
    bytes.push(0x1b, 0x45, line.bold ? 1 : 0);
    bytes.push(0x1d, 0x21, line.huge ? 0x22 : line.big ? 0x11 : line.tall ? 0x01 : 0);
    for (const char of ascii(line.text)) bytes.push(char.charCodeAt(0));
    bytes.push(0x0a);
  }
  bytes.push(0x1b, 0x64, 3);
  return new Uint8Array(bytes);
}
