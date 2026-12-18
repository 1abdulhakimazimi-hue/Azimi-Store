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

type Cust = { id: number; name: string; phone: string; email: string | null; points: number; createdAt: string; orders: number; totalSpent: number; active: boolean; businessStatus: string; businessExpiresAt: string | null; businessRequestedAt: string | null; businessTrialUsed?: boolean };

export function CustomersAdmin({ pendingOnly = false }: { pendingOnly?: boolean }) {
  const [list, setList] = useState<Cust[]>([]);
  useEffect(() => {
    adm<Cust[]>("/customers").then((r) => Array.isArray(r.data) && setList(r.data));
  }, []);
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-navy-50 text-navy-600">
          <tr>{["نام", "شماره تماس", "ایمیل", "سفارش‌ها", "مجموع خرید (افغانی)", "امتیاز", "تاریخ عضویت", "وضعیت حساب", "حساب تجاری"].map((h) => <th key={h} className="p-3 text-start font-bold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {list.filter((c) => !pendingOnly || c.businessStatus === "pending").map((c) => (
            <tr key={c.id} className="border-t border-navy-50">
              <td className="p-3 font-semibold">{c.name}</td>
              <td className="p-3" dir="ltr"><a href={`tel:${c.phone}`}>{c.phone}</a></td>
              <td className="p-3" dir="ltr">{c.email ?? "—"}</td>
              <td className="p-3">{faNum(c.orders)}</td>
              <td className="p-3 font-bold text-emerald-700">{faNum(c.totalSpent)}</td>
              <td className="p-3">{faNum(c.points)}</td>
              <td className="p-3 text-xs">{faDate(c.createdAt)}</td>
                            <td className="p-3"><button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { active: !c.active } }); if (r.ok) setList((old) => old.map((x) => x.id === c.id ? { ...x, active: !x.active } : x)); }} className={`rounded-lg px-3 py-1 text-xs font-bold ${c.active ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{c.active ? "فعال" : "مسدود"} · تغییر</button></td>
              <td className="p-3 min-w-56">
                <div className="mb-2 text-xs font-bold">{c.businessStatus === "active" ? (c.businessExpiresAt ? "فعال تا " + faDate(c.businessExpiresAt) : "فعال") : c.businessStatus === "pending" ? "درخواست در انتظار تأیید" : c.businessStatus === "rejected" ? "رد شده" : "ندارد"}</div>{c.businessStatus === "pending" && c.businessRequestedAt && <div className="mb-2 text-[11px] text-amber-700">تاریخ درخواست: {faDate(c.businessRequestedAt)}</div>}
                <div className="flex flex-wrap gap-1">
                  {!c.businessTrialUsed && c.businessStatus !== "active" && <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessPlan: "trial" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-sky-100 px-2 py-1 text-xs font-bold text-sky-800">فعال‌سازی ۷ روز رایگان</button>}
                  <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessPlan: "week" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-800">فعال‌سازی ۷ روز · ۱۵۰؋</button>
                  <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessPlan: "month" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-800">فعال‌سازی ۳۰ روز · ۵۰۰؋</button>
                  {c.businessStatus === "pending" && <button onClick={async () => { const r = await adm("/customers/" + c.id, { method: "PATCH", body: { businessAction: "reject" } }); if (r.ok) { const fresh = await adm<Cust[]>("/customers"); if (Array.isArray(fresh.data)) setList(fresh.data); } }} className="rounded-lg bg-red-100 px-2 py-1 text-xs font-bold text-red-700">رد درخواست</button>}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.filter((c) => !pendingOnly || c.businessStatus === "pending").length && <div className="p-10 text-center text-navy-400">{pendingOnly ? "درخواست حساب تجاری در انتظار بررسی وجود ندارد." : "هنوز مشتری ثبت‌نام نکرده است"}</div>}
    </div>
  );
}


export function CustomerPasswordAdmin({ notify }: { notify: (m: string) => void }) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [customer, setCustomer] = useState<Cust | null>(null);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const digits = (value: string) => value.replace(/\\D/g, "");
  const search = async () => {
    const wanted = digits(phone);
    if (wanted.length < 6) { notify("شماره تلفن را درست وارد کن"); return; }
    setBusy(true);
    const r = await adm<Cust[]>("/customers");
    setBusy(false);
    const found = Array.isArray(r.data) ? r.data.find(c => digits(c.phone) === wanted) : undefined;
    setCustomer(found ?? null);
    setSearched(true);
    setPassword("");
    if (!found) notify("مشتری با این شماره پیدا نشد");
  };
  const change = async () => {
    if (!customer || !/^\d{8}$/.test(password)) { notify("رمز باید دقیقاً ۸ رقم باشد"); return; }
    if (!confirm("رمز عبور این مشتری تغییر کند؟ دستگاه‌های واردشده از حساب خارج می‌شوند.")) return;
    setBusy(true);
    const r = await adm("/customers/" + customer.id, { method: "PATCH", body: { newPassword: password } });
    setBusy(false);
    if (r.ok) { notify("رمز عبور مشتری تغییر شد ✔"); setPassword(""); }
    else notify(r.error === "PASSWORD_MUST_BE_8_DIGITS" ? "رمز باید ۸ رقم باشد" : "تغییر رمز ناموفق بود");
  };
  return <div className="card mx-auto max-w-xl space-y-4 p-5">
    <h3 className="text-lg font-extrabold">🔐 تغییر رمز عبور مشتری</h3>
    <p className="text-sm text-navy-500">شماره تلفن مشتری را وارد کن تا حساب او پیدا شود. این بخش فقط در پنل مدیریت در دسترس است.</p>
    <div className="space-y-2">
      <label className="block text-sm font-bold">شماره تلفن مشتری</label>
      <input className="field" dir="ltr" inputMode="tel" placeholder="شماره تلفن با پیش‌شماره کشور" value={phone} onChange={e => { setPhone(e.target.value); setCustomer(null); setSearched(false); }} />
      <button onClick={search} disabled={busy || !phone.trim()} className="btn-gold w-full rounded-xl py-3 disabled:opacity-50">{busy ? "در حال بررسی..." : "جستجوی مشتری"}</button>
    </div>
    {searched && customer && <div className="rounded-xl bg-emerald-50 p-3 text-sm">
      <b>حساب پیدا شد: {customer.name}</b>
      <div dir="ltr" className="mt-1">{customer.phone}</div>
    </div>}
    {searched && !customer && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">حسابی با این شماره پیدا نشد.</p>}
    {customer && <div className="space-y-2 border-t border-navy-100 pt-4">
      <label className="block text-sm font-bold">رمز عبور جدید (۸ رقم)</label>
      <input className="field text-center text-lg tracking-[0.3em]" dir="ltr" inputMode="numeric" maxLength={8} type="password" placeholder="••••••••" value={password} onChange={e => setPassword(digits(e.target.value).slice(0,8))} />
      <button onClick={change} disabled={busy || !/^\d{8}$/.test(password)} className="btn-gold w-full rounded-xl py-3 disabled:opacity-50">ثبت رمز جدید</button>
    </div>}
  </div>;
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

export function SalesAdmin({ notify }: { notify: (m: string) => void }) {
  const [products, setProducts] = useState<{id:number;name:string;price:number;purchaseCost:number}[]>([]);
  const [rows, setRows] = useState<{id:number;productName:string;qty:number;salePrice:number;purchaseCost:number;createdAt:string}[]>([]);
  const [today, setToday] = useState({revenue:0,cost:0,profit:0,entries:0});
  const [form, setForm] = useState({productId:"",qty:"1",salePrice:""});
  const load = useCallback(async () => {
    const [p,s] = await Promise.all([adm<typeof products>("/products"), adm<{rows:typeof rows;today:typeof today}>("/sales")]);
    if (Array.isArray(p.data)) setProducts(p.data);
    if (s.data) { setRows(s.data.rows ?? []); setToday(s.data.today ?? {revenue:0,cost:0,profit:0,entries:0}); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const selected = products.find(p => String(p.id) === form.productId);
  const save = async (e: React.FormEvent) => { e.preventDefault(); const r = await adm("/sales", { body: {productId:Number(form.productId),qty:Number(form.qty),salePrice:Number(form.salePrice)} }); if (!r.ok) return notify("ثبت فروش ناموفق بود"); notify("فروش حضوری ثبت شد"); setForm({productId:"",qty:"1",salePrice:""}); load(); };
  return <div className="space-y-4">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[[ "فروش امروز", today.revenue ],[ "بهای جنس", today.cost ],[ "سود امروز", today.profit ],[ "ثبت فروش", today.entries ]].map(([k,v]) => <div key={String(k)} className="card p-4"><div className="text-sm text-navy-400">{k}</div><b className="text-xl">{money(Number(v))}</b></div>)}
    </div>
    <form onSubmit={save} className="card grid gap-3 p-5 md:grid-cols-4">
      <h3 className="font-bold md:col-span-4">ثبت فروش حضوری / خارج از برنامه</h3>
      <select required className="field" value={form.productId} onChange={e=>setForm({...form,productId:e.target.value,salePrice:products.find(p=>String(p.id)===e.target.value)?.price.toString() ?? ""})}><option value="">انتخاب محصول</option>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <input required type="number" min="1" className="field" placeholder="تعداد فروخته‌شده" value={form.qty} onChange={e=>setForm({...form,qty:e.target.value})}/>
      <input required type="number" min="1" className="field" placeholder="قیمت فروش هر عدد" value={form.salePrice} onChange={e=>setForm({...form,salePrice:e.target.value})}/>
      <button className="btn-gold rounded-xl">ثبت فروش و محاسبه سود</button>
      {selected && <p className="text-xs text-navy-500 md:col-span-4">قیمت خرید و سود این جنس فقط در این پنل مدیر نمایش داده می‌شود. بهای خرید هر عدد: {money(selected.purchaseCost)} · سود تقریبی هر عدد: {money(Number(form.salePrice || 0)-selected.purchaseCost)}</p>}
    </form>
    <div className="card overflow-x-auto p-4"><h3 className="mb-3 font-bold">فروش‌های ثبت‌شده</h3><table className="w-full min-w-[700px] text-sm"><thead><tr>{["محصول","تعداد","قیمت فروش","قیمت خرید","سود","تاریخ"].map(x=><th className="p-2 text-start" key={x}>{x}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-t"><td className="p-2">{r.productName}</td><td className="p-2">{faNum(r.qty)}</td><td className="p-2">{money(r.salePrice*r.qty)}</td><td className="p-2">{money(r.purchaseCost*r.qty)}</td><td className="p-2 font-bold text-emerald-700">{money((r.salePrice-r.purchaseCost)*r.qty)}</td><td className="p-2">{faDate(r.createdAt)}</td></tr>)}</tbody></table></div>
  </div>;
}

type AdminChatRow = { id: number; customerId: number; customerName: string; phone: string; senderRole: "customer" | "admin"; message: string; mediaDataUrl: string | null; mediaType: string | null; status: string; createdAt: string };
export function MessagesAdmin({ notify }: { notify: (m: string) => void }) {
  const [rows, setRows] = useState<AdminChatRow[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [thread, setThread] = useState<AdminChatRow[]>([]);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await adm<AdminChatRow[]>("/chat");
    if (Array.isArray(r.data)) setRows(r.data);
  }, []);
  const loadThread = useCallback(async (id: number) => {
    const r = await adm<AdminChatRow[]>(`/chat/${id}`);
    if (Array.isArray(r.data)) setThread(r.data);
  }, []);
  useEffect(() => { load(); const timer = setInterval(load, 10000); return () => clearInterval(timer); }, [load]);
  useEffect(() => {
    if (!selected) return;
    loadThread(selected);
    const timer = setInterval(() => loadThread(selected), 5000);
    return () => clearInterval(timer);
  }, [selected, loadThread]);
  const conversations = Array.from(new Map(rows.map(row => [row.customerId, row])).values());
  const send = async () => {
    if (!selected || !answer.trim() || busy) return;
    setBusy(true);
    const r = await adm(`/chat/${selected}`, { method: "POST", body: { message: answer.trim() } });
    setBusy(false);
    if (!r.ok) { notify("ارسال پاسخ ناموفق بود"); return; }
    setAnswer("");
    await loadThread(selected);
    await load();
  };
  return <div className="grid gap-4 md:grid-cols-[280px_1fr]">
    <div className="card space-y-2 p-3">
      <div className="flex items-center justify-between"><b>💬 گفتگوها</b><button onClick={load} className="text-sm">↻</button></div>
      {conversations.map(c => <button key={c.customerId} onClick={() => setSelected(c.customerId)} className={`w-full rounded-xl p-3 text-start ${selected === c.customerId ? "bg-navy-900 text-white" : "bg-slate-50"}`}>
        <div className="flex items-center justify-between gap-2"><b>{c.customerName}</b><span className="text-[10px] opacity-70">{faDate(c.createdAt)}</span></div>
        <div dir="ltr" className="mt-1 text-xs opacity-70">{c.phone}</div>
        <div className="mt-1 truncate text-xs opacity-80">{c.senderRole === "admin" ? "فروشگاه: " : ""}{c.message || (c.mediaType === "image" ? "عکس" : "پیام صوتی")}</div>
      </button>)}
      {!conversations.length && <p className="py-8 text-center text-sm text-navy-400">هنوز گفتگویی ثبت نشده است.</p>}
    </div>
    <div className="card flex min-h-[65vh] flex-col p-3">
      {!selected ? <div className="m-auto text-center text-navy-400">یک مشتری را برای دیدن گفتگو انتخاب کن.</div> : <>
        <div className="border-b pb-3"><b>{conversations.find(x => x.customerId === selected)?.customerName ?? "گفتگو"}</b><div dir="ltr" className="text-xs text-navy-400">{conversations.find(x => x.customerId === selected)?.phone}</div></div>
        <div className="flex-1 space-y-3 overflow-y-auto py-3">
          {thread.map(m => <div key={m.id} className={`flex ${m.senderRole === "admin" ? "justify-start" : "justify-end"}`}>
            <div className={`max-w-[85%] rounded-2xl p-3 text-sm ${m.senderRole === "admin" ? "bg-emerald-50" : "bg-slate-100"}`}>
              {m.message && <p className="whitespace-pre-wrap">{m.message}</p>}
              {m.mediaDataUrl && m.mediaType === "image" && <img src={m.mediaDataUrl} alt="عکس مشتری" className="mt-2 max-h-60 rounded-lg" />}
              {m.mediaDataUrl && m.mediaType === "audio" && <audio controls src={m.mediaDataUrl} className="mt-2 max-w-full" />}
              <div className="mt-1 text-end text-[10px] text-slate-400">{faDate(m.createdAt)} {m.status === "read" ? "✓✓" : "✓"}</div>
            </div>
          </div>)}
        </div>
        <div className="flex gap-2 border-t pt-3"><textarea value={answer} onChange={e => setAnswer(e.target.value)} rows={2} className="field min-h-12 flex-1" placeholder="پاسخ مشتری را بنویس…"/><button onClick={send} disabled={busy || !answer.trim()} className="btn-gold rounded-xl px-5 disabled:opacity-40">{busy ? "…" : "ارسال"}</button></div>
      </>}
    </div>
  </div>;
}


export function BusinessAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Cust[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const load = useCallback(async () => {
    const r = await adm<Cust[]>("/customers");
    if (Array.isArray(r.data)) setList(r.data.filter(c => c.businessStatus && c.businessStatus !== "none"));
    else notify("بارگذاری حساب‌های تجاری انجام نشد");
  }, [notify]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 30000);
    return () => clearInterval(timer);
  }, [load]);
  const act = async (id: number, plan: "trial" | "week" | "month" | "reject") => {
    const labels = { trial: "۷ روز رایگان", week: "۷ روز", month: "۳۰ روز", reject: "رد درخواست" };
    if (!confirm(`آیا ${labels[plan]} برای این حساب اجرا شود؟`)) return;
    setBusy(id);
    const r = await adm(`/customers/${id}`, {
      method: "PATCH",
      body: plan === "reject" ? { businessAction: "reject" } : { businessPlan: plan },
    });
    setBusy(null);
    if (!r.ok) {
      notify(r.error === "BUSINESS_TRIAL_ALREADY_USED" ? "این مشتری قبلاً از ۷ روز رایگان استفاده کرده است" : "عملیات ناموفق بود");
      return;
    }
    notify(plan === "reject" ? "درخواست رد شد" : "حساب تجاری فعال شد ✔");
    await load();
  };
  const expiryInfo = (expiry: string | null) => {
    if (!expiry) return { date: "تاریخ انقضا ثبت نشده", remaining: "مدت باقی‌مانده مشخص نیست", expired: true };
    const time = new Date(expiry).getTime();
    if (!Number.isFinite(time)) return { date: "تاریخ نامعتبر", remaining: "مدت باقی‌مانده مشخص نیست", expired: true };
    const diff = time - Date.now();
    const date = faDate(new Date(time));
    if (diff <= 0) return { date, remaining: "اشتراک پایان یافته", expired: true };
    const days = Math.floor(diff / 86400000);
    const hours = Math.floor((diff % 86400000) / 3600000);
    return { date, remaining: days > 0 ? `${faNum(days)} روز و ${faNum(hours)} ساعت باقی‌مانده` : `${faNum(Math.max(1, hours))} ساعت باقی‌مانده`, expired: false };
  };
  const pending = list.filter(c => c.businessStatus === "pending");
  const active = list.filter(c => c.businessStatus === "active");
  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {[["همه حساب‌ها", list.length], ["درخواست‌های تازه", pending.length], ["حساب‌های فعال", active.length], ["منقضی یا ردشده", list.filter(c => c.businessStatus === "rejected" || (c.businessStatus === "active" && c.businessExpiresAt && new Date(c.businessExpiresAt) <= new Date())).length]].map(([label, value]) => <div key={String(label)} className="card p-4"><div className="text-xs text-navy-400">{label}</div><div className="mt-1 text-2xl font-black">{faNum(Number(value))}</div></div>)}
    </div>
    <div className="flex items-center justify-between gap-2"><div><h2 className="text-lg font-black">🏪 مدیریت حساب‌های تجاری</h2><p className="text-xs text-navy-400">درخواست‌ها مستقیماً از برنامه مشتریان در این بخش نمایش داده می‌شوند.</p></div><button onClick={load} className="rounded-xl bg-white px-4 py-2 text-sm shadow">↻ تازه‌سازی</button></div>
    {pending.map(c => <div key={c.id} className="card space-y-3 border-r-4 border-amber-400 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><b>{c.name}</b><div dir="ltr" className="text-sm text-navy-500">{c.phone}</div></div><span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">در انتظار تأیید</span></div>
      <div className="grid gap-1 text-sm sm:grid-cols-2"><div>📅 تاریخ درخواست: {c.businessRequestedAt ? faDate(c.businessRequestedAt) : "نامشخص"}</div><div>🆔 شماره مشتری: {faNum(c.id)}</div><div>🎁 استفاده از آزمایشی: {c.businessTrialUsed ? "قبلاً استفاده شده" : "استفاده نشده"}</div></div>
      <div className="flex flex-wrap gap-2 border-t pt-3">
        {!c.businessTrialUsed && <button disabled={busy===c.id} onClick={() => act(c.id,"trial")} className="rounded-xl bg-sky-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">فعال‌سازی رایگان ۷ روز</button>}
        <button disabled={busy===c.id} onClick={() => act(c.id,"week")} className="rounded-xl bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">فعال‌سازی ۷ روز</button>
        <button disabled={busy===c.id} onClick={() => act(c.id,"month")} className="rounded-xl bg-navy-900 px-3 py-2 text-sm font-bold text-gold-300 disabled:opacity-50">فعال‌سازی ۳۰ روز</button>
        <button disabled={busy===c.id} onClick={() => act(c.id,"reject")} className="rounded-xl bg-red-50 px-3 py-2 text-sm font-bold text-red-600 disabled:opacity-50">رد درخواست</button>
      </div>
    </div>)}
    {!pending.length && <div className="card p-6 text-center text-navy-400">درخواست تازه‌ای در انتظار بررسی نیست.</div>}
    <h3 className="pt-2 font-extrabold">حساب‌های فعال و سوابق</h3>
    {list.filter(c => c.businessStatus !== "pending").map(c => {
      const info = expiryInfo(c.businessExpiresAt);
      const isActive = c.businessStatus === "active" && !info.expired;
      return <div key={c.id} className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><b>{c.name}</b><div dir="ltr" className="text-sm text-navy-500">{c.phone}</div></div>
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${isActive ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{isActive ? "حساب تجاری فعال" : c.businessStatus === "rejected" ? "رد شده" : info.expired && c.businessStatus === "active" ? "اشتراک پایان یافته" : c.businessStatus}</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-3"><div className="text-xs text-slate-500">📅 تاریخ و ساعت انقضا</div><div className="mt-1 font-bold">{info.date}</div></div>
          <div className={`rounded-xl p-3 ${isActive ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}><div className="text-xs opacity-80">⏳ زمان باقی‌مانده</div><div className="mt-1 font-extrabold">{info.remaining}</div></div>
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <button disabled={busy===c.id} onClick={() => act(c.id,"week")} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700">۷ روز اضافه</button>
          <button disabled={busy===c.id} onClick={() => act(c.id,"month")} className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700">۳۰ روز اضافه</button>
        </div>
      </div>;
    })}
  </div>;
}
