"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useStore } from "./Providers";

export function CrownMark({ size = 44 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <defs>
        <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d3873" />
          <stop offset="1" stopColor="#060f2a" />
        </linearGradient>
        <linearGradient id="lg-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6d77a" />
          <stop offset="1" stopColor="#b8860b" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#lg-bg)" />
      <rect x="22" y="22" width="468" height="468" rx="92" fill="none" stroke="url(#lg-g)" strokeWidth="9" />
      <path d="M120 332 L96 186 L196 246 L256 150 L316 246 L416 186 L392 332 Z" fill="url(#lg-g)" />
      <rect x="120" y="350" width="272" height="34" rx="12" fill="url(#lg-g)" />
      <circle cx="96" cy="180" r="16" fill="#f6d77a" />
      <circle cx="256" cy="140" r="18" fill="#f6d77a" />
      <circle cx="416" cy="180" r="16" fill="#f6d77a" />
      <circle cx="256" cy="300" r="20" fill="#0b1b43" />
      <circle cx="190" cy="318" r="11" fill="#0b1b43" />
      <circle cx="322" cy="318" r="11" fill="#0b1b43" />
    </svg>
  );
}

export function Logo({ light = false, size = 44 }: { light?: boolean; size?: number }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="فروشگاه عظیمی">
      <CrownMark size={size} />
      <span className="leading-tight">
        <span className={`block text-lg font-extrabold sm:text-xl ${light ? "text-white" : "text-navy-900"}`}>فروشگاه</span>
        <span className="gold-text -mt-1 block text-xl font-black sm:text-2xl">عظیمی</span>
      </span>
    </Link>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" dir="ltr" aria-label={`${value}/5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" fill={value >= i - 0.5 ? "#e6b92c" : "#d5dbeb"}>
          <path d="M12 2l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 18l-6.4 3.6L7 14.5 1.7 9.5l7.2-.9z" />
        </svg>
      ))}
    </span>
  );
}

export function RatingInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <span className="inline-flex gap-1" dir="ltr">
      {[1, 2, 3, 4, 5].map((i) => (
        <button type="button" key={i} onClick={() => onChange(i)} className="text-3xl leading-none transition hover:scale-110" aria-label={String(i)}>
          <span className={value >= i ? "text-gold-400" : "text-navy-100"}>★</span>
        </button>
      ))}
    </span>
  );
}

export function Img({ src, alt, className = "" }: { src?: string | null; alt: string; className?: string }) {
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-gradient-to-br from-navy-50 to-gold-50 text-4xl ${className}`}>🎁</div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />;
}

export function PriceBlock({ price, salePrice, percent, big = false }: { price: number; salePrice: number | null; percent: number; big?: boolean }) {
  const { price: fmt, t, n } = useStore();
  const onSale = percent > 0 && salePrice != null;
  return (
    <div>
      {onSale ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`${big ? "text-3xl" : "text-lg"} font-extrabold text-navy-900`}>{fmt(salePrice!)}</span>
            <span className="rounded-md bg-red-600 px-1.5 py-0.5 text-xs font-bold text-white">
              {n(percent)}٪ {t("off")}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-sm">
            <span className="text-navy-400">{t("old_price")}:</span>
            <span className="text-red-500 line-through decoration-red-500">{fmt(price)}</span>
          </div>
        </>
      ) : (
        <span className={`${big ? "text-3xl" : "text-lg"} font-extrabold text-navy-900`}>{fmt(price)}</span>
      )}
    </div>
  );
}

export function PageTitle({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-extrabold text-navy-900 sm:text-3xl">
        {children}
        <span className="mt-2 block h-1 w-16 rounded-full bg-gradient-to-r from-gold-300 to-gold-600" />
      </h1>
      {sub && <p className="mt-2 text-navy-500">{sub}</p>}
    </div>
  );
}

export function whatsappLink(phone: string, text?: string) {
  const digits = phone.replace(/\D/g, "").replace(/^0/, "93");
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
export function telLink(phone: string) {
  return `tel:+93${phone.replace(/\D/g, "").replace(/^0/, "")}`;
}

export function StatusBadge({ status }: { status: string }) {
  const { t } = useStore();
  const color: Record<string, string> = {
    new: "bg-blue-100 text-blue-700",
    preparing: "bg-amber-100 text-amber-700",
    shipped: "bg-indigo-100 text-indigo-700",
    delivered: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-red-100 text-red-700",
  };
  return <span className={`rounded-full px-3 py-1 text-xs font-bold ${color[status] ?? ""}`}>{t(`st_${status}`)}</span>;
}

