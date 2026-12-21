import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { coupons, customers, products, reviews, type OrderItem } from "@/db/schema";

export function effectivePrice(p: { price: number; salePrice: number | null }) {
  return p.salePrice != null && p.salePrice > 0 && p.salePrice < p.price ? p.salePrice : p.price;
}

export function discountPercent(p: { price: number; salePrice: number | null }) {
  const e = effectivePrice(p);
  return e < p.price ? Math.round(((p.price - e) / p.price) * 100) : 0;
}

type ProductRow = typeof products.$inferSelect;

/** افزودن میانگین امتیاز و تعداد نظرات به محصولات */
export async function withRatings(rows: ProductRow[]) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  const agg = await db
    .select({
      productId: reviews.productId,
      avg: sql<number>`round(avg(${reviews.rating})::numeric, 1)::float`,
      n: sql<number>`count(*)::int`,
    })
    .from(reviews)
    .where(inArray(reviews.productId, ids))
    .groupBy(reviews.productId);
  const map = new Map(agg.map((a) => [a.productId, a]));
  return rows.map((r) => ({
    ...r,
    ratingAvg: map.get(r.id)?.avg ?? 0,
    ratingCount: map.get(r.id)?.n ?? 0,
    discountPercent: discountPercent(r),
    finalPrice: effectivePrice(r),
  }));
}

export type QuoteInput = {
  items: { id: number; qty: number }[];
  couponCode?: string | null;
  usePoints?: boolean;
  customerId?: number | null;
};

export class ShopError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

/** محاسبه قیمت سمت سرور (قابل اعتماد) */
export async function calcOrder(input: QuoteInput) {
  const wanted = new Map<number, number>();
  const items = Array.isArray(input.items) ? input.items : [];
  for (const raw of items) {
    if (!raw || typeof raw !== "object") throw new ShopError("INVALID_CART_ITEM");
    const item = raw as { id?: unknown; qty?: unknown };
    const id = Number(item.id);
    const qty = Number(item.qty);
    if (!Number.isInteger(id) || id < 1 || !Number.isInteger(qty) || qty < 1) {
      throw new ShopError("INVALID_CART_ITEM");
    }
    wanted.set(id, Math.min((wanted.get(id) ?? 0) + qty, 99));
  }
  if (!wanted.size) throw new ShopError("EMPTY_CART");

  const rows = await db
    .select()
    .from(products)
    .where(and(inArray(products.id, [...wanted.keys()]), eq(products.active, true)));

  if (rows.length !== wanted.size) throw new ShopError("PRODUCT_UNAVAILABLE", 409);

  const lines: OrderItem[] = [];
  const problems: { id: number; name: string; stock: number }[] = [];
  for (const p of rows) {
    const qty = wanted.get(p.id)!;
    if (qty > p.stock) problems.push({ id: p.id, name: p.name, stock: p.stock });
    lines.push({
      productId: p.id,
      name: p.name,
      price: effectivePrice(p),
      qty,
      image: p.images[0] ?? null,
    });
  }
  if (!lines.length) throw new ShopError("EMPTY_CART");

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);

  let discount = 0;
  let couponCode: string | null = null;
  let couponError: string | null = null;
  if (input.couponCode && input.couponCode.trim()) {
    const code = input.couponCode.trim().toUpperCase();
    const [c] = await db.select().from(coupons).where(eq(coupons.code, code)).limit(1);
    if (!c || !c.active) couponError = "COUPON_INVALID";
    else if (c.expiresAt && c.expiresAt.getTime() < Date.now()) couponError = "COUPON_EXPIRED";
    else if (c.maxUses > 0 && c.used >= c.maxUses) couponError = "COUPON_USED_UP";
    else if (subtotal < c.minOrder) couponError = "COUPON_MIN";
    else {
      discount = c.type === "percent" ? Math.floor((subtotal * Math.min(c.value, 100)) / 100) : c.value;
      discount = Math.min(discount, subtotal);
      couponCode = c.code;
    }
  }

  let pointsUsed = 0;
  let pointsBalance = 0;
  if (input.customerId) {
    const [cu] = await db.select({ points: customers.points }).from(customers).where(eq(customers.id, input.customerId));
    pointsBalance = cu?.points ?? 0;
    if (input.usePoints) pointsUsed = Math.min(pointsBalance, subtotal - discount);
  }

  const total = Math.max(0, subtotal - discount - pointsUsed);
  const pointsEarned = input.customerId ? Math.floor(total / 100) : 0;
  return { lines, subtotal, discount, couponCode, couponError, pointsUsed, pointsBalance, pointsEarned, total, problems };
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function genOrderCode() {
  let s = "";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  for (const b of bytes) s += ALPHABET[b % ALPHABET.length];
  return `AZ-${s}`;
}
