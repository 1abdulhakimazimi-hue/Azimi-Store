"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type RaffleState = { capacity: number; prize: number; count: number; joined: boolean; entries: { number: number }[] };

export default function RafflePage() {
  const [raffle, setRaffle] = useState<RaffleState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function refresh() {
    const r = await api<RaffleState>("/raffle");
    if (r.ok) setRaffle(r.data);
  }
  useEffect(() => { void refresh(); }, []);

  async function join() {
    setBusy(true); setMessage("");
    const r = await api<{ count: number }>("/raffle/join", { method: "POST", body: {} });
    if (r.ok) setMessage("ثبت‌نامت در قرعه‌کشی موفقانه انجام شد.");
    else if (r.error === "LOGIN_REQUIRED") setMessage("برای اشتراک، اول وارد حساب خود شو.");
    else if (r.error === "ALREADY_JOINED") setMessage("تو قبلاً ثبت‌نام کرده‌ای.");
    else if (r.error === "RAFFLE_FULL") setMessage("ظرفیت قرعه‌کشی تکمیل شده است.");
    else setMessage("مشکلی رخ داد؛ دوباره تلاش کن.");
    await refresh(); setBusy(false);
  }

  const percent = raffle ? Math.min(100, raffle.count / raffle.capacity * 100) : 0;
  return (
    <main className="min-h-[70vh] bg-gradient-to-b from-[#101a35] via-[#172746] to-[#f5f7fb] px-3 py-8 sm:py-12">
      <div className="mx-auto max-w-4xl overflow-hidden rounded-[2rem] border border-amber-300/30 bg-[#111c35] text-white shadow-2xl">
        <div className="relative overflow-hidden bg-gradient-to-l from-[#6c3d08] via-[#b77a16] to-[#e9bd55] px-5 py-8 text-center sm:px-10 sm:py-12">
          <div className="absolute -left-12 -top-16 h-48 w-48 rounded-full border-[20px] border-white/10" />
          <div className="relative">
            <span className="rounded-full border border-white/40 bg-black/10 px-4 py-1.5 text-xs font-black">AZIMI STORE • رویداد ویژه</span>
            <h1 className="mt-5 text-3xl font-black sm:text-5xl">قرعه‌کشی بزرگ</h1>
            <p className="mt-2 text-sm font-semibold text-white/90 sm:text-base">۱۰۰۰ اشتراک‌کننده، یک برنده خوش‌شانس</p>
            <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-white/30 bg-[#111c35]/90 p-5 shadow-xl">
              <p className="text-sm text-amber-100">جایزه نفر اول</p>
              <div className="mt-1 text-4xl font-black text-[#ffd86b] sm:text-5xl">۵٬۰۰۰</div>
              <p className="mt-1 font-bold text-amber-100">افغانی</p>
            </div>
          </div>
        </div>
        <div className="space-y-6 p-5 sm:p-9">
          <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-extrabold">ظرفیت ثبت‌نام</h2>
              <strong className="text-xl text-amber-300">{raffle ? raffle.count.toLocaleString("fa-AF") : "…" } / ۱٬۰۰۰</strong>
            </div>
            <div className="mt-3 h-3 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-l from-amber-300 to-yellow-500 transition-all" style={{ width: percent + "%" }} />
            </div>
            <p className="mt-2 text-xs text-white/60">با تکمیل ظرفیت، ثبت‌نام بسته می‌شود.</p>
          </section>
          <section className="rounded-2xl border border-amber-300/20 bg-[#1b2a49] p-5 text-center">
            <div className="text-5xl">🎡</div>
            <h2 className="mt-3 text-xl font-black text-amber-200">شانس خود را امتحان کن!</h2>
            <p className="mt-2 text-sm leading-7 text-white/70">هر حساب فقط یک‌بار ثبت‌نام می‌کند. انتخاب برنده پس از تکمیل ۱۰۰۰ اشتراک‌کننده از طریق پنل مدیریت انجام می‌شود.</p>
            <button onClick={join} disabled={busy || !!raffle?.joined || (raffle?.count ?? 0) >= 1000} className="mt-5 w-full rounded-xl bg-gradient-to-l from-amber-300 to-yellow-500 px-5 py-4 font-black text-[#1a2030] shadow-lg disabled:cursor-not-allowed disabled:opacity-50">
              {busy ? "در حال ثبت‌نام…" : raffle?.joined ? "✓ قبلاً ثبت‌نام کرده‌ای" : "ثبت‌نام در قرعه‌کشی"}
            </button>
            {message && <p className="mt-3 text-sm font-bold text-amber-200">{message}</p>}
            {!raffle?.joined && <p className="mt-3 text-xs text-white/55">برای ثبت‌نام باید وارد حساب فروشگاه شوی. <Link className="font-bold text-amber-300 underline" href="/login">ورود به حساب</Link></p>}
          </section>
          <div className="grid gap-3 text-center text-xs text-white/60 sm:grid-cols-3">
            <div className="rounded-xl bg-white/5 p-3">👤 هر نفر یک اشتراک</div>
            <div className="rounded-xl bg-white/5 p-3">🔒 ثبت‌نام با حساب کاربری</div>
            <div className="rounded-xl bg-white/5 p-3">🏆 یک برنده، ۵۰۰۰ افغانی</div>
          </div>
          <p className="text-center text-[11px] leading-6 text-white/45">این نسخه ثبت‌نام رایگان دارد. شرایط و زمان قرعه‌کشی باید پیش از شروع عمومی به‌صورت روشن اعلام شود.</p>
        </div>
      </div>
    </main>
  );
}
