"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useStore } from "@/components/Providers";
import { api } from "@/lib/api";

type PublicProfile = { id: number; name: string; points: number; orderCount: number; rank: number };

export default function CustomerPublicProfilePage() {
  const params = useParams<{ id: string }>();
  const { customer, authLoaded, n } = useStore();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!authLoaded) return;
    if (!customer) { setLoading(false); return; }
    setLoading(true);
    setMissing(false);
    setProfile(null);
    api<PublicProfile>("/customer-profile/" + encodeURIComponent(params.id)).then((r) => {
      if (r.ok && r.data?.id) setProfile(r.data);
      else setMissing(true);
      setLoading(false);
    });
  }, [authLoaded, customer, params.id]);

  if (!authLoaded || loading) return <div className="p-16 text-center text-navy-400">در حال بارگذاری پروفایل...</div>;
  if (!customer) return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="card p-8">
        <div className="text-5xl">🔐</div>
        <h1 className="mt-4 text-xl font-black text-navy-900">ورود به حساب لازم است</h1>
        <p className="mt-2 text-sm text-navy-500">برای دیدن پروفایل مشتریان، وارد حساب خود شوید.</p>
        <Link href="/account" className="btn-gold mt-6 inline-flex rounded-xl px-7 py-3 font-bold">ورود به حساب</Link>
      </div>
    </div>
  );
  if (missing || !profile) return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="card p-8">
        <div className="text-5xl">👤</div>
        <h1 className="mt-4 text-xl font-black text-navy-900">این پروفایل پیدا نشد</h1>
        <Link href="/customers" className="btn-navy mt-6 inline-flex rounded-xl px-6 py-3 font-bold">بازگشت به مشتریان</Link>
      </div>
    </div>
  );

  const isMe = profile.id === customer.id;
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <Link href="/customers" className="inline-flex items-center gap-2 text-sm font-bold text-navy-500 hover:text-gold-700">→ بازگشت به فهرست مشتریان</Link>
      <section className="relative mt-5 overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-950 via-navy-800 to-[#806022] p-6 text-white shadow-2xl sm:p-10">
        <div className="absolute -end-12 -top-16 h-56 w-56 rounded-full border-[24px] border-white/5" />
        <div className="relative flex flex-col items-center text-center sm:flex-row sm:text-start">
          <div className="flex h-28 w-28 shrink-0 items-center justify-center rounded-[2rem] border-4 border-gold-300 bg-white/10 text-5xl font-black text-gold-200 shadow-xl">{profile.name.trim().slice(0, 1) || "م"}</div>
          <div className="mt-5 sm:ms-7 sm:mt-0">
            <div className="text-xs font-bold tracking-widest text-gold-200">AZIMI STORE • CUSTOMER PROFILE</div>
            <h1 className="mt-2 text-3xl font-black">{profile.name}</h1>
            <p className="mt-2 text-sm text-white/70">{isMe ? "این پروفایل عمومی شما است." : "پروفایل عمومی مشتری فروشگاه عظیمی"}</p>
            <div className="mt-4 inline-flex rounded-full border border-gold-300/40 bg-gold-300/10 px-4 py-2 text-sm font-bold text-gold-100">🏅 رتبه مشتری: #{n(profile.rank)}</div>
          </div>
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="card p-6">
          <div className="text-sm text-navy-500">امتیازهای مشتری</div>
          <div className="mt-2 text-3xl font-black text-gold-700">⭐ {n(profile.points)}</div>
          <p className="mt-2 text-xs text-navy-400">امتیازهای ثبت‌شده در حساب فروشگاه</p>
        </div>
        <div className="card p-6">
          <div className="text-sm text-navy-500">تعداد سفارش‌ها</div>
          <div className="mt-2 text-3xl font-black text-navy-900">📦 {n(profile.orderCount)}</div>
          <p className="mt-2 text-xs text-navy-400">تعداد سفارش‌های غیرلغوشده</p>
        </div>
      </div>
      <div className="card mt-6 flex items-start gap-3 p-5">
        <span className="text-2xl">🛡️</span>
        <div>
          <div className="font-bold text-navy-900">حریم خصوصی مشتری</div>
          <p className="mt-1 text-sm leading-6 text-navy-500">شماره تماس، ایمیل، نشانی، رمز عبور، مبلغ خرید و جزئیات سفارش‌های این مشتری برای دیگران پنهان است.</p>
        </div>
      </div>
      {isMe && <Link href="/account" className="btn-gold mt-6 inline-flex rounded-xl px-6 py-3 font-bold">ویرایش حساب شخصی</Link>}
    </div>
  );
}
