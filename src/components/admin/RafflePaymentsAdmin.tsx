"use client";
import { useEffect, useMemo, useState } from "react";
import { adm, faNum } from "./common";
import { ImageUploader } from "./common";
type Entry = { id: number; name: string; phone: string; paid: boolean; ticketCode: string; updatedAt: string; photoUrl?: string; firstName?: string; lastName?: string };
export function RafflePaymentsAdmin({ notify }: { notify: (message: string) => void }) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [photos, setPhotos] = useState<Record<number, string>>({});
  const [firstNames, setFirstNames] = useState<Record<number, string>>({});
  const [lastNames, setLastNames] = useState<Record<number, string>>({});
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [drawDate, setDrawDate] = useState("");
  const [savingDate, setSavingDate] = useState(false);
  const load = async () => { const r = await adm<Entry[]>("/raffle-payments"); if (r.ok && Array.isArray(r.data)) setRows(r.data); else notify("دریافت فهرست مشتریان ناموفق بود"); };
  useEffect(() => { void load(); void adm<{ scheduledAt?: string }>("/raffle-schedule").then((r) => { if (r.ok && r.data.scheduledAt) { const d = new Date(r.data.scheduledAt); const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0,16); setDrawDate(local); } }); }, []);
  const filtered = useMemo(() => rows.filter((x) => (x.name + " " + x.phone + " " + x.id).toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const save = async (row: Entry) => {
    const ticketCode = (codes[row.id] ?? row.ticketCode).trim();
    const firstName = (firstNames[row.id] ?? row.firstName ?? row.name.split(" ")[0] ?? "").trim();
    const lastName = (lastNames[row.id] ?? row.lastName ?? row.name.split(" ").slice(1).join(" ") ?? "").trim();
    if (!/^[0-9]{8}$/.test(ticketCode)) { notify("شماره بلیت باید دقیقاً ۸ رقم باشد"); return; }
    if (!firstName || !lastName) { notify("نام و نام خانوادگی را وارد کن"); return; }
    setBusy(row.id);
    const r = await adm("/raffle-payments", { method: "POST", body: { customerId: row.id, paid: true, ticketCode, firstName, lastName, photoUrl: photos[row.id] ?? row.photoUrl ?? "" } });
    setBusy(null);
    if (r.ok) { notify("پرداخت و مشخصات بلیت ذخیره شد ✔"); await load(); } else if (r.error === "TICKET_CODE_EXISTS") notify("این بلیت موجود است؛ یک شمارهٔ دیگر وارد کن"); else if (r.error === "INVALID_TICKET_DETAILS") notify("نام، نام خانوادگی و کد ۸ رقمی را درست وارد کن"); else notify("ذخیره ناموفق بود؛ دوباره تلاش کن");
  };
  return <section className="space-y-4">
    <div className="card p-5"><h2 className="text-lg font-black">🎟️ مدیریت پرداخت و بلیت قرعه‌کشی</h2><p className="mt-2 text-sm leading-7 text-navy-500">پس از بررسی پرداخت ۵۰ افغانی، مشتری را پیدا کن، شماره بلیت را وارد کن و عکس صاحب بلیت را بارگذاری کن. سپس پرداخت را تأیید کن.</p><div className="mt-3 flex flex-wrap gap-2 text-xs font-bold"><span className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">جایزه: ۵٬۰۰۰ افغانی</span><span className="rounded-lg bg-slate-900 px-3 py-2 text-white">ثبت‌نام بدون محدودیت؛ نمایش عمومی تا ۵۰ نفر</span></div><div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3"><label className="mb-2 block text-sm font-extrabold text-amber-950">📅 تاریخ و ساعت قرعه‌کشی</label><input type="datetime-local" className="field w-full" value={drawDate} onChange={(e) => setDrawDate(e.target.value)} /><button type="button" disabled={savingDate || !drawDate} onClick={async () => { const scheduledAt = new Date(drawDate).toISOString(); if (new Date(scheduledAt).getTime() <= Date.now()) { notify("تاریخ و ساعت باید در آینده باشد"); return; } setSavingDate(true); const r = await adm("/raffle-schedule", { method: "PUT", body: { scheduledAt } }); setSavingDate(false); notify(r.ok ? "تاریخ قرعه‌کشی ذخیره شد ✔" : "ذخیره تاریخ ناموفق بود"); }} className="mt-2 w-full rounded-xl bg-amber-500 px-4 py-2 text-sm font-black text-white disabled:opacity-50">{savingDate ? "در حال ذخیره..." : "ذخیره تاریخ قرعه‌کشی"}</button><p className="mt-2 text-xs text-amber-800">تاریخ و شمارش معکوس برای همهٔ بازدیدکنندگان نمایش داده می‌شود.</p></div><button type="button" disabled={drawing} onClick={async () => { if (!window.confirm("قرعه‌کشی آغاز شود؟ پس از آغاز، نتیجه برای همهٔ مشتریان آنلاین نمایش داده می‌شود.")) return; setDrawing(true); const result = await adm("/raffle/draw", { method: "POST" }); setDrawing(false); if (result.ok) notify("قرعه‌کشی آغاز شد؛ نتیجه برای همه نمایش داده می‌شود."); else if (result.error === "RAFFLE_NOT_FULL") notify("برای آغاز قرعه‌کشی، حداقل ۵۰ اشتراک لازم است."); else if (result.error === "RAFFLE_ALREADY_DRAWN") notify("برندهٔ این دوره قبلاً تعیین شده است."); else if (result.error === "NO_PAID_TICKETS") notify("بلیط پرداخت‌شده و تأییدشده‌ای برای قرعه‌کشی وجود ندارد."); else notify("آغاز قرعه‌کشی ناموفق بود."); }} className="mt-4 w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-black text-amber-300 disabled:opacity-50">{drawing ? "در حال آغاز..." : "🎉 آغاز قرعه‌کشی زنده برای همه"}</button><input className="field mt-4" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجو با نام، شماره تماس یا شناسه مشتری" /></div>
    <div className="space-y-3">{filtered.map((row) => <div key={row.id} className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="font-black">{row.name}</div><div className="text-xs text-navy-500" dir="ltr">{row.phone} · شناسه {faNum(row.id)}</div></div><span className={row.paid ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700" : "rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700"}>{row.paid ? "پرداخت تأیید شده" : "در انتظار بررسی پرداخت"}</span></div>
      <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-3"><div className="text-sm font-black text-amber-950">مشخصات صاحب بلیت</div><div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><input className="field" value={firstNames[row.id] ?? row.firstName ?? row.name.split(" ")[0] ?? ""} onChange={(e) => setFirstNames((old) => ({ ...old, [row.id]: e.target.value }))} placeholder="نام روی بلیت" /><input className="field" value={lastNames[row.id] ?? row.lastName ?? row.name.split(" ").slice(1).join(" ") ?? ""} onChange={(e) => setLastNames((old) => ({ ...old, [row.id]: e.target.value }))} placeholder="نام خانوادگی روی بلیت" /></div>{(photos[row.id] || row.photoUrl) && <div className="flex items-center gap-3"><img src={photos[row.id] ?? row.photoUrl} alt="عکس صاحب بلیت" className="h-20 w-20 rounded-full border-2 border-amber-300 object-cover" /><span className="text-xs text-navy-500">پیش‌نمایش عکس صاحب بلیت</span></div>}</div>
      <div className="flex flex-wrap items-center gap-2"><ImageUploader label="بارگذاری عکس مشتری" max={1600} onUploaded={(urls) => setPhotos((old) => ({ ...old, [row.id]: urls[0] }))} /><span className="text-xs text-navy-400">{photos[row.id] ? "عکس تازه انتخاب شد" : "عکس روی بلیت و نتیجه برنده نمایش داده می‌شود"}</span></div>
      <input className="field" value={codes[row.id] ?? row.ticketCode} onChange={(e) => setCodes((old) => ({ ...old, [row.id]: e.target.value }))} placeholder="شماره بلیت ۸ رقمی" inputMode="numeric" maxLength={8} />
      <button disabled={busy === row.id} onClick={() => void save(row)} className="btn-gold w-full rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-50">{busy === row.id ? "در حال ذخیره..." : "قبول کردن و تکمیل ثبت‌نام"}</button>
    </div>)}{filtered.length === 0 && <div className="card p-8 text-center text-sm text-navy-400">مشتری پیدا نشد.</div>}</div>
  </section>;
}
