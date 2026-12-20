"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

type RaffleState = {
  capacity: number;
  prize: number;
  count: number;
  joined: boolean;
  winner?: { name: string; drawnAt: string } | null;
};

export default function RafflePage() {
  const [raffle, setRaffle] = useState<RaffleState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState(false);

  const refresh = useCallback(async () => {
    const result = await api<RaffleState>("/raffle");
    if (result.ok) {
      setRaffle(result.data);
      setLoadError(false);
    } else {
      setLoadError(true);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function join() {
    if (busy || raffle?.joined || (raffle?.count ?? 0) >= 1000) return;
    setBusy(true);
    setMessage("");
    const result = await api<{ count: number }>("/raffle/join", { method: "POST", body: {} });
    if (result.ok) setMessage("ثبت‌نام شما با موفقیت انجام شد. شماره اشتراک شما در فهرست ثبت گردید.");
    else if (result.error === "LOGIN_REQUIRED") setMessage("برای اشتراک، ابتدا وارد حساب فروشگاه شوید.");
    else if (result.error === "ALREADY_JOINED") setMessage("این حساب قبلاً ثبت‌نام شده است.");
    else if (result.error === "RAFFLE_FULL") setMessage("ظرفیت این دوره تکمیل شده است.");
    else setMessage("ثبت‌نام انجام نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.");
    await refresh();
    setBusy(false);
  }

  const count = raffle?.count ?? 0;
  const phaseCapacity = 50;
  const percent = Math.min(100, count / phaseCapacity * 100);
  const full = count >= 1000;
  const joined = !!raffle?.joined;

  return (
    <main dir="rtl" className="relative isolate min-h-[80vh] overflow-hidden bg-[#f4f6fa] px-3 py-7 sm:px-6 sm:py-12">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[430px] bg-[radial-gradient(ellipse_at_top,#263b62_0%,#101a30_65%,#101a30_100%)]" />
      <div className="pointer-events-none absolute -left-24 top-24 -z-10 h-64 w-64 rounded-full border border-amber-300/10" />
      <div className="pointer-events-none absolute -right-28 top-40 -z-10 h-72 w-72 rounded-full border border-amber-300/10" />

      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-center justify-between gap-3 text-xs text-white/60">
          <Link href="/" className="transition hover:text-amber-300">فروشگاه عظیمی</Link>
          <span className="rounded-full border border-amber-300/25 bg-amber-200/10 px-3 py-1.5 font-bold text-amber-200">رویداد ویژه فروشگاه</span>
        </div>

        <section className="relative overflow-hidden rounded-[28px] border border-amber-200/20 bg-[#111d34] text-white shadow-[0_28px_80px_rgba(5,12,27,.35)]">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(#f7d77b 0.7px, transparent 0.7px)", backgroundSize: "18px 18px" }} />
          <div className="relative grid gap-7 px-5 py-8 sm:px-10 sm:py-12 md:grid-cols-[1.05fr_.95fr] md:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-amber-200/10 px-3 py-1.5 text-xs font-extrabold text-amber-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
                قرعه‌کشی رسمی AZIMI STORE
              </div>
              <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-5xl">شانس بزرگ،<br /><span className="text-amber-300">جایزه ۵۰۰۰ افغانی</span></h1>
              <p className="mt-4 max-w-lg text-sm leading-8 text-slate-300 sm:text-base">در قرعه‌کشی ویژه فروشگاه عظیمی اشتراک کنید. ظرفیت مرحلهٔ اول ۵۰ نفر است؛ ظرفیت کل قرعه‌کشی ۱۰۰۰ نفر می‌باشد و هر حساب کاربری یک فرصت اشتراک دارد.</p>
              <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">🎟️ ثبت‌نام رایگان</span>
                <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">🔐 یک اشتراک برای هر حساب</span>
                <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">🏆 یک برنده</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-sm">
              <div className="absolute -inset-3 rounded-[30px] bg-amber-300/10 blur-2xl" />
              <div className="relative overflow-hidden rounded-[26px] border border-amber-200/30 bg-gradient-to-br from-[#f8df91] via-[#d6a83e] to-[#93621a] p-1 shadow-2xl">
                <div className="rounded-[22px] border border-white/30 bg-gradient-to-br from-[#172641] to-[#0c1528] px-5 py-7 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200/30 bg-amber-200/10 text-4xl shadow-inner">🏆</div>
                  <p className="mt-5 text-sm font-bold text-amber-100/80">جایزه نقدی نفر اول</p>
                  <div className="mt-1 text-5xl font-black tracking-tight text-[#ffdc78] sm:text-6xl">۵٬۰۰۰</div>
                  <p className="mt-2 text-lg font-extrabold text-white">افغانی</p>
                  <div className="mx-auto mt-5 h-px max-w-[190px] bg-gradient-to-l from-transparent via-amber-200/50 to-transparent" />
                  <p className="mt-4 text-xs text-slate-300">مرحلهٔ اول: ۵۰ نفر • ظرفیت کل: ۱۰۰۰ نفر</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/10 bg-black/10 px-5 py-6 sm:px-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-400">وضعیت مرحلهٔ اول ثبت‌نام</p>
                <p className="mt-1 text-2xl font-black text-white">{Math.min(count, phaseCapacity).toLocaleString("fa-AF")} <span className="text-sm font-semibold text-slate-400">از ۵۰ نفر در مرحلهٔ اول</span></p>
                <p className="mt-1 text-xs text-slate-400">ثبت‌نام کل: {count.toLocaleString("fa-AF")} از ۱٬۰۰۰ نفر</p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${full ? "bg-rose-400/15 text-rose-200" : "bg-emerald-400/10 text-emerald-200"}`}>
                {full ? "ظرفیت تکمیل شده" : "ثبت‌نام باز است"}
              </span>
            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10 p-[2px]">
              <div className="h-full rounded-full bg-gradient-to-l from-[#ffe49a] via-[#e8bd58] to-[#b77b20] transition-all duration-700" style={{ width: percent + "%" }} />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-slate-500">
              <span>شروع ظرفیت</span><span>{Math.round(percent).toLocaleString("fa-AF")}٪ تکمیل</span><span>۵۰ نفر در مرحلهٔ اول</span>
            </div>
          </div>
        </section>

        <div className="mt-5 grid gap-5 md:grid-cols-[1.1fr_.9fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-2xl">🎟️</div>
              <div><h2 className="font-black text-slate-900">اشتراک در قرعه‌کشی</h2><p className="mt-1 text-xs text-slate-500">ثبت‌نام امن با حساب فروشگاه</p></div>
            </div>
            <p className="mt-4 text-sm leading-7 text-slate-600">برای ثبت‌نام، وارد حساب کاربری خود شوید و دکمه اشتراک را بزنید. پس از ثبت موفق، وضعیت اشتراک شما در همین صفحه نمایش داده می‌شود.</p>
            <button onClick={join} disabled={busy || joined || full || loadError} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#f4cf70] to-[#dca83c] px-5 py-4 text-sm font-black text-[#32230a] shadow-[0_8px_22px_rgba(192,139,35,.22)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-55">
              {busy ? "در حال ثبت اشتراک…" : joined ? "✓ اشتراک شما ثبت شده است" : full ? "ظرفیت این دوره تکمیل شده" : "ثبت‌نام رایگان در قرعه‌کشی"}
            </button>
            {message && <div role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold leading-6 text-amber-900">{message}</div>}
            {loadError && <div role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">دریافت معلومات قرعه‌کشی ناموفق بود. لطفاً صفحه را تازه‌سازی کنید.</div>}
            {!joined && <p className="mt-3 text-center text-xs text-slate-500">حساب ندارید؟ <Link href="/register" className="font-extrabold text-orange-700 underline underline-offset-4">ثبت‌نام در فروشگاه</Link> · <Link href="/login" className="font-extrabold text-orange-700 underline underline-offset-4">ورود</Link></p>}
            {joined && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-sm font-bold text-emerald-800">تبریک! نام شما در فهرست اشتراک‌کنندگان ثبت است.</div>}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-black text-slate-900">قوانین اشتراک</h2>
            <div className="mt-4 space-y-4">
              {[
                ["۰۱", "اشتراک رایگان است", "برای ثبت‌نام در این دوره هیچ مبلغی دریافت نمی‌شود."],
                ["۰۲", "هر حساب یک‌بار", "هر حساب کاربری فقط یک اشتراک می‌تواند ثبت کند."],
                ["۰۳", "ظرفیت مرحله‌ای", "مرحلهٔ اول ۵۰ نفر است؛ ثبت‌نام تا تکمیل ظرفیت کل ۱۰۰۰ نفر ادامه دارد."],
                ["۰۴", "انتخاب برنده", "پس از تکمیل ظرفیت، مدیر فروشگاه قرعه‌کشی را اجرا می‌کند و نتیجه اعلام می‌شود."],
              ].map(([number, title, detail]) => (
                <div key={number} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-black text-slate-500">{number}</span>
                  <div><h3 className="text-sm font-extrabold text-slate-800">{title}</h3><p className="mt-1 text-xs leading-6 text-slate-500">{detail}</p></div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {raffle?.winner && (
          <section className="mt-5 rounded-3xl border border-amber-200 bg-gradient-to-l from-[#fff6db] to-white p-6 text-center shadow-sm">
            <div className="text-3xl">🎉</div>
            <h2 className="mt-2 text-xl font-black text-slate-900">برنده این دوره اعلام شد</h2>
            <p className="mt-2 text-lg font-black text-amber-800">{raffle.winner.name}</p>
            <p className="mt-1 text-xs text-slate-500">برنده جایزه ۵۰۰۰ افغانی</p>
          </section>
        )}
        <p className="mx-auto mt-5 max-w-3xl text-center text-[11px] leading-6 text-slate-500">این دوره با ثبت‌نام رایگان برگزار می‌شود. زمان اجرای قرعه‌کشی و شیوه تحویل جایزه باید پیش از اعلام عمومی توسط مدیریت فروشگاه مشخص و منتشر شود.</p>
      </div>
    </main>
  );
}
