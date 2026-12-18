"use client";

import { useCallback, useEffect, useState } from "react";
import type { Order } from "@/lib/api";
import { ERR_FA, STATUS_LABEL, adm, faDate, faNum, money } from "./common";

const waLink = (phone: string, text = "") => `https://wa.me/${phone.replace(/\D/g, "").replace(/^0/, "93")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

const STATUS_COLOR: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  preparing: "bg-amber-100 text-amber-700",
  shipped: "bg-indigo-100 text-indigo-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
};

export function OrdersAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Order[]>([]);
  const [filter, setFilter] = useState("all");
  const [q, setQ] = useState("");

  const load = useCallback(async () => {
    const r = await adm<Order[]>("/orders");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
    const i = setInterval(load, 30000);
    return () => clearInterval(i);
  }, [load]);

  const patch = async (id: number, body: object) => {
    const r = await adm(`/orders/${id}`, { method: "PATCH", body });
    if (r.ok) {
      notify("به‌روزرسانی شد ✔");
      load();
    } else notify("خطا");
  };

  const shown = list.filter(
    (o) => (filter === "all" || o.status === filter) && (!q || [o.code, o.name, o.phone].some((x) => x.toLowerCase().includes(q.toLowerCase()))),
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {["all", "new", "preparing", "shipped", "delivered", "cancelled"].map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter === s ? "bg-navy-900 text-gold-300" : "bg-white ring-1 ring-navy-100"}`}>
            {s === "all" ? "همه" : STATUS_LABEL[s]} ({faNum(s === "all" ? list.length : list.filter((o) => o.status === s).length)})
          </button>
        ))}
        <input className="field !w-auto flex-1" placeholder="جست‌وجوی کد، نام یا شماره..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="space-y-4">
        {shown.map((o) => (
          <div key={o.id} className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-lg font-black tracking-wider" dir="ltr">{o.code}</span>
                <span className="ms-3 text-xs text-navy-400">{faDate(o.createdAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_COLOR[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                <select value={o.status} onChange={(e) => patch(o.id, { status: e.target.value })} className="field !w-auto !py-1.5 text-sm">
                  {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
              <div className="space-y-1 rounded-xl bg-navy-50 p-3">
                <div>👤 <b>{o.name}</b></div>
                <div dir="ltr" className="text-end">
                  <a className="font-bold text-navy-700" href={`tel:${o.phone}`}>📞 {o.phone}</a>{" "}
                  <a className="ms-2 font-bold text-emerald-600" href={waLink(o.phone, `سلام ${o.name}، سفارش ${o.code} شما در فروشگاه عظیمی`)} target="_blank" rel="noreferrer">💬 WhatsApp</a>
                </div>
                <div>📍 {o.address}</div>
                {o.note && <div>📝 {o.note}</div>}
              </div>
              <div className="space-y-1">
                {o.items.map((it, i) => (
                  <div key={i} className="flex justify-between gap-2"><span>{it.name} × {faNum(it.qty)}</span><span className="font-semibold">{money(it.price * it.qty)}</span></div>
                ))}
                {o.discount > 0 && <div className="flex justify-between text-red-600"><span>تخفیف {o.couponCode && `(${o.couponCode})`}</span><span>− {money(o.discount)}</span></div>}
                {o.pointsUsed > 0 && <div className="flex justify-between text-red-600"><span>امتیاز مصرف‌شده</span><span>− {money(o.pointsUsed)}</span></div>}
                <div className="flex justify-between border-t pt-1 text-base font-extrabold"><span>جمع کل</span><span>{money(o.total)}</span></div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-navy-400">پرداخت ({o.paymentMethod === "cod" ? "در محل" : o.paymentMethod}):</span>
              <button onClick={() => patch(o.id, { paymentStatus: o.paymentStatus === "paid" ? "unpaid" : "paid" })} className={`rounded-full px-3 py-1 text-xs font-bold ${o.paymentStatus === "paid" ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>
                {o.paymentStatus === "paid" ? "✔ پرداخت شده" : "پرداخت نشده"}
              </button>
              <button
                onClick={async () => {
                  if (!confirm("این سفارش برای همیشه حذف شود؟")) return;
                  await adm(`/orders/${o.id}`, { method: "DELETE" });
                  load();
                }}
                className="ms-auto text-xs font-semibold text-red-500"
              >
                🗑 حذف سفارش
              </button>
            </div>
          </div>
        ))}
        {!shown.length && <div className="card p-10 text-center text-navy-400">سفارشی وجود ندارد</div>}
      </div>
    </div>
  );
}

type Coupon = { id: number; code: string; type: string; value: number; minOrder: number; maxUses: number; used: number; active: boolean; expiresAt: string | null; note: string | null };

export function CouponsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Coupon[]>([]);
  const blank = { code: "", type: "percent", value: "", minOrder: "", maxUses: "", expiresAt: "", note: "" };
  const [f, setF] = useState(blank);
  const load = useCallback(async () => {
    const r = await adm<Coupon[]>("/coupons");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await adm("/coupons", { body: f });
    if (!r.ok) return notify(ERR_FA[r.error ?? ""] ?? "خطا");
    notify("کد تخفیف ساخته شد ✔");
    setF(blank);
    load();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
      <form onSubmit={add} className="card h-fit space-y-3 p-5">
        <h3 className="font-extrabold">🎁 ساخت کد تخفیف جدید</h3>
        <input required className="field" dir="ltr" placeholder="کد (مثلاً EID25)" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} />
        <div className="grid grid-cols-2 gap-2">
          <select className="field" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
            <option value="percent">درصدی (٪)</option>
            <option value="fixed">مبلغ ثابت (افغانی)</option>
          </select>
          <input required type="number" min={1} className="field" dir="ltr" placeholder={f.type === "percent" ? "درصد" : "مبلغ"} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
          <input type="number" min={0} className="field" dir="ltr" placeholder="حداقل سفارش" value={f.minOrder} onChange={(e) => setF({ ...f, minOrder: e.target.value })} />
          <input type="number" min={0} className="field" dir="ltr" placeholder="حداکثر استفاده (۰=نامحدود)" value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} />
        </div>
        <label className="block text-sm text-navy-500">تاریخ انقضا (اختیاری)
          <input type="date" className="field mt-1" dir="ltr" value={f.expiresAt} onChange={(e) => setF({ ...f, expiresAt: e.target.value })} />
        </label>
        <input className="field" placeholder="توضیح (اختیاری)" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        <button className="btn-gold w-full rounded-xl py-3">➕ ساخت کد</button>
      </form>
      <div className="space-y-3">
        {list.map((c) => (
          <div key={c.id} className={`card flex flex-wrap items-center gap-3 p-4 ${c.active ? "" : "opacity-60"}`}>
            <span className="rounded-lg bg-navy-900 px-3 py-1.5 font-black tracking-wider text-gold-300" dir="ltr">{c.code}</span>
            <div className="flex-1 text-sm">
              <b>{c.type === "percent" ? `${faNum(c.value)}٪ تخفیف` : money(c.value)}</b>
              <div className="text-xs text-navy-400">
                حداقل سفارش {faNum(c.minOrder)} • استفاده {faNum(c.used)}/{c.maxUses ? faNum(c.maxUses) : "∞"} {c.expiresAt && `• تا ${new Date(c.expiresAt).toLocaleDateString("fa-IR-u-ca-persian")}`}
              </div>
              {c.note && <div className="text-xs text-navy-500">{c.note}</div>}
            </div>
            <button onClick={async () => { await adm(`/coupons/${c.id}`, { method: "PATCH", body: { active: !c.active } }); load(); }} className={`rounded-full px-3 py-1 text-xs font-bold ${c.active ? "bg-emerald-100 text-emerald-700" : "bg-navy-100 text-navy-500"}`}>
              {c.active ? "فعال" : "غیرفعال"}
            </button>
            <button onClick={async () => { if (confirm("حذف شود؟")) { await adm(`/coupons/${c.id}`, { method: "DELETE" }); load(); } }} className="text-red-500">🗑</button>
          </div>
        ))}
        {!list.length && <div className="card p-8 text-center text-navy-400">کد تخفیفی ثبت نشده است</div>}
      </div>
    </div>
  );
}

type Review = { id: number; name: string; rating: number; comment: string; createdAt: string; productName: string; productId: number };

export function ReviewsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Review[]>([]);
  const load = useCallback(async () => {
    const r = await adm<Review[]>("/reviews");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <div className="space-y-3">
      {list.map((r) => (
        <div key={r.id} className="card flex items-start gap-3 p-4">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <b>{r.name}</b>
              <span className="text-gold-500" dir="ltr">{"★".repeat(r.rating)}<span className="text-navy-100">{"★".repeat(5 - r.rating)}</span></span>
              <span className="text-xs text-navy-400">برای «{r.productName}» • {faDate(r.createdAt)}</span>
            </div>
            {r.comment && <p className="mt-1 text-sm leading-7 text-navy-600">{r.comment}</p>}
          </div>
          <button onClick={async () => { if (confirm("این نظر حذف شود؟")) { await adm(`/reviews/${r.id}`, { method: "DELETE" }); notify("نظر حذف شد"); load(); } }} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">🗑 حذف</button>
        </div>
      ))}
      {!list.length && <div className="card p-10 text-center text-navy-400">هنوز نظری ثبت نشده است</div>}
    </div>
  );
}

type Cust = { id: number; name: string; phone: string; email: string | null; points: number; createdAt: string; orders: number };

export function CustomersAdmin() {
  const [list, setList] = useState<Cust[]>([]);
  useEffect(() => {
    adm<Cust[]>("/customers").then((r) => Array.isArray(r.data) && setList(r.data));
  }, []);
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-navy-50 text-navy-600">
          <tr>{["نام", "شماره تماس", "ایمیل", "سفارش‌ها", "امتیاز", "تاریخ عضویت"].map((h) => <th key={h} className="p-3 text-start font-bold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id} className="border-t border-navy-50">
              <td className="p-3 font-semibold">{c.name}</td>
              <td className="p-3" dir="ltr"><a href={`tel:${c.phone}`}>{c.phone}</a></td>
              <td className="p-3" dir="ltr">{c.email ?? "—"}</td>
              <td className="p-3">{faNum(c.orders)}</td>
              <td className="p-3">{faNum(c.points)}</td>
              <td className="p-3 text-xs">{faDate(c.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <div className="p-10 text-center text-navy-400">هنوز مشتری ثبت‌نام نکرده است</div>}
    </div>
  );
}

type Notif = { id: number; type: string; title: string; body: string; link: string | null; createdAt: string };

export function NotificationsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Notif[]>([]);
  const [f, setF] = useState({ title: "", body: "", link: "" });
  const load = useCallback(async () => {
    const r = await adm<Notif[]>("/notifications");
    if (Array.isArray(r.data)) setList(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await adm("/notifications", { body: f });
    if (!r.ok) return notify("خطا");
    notify("اعلان برای همه مشتریان ارسال شد 🔔");
    setF({ title: "", body: "", link: "" });
    load();
  };
  const icon = (t: string) => (t === "discount" ? "🔥" : t === "product" ? "🆕" : "📢");
  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_1.3fr]">
      <form onSubmit={send} className="card h-fit space-y-3 p-5">
        <h3 className="font-extrabold">📢 ارسال پیام یا اعلان جدید</h3>
        <p className="text-xs text-navy-400">اعلان محصول جدید و تخفیف هنگام افزودن محصول یا تعیین قیمت ویژه به‌صورت خودکار ساخته می‌شود.</p>
        <input required className="field" placeholder="عنوان" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <textarea className="field min-h-24" placeholder="متن پیام" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />
        <input className="field" dir="ltr" placeholder="لینک (اختیاری) مثل /shop?sale=1" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
        <button className="btn-gold w-full rounded-xl py-3">🔔 ارسال اعلان</button>
      </form>
      <div className="space-y-3">
        {list.map((n) => (
          <div key={n.id} className="card flex items-start gap-3 p-4">
            <span className="text-2xl">{icon(n.type)}</span>
            <div className="flex-1">
              <b>{n.title}</b>
              {n.body && <p className="text-sm text-navy-600">{n.body}</p>}
              <div className="text-xs text-navy-300">{faDate(n.createdAt)}</div>
            </div>
            <button onClick={async () => { await adm(`/notifications/${n.id}`, { method: "DELETE" }); load(); }} className="text-red-500">🗑</button>
          </div>
        ))}
      </div>
    </div>
  );
}


type BusinessRow = {
  id: number; name: string; phone: string; businessStatus: string;
  businessRequestedAt: string | null; businessExpiresAt: string | null;
  businessTrialUsed: boolean; createdAt: string;
};

export function BusinessAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<BusinessRow[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const load = useCallback(async () => {
    const r = await adm<BusinessRow[]>("/business");
    if (Array.isArray(r.data)) setList(r.data);
    else notify("بارگذاری حساب‌های تجاری ناموفق بود");
  }, [notify]);
  useEffect(() => { load(); }, [load]);
  const change = async (id: number, action: "approve" | "reject", days?: number) => {
    if (action === "reject" && !confirm("درخواست این مشتری رد شود؟")) return;
    if (action === "approve" && !confirm(`حساب تجاری برای ${faNum(days ?? 0)} روز فعال شود؟`)) return;
    setBusy(id);
    const r = await adm(`/business/${id}`, { method: "PATCH", body: { action, days } });
    setBusy(null);
    if (!r.ok) { notify("عملیات انجام نشد؛ دوباره تلاش کن"); return; }
    notify(action === "approve" ? "حساب تجاری فعال شد ✔" : "درخواست رد شد");
    load();
  };
  const statusLabel = (s: string) => s === "active" ? "فعال" : s === "requested" ? "در انتظار بررسی" : s === "rejected" ? "رد شده" : s;
  const remaining = (v: string | null) => {
    if (!v) return "—";
    const n = Math.ceil((new Date(v).getTime() - Date.now()) / 86400000);
    return n > 0 ? `${faNum(n)} روز باقی‌مانده` : "منقضی شده";
  };
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[
        ["کل درخواست‌ها", list.length],
        ["در انتظار", list.filter(x => x.businessStatus === "requested").length],
        ["فعال", list.filter(x => x.businessStatus === "active" && !!x.businessExpiresAt && new Date(x.businessExpiresAt) > new Date()).length],
        ["رد شده", list.filter(x => x.businessStatus === "rejected").length],
      ].map(([label, value]) => <div key={String(label)} className="card p-4"><div className="text-xs text-navy-400">{label}</div><div className="mt-1 text-xl font-black">{faNum(Number(value))}</div></div>)}
    </div>
    <div className="flex items-center justify-between gap-2"><h2 className="font-extrabold">🏪 درخواست‌ها و حساب‌های تجاری</h2><button onClick={load} className="rounded-xl bg-white px-4 py-2 text-sm shadow">↻ تازه‌سازی</button></div>
    {list.map(c => <div key={c.id} className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><b>{c.name}</b><div className="text-sm text-navy-500" dir="ltr">{c.phone}</div></div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${c.businessStatus === "active" ? "bg-emerald-100 text-emerald-700" : c.businessStatus === "requested" ? "bg-amber-100 text-amber-700" : "bg-red-100 text-red-600"}`}>{statusLabel(c.businessStatus)}</span>
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div>📨 تاریخ درخواست: {c.businessRequestedAt ? faDate(c.businessRequestedAt) : "ثبت نشده"}</div>
        <div>⏳ پایان اشتراک: {c.businessExpiresAt ? faDate(c.businessExpiresAt) : "—"}</div>
        <div>📌 وضعیت زمان: {remaining(c.businessExpiresAt)}</div>
        <div>🎁 استفاده از آزمایشی: {c.businessTrialUsed ? "بله" : "خیر"}</div>
      </div>
      <div className="flex flex-wrap gap-2 border-t border-navy-50 pt-3">
        <button disabled={busy === c.id} onClick={() => change(c.id, "approve", 7)} className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">فعال‌سازی ۷ روزه</button>
        <button disabled={busy === c.id} onClick={() => change(c.id, "approve", 30)} className="rounded-xl bg-navy-900 px-4 py-2 text-sm font-bold text-gold-300 disabled:opacity-50">فعال‌سازی ۳۰ روزه</button>
        {c.businessStatus === "requested" && <button disabled={busy === c.id} onClick={() => change(c.id, "reject")} className="rounded-xl bg-red-50 px-4 py-2 text-sm font-bold text-red-600 disabled:opacity-50">رد درخواست</button>}
      </div>
    </div>)}
    {!list.length && <div className="card p-10 text-center text-navy-400">هنوز درخواست یا حساب تجاری ثبت نشده است.</div>}
  </div>;
}

