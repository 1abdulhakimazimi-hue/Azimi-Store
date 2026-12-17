import { count, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, coupons, notifications, products, settings } from "@/db/schema";

export const STORE = {
  name: "فروشگاه عظیمی",
  address: "افغانستان، شهر مزارشریف، نوآباد، کوچه یکه‌باغ",
  whatsapp: "09908561971",
  email: "AbdulHakimAzimi@gmail.com",
};

export const DEFAULT_SETTINGS: Record<string, string> = {
  bannerImage: "",
  bannerTitle: "فروشگاه عظیمی",
  bannerSubtitle: "برای تمام خانواده‌ها",
  bannerText: "لوازم کودکانه، آرایشی و زیبایی با کیفیت عالی و قیمت مناسب؛ ارسال به سراسر افغانستان",
  phone: STORE.whatsapp,
  whatsapp: STORE.whatsapp,
  email: STORE.email,
  address: STORE.address,
  appVersionCode: "10",
  appVersionName: "1.0.9",
  appDownloadUrl: "https://t.me/azimi800",
  appUpdateNotes: "نسخهٔ تازهٔ فروشگاه عظیمی آماده است.",
};

let seeding: Promise<void> | null = null;

export function ensureSeed() {
  if (!seeding) {
    seeding = doSeed().catch((e) => {
      seeding = null;
      throw e;
    });
  }
  return seeding;
}

