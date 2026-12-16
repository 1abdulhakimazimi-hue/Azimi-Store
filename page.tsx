"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/components/Providers";
import { Img, PageTitle, StatusBadge } from "@/components/ui";
import { api, type OrderItem } from "@/lib/api";
import { fmtDate } from "@/lib/i18n";

type Tracked = {
  code: string;
  status: string;
  createdAt: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  pointsUsed: number;
  total: number;
  paymentStatus: string;
};

const STEPS = ["new", "preparing", "shipped", "delivered"];

function Track() {
  const { t, lang, price, n, err } = useStore();
  const sp = useSearchParams();
  const [code, setCode] = useState(sp.get("code") ?? "");
  const [res, setRes] = useState<Tracked | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const search = useCallback(
    async (c: string) => {
      if (!c.trim()) return;
      setBusy(true);
      setError("");
      const r = await api<Tracked>(`/orders/track?code=${encodeURIComponent(c.trim())}`);
      setBusy(false);
      if (!r.ok) {
        setRes(null);
        setError(err(r.error));
      } else setRes(r.data);
    },
    [err],
  );

  useEffect(() => {
    const c = sp.get("code");
    if (c) search(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const idx = res ? STEPS.indexOf(res.status) : -1;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <PageTitle>📦 {t("track_title")}</PageTitle>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          search(code);
        }}
        className="card flex gap-2 p-3"
      >
        <input className="field" dir="ltr" placeholder={t("track_ph")} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        <button disabled={busy} className="btn-gold shrink-0 rounded-xl px-6">{t("track_btn")}</button>
      </form>
      {error && <p className="mt-4 rounded-xl bg-red-50 p-4 text-center font-semibold text-red-600">{error}</p>}
      {res && (
        <div className="card mt-5 space-y-5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs text-navy-400">{t("order_code")}</div>
              <div className="text-2xl font-black tracking-wider text-navy-900" dir="ltr">{res.code}</div>
            </div>
            <StatusBadge status={res.status} />
          </div>
          {res.status !== "cancelled" ? (
            <div className="flex items-start">
              {STEPS.map((s, i) => (
                <div key={s} className="relative flex flex-1 flex-col items-center text-center">
                  {i > 0 && <div className={`absolute top-4 h-1 w-full ${i <= idx ? "bg-gold-400" : "bg-navy-100"}`} style={{ insetInlineEnd: "50%" }} />}
                  <div className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ${i <= idx ? "bg-gold-400 text-navy-900" : "bg-navy-100 text-navy-300"}`}>
                    {i <= idx ? "✓" : n(i + 1)}
                  </div>
                  <span className={`mt-2 text-[11px] leading-tight sm:text-xs ${i <= idx ? "font-bold text-navy-800" : "text-navy-300"}`}>{t(`st_${s}`)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center font-bold text-red-600">{t("st_cancelled")}</p>
          )}
          <div className="text-sm text-navy-500">{t("placed_at")}: {fmtDate(res.createdAt, lang)}</div>
          <div className="divide-y divide-navy-50">
            {res.items.map((it, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Img src={it.image} alt={it.name} className="h-12 w-12 rounded-lg" />
                <span className="flex-1 text-sm font-semibold">{it.name}</span>
                <span className="text-sm text-navy-500">× {n(it.qty)}</span>
                <span className="text-sm font-bold">{price(it.price * it.qty)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-navy-100 pt-3 text-lg font-extrabold">
            <span>{t("total")}</span>
            <span>{price(res.total)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense fallback={null}>
      <Track />
    </Suspense>
  );
}
