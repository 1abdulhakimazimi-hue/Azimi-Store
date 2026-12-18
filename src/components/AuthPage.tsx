"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import { CrownMark } from "@/components/ui";
import { api } from "@/lib/api";

type AuthPageProps = { mode: "login" | "register" };

export default function AuthPage({ mode }: AuthPageProps) {
  const { t, err, toast, refreshCustomer } = useStore();
  const router = useRouter();
  const [form, setForm] = useState({ name: "", birthDate: "", phone: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const isRegister = mode === "register";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await api(`/auth/${mode}`, { body: form });
      if (!result.ok) {
        setError(result.error === "REGISTER_REQUIRED" ? "این شماره هنوز ثبت‌نام نشده است؛ لطفاً ثبت‌نام کنید." : result.error === "PHONE_INVALID" ? "شماره باید به شکل درست افغانستان باشد؛ نمونه: ‎+93701234567" : err(result.error));
        return;
      }
      await refreshCustomer();
      toast(t("welcome") + " 👋");
      router.replace("/shop");
    } catch {
      setError(err("SERVER_ERROR"));
    } finally {
      setBusy(false);
    }
  };

  const submitForgot = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await api("/messages", { method: "POST", body: {
        name: form.name,
        phone: form.phone,
        message: "درخواست بازیابی رمز عبور حساب AZIMI STORE. لطفاً پس از بررسی هویت، برای تنظیم رمز تازه راهنمایی کنید."
      }});
      if (!result.ok) {
        setError(err(result.error));
        return;
      }
      toast("درخواست شما برای مدیر فرستاده شد. پس از بررسی با شما تماس گرفته می‌شود.");
      setForgot(false);
    } catch {
      setError("ارسال درخواست انجام نشد؛ اتصال اینترنت را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative isolate flex min-h-[calc(100vh-150px)] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top_right,_#fff5d8_0%,_#f7f8fc_42%,_#eef2fa_100%)] px-4 py-10 sm:py-14">
      <div aria-hidden className="pointer-events-none absolute -right-24 top-8 h-64 w-64 rounded-full bg-gold-300/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-20 h-72 w-72 rounded-full bg-blue-300/20 blur-3xl" />
      <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[30px] border border-white/80 bg-white shadow-[0_28px_90px_-35px_rgba(9,24,58,0.35)] md:grid-cols-[0.92fr_1.08fr]">
        <aside className="hero-bg relative hidden min-h-[620px] flex-col justify-between overflow-hidden p-10 text-white md:flex">
          <div aria-hidden className="absolute -right-20 top-24 h-72 w-72 rounded-full border border-gold-300/20" />
          <div aria-hidden className="absolute -right-8 top-36 h-48 w-48 rounded-full border border-gold-300/20" />
          <div className="relative">
            <div className="inline-flex rounded-2xl border border-white/15 bg-white/10 p-3 shadow-xl backdrop-blur"><CrownMark size={62} /></div>
            <p className="mt-7 text-xs font-bold tracking-[0.28em] text-gold-200">AZIMI STORE</p>
            <h2 className="mt-3 text-3xl font-black leading-[1.6]">{isRegister ? "به خانواده عظیمی بپیوندید" : "خوش آمدید، دوباره شما را می‌بینیم"}</h2>
            <p className="mt-3 max-w-sm text-sm leading-8 text-white/70">{isRegister ? "حساب خود را بسازید، محصولات را ببینید و سفارش‌های‌تان را آسان مدیریت کنید." : "با ورود امن به حساب خود، سفارش‌ها، علاقه‌مندی‌ها و اطلاعات شخصی‌تان همیشه در دسترس است."}</p>
          </div>
          <div className="relative rounded-2xl border border-white/10 bg-white/[0.07] p-5 backdrop-blur">
            <div className="flex items-center gap-3"><span className="text-2xl">✦</span><div><div className="font-extrabold text-gold-200">خرید آسان و مطمئن</div><div className="mt-1 text-xs leading-6 text-white/60">تجربه‌ای ساده، سریع و حرفه‌ای در فروشگاه عظیمی</div></div></div>
          </div>
        </aside>

        <section className="p-6 sm:p-10 md:p-12">
          <div className="mb-8 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 md:hidden"><CrownMark size={42}/><span className="font-black text-navy-900">فروشگاه <span className="text-amber-600">عظیمی</span></span></Link>
            <span className="ms-auto rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700">● دسترسی امن</span>
          </div>
          <div className="mb-7">
            <div className="mb-3 text-sm font-bold text-amber-700">{forgot ? "بازیابی حساب" : isRegister ? "ایجاد حساب مشتری" : "ورود مشتریان"}</div>
            <h1 className="text-3xl font-black tracking-tight text-navy-950 sm:text-4xl">{forgot ? "رمز عبور را فراموش کرده‌اید؟" : isRegister ? "ثبت‌نام در فروشگاه" : "به حساب خود وارد شوید"}</h1>
            <p className="mt-3 text-sm leading-7 text-navy-500">{forgot ? "مشخصات خود را بنویسید تا درخواست شما به مدیر فروشگاه ارسال شود." : isRegister ? "برای ساخت حساب، معلومات زیر را تکمیل کنید." : "شماره تلفن و رمز عبور خود را وارد کنید."}</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            {(isRegister || forgot) && <label className="block"><span className="mb-2 block text-sm font-bold text-navy-700">نام کامل</span><input required autoComplete="name" className="field !rounded-xl !border-navy-100 !bg-slate-50/70 !py-3.5 focus:!border-amber-400" placeholder="نام و نام خانوادگی" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>}
            <label className="block"><span className="mb-2 block text-sm font-bold text-navy-700">شماره تلفن</span><input required autoComplete="tel" dir="ltr" inputMode="tel" className="field !rounded-xl !border-navy-100 !bg-slate-50/70 !py-3.5 text-left focus:!border-amber-400" placeholder="+93701234567" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label>
            {isRegister && <label className="block"><span className="mb-2 block text-sm font-bold text-navy-700">تاریخ تولد</span><input required type="date" autoComplete="bday" max={new Date().toISOString().slice(0,10)} className="field !rounded-xl !border-navy-100 !bg-slate-50/70 !py-3.5 focus:!border-amber-400" value={form.birthDate} onChange={e=>setForm({...form,birthDate:e.target.value})}/></label> }
            {!forgot && <label className="block"><span className="mb-2 block text-sm font-bold text-navy-700">رمز عبور</span><div className="relative"><input required minLength={6} autoComplete={isRegister ? "new-password" : "current-password"} dir="ltr" type={showPassword ? "text" : "password"} className="field !rounded-xl !border-navy-100 !bg-slate-50/70 !py-3.5 pe-16 text-left focus:!border-amber-400" placeholder="حداقل ۶ حرف یا عدد" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/><button type="button" onClick={()=>setShowPassword(!showPassword)} className="absolute inset-y-0 end-3 my-auto h-9 rounded-lg px-2 text-xs font-bold text-navy-500 hover:bg-navy-50">{showPassword ? "پنهان" : "نمایش"}</button></div></label>}
            {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold leading-7 text-red-700">{error}</div>}
            {forgot && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-900">درخواست شما به بخش «پیام‌های مشتریان» در پنل مدیریت می‌رود. مدیر پس از بررسی هویت، برای تنظیم رمز تازه با شما تماس می‌گیرد.</div>}
            {forgot ? <button type="button" disabled={busy} onClick={submitForgot} className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-base font-black shadow-lg shadow-amber-500/20 disabled:opacity-60">{busy ? "در حال ارسال..." : "ارسال درخواست به مدیر"} <span>←</span></button> : <button disabled={busy} className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-base font-black shadow-lg shadow-amber-500/20 disabled:opacity-60">{busy ? "لطفاً صبر کنید..." : isRegister ? "ساخت حساب کاربری" : "ورود به حساب"} <span>←</span></button>}
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
            {mode === "login" && !forgot && <button type="button" onClick={()=>{setForgot(true);setError("");}} className="font-bold text-amber-700 hover:text-amber-800">رمز عبور را فراموش کرده‌اید؟</button>}
            {forgot && <button type="button" onClick={()=>{setForgot(false);setError("");}} className="font-bold text-navy-600">بازگشت به ورود</button>}
            {!forgot && <p className="text-navy-500">{isRegister ? "قبلاً حساب ساخته‌اید؟" : "هنوز حساب ندارید؟"} <Link href={isRegister ? "/login" : "/register"} className="font-black text-amber-700 hover:underline">{isRegister ? "ورود" : "ثبت‌نام کنید"}</Link></p>}
          </div>
          {!forgot && <p className="mt-8 border-t border-navy-50 pt-5 text-center text-[11px] leading-6 text-navy-400">با ادامه، موافقت می‌کنید که معلومات حساب شما برای مدیریت سفارش‌ها در فروشگاه عظیمی استفاده شود.</p>}
        </section>
      </div>
    </main>
  );
}
