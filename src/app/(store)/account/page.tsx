"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import { Img, PageTitle, StatusBadge } from "@/components/ui";
import { api, type Order } from "@/lib/api";
import { fmtDate } from "@/lib/i18n";

type RaffleTicket = { paid: boolean; ticketCode: string; updatedAt: string; name: string; phone: string; photoUrl?: string; prize: number; fee: number } | null;

export default function AccountPage() {
  const { t, lang, n, price, customer, authLoaded, logout, refreshCustomer, toast } = useStore();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const [raffleTicket, setRaffleTicket] = useState<RaffleTicket>(null);
  const [businessForm, setBusinessForm] = useState({ firstName: "", lastName: "", phone: "", province: "", city: "", plan: "month" });
  const [businessDocument, setBusinessDocument] = useState<File | null>(null);
  const [businessSending, setBusinessSending] = useState(false);

  useEffect(() => {
    if (!customer) return;
    if (customer.businessStatus === "active" && customer.businessExpiresAt && new Date(customer.businessExpiresAt).getTime() > Date.now()) {
      router.replace("/business/dashboard");
      return;
    }
    setName(customer.name);
    setEmail(customer.email ?? "");
    api<Order[]>("/account/orders").then((r) => setOrders(Array.isArray(r.data) ? r.data : []));
    api<RaffleTicket>("/raffle/ticket").then((r) => setRaffleTicket(r.ok ? r.data : null));
  }, [customer, router]);

  if (!authLoaded) return <div className="p-16 text-center text-navy-400">{t("loading")}</div>;
  if (!customer) return <div className="mx-auto max-w-md px-4 py-16 text-center"><div className="card space-y-4 p-7"><div className="text-4xl">🔐</div><h1 className="text-xl font-black text-navy-900">برای دیدن حساب خود وارد شوید</h1><p className="text-sm text-navy-500">برای دسترسی به سفارش‌ها و مشخصات حساب، ابتدا وارد شوید.</p><Link href="/login" className="btn-gold block w-full rounded-xl py-3">ورود به حساب</Link><Link href="/register" className="block text-sm font-bold text-gold-700">ساخت حساب جدید</Link></div></div>;

  const submitBusinessApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessDocument || businessSending) {
      if (!businessDocument) toast("عکس تذکره یا پاسپورت را انتخاب کنید.");
      return;
    }
    setBusinessSending(true);
    const data = new FormData();
    Object.entries(businessForm).forEach(([key, value]) => data.append(key, value));
    data.append("document", businessDocument);
    try {
      const response = await fetch("/api/business/application", { method: "POST", body: data, credentials: "same-origin" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const messages: Record<string, string> = {
          BUSINESS_APPLICATION_PENDING: "درخواست شما قبلاً ارسال شده و منتظر بررسی مدیر است.",
          BUSINESS_ALREADY_ACTIVE: "حساب تجاری شما از قبل فعال است.",
          BUSINESS_TRIAL_ALREADY_USED: "دوره آزمایشی قبلاً استفاده شده است.",
        };
        toast(messages[result.error] || "ارسال درخواست انجام نشد. اطلاعات را بررسی کنید.");
      } else {
        toast("درخواست حساب تجاری فقط برای مدیر ارسال شد.");
        await refreshCustomer();
      }
    } catch {
      toast("ارتباط با سرور برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setBusinessSending(false);
    }
  };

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
            <div className="mt-4 rounded-xl bg-white/10 p-3"><div className="text-xs text-gold-200">🎁 {t("points")}</div><div className="gold-text text-3xl font-black">{n(customer.points)}</div><div className="text-[11px] text-white/60">{t("points_hint")}</div></div>
          </div>
          <form onSubmit={saveProfile} className="card space-y-3 p-5"><h2 className="font-bold">{t("profile")}</h2><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("full_name")} /><input className="field" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t("email")} /><button className="btn-navy w-full rounded-xl py-2.5">{t("save")}</button></form>
          <section className="card mt-5 space-y-3 p-5">
            <div><h2 className="text-lg font-black text-navy-900">🏪 درخواست حساب تجاری</h2><p className="mt-1 text-xs leading-6 text-navy-500">مشخصات و عکس مدرک شما به‌صورت خصوصی فقط برای مدیر فروشگاه فرستاده می‌شود و برای مشتریان دیگر قابل مشاهده نیست.</p></div>
            {customer.businessStatus === "pending" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800">درخواست شما ثبت شده و منتظر بررسی مدیر است.</div>
            ) : customer.businessStatus === "active" ? (
              <Link href="/business/dashboard" className="btn-navy block rounded-xl py-3 text-center font-bold">ورود به داشبورد تجاری</Link>
            ) : (
              <form onSubmit={submitBusinessApplication} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <input required minLength={2} maxLength={60} className="field" placeholder="نام" value={businessForm.firstName} onChange={e => setBusinessForm({...businessForm, firstName:e.target.value})}/>
                  <input required minLength={2} maxLength={60} className="field" placeholder="تخلص" value={businessForm.lastName} onChange={e => setBusinessForm({...businessForm, lastName:e.target.value})}/>
                </div>
                <input required className="field" dir="ltr" placeholder="شماره تلفن" value={businessForm.phone} onChange={e => setBusinessForm({...businessForm, phone:e.target.value})}/>
                <div className="grid grid-cols-2 gap-2">
                  <input required className="field" placeholder="ولایت" value={businessForm.province} onChange={e => setBusinessForm({...businessForm, province:e.target.value})}/>
                  <input required className="field" placeholder="شهر" value={businessForm.city} onChange={e => setBusinessForm({...businessForm, city:e.target.value})}/>
                </div>
                <select className="field" value={businessForm.plan} onChange={e => setBusinessForm({...businessForm, plan:e.target.value})}>
                  <option value="month">حساب یک‌ماهه</option><option value="week">حساب یک‌هفته‌ای</option><option value="trial">دوره آزمایشی سه‌روزه</option>
                </select>
                <label className="block text-sm font-bold text-navy-700">عکس واضح تذکره یا پاسپورت
                  <input required type="file" accept="image/jpeg,image/png,image/webp" className="field mt-2" onChange={e => setBusinessDocument(e.target.files?.[0] || null)}/>
                  <span className="mt-1 block text-xs font-normal text-navy-400">فرمت JPG، PNG یا WEBP؛ حداکثر ۵ مگابایت. مدرک در گالری عمومی ذخیره نمی‌شود.</span>
                </label>
                <button disabled={businessSending} className="btn-gold w-full rounded-xl py-3 font-black disabled:opacity-60">{businessSending ? "در حال ارسال…" : "ارسال خصوصی درخواست برای مدیر"}</button>
              </form>
            )}
          </section>
          <div className="grid grid-cols-2 gap-3"><Link href="/wishlist" className="card p-3 text-center font-semibold">❤️ {t("wishlist")}</Link><button onClick={logout} className="card p-3 font-semibold text-red-600">⎋ {t("logout")}</button></div>
        </div>
        <div>
          <div className="mb-5 overflow-hidden rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-[#101a38] via-[#26324d] to-[#080d20] p-5 text-amber-50 shadow-xl">
            <div className="mb-3 text-center text-xs font-bold tracking-[.25em] text-amber-300">✦ AZIMI STORE ✦</div>
            <div className="text-center text-2xl font-black text-amber-300">👑 بلیت طلایی</div>
            {raffleTicket?.paid && raffleTicket.ticketCode ? (
              <div className="mt-4 rounded-xl border border-amber-300/60 bg-black/20 p-4">
                <div className="mb-3 flex items-center justify-center gap-3">
                  {raffleTicket.photoUrl ? <img src={raffleTicket.photoUrl} alt="عکس صاحب بلیت" className="h-20 w-20 rounded-full border-2 border-amber-300 object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-amber-300 text-3xl">👤</div>}
                  <div className="text-start"><div className="text-lg font-black">{raffleTicket.name}</div><div className="mt-1 text-sm text-amber-100/80" dir="ltr">{raffleTicket.phone}</div></div>
                </div>
                <div className="border-t border-amber-200/30 pt-3 text-center"><div className="text-xs text-amber-200">شماره بلیت</div><div className="mt-1 text-3xl font-black tracking-widest text-amber-300" dir="ltr">{raffleTicket.ticketCode}</div></div>
                <div className="mt-3 flex justify-between text-xs"><span>هزینه: {n(raffleTicket.fee)} افغانی</span><span>جایزه: {n(raffleTicket.prize)} افغانی</span></div>
                <div className="mt-3 rounded-lg bg-emerald-500/15 py-2 text-center text-xs font-bold text-emerald-300">✓ پرداخت و بلیت تأیید شده</div>
              </div>
            ) : <p className="mt-3 text-center text-sm leading-7 text-amber-100/75">پس از بررسی پرداخت و تأیید مدیریت، بلیت طلایی با مشخصات شما در اینجا نمایش داده می‌شود.</p>}
          </div>
          <h2 className="mb-3 text-lg font-extrabold">📦 {t("order_history")}</h2>
          {orders === null && <div className="card h-24 animate-pulse bg-navy-50" />}
          {orders?.length === 0 && <div className="card p-8 text-center text-navy-400">{t("no_orders")}</div>}
          <div className="space-y-3">{orders?.map((o) => <div key={o.id} className="card p-4"><button className="flex w-full items-center justify-between gap-2 text-start" onClick={() => setOpen(open === o.id ? null : o.id)}><div><div className="font-black tracking-wider" dir="ltr">{o.code}</div><div className="text-xs text-navy-400">{fmtDate(o.createdAt, lang)}</div></div><div className="text-end"><StatusBadge status={o.status} /><div className="mt-1 text-sm font-bold">{price(o.total)}</div></div></button>{open === o.id && <div className="mt-3 space-y-2 border-t border-navy-50 pt-3">{o.items.map((it, i) => <div key={i} className="flex items-center gap-3 text-sm"><Img src={it.image} alt={it.name} className="h-10 w-10 rounded-lg" /><span className="flex-1">{it.name}</span><span>× {n(it.qty)}</span><span className="font-bold">{price(it.price * it.qty)}</span></div>)}<Link href={`/track?code=${o.code}`} className="mt-2 inline-block text-sm font-bold text-gold-600">📦 {t("track")} ←</Link></div>}</div>)}</div>
        </div>
      </div>
    </div>
  );
}
