"use client";

import { useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";

export const adm = <T = unknown,>(path: string, opts: { method?: string; body?: unknown } = {}) => api<T>(`/admin${path}`, opts);

export const faNum = (n: number) => Math.round(n).toLocaleString("fa-IR");
export const money = (n: number) => `${faNum(n)} افغانی`;
export const faDate = (d: string | Date) => new Date(d).toLocaleString("fa-IR-u-ca-persian", { dateStyle: "medium", timeStyle: "short" });

export const STATUS_LABEL: Record<string, string> = {
  new: "جدید",
  preparing: "در حال آماده‌سازی",
  shipped: "ارسال‌شده",
  delivered: "تحویل داده شد",
  cancelled: "لغو شده",
};

export const ERR_FA: Record<string, string> = {
  UNAUTHORIZED: "دسترسی غیرمجاز؛ دوباره وارد شوید",
  LOGIN_INVALID: "رمز عبور اشتباه است",
  TOO_MANY: "تلاش بیش از حد؛ بعداً دوباره امتحان کنید",
  INVALID: "اطلاعات واردشده ناقص یا نامعتبر است",
  CODE_EXISTS: "این کد قبلاً ثبت شده است",
  BAD_TYPE: "فقط عکس JPG، PNG یا WEBP مجاز است",
  TOO_BIG: "حجم عکس زیاد است",
  SERVER_ERROR: "خطای سرور",
};

async function resize(file: File, max: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale);
  const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bmp, 0, 0, w, h);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("resize"))), "image/jpeg", 0.9));
}

export async function uploadImage(file: File, max = 1600): Promise<string> {
  const blob = await resize(file, max);
  const fd = new FormData();
  fd.append("file", new File([blob], "image.jpg", { type: "image/jpeg" }));
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd, credentials: "same-origin" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(ERR_FA[data.error] ?? "خطا در بارگذاری عکس");
  return data.url as string;
}

export function ImageUploader({
  onUploaded,
  label = "بارگذاری عکس",
  multiple = false,
  max = 1600,
}: {
  onUploaded: (urls: string[]) => void;
  label?: string;
  multiple?: boolean;
  max?: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div>
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        hidden
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          if (!files.length) return;
          setBusy(true);
          setError("");
          try {
            const urls: string[] = [];
            for (const f of files) urls.push(await uploadImage(f, max));
            onUploaded(urls);
          } catch (err) {
            setError((err as Error).message);
          }
          setBusy(false);
          if (ref.current) ref.current.value = "";
        }}
      />
      <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="btn-navy rounded-xl px-4 py-2.5 text-sm">
        {busy ? "در حال بارگذاری..." : `📷 ${label}`}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-navy-950/70 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-navy-900">{title}</h2>
          <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full bg-navy-50 text-lg">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-semibold text-navy-700">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-navy-400">{hint}</span>}
    </label>
  );
}