async function doSeed() {
  await db.execute(sql.raw("ALTER TABLE products ADD COLUMN IF NOT EXISTS purchase_cost integer NOT NULL DEFAULT 0"));
  await db.execute(sql.raw("ALTER TABLE customers ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true"));
  await db.execute(sql.raw("CREATE TABLE IF NOT EXISTS manual_sales (id serial PRIMARY KEY, product_id integer REFERENCES products(id) ON DELETE SET NULL, product_name text NOT NULL, qty integer NOT NULL, sale_price integer NOT NULL, purchase_cost integer NOT NULL DEFAULT 0, channel text NOT NULL, created_at timestamp NOT NULL DEFAULT now())"));
  await db.execute(sql.raw("ALTER TABLE manual_sales ADD COLUMN IF NOT EXISTS order_id integer REFERENCES orders(id) ON DELETE SET NULL"));
  await db
    .insert(settings)
    .values(Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value })))
    .onConflictDoNothing();

  const [{ n }] = await db.select({ n: count() }).from(categories);
  if (n > 0) return;

  const cats = await db
    .insert(categories)
    .values([
      { name: "لوازم کودکانه دخترانه", namePs: "د نجونو د ماشومانو توکي", nameEn: "Girls' Kids Items", icon: "🎀", sortOrder: 1 },
      { name: "لوازم کودکانه پسرانه", namePs: "د هلکانو د ماشومانو توکي", nameEn: "Boys' Kids Items", icon: "🚗", sortOrder: 2 },
      { name: "آرایشی و زیبایی", namePs: "ښکلا او آرایش", nameEn: "Beauty & Makeup", icon: "💄", sortOrder: 3 },
      { name: "کیف و لوازم مدرسه", namePs: "کڅوړې او ښوونځي توکي", nameEn: "Bags & School", icon: "🎒", sortOrder: 4 },
      { name: "عطر و ادکلن", namePs: "عطر", nameEn: "Perfume", icon: "🌸", sortOrder: 5 },
    ])
    .returning();
  const id = (i: number) => cats[i].id;

  await db.insert(products).values([
    {
      name: "خرس عروسکی نرم و بامزه",
      namePs: "نرم او ښکلی د خرس لوبه",
      nameEn: "Soft Cute Teddy Bear",
      description: "خرس عروسکی دست‌بافت، بسیار نرم و ایمن برای کودکان. هدیه‌ای عالی برای تولد و مناسبت‌ها.",
      descriptionPs: "نرم او د ماشومانو لپاره خوندي خرس. د زیږون او ځانګړو مناسبتونو لپاره غوره ډالۍ.",
      descriptionEn: "Soft, child-safe handmade teddy bear. A perfect gift for birthdays and special occasions.",
      categoryId: id(0),
      price: 1200,
      salePrice: 900,
      stock: 30,
      images: ["/seed/teddy.jpg"],
      featured: true,
    },
    {
      name: "ست آرایشی حرفه‌ای",
      namePs: "مسلکي آرایشي سیټ",
      nameEn: "Professional Makeup Set",
      description: "مجموعه کامل براش، سایه و لوازم آرایش با کیفیت بالا و ماندگاری عالی.",
      descriptionPs: "د لوړ کیفیت براش، سیوري او آرایشي توکو بشپړ سیټ.",
      descriptionEn: "Complete set of brushes, eyeshadows and makeup essentials with long-lasting quality.",
      categoryId: id(2),
      price: 2500,
      salePrice: 1999,
      stock: 25,
      images: ["/seed/makeup.jpg", "/seed/makeup2.jpg"],
      featured: true,
    },
    {
      name: "عروسک دخترانه با لباس صورتی",
      namePs: "د نجونو لوبه د ګلابي جامو سره",
      nameEn: "Girls' Doll with Pink Dress",
      description: "عروسک زیبا با موهای فر و لباس صورتی؛ هدیه‌ای دوست‌داشتنی برای دختران.",
      descriptionPs: "ښکلې لوبه د ګلابي جامو سره، د نجونو لپاره زړه راښکونکې ډالۍ.",
      descriptionEn: "Beautiful doll with curly hair and a pink dress, a lovely gift for girls.",
      categoryId: id(0),
      price: 1500,
      salePrice: 1200,
      stock: 20,
      images: ["/seed/doll.jpg"],
      featured: true,
    },
    {
      name: "ماشین اسباب‌بازی کلاسیک",
      namePs: "کلاسیک لوبو موټر",
      nameEn: "Classic Toy Car",
      description: "ماشین فلزی کلاسیک با جزئیات زیبا؛ مناسب بازی و کلکسیون.",
      descriptionPs: "ښکلی فلزي موټر د لوبو او راټولولو لپاره.",
      descriptionEn: "Classic metal toy car with beautiful details, great for play and collecting.",
      categoryId: id(1),
      price: 750,
      stock: 40,
      images: ["/seed/car.jpg"],
      featured: true,
    },
    {
      name: "کوله‌پشتی مدرسه آبی",
      namePs: "نیلي ښوونځي کڅوړه",
      nameEn: "Blue School Backpack",
      description: "کوله‌پشتی سبک و مقاوم با طرح فوتبال، مناسب شاگردان مکتب.",
      descriptionPs: "سپک او پياوړې کڅوړه د فوټبال ډیزاین سره.",
      descriptionEn: "Lightweight and durable backpack with football print for school kids.",
      categoryId: id(3),
      price: 1800,
      salePrice: 1500,
      stock: 20,
      images: ["/seed/backpack.jpg"],
    },
    {
      name: "ادکلن زنانه لوکس",
      namePs: "د ښځو لوکس عطر",
      nameEn: "Luxury Women's Perfume",
      description: "عطر زنانه با رایحه گل و میوه، ماندگاری بالا و بسته‌بندی شیک.",
      descriptionPs: "د ګلانو او میوو بوی لرونکی عطر، اوږد دوام او ښکلی بسته‌بندي.",
      descriptionEn: "Women's perfume with floral-fruity notes, long lasting in an elegant box.",
      categoryId: id(4),
      price: 3200,
      salePrice: 2560,
      stock: 15,
      images: ["/seed/perfume.jpg", "/seed/perfume2.jpg"],
      featured: true,
    },
    {
      name: "پالت سایه چشم رنگارنگ",
      namePs: "رنګینه د سترګو سیوری پالټ",
      nameEn: "Colorful Eyeshadow Palette",
      description: "پالت سایه با رنگ‌های درخشان و مات، مناسب آرایش روزانه و مجلسی.",
      descriptionPs: "ځلانده او مات رنګونه د ورځني او مجلسي آرایش لپاره.",
      descriptionEn: "Palette of shimmer and matte shades for everyday and evening makeup.",
      categoryId: id(2),
      price: 1100,
      stock: 35,
      images: ["/seed/makeup2.jpg"],
    },
  ]);

  await db.insert(coupons).values([
    { code: "AZIMI10", type: "percent", value: 10, minOrder: 1000, note: "۱۰٪ تخفیف خوش‌آمدگویی" },
    { code: "GIFT200", type: "fixed", value: 200, minOrder: 2000, note: "۲۰۰ افغانی هدیه خرید" },
  ]);

  await db.insert(notifications).values([
    {
      type: "message",
      title: "به فروشگاه عظیمی خوش آمدید 🎉",
      body: "با ثبت‌نام و خرید، امتیاز جایزه بگیرید و از کد تخفیف AZIMI10 استفاده کنید.",
    },
  ]);
}
