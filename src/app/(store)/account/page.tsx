"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import { Img, PageTitle, StatusBadge } from "@/components/ui";
import { api, type Order } from "@/lib/api";
import { fmtDate } from "@/lib/i18n";

function AuthForm() {
  const { t, err, toast, refreshCustomer } = useStore();
  const router = useRouter();
  const [formError, setFormError] = useState("");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [forgotMode, setForgotMode] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", password: "", email: "" });
  const [busy, setBusy] = useState(false);

  const submitForgot = async () => {
    setBusy(true);
    setFormError("");
    try {
      const r = await api("/messages", { method: "POST", body: { name: f.name, phone: f.phone, message: "درخواست بازیابی رمز عبور حساب AZIMI STORE. لطفاً پس از بررسی هویت، برای تنظیم رمز تازه راهنمایی کنید." } });
      if (!r.ok) { setFormError(err(r.error)); return; }
      toast("درخواست شما برای مدیر فرستاده شد. پس از بررسی با شما تماس گرفته می‌شود.");
      setForgotMode(false);
      setF((old) => ({ ...old, password: "" }));
    } catch {
      setFormError("ارسال درخواست انجام نشد؛ اتصال اینترنت را بررسی کنید.");
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const r = await api(`/auth/${mode}`, { body: f });
      if (!r.ok) {
        setFormError(err(r.error));
        return;
      }
      await refreshCustomer();
      toast(t("welcome") + " 👋");
      router.replace("/shop");
    } catch {
      setFormError(err("SERVER_ERROR"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="card overflow-hidden">
        <div className="hero-bg p-6 text-center">
          <div className="text-4xl">👤</div>
          <h1 className="gold-text mt-1 text-2xl font-black">{mode === "login" ? t("login") : t("register")}</h1>
          <p className="mt-1 text-sm text-white/70">{t("brand")}</p>
        </div>
        <form onSubmit={submit} className="space-y-3 p-6">
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-3 text-center text-xs font-semibold leading-6 text-emerald-800">
            ورود امن به حساب مشتریان؛ پس از ورود مستقیم به فروشگاه و همه محصولات فعال هدایت می‌شوید.
          </div>
          {mode === "register" && <input required className="field" placeholder={t("full_name")} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}
          <input required className="field" dir="ltr" inputMode="tel" placeholder={t("phone")} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          {mode === "register" && <input className="field" dir="ltr" type="email" placeholder={t("email")} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}
          {mode === "login" && !forgotMode && <input required className="field" dir="ltr" type="password" minLength={6} placeholder={t("password")} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />}
          {forgotMode && <>
            <input required className="field" placeholder="نام کامل شما" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-7 text-amber-900">درخواست بازیابی رمز شما مستقیماً به بخش «پیام‌های مشتریان» در پنل مدیریت فرستاده می‌شود. مدیر پس از بررسی هویت، برای تنظیم رمز تازه با شما تماس می‌گیرد.</div>
          </>}
          {formError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-sm font-semibold leading-6 text-red-700">{formError}</div>}
          {forgotMode ? <>
            <button type="button" disabled={busy} onClick={submitForgot} className="btn-gold w-full rounded-xl py-3 text-lg disabled:cursor-wait disabled:opacity-60">{busy ? "در حال ارسال..." : "ارسال درخواست به مدیر"}</button>
            <button type="button" onClick={() => { setForgotMode(false); setFormError(""); }} className="w-full py-2 text-sm font-bold text-navy-500">بازگشت به ورود</button>
          </> : <>
            <button disabled={busy} className="btn-gold w-full rounded-xl py-3 text-lg disabled:cursor-wait disabled:opacity-60">
              {busy ? "لطفاً صبر کنید..." : mode === "login" ? t("login") : t("register")}
            </button>
            {mode === "login" && <button type="button" onClick={() => { setForgotMode(true); setFormError(""); }} className="w-full py-1 text-sm font-bold text-amber-700 hover:text-amber-800">رمز عبور را فراموش کرده‌اید؟</button>}
          </>}
          {mode === "register" && <p className="text-center text-xs text-emerald-600">🎁 +۲۰ {t("points")}</p>}
          <p className="text-center text-sm text-navy-500">
            {mode === "login" ? t("no_account") : t("have_account")}{" "}
            <button type="button" className="font-bold text-gold-600" onClick={() => setMode(mode === "login" ? "register" : "login")}>
              {mode === "login" ? t("register") : t("login")}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}

export default function AccountPage() {
  const { t, lang, n, price, customer, authLoaded, logout, refreshCustomer, toast } = useStore();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    if (!customer) return;
    if (customer.businessStatus === "active" && customer.businessExpiresAt && new Date(customer.businessExpiresAt).getTime() > Date.now()) {
      router.replace("/business/dashboard");
      return;
    }
    setName(customer.name);
    setEmail(customer.email ?? "");
    api<Order[]>("/account/orders").then((r) => setOrders(Array.isArray(r.data) ? r.data : []));
  }, [customer, router]);

  if (!authLoaded) return <div className="p-16 text-center text-navy-400">{t("loading")}</div>;
  if (!customer) return <AuthForm />;

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await api("/auth/me", { method: "PATCH", body: { name, email } });
    await refreshCustomer();
    toast(t("saved"));
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <PageTitle>👤 {t("account")}</PageTitle>
      <div className="grid gap-5 md:grid-cols-[1fr_1.5fr]">
        <div className="space-y-5">
          <div className="hero-bg rounded-2xl p-5 text-white ring-2 ring-gold-400/50">
            <div className="text-sm text-white/70">{t("welcome")}</div>
            <div className="text-xl font-extrabold">{customer.name}</div>
            <div className="mt-1 text-sm text-white/70" dir="ltr">{customer.phone}</div>
            <div className="mt-4 rounded-xl bg-white/10 p-3">
              <div className="text-xs text-gold-200">🎁 {t("points")}</div>
              <div className="gold-text text-3xl font-black">{n(customer.points)}</div>
              <div className="text-[11px] text-white/60">{t("points_hint")}</div>
            </div>
          </div>
          <form onSubmit={saveProfile} className="card space-y-3 p-5">
            <h2 className="font-bold">{t("profile")}</h2>
            <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("full_name")} />
            <input className="field" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("email")} />
            <button className="btn-navy w-full rounded-xl py-2.5">{t("save")}</button>
          </form>
          <div className="grid grid-cols-2 gap-3">
            <Link href="/wishlist" className="card p-3 text-center font-semibold">❤️ {t("wishlist")}</Link>
            <button onClick={logout} className="card p-3 font-semibold text-red-600">⎋ {t("logout")}</button>
          </div>
        </div>

        <div>
          <h2 className="mb-3 text-lg font-extrabold">📦 {t("order_history")}</h2>
          {orders === null && <div className="card h-24 animate-pulse bg-navy-50" />}
          {orders?.length === 0 && <div className="card p-8 text-center text-navy-400">{t("no_orders")}</div>}
          <div className="space-y-3">
            {orders?.map((o) => (
              <div key={o.id} className="card p-4">
                <button className="flex w-full items-center justify-between gap-2 text-start" onClick={() => setOpen(open === o.id ? null : o.id)}>
                  <div>
                    <div className="font-black tracking-wider" dir="ltr">{o.code}</div>
                    <div className="text-xs text-navy-400">{fmtDate(o.createdAt, lang)}</div>
                  </div>
                  <div className="text-end">
                    <StatusBadge status={o.status} />
                    <div className="mt-1 text-sm font-bold">{price(o.total)}</div>
                  </div>
                </button>
                {open === o.id && (
                  <div className="mt-3 space-y-2 border-t border-navy-50 pt-3">
                    {o.items.map((it, i) => (
                      <div key={i} className="flex items-center gap-3 text-sm">
                        <Img src={it.image} alt={it.name} className="h-10 w-10 rounded-lg" />
                        <span className="flex-1">{it.name}</span>
                        <span>× {n(it.qty)}</span>
                        <span className="font-bold">{price(it.price * it.qty)}</span>
                      </div>
                    ))}
                    <Link href={`/track?code=${o.code}`} className="mt-2 inline-block text-sm font-bold text-gold-600">📦 {t("track")} ←</Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
