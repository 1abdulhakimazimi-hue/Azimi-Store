"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "@/components/Providers";
import { api } from "@/lib/api";

type PublicCustomer = { id: number; name: string; points: number; orderCount: number; rank: number };

export default function CustomersPage() {
  const { customer, authLoaded, n } = useStore();
  const [rows, setRows] = useState<PublicCustomer[] | null>(null);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoaded || !customer) return;
    api<PublicCustomer[]>("/ranking").then((r) => {
      if (r.ok && Array.isArray(r.data)) setRows(r.data);
      else setError(r.error ?? "دریافت فهرست مشتریان ممکن نشد.");
    });
  }, [authLoaded, customer]);

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return (rows ?? []).filter((item) => !q || item.name.toLocaleLowerCase().includes(q));
  }, [rows, query]);

  if (!authLoaded) return <div className="p-16 text-center text-navy-400">در حال بارگذاری...</div>;
  if (!customer) return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="card p-8">
        <div className="text-5xl">👥</div>
        <h1 className="mt-4 text-2xl font-black text-navy-900">جامعه مشتریان عظیمی</h1>
        <p className="mt-2 text-sm leading-7 text-navy-500">برای دیدن پروفایل مشتریان و رتبه‌بندی، نخست وارد حساب خود شوید.</p>
        <Link href="/account" className="btn-gold mt-6 inline-flex rounded-xl px-7 py-3 font-bold">ورود به حساب</Link>
      </div>
    </div>
  );

  const myRank = rows?.find((x) => x.id === customer.id)?.rank;
  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:py-10">
      <section className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-950 via-navy-800 to-[#806022] p-6 text-white shadow-2xl sm:p-10">
        <div className="absolute -end-16 -top-20 h-64 w-64 rounded-full border-[28px] border-white/5" />
        <div className="relative">
          <div className="text-sm font-bold text-gold-200">AZIMI STORE • COMMUNITY</div>
          <h1 className="mt-3 text-3xl font-black sm:text-4xl">جامعه مشتریان عظیمی</h1>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-white/75 sm:text-base">با مشتریان دیگر آشنا شوید، پروفایل عمومی‌شان را ببینید و جایگاه خود را در جمع مشتریان دنبال کنید.</p>
          <div className="mt-7 grid max-w-xl grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <div className="text-xs text-gold-200">تعداد مشتریان فعال</div>
              <div className="mt-1 text-3xl font-black">{rows ? n(rows.length) : "—"}</div>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur">
              <div className="text-xs text-gold-200">رتبه شما</div>
              <div className="mt-1 text-3xl font-black">{myRank ? "#" + n(myRank) : "—"}</div>
            </div>
          </div>
        </div>
      </section>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-black text-navy-900">فهرست مشتریان</h2>
          <p className="mt-1 text-sm text-navy-500">برای دیدن پروفایل، روی کارت هر مشتری بزنید.</p>
        </div>
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="جست‌وجوی نام مشتری..." className="field w-full sm:max-w-sm" />
      </div>

      {error && <div className="card mt-5 p-5 text-center text-red-600">{error}</div>}
      {!rows && !error && <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3,4,5,6].map((x) => <div key={x} className="card h-28 animate-pulse bg-navy-50" />)}</div>}
      {rows && filtered.length === 0 && <div className="card mt-6 p-10 text-center text-navy-400">مشتری‌ای با این نام پیدا نشد.</div>}
      {rows && filtered.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Link key={item.id} href={"/customers/" + item.id} className="card group flex items-center gap-4 p-4 transition duration-200 hover:-translate-y-1 hover:shadow-xl">
              <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-navy-900 to-navy-700 text-2xl font-black text-gold-200 ring-2 ring-gold-300/70">
                {item.name.trim().slice(0, 1) || "م"}
                <span className="absolute -bottom-2 -end-2 rounded-full border-2 border-white bg-gold-500 px-2 py-0.5 text-[10px] font-black text-navy-950">#{n(item.rank)}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold text-navy-900 group-hover:text-gold-700">{item.name}</div>
                <div className="mt-1 text-xs text-navy-500">{n(item.orderCount)} سفارش ثبت‌شده</div>
                <div className="mt-2 text-xs font-bold text-gold-700">⭐ {n(item.points)} امتیاز</div>
              </div>
              <span className="text-xl text-navy-300 transition group-hover:-translate-x-1 group-hover:text-gold-600">←</span>
            </Link>
          ))}
        </div>
      )}
      <p className="mt-7 text-center text-xs leading-6 text-navy-400">حریم خصوصی محفوظ است؛ شماره تماس، ایمیل، نشانی و اطلاعات سفارش‌ها در پروفایل عمومی نمایش داده نمی‌شود.</p>
    </div>
  );
}
