export type Role = "owner" | "cashier";
export type Kind = "item" | "sauce" | "topping" | "addon";

export interface MenuItem {
  id: string;
  kind: Kind;
  category: string;
  name: string;
  variant: string;
  detail: string;
  price: number;
  hasOptions: boolean;
  star: boolean;
  active: boolean;
  sort: number;
}

export interface AddOn {
  name: string;
  price: number;
  qty: number;
}

export interface Line {
  key: string;
  itemId: string;
  name: string;
  detail: string;
  price: number;
  qty: number;
  sauces: string[];
  toppings: string[];
  addons: AddOn[];
}

export interface Sale {
  id: string;
  number: string;
  queue: number;
  createdAt: string;
  orderType: "dine_in" | "take_away";
  customer: string;
  lines: Line[];
  subtotal: number;
  discountType: "rp" | "percent";
  discountValue: number;
  discount: number;
  total: number;
  method: "cash" | "qris";
  paid: number;
  change: number;
  voidedAt: string | null;
  voidReason: string;
}

export type LocalSale = Sale & { pending: boolean };
