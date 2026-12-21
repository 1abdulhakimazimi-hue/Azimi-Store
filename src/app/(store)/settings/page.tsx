"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { LANGS } from "@/lib/i18n";
import { useStore } from "@/components/Providers";

type Preferences = {
  orderUpdates: boolean;
  offers: boolean;
  sounds: boolean;
  compact: boolean;
};

const DEFAULTS: Preferences = {
  orderUpdates: true,
  offers: false,
  sounds: true,
  compact: false,
};

function Toggle({ checked, onChange, label, description }: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  description: string;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-navy-100 bg-white p-4 transition hover:border-gold-300">
      <span className="min-w-0">
        <span className="block font-bold text-navy-900">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-navy-400">{description}</span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition ${checked ? "bg-emerald-500" : "bg-navy-200"}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? "start-6" : "start-1"}`} />
      </span>
    </label>
  );
}

export default function SettingsPage() {
  const { lang, setLang, customer, authLoaded, toast } = useStore();
  const [prefs, setPrefs] = useState<Preferences>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("azimi_store_preferences");
      if (saved) {
        const next = { ...DEFAULTS, ...JSON.parse(saved) } as Preferences;
        setPrefs(next);
        document.documentElement.dataset.compact = next.compact ? "true" : "false";
      }
    } catch {
      // Keep safe defaults if local preferences cannot be read.
    }
    setLoaded(true);
  }, []);

  const update = (key: keyof Preferences, value: boolean) => {
    setPrefs((current) => ({ ...current, [key]: value }));
  };

  const save = () => {
    try {
      localStorage.setItem("azimi_store_preferences", JSON.stringify(prefs));
      document.documentElement.dataset.compact = prefs.compact ? "true" : "false";
      toast("تنظیمات این دستگاه ذخیره شد ✓");
    } catch {
      toast("ذخیره تنظیمات ممکن نشد؛ فضای مرورگر را بررسی کن.");
    }
  };

  if (!loaded || !authLoaded) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-navy-400">در حال بارگذاری تنظیمات…</div>;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-7 pb-28 sm:py-10">
      <div className="relative mb-7 overflow-hidden rounded-[2rem] bg-gradient-to-br from-navy-950 via-navy-800 to-navy-700 p-6 text-white shadow-xl sm:p-9">
        <div className="absolute -end-10 -top-16 h-48 w-48 rounded-full border-[24px] border-gold-400/10" />
        <div className="relative">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-gold-300/30 bg-white/10 px-3 py-1 text-xs font-semibold text-gold-200">
            <span>⚙️</span> مرکز تنظیمات
          </div>
          <h1 className="text-2xl font-black sm:text-3xl">تنظیمات AZIMI STORE</h1>
          <p className="mt-2 max-w-xl text-sm leading-7 text-white/70">
            زبان، اعلان‌ها و شیوه نمایش فروشگاه را مطابق سلیقه‌ات تنظیم کن.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-emerald-400/15 px-3 py-1.5 text-emerald-200">● حساب و تنظیمات امن</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5 text-white/75">ذخیره روی همین دستگاه</span>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-100 text-xl">🌐</span>
              <div>
                <h2 className="font-extrabold text-navy-900">زبان فروشگاه</h2>
                <p className="text-xs text-navy-400">زبان دلخواهت را انتخاب کن</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {LANGS.map((item) => (
                <button
                  key={item.code}
                  onClick={() => { setLang(item.code); toast("زبان فروشگاه تغییر کرد"); }}
                  className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${lang === item.code ? "border-gold-500 bg-gold-50 text-navy-950 ring-2 ring-gold-200" : "border-navy-100 bg-white text-navy-600 hover:border-gold-300"}`}
                >
                  <span className="me-1">{lang === item.code ? "✓" : "○"}</span>{item.label}
                </button>
              ))}
            </div>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-xl">🔔</span>
              <div>
                <h2 className="font-extrabold text-navy-900">ترجیحات اعلان‌ها</h2>
                <p className="text-xs text-navy-400">انتخاب کن چه پیام‌هایی را ترجیح می‌دهی</p>
              </div>
            </div>
            <div className="space-y-3">
              <Toggle checked={prefs.orderUpdates} onChange={(v) => update("orderUpdates", v)} label="خبرهای سفارش" description="یادآوری وضعیت سفارش و تغییرات آن" />
              <Toggle checked={prefs.offers} onChange={(v) => update("offers", v)} label="تخفیف‌ها و پیشنهادها" description="اطلاع از تخفیف‌ها و محصولات ویژه" />
              <Toggle checked={prefs.sounds} onChange={(v) => update("sounds", v)} label="صدای رابط کاربری" description="ترجیحات صدای تعاملات در نسخه‌های پشتیبانی‌شده" />
            </div>
            <p className="mt-3 text-xs leading-5 text-navy-400">این گزینه‌ها فعلاً به‌عنوان ترجیحات محلی ذخیره می‌شوند و به‌تنهایی اعلان سیستمی فعال نمی‌کنند.</p>
          </section>

          <section className="card p-5 sm:p-6">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-100 text-xl">🎨</span>
              <div>
                <h2 className="font-extrabold text-navy-900">نمایش فروشگاه</h2>
                <p className="text-xs text-navy-400">تنظیم چیدمان صفحه‌ها</p>
              </div>
            </div>
            <Toggle checked={prefs.compact} onChange={(v) => update("compact", v)} label="چیدمان فشرده" description="نمایش جمع‌وجورتر بخش‌های فروشگاه در دستگاه‌های کوچک" />
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card overflow-hidden">
            <div className="border-b border-navy-50 p-5">
              <h2 className="font-extrabold text-navy-900">حساب و امنیت</h2>
              <p className="mt-1 text-xs text-navy-400">مدیریت حساب کاربری و اطلاعاتت</p>
            </div>
            <div className="divide-y divide-navy-50">
              <Link href="/account" className="flex items-center justify-between p-4 transition hover:bg-gold-50">
                <span><span className="block font-bold text-navy-800">👤 حساب کاربری</span><span className="text-xs text-navy-400">{customer ? customer.name : "ورود یا ساخت حساب"}</span></span><span className="text-navy-300">←</span>
              </Link>
              <Link href="/wishlist" className="flex items-center justify-between p-4 transition hover:bg-gold-50">
                <span><span className="block font-bold text-navy-800">❤️ علاقه‌مندی‌ها</span><span className="text-xs text-navy-400">محصولات ذخیره‌شده</span></span><span className="text-navy-300">←</span>
              </Link>
              <Link href="/notifications" className="flex items-center justify-between p-4 transition hover:bg-gold-50">
                <span><span className="block font-bold text-navy-800">🔔 مرکز اعلان‌ها</span><span className="text-xs text-navy-400">دیدن پیام‌های فروشگاه</span></span><span className="text-navy-300">←</span>
              </Link>
              <Link href="/track" className="flex items-center justify-between p-4 transition hover:bg-gold-50">
                <span><span className="block font-bold text-navy-800">📦 پیگیری سفارش</span><span className="text-xs text-navy-400">بررسی وضعیت خرید</span></span><span className="text-navy-300">←</span>
              </Link>
            </div>
          </section>

          <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="text-2xl">🛡️</div>
            <h2 className="mt-2 font-extrabold text-emerald-900">حریم خصوصی</h2>
            <p className="mt-1 text-sm leading-6 text-emerald-800/80">رمز عبورت را با کسی شریک نساز و برای استفاده از حساب، از دستگاه مطمئن استفاده کن.</p>
          </section>

          <button onClick={save} className="btn-gold w-full rounded-2xl py-4 text-base font-black shadow-lg shadow-gold-500/20">
            💾 ذخیره تنظیمات
          </button>
          <p className="text-center text-[11px] leading-5 text-navy-400">تغییر زبان فوراً اعمال می‌شود. سایر ترجیحات پس از زدن دکمه ذخیره می‌شوند.</p>
        </aside>
      </div>
    </div>
  );
}
