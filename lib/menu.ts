import type { AddOn, Line, MenuItem } from "./types.ts";

export interface Product {
  key: string;
  category: string;
  name: string;
  rows: MenuItem[];
}

export const itemName = (item: MenuItem) => [item.name, item.variant].filter(Boolean).join(" ");

/** Active menu rows that share a category and a name are sold behind one button. */
export function productsOf(menu: MenuItem[]) {
  const products = new Map<string, Product>();
  for (const item of menu) {
    if (item.kind !== "item" || !item.active) continue;
    const key = `${item.category}|${item.name}`;
    const product = products.get(key) ?? { key, category: item.category, name: item.name, rows: [] };
    product.rows.push(item);
    products.set(key, product);
  }
  return [...products.values()];
}

export function lineOf(
  item: MenuItem,
  qty = 1,
  sauces: string[] = [],
  toppings: string[] = [],
  addons: AddOn[] = [],
): Line {
  return {
    key: JSON.stringify([item.id, item.price, [...sauces].sort(), [...toppings].sort(), addons]),
    itemId: item.id,
    name: itemName(item),
    detail: item.detail,
    price: item.price,
    qty,
    sauces,
    toppings,
    addons,
  };
}
