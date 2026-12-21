"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { api, type Customer } from "@/lib/api";
import { LANG_COOKIE, dictionaries, fmtNum, isRtl, type Lang } from "@/lib/i18n";

export type CartLine = { id: number; qty: number };

type Store = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: string) => string;
  err: (code?: string) => string;
  n: (v: number) => string;
  price: (v: number) => string;
  settings: Record<string, string>;
  customer: Customer | null;
  authLoaded: boolean;
  refreshCustomer: () => Promise<void>;
  logout: () => Promise<void>;
  cart: CartLine[];
  cartCount: number;
  addToCart: (id: number, qty?: number) => void;
  setQty: (id: number, qty: number) => void;
  removeFromCart: (id: number) => void;
  clearCart: () => void;
  wishIds: number[];
  toggleWish: (id: number) => Promise<void>;
  unread: number;
  markSeen: (maxId: number) => void;
  refreshNotifications: () => Promise<void>;
  toast: (msg: string) => void;
};

const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("Store missing");
  return c;
};

const CART_KEY = "azimi_cart";
const SEEN_KEY = "azimi_notif_seen";

export default function Providers({ initialLang, children }: { initialLang: Lang; children: ReactNode }) {
  const router = useRouter();
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [wishIds, setWishIds] = useState<number[]>([]);
  const [unread, setUnread] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latestNotif = useRef(0);

  const dict = dictionaries[lang];
  const t = useCallback((k: string) => dict[k] ?? dictionaries.fa[k] ?? k, [dict]);
  const err = useCallback((code?: string) => dict[`e_${code}`] ?? dict.e_SERVER_ERROR, [dict]);
  const n = useCallback((v: number) => fmtNum(v, lang), [lang]);
  const price = useCallback((v: number) => `${fmtNum(v, lang)} ${dict.afn}`, [lang, dict]);

  const toast = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2600);
  }, []);

  const setLang = useCallback((l: Lang) => {
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l;
    document.documentElement.dir = isRtl(l) ? "rtl" : "ltr";
    setLangState(l);
  }, []);

  const refreshCustomer = useCallback(async () => {
    const r = await api<{ customer: Customer | null }>("/auth/me");
    setCustomer(r.data.customer ?? null);
    setAuthLoaded(true);
  }, []);

  const refreshWish = useCallback(async () => {
    const r = await api<{ ids: number[] }>("/wishlist");
    setWishIds(r.data.ids ?? []);
  }, []);

  const refreshNotifications = useCallback(async () => {
    const r = await api<{ id: number }[]>("/notifications");
    if (!Array.isArray(r.data)) return;
    latestNotif.current = r.data[0]?.id ?? 0;
    const seen = Number(localStorage.getItem(SEEN_KEY) ?? 0);
    setUnread(r.data.filter((x) => x.id > seen).length);
  }, []);

  useEffect(() => {
    api<Record<string, string>>("/settings").then((r) => setSettings(r.data));
    refreshCustomer();
    refreshNotifications();
    try {
      setCart(JSON.parse(localStorage.getItem(CART_KEY) ?? "[]"));
    } catch {
      /* ignore */
    }
    setCartReady(true);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [refreshCustomer, refreshNotifications]);

  // Block copying, cutting, text selection and long-press menus across the website/app.
  // Keep normal editing and copying inside form fields available.
  useEffect(() => {
    const isEditable = (target: EventTarget | null) => {
      const el = target instanceof Element ? target : null;
      return !!el?.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]');
    };
n    const blockOutsideFields = (event: Event) => {
      if (!isEditable(event.target)) event.preventDefault();
    };
    document.addEventListener("copy", blockOutsideFields, true);
    document.addEventListener("cut", blockOutsideFields, true);
    document.addEventListener("contextmenu", blockOutsideFields, true);
    document.addEventListener("selectstart", blockOutsideFields, true);
    return () => {
      document.removeEventListener("copy", blockOutsideFields, true);
      document.removeEventListener("cut", blockOutsideFields, true);
      document.removeEventListener("contextmenu", blockOutsideFields, true);
      document.removeEventListener("selectstart", blockOutsideFields, true);
    };
  }, []);

  useEffect(() => {
    if (cartReady) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, cartReady]);

  useEffect(() => {
    if (!authLoaded) return;
    if (customer) refreshWish();
    else setWishIds([]);
  }, [customer, authLoaded, refreshWish]);

  const addToCart = useCallback(
    (id: number, qty = 1) => {
      setCart((c) => {
        const ex = c.find((l) => l.id === id);
        if (ex) return c.map((l) => (l.id === id ? { ...l, qty: Math.min(99, l.qty + qty) } : l));
        return [...c, { id, qty }];
      });
      toast(dict.added + " 🛒");
    },
    [toast, dict],
  );
  const setQty = useCallback(
    (id: number, qty: number) => setCart((c) => c.map((l) => (l.id === id ? { ...l, qty: Math.max(1, Math.min(99, qty)) } : l))),
    [],
  );
  const removeFromCart = useCallback((id: number) => setCart((c) => c.filter((l) => l.id !== id)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const toggleWish = useCallback(
    async (id: number) => {
      if (!customer) {
        toast(dict.login_required);
        router.push("/account");
        return;
      }
      if (wishIds.includes(id)) {
        setWishIds((w) => w.filter((x) => x !== id));
        await api(`/wishlist/${id}`, { method: "DELETE" });
      } else {
        setWishIds((w) => [...w, id]);
        await api("/wishlist", { body: { productId: id } });
      }
    },
    [customer, wishIds, toast, dict, router],
  );

  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST", body: {} });
    setCustomer(null);
    setWishIds([]);
    router.push("/");
  }, [router]);

  const markSeen = useCallback((maxId: number) => {
    localStorage.setItem(SEEN_KEY, String(maxId));
    setUnread(0);
  }, []);

  const value = useMemo<Store>(
    () => ({
      lang, setLang, t, err, n, price, settings, customer, authLoaded, refreshCustomer, logout,
      cart, cartCount: cart.reduce((s, l) => s + l.qty, 0), addToCart, setQty, removeFromCart, clearCart,
      wishIds, toggleWish, unread, markSeen, refreshNotifications, toast,
    }),
    [lang, setLang, t, err, n, price, settings, customer, authLoaded, refreshCustomer, logout, cart, addToCart, setQty, removeFromCart, clearCart, wishIds, toggleWish, unread, markSeen, refreshNotifications, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {msg && (
        <div className="fixed bottom-24 left-1/2 z-[100] -translate-x-1/2 rounded-full bg-navy-900 px-5 py-3 text-sm font-medium text-white shadow-2xl ring-1 ring-gold-400 md:bottom-8">
          {msg}
        </div>
      )}
    </Ctx.Provider>
  );
}
