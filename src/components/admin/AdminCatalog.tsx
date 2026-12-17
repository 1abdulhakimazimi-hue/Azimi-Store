"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type Category, type Product } from "@/lib/api";
import { ERR_FA, Field, ImageUploader, Modal, adm, faNum, money } from "./common";

type Form = {
  id?: number;
  name: string;
  namePs: string;
  nameEn: string;
  description: string;
  descriptionPs: string;
  descriptionEn: string;
  categoryId: string;
  price: string;
  purchaseCost: string;
  salePrice: string;
  stock: string;
  images: string[];
  featured: boolean;
  active: boolean;
};

const empty: Form = {
  name: "", namePs: "", nameEn: "", description: "", descriptionPs: "", descriptionEn: "",
  categoryId: "", price: "", purchaseCost: "0", salePrice: "", stock: "50", images: [], featured: false, active: true,
};

export function ProductsAdmin({ notify }: { notify: (m: string) => void }) {
  const [list, setList] = useState<Product[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [p, c] = await Promise.all([adm<Product[]>("/products"), api<Category[]>("/categories")]);
    if (Array.isArray(p.data)) setList(p.data);
    if (Array.isArray(c.data)) setCats(c.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const edit = (p: Product) =>
    setForm({
      id: p.id, name: p.name, namePs: p.namePs ?? "", nameEn: p.nameEn ?? "", description: p.description,
      descriptionPs: p.descriptionPs ?? "", descriptionEn: p.descriptionEn ?? "",
      categoryId: p.categoryId ? String(p.categoryId) : "", price: String(p.price),
      purchaseCost: String(p.purchaseCost ?? 0), salePrice: p.salePrice ? String(p.salePrice) : "", stock: String(p.stock), images: p.images,
      featured: p.featured, active: p.active,
    });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const price = Number(form.price);
    const sale = form.salePrice ? Number(form.salePrice) : null;
    if (sale !== null && sale >= price) return notify("قیمت تخفیفی باید کمتر از قیمت اصلی باشد");
    setBusy(true);
    const body = { ...form, price, purchaseCost: Number(form.purchaseCost), salePrice: sale, stock: Number(form.stock), categoryId: form.categoryId || null };
    const r = await adm(form.id ? `/products/${form.id}` : "/products", { method: form.id ? "PUT" : "POST", body });
    setBusy(false);
    if (!r.ok) return notify(ERR_FA[r.error ?? ""] ?? "خطا");
    notify(form.id ? "محصول ویرایش شد ✔" : "محصول افزوده شد ✔");
    setForm(null);
    load();
  };

  const remove = async (p: Product) => {
    if (!confirm(`محصول «${p.name}» حذف شود؟`)) return;
    const r = await adm(`/products/${p.id}`, { method: "DELETE" });
    if (r.ok) {
      notify("حذف شد");
      load();
    }
  };

  const shown = list.filter((p) => !q || [p.name, p.nameEn, p.namePs].some((x) => x?.toLowerCase().includes(q.toLowerCase())));
  const pct = form && form.price && form.salePrice ? Math.round(((Number(form.price) - Number(form.salePrice)) / Number(form.price)) * 100) : 0;
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button onClick={() => setForm({ ...empty })} className="btn-gold rounded-xl px-5 py-2.5">➕ افزودن محصول جدید</button>
        <input className="field !w-auto flex-1" placeholder="جست‌وجو در محصولات..." value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="text-sm text-navy-400">{faNum(shown.length)} محصول</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((p) => (
          <div key={p.id} className={`card flex gap-3 p-3 ${p.active ? "" : "opacity-60"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.images[0] ? <img src={p.images[0]} alt="" className="h-24 w-24 shrink-0 rounded-xl object-cover" /> : <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-3xl">🎁</div>}
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold">{p.name}</div>
              <div className="text-sm">
                {p.salePrice && p.salePrice < p.price ? (
                  <>
                    <b className="text-navy-900">{money(p.salePrice)}</b>{" "}
                    <s className="text-red-500">{money(p.price)}</s>{" "}
                    <span className="rounded bg-red-600 px-1.5 text-xs font-bold text-white">{faNum(p.discountPercent)}٪ تخفیف</span>
                  </>
                ) : (
                  <b>{money(p.price)}</b>
                )}
              </div>
              <div className="mt-0.5 text-xs text-navy-400">موجودی: {faNum(p.stock)} {p.featured && "• ⭐ ویژه"} {!p.active && "• 🚫 غیرفعال"}</div>
              <div className="mt-2 flex gap-2">
                <button onClick={() => edit(p)} className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white">✏️ ویرایش</button>
                <button onClick={() => remove(p)} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600">🗑 حذف</button>
              </div>
            </div>
          </div>
        ))}
      </div>
      {!shown.length && <div className="card p-10 text-center text-navy-400">محصولی یافت نشد</div>}

      {form && (
        <Modal title={form.id ? "ویرایش محصول" : "افزودن محصول جدید"} onClose={() => setForm(null)}>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <Field label="نام محصول (دری) *"><input required className="field" value={form.name} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field label="دسته‌بندی">
              <select className="field" value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="">— بدون دسته —</option>
                {cats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
              </select>
            </Field>
            <Field label="نام به پښتو"><input className="field" value={form.namePs} onChange={(e) => set("namePs", e.target.value)} /></Field>
            <Field label="نام به انگلیسی"><input className="field" dir="ltr" value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} /></Field>
            <Field label="قیمت اصلی (افغانی) *"><input required type="number" min={1} className="field" dir="ltr" value={form.price} onChange={(e) => set("price", e.target.value)} /></Field>
            <Field label="قیمت خرید جنس (فقط مدیر می‌بیند)"><input type="number" min={0} className="field" dir="ltr" value={form.purchaseCost} onChange={(e) => set("purchaseCost", e.target.value)} /></Field>
            <Field label="قیمت تخفیفی / ویژه (افغانی)" hint={pct > 0 ? `🔥 ${faNum(pct)}٪ تخفیف نمایش داده می‌شود` : "خالی = بدون تخفیف"}>
              <input type="number" min={0} className="field" dir="ltr" value={form.salePrice} onChange={(e) => set("salePrice", e.target.value)} />
            </Field>
            <Field label="موجودی انبار"><input type="number" min={0} className="field" dir="ltr" value={form.stock} onChange={(e) => set("stock", e.target.value)} /></Field>
            <div className="flex items-end gap-5 pb-2">
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="accent-gold-600" checked={form.featured} onChange={(e) => set("featured", e.target.checked)} /> ⭐ محصول ویژه</label>
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="accent-gold-600" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> نمایش در فروشگاه</label>
            </div>
            <div className="sm:col-span-2"><Field label="توضیحات (دری)"><textarea className="field min-h-24" value={form.description} onChange={(e) => set("description", e.target.value)} /></Field></div>
            <Field label="توضیحات به پښتو"><textarea className="field min-h-20" value={form.descriptionPs} onChange={(e) => set("descriptionPs", e.target.value)} /></Field>
            <Field label="توضیحات به انگلیسی"><textarea className="field min-h-20" dir="ltr" value={form.descriptionEn} onChange={(e) => set("descriptionEn", e.target.value)} /></Field>

            <div className="sm:col-span-2">
              <div className="mb-2 text-sm font-semibold text-navy-700">عکس‌های محصول (عکس اول = عکس اصلی)</div>
              <div className="mb-3 flex flex-wrap gap-3">
                {form.images.map((src, i) => (
                  <div key={src + i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" className={`h-24 w-24 rounded-xl object-cover ${i === 0 ? "ring-2 ring-gold-500" : ""}`} />
                    <button type="button" onClick={() => set("images", form.images.filter((_, j) => j !== i))} className="absolute -top-2 -start-2 h-6 w-6 rounded-full bg-red-600 text-xs text-white">✕</button>
                    {i > 0 && (
                      <button type="button" onClick={() => set("images", [src, ...form.images.filter((_, j) => j !== i)])} className="absolute inset-x-1 bottom-1 rounded bg-navy-900/80 text-[10px] text-white">اصلی کن</button>
                    )}
                  </div>
                ))}
              </div>
              <ImageUploader multiple label="بارگذاری عکس (چند عکس)" onUploaded={(urls) => set("images", [...form.images, ...urls].slice(0, 8))} />
            </div>

            <div className="flex gap-3 sm:col-span-2">
              <button disabled={busy} className="btn-gold flex-1 rounded-xl py-3">{busy ? "..." : "💾 ذخیره محصول"}</button>
              <button type="button" onClick={() => setForm(null)} className="rounded-xl bg-navy-50 px-6">انصراف</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function CategoriesAdmin({ notify }: { notify: (m: string) => void }) {
  const [cats, setCats] = useState<Category[]>([]);
  const [f, setF] = useState({ name: "", namePs: "", nameEn: "", icon: "🛍️" });

  const load = useCallback(async () => {
    const r = await adm<Category[]>("/categories");
    if (Array.isArray(r.data)) setCats(r.data);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await adm("/categories", { body: { ...f, sortOrder: cats.length + 1 } });
    if (!r.ok) return notify("خطا");
    setF({ name: "", namePs: "", nameEn: "", icon: "🛍️" });
    notify("دسته‌بندی افزوده شد ✔");
    load();
  };

  return (
    <div className="card p-5">
      <h3 className="mb-3 font-extrabold">🗂 دسته‌بندی‌ها</h3>
      <div className="mb-4 flex flex-wrap gap-2">
        {cats.map((c) => (
          <span key={c.id} className="flex items-center gap-2 rounded-full bg-navy-50 py-1.5 ps-3 pe-1.5 text-sm font-semibold">
            {c.icon} {c.name}
            <button
              onClick={async () => {
                if (!confirm("دسته‌بندی حذف شود؟ (محصولات آن بدون دسته می‌شوند)")) return;
                await adm(`/categories/${c.id}`, { method: "DELETE" });
                load();
              }}
              className="flex h-6 w-6 items-center justify-center rounded-full bg-red-100 text-xs text-red-600"
            >
              ✕
            </button>
          </span>
        ))}
      </div>
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-5">
        <input required className="field" placeholder="نام (دری)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <input className="field" placeholder="پښتو" value={f.namePs} onChange={(e) => setF({ ...f, namePs: e.target.value })} />
        <input className="field" dir="ltr" placeholder="English" value={f.nameEn} onChange={(e) => setF({ ...f, nameEn: e.target.value })} />
        <input className="field text-center" placeholder="ایموجی" value={f.icon} onChange={(e) => setF({ ...f, icon: e.target.value })} />
        <button className="btn-gold rounded-xl">➕ افزودن</button>
      </form>
    </div>
  );
}
