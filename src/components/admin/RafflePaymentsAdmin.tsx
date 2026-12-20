"use client";
import { useEffect, useMemo, useState } from "react";
import { adm, faNum } from "./common";
type Entry = { id: number; name: string; phone: string; paid: boolean; ticketCode: string; updatedAt: string };
export function RafflePaymentsAdmin({ notify }: { notify: (message: string) => void }) {
  const [rows, setRows] = useState<Entry[]>([]);
  const [codes, setCodes] = useState<Record<number, string>>({});
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<number | null>(null);
  const load = async () => { const r = await adm<Entry[]>("/raffle-payments"); if (r.ok && Array.isArray(r.data)) setRows(r.data); else notify("دریافت فهرست مشتریان ناموفق بود"); };
  useEffect(() => { void load(); }, []);
  const filtered = useMemo(() => rows.filter((x) => (x.name + " " + x.phone + " " + x.id).toLowerCase().includes(query.toLowerCase())), [rows, query]);
  const save = async (row: Entry) => {
    const ticketCode = (codes[row.id] ?? row.ticketCode).trim();
    if (!ticketCode) { notify("اول شماره یا کد بلیت را وارد کن"); return; }
    setBusy(row.id);
    const r = await adm("/raffle-payments", { method: "POST", body: { customerId: row.id, paid: true, ticketCode } });
    setBusy(null);
    if (r.ok) { notify("پرداخت تأیید و بلیت در حساب مشتری ذخیره شد ✔"); await load(); } else notify("ذخیره ناموفق بود؛ دوباره تلاش کن");
  };
  return <section className="space-y-4">
    <div className="card p-5"><h2 className="text-lg font-black">🎟️ مدیریت پرداخت و بلیت قرعه‌کشی</h2>
      <p className="mt-2 text-sm leading-7 text-navy-500">پس از دریافت و بررسی ۵۰ افغانی از مشتری، حساب او را پیدا کن، کد یا شماره بلیت را وارد کن و «تأیید پرداخت و ذخیره بلیت» را بزن. بلیت در صفحه حساب همان مشتری نمایش داده می‌شود.</p>
      <input className="field mt-4" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جستجو با نام، شماره تماس یا شناسه مشتری" /></div>
    <div className="space-y-3">{filtered.map((row) => <div key={row.id} className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><div className="font-black">{row.name}</div><div className="text-xs text-navy-500" dir="ltr">{row.phone} · شناسه {faNum(row.id)}</div></div>
      <span className={row.paid ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700" : "rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700"}>{row.paid ? "پرداخت تأیید شده" : "در انتظار بررسی پرداخت"}</span></div>
      {row.paid && <p className="text-sm text-navy-600">بلیت ثبت‌شده: <b dir="ltr">{row.ticketCode}</b></p>}
      <div className="flex flex-col gap-2 sm:flex-row"><input className="field flex-1" value={codes[row.id] ?? row.ticketCode} onChange={(e) => setCodes((old) => ({ ...old, [row.id]: e.target.value }))} placeholder="کد یا شماره بلیت" />
      <button disabled={busy === row.id} onClick={() => void save(row)} className="btn-gold rounded-xl px-4 py-3 text-sm font-bold disabled:opacity-50">{busy === row.id ? "در حال ذخیره..." : "تأیید پرداخت و ذخیره بلیت"}</button></div>
    </div>)}{filtered.length === 0 && <div className="card p-8 text-center text-sm text-navy-400">مشتری پیدا نشد.</div>}</div>
  </section>;
}