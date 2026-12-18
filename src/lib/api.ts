export type ApiResult<T = unknown> = { ok: boolean; status: number; data: T; error?: string };

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(`/api${path}`, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: opts.body ? { "Content-Type": "application/json" } : undefined,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      credentials: "same-origin",
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    return { ok: res.ok, status: res.status, data, error: res.ok ? undefined : (data as { error?: string }).error ?? "SERVER_ERROR" };
  } catch {
    return { ok: false, status: 0, data: {} as T, error: "SERVER_ERROR" };
  }
}

export type Product = {
  id: number;
  name: string;
  namePs: string | null;
  nameEn: string | null;
  description: string;
  descriptionPs: string | null;
  descriptionEn: string | null;
  categoryId: number | null;
  price: number;
  purchaseCost: number;
  salePrice: number | null;
  stock: number;
  images: string[];
  featured: boolean;
  active: boolean;
  ratingAvg: number;
  ratingCount: number;
  discountPercent: number;
  finalPrice: number;
};

export type Category = {
  id: number;
  name: string;
  namePs: string | null;
  nameEn: string | null;
  icon: string;
  sortOrder: number;
};

export type Customer = { id: number; name: string; phone: string; email: string | null; points: number; createdAt: string; businessStatus: string; businessExpiresAt: string | null };

export type OrderItem = { productId: number; name: string; price: number; qty: number; image: string | null };

export type Order = {
  id: number;
  code: string;
  name: string;
  phone: string;
  address: string;
  note: string | null;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  pointsUsed: number;
  couponCode: string | null;
  total: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
};
