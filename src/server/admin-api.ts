import { randomInt } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, asc, count, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  businessApplications,
  coupons,
  customers,
  customerSessions,
  customerMessages,
  chatMessages,
  images,
  manualSales,
  notifications,
  orders,
  products,
  reviews,
  settings,
} from "@/db/schema";
import {
  ADMIN_COOKIE,
  checkAdminPassword,
  hashPassword,
  clearRate,
  cookieOpts,
  makeAdminToken,
  rateLimit,
  verifyAdminToken,
} from "./auth";
import { body, clientIp, fail, json, normPhone, num, str } from "./http";
import { DEFAULT_SETTINGS, ensureSeed } from "./seed";
import { genOrderCode } from "./shop";

const STATUSES = ["new", "preparing", "shipped", "delivered", "cancelled"];
const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS);

function parseProduct(d: Record<string, unknown>) {
  const price = num(d.price);
  const sale = d.salePrice === null || d.salePrice === "" || d.salePrice === undefined ? null : num(d.salePrice);
  const imgs = Array.isArray(d.images) ? d.images.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
  return {
    name: str(d.name, 200),
    namePs: str(d.namePs, 200) || null,
    nameEn: str(d.nameEn, 200) || null,
    description: str(d.description, 3000),
    descriptionPs: str(d.descriptionPs, 3000) || null,
    descriptionEn: str(d.descriptionEn, 3000) || null,
    categoryId: d.categoryId ? num(d.categoryId) : null,
    price,
    purchaseCost: Math.max(0, num(d.purchaseCost)),
    salePrice: sale && sale > 0 ? sale : null,
    stock: Math.max(0, num(d.stock, 0)),
    images: imgs,
    featured: !!d.featured,
    active: d.active === undefined ? true : !!d.active,
  };
}

function report(unit: "day" | "week" | "month", since: string) {
  return db.execute(sql`
    select to_char(date_trunc(${sql.raw(`'${unit}'`)}, created_at at time zone 'Asia/Kabul'), 'YYYY-MM-DD') as label,
           count(*)::int as orders,
           coalesce(sum(total), 0)::int as revenue
    from orders
    where status <> 'cancelled' and created_at >= now() - ${sql.raw(`interval '${since}'`)}
    group by 1 order by 1`);
}

export async function handleAdmin(req: NextRequest, seg: string[]): Promise<NextResponse> {
  const m = req.method;
  const [a, b] = seg;

  try {
    /* ---------- ورود / خروج مدیر ---------- */
    if (a === "session") {
      if (m === "POST") {
        const ip = clientIp(req);
        if (!rateLimit(`admin:${ip}`, 6, 15 * 60 * 1000)) return fail("TOO_MANY", 429);
        const d = await body(req);
        if (!checkAdminPassword(typeof d.password === "string" ? d.password : "")) {
          await new Promise((r) => setTimeout(r, 600));
          return fail("LOGIN_INVALID", 401);
        }
        clearRate(`admin:${ip}`);
        const res = json({ ok: true });
        res.cookies.set(ADMIN_COOKIE, makeAdminToken(), cookieOpts(7));
        return res;
      }
      if (m === "DELETE") {
        const res = json({ ok: true });
        res.cookies.delete(ADMIN_COOKIE);
        return res;
      }
      return json({ admin: verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value) });
    }

    if (!verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value)) return fail("UNAUTHORIZED", 401);
    await ensureSeed();

    /* ---------- درخواست‌های خصوصی حساب تجاری ---------- */
    if (a === "business-applications") {
      if (m === "GET") {
        const rows = await db.select({
          id: businessApplications.id,
          customerId: businessApplications.customerId,
          firstName: businessApplications.firstName,
          lastName: businessApplications.lastName,
          phone: businessApplications.phone,
          province: businessApplications.province,
          city: businessApplications.city,
          documentMime: businessApplications.documentMime,
          documentData: businessApplications.documentData,
          requestedPlan: businessApplications.requestedPlan,
          status: businessApplications.status,
          reviewNote: businessApplications.reviewNote,
          submittedAt: businessApplications.submittedAt,
        }).from(businessApplications).orderBy(desc(businessApplications.submittedAt)).limit(200);
        return json(rows.map((row) => ({ ...row, documentData: Buffer.from(row.documentData).toString("base64") })));
      }
      if (m === "PATCH" && b) {
        const d = await body(req);
        const id = Number(b);
        const status = str(d.status, 20);
        const reviewNote = str(d.reviewNote, 500);
        if (!Number.isInteger(id) || id < 1 || !["approved", "rejected"].includes(status)) return fail("INVALID_APPLICATION", 400);
        const result = await db.transaction(async (tx) => {
          const [application] = await tx.select().from(businessApplications).where(eq(businessApplications.id, id)).for("update").limit(1);
          if (!application) return "NOT_FOUND" as const;
          if (application.status !== "pending") return "ALREADY_REVIEWED" as const;
          const now = new Date();
          await tx.update(businessApplications).set({ status, reviewNote, reviewedAt: now }).where(eq(businessApplications.id, id));
          if (status === "approved") {
            const duration = application.requestedPlan === "trial" ? 3 : application.requestedPlan === "week" ? 7 : 30;
            await tx.update(customers).set({
              businessStatus: "active",
              businessExpiresAt: new Date(now.getTime() + duration * 24 * 60 * 60 * 1000),
              businessTrialUsed: application.requestedPlan === "trial",
            }).where(eq(customers.id, application.customerId));
          } else {
            await tx.update(customers).set({ businessStatus: "rejected" }).where(eq(customers.id, application.customerId));
          }
          return "SAVED" as const;
        });
        if (result === "NOT_FOUND") return fail("NOT_FOUND", 404);
        if (result === "ALREADY_REVIEWED") return fail("ALREADY_REVIEWED", 409);
        return json({ ok: true, status });
      }
    }

    if (a === "raffle-new-round" && m === "POST") {
      const result = await db.transaction(async (tx) => {
        await tx.insert(settings).values([
          { key: "raffle_winner", value: "" },
          { key: "raffle_entries", value: "[]" },
          { key: "raffle_payments", value: "{}" },
          { key: "raffle_active", value: "true" },
          { key: "raffle_scheduled_at", value: "" },
        ]).onConflictDoNothing();
        await tx.update(settings).set({ value: "" }).where(eq(settings.key, "raffle_winner"));
        await tx.update(settings).set({ value: "[]" }).where(eq(settings.key, "raffle_entries"));
        await tx.update(settings).set({ value: "{}" }).where(eq(settings.key, "raffle_payments"));
        await tx.update(settings).set({ value: "true" }).where(eq(settings.key, "raffle_active"));
        await tx.update(settings).set({ value: "" }).where(eq(settings.key, "raffle_scheduled_at"));
        return true;
      });
      return json({ ok: result, active: true, newRound: true });
    }

    if (a === "raffle-control") {
      if (m === "GET") {
        const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_active")).limit(1);
        return json({ active: row?.value !== "false" });
      }
      if (m === "PUT") {
        const d = await body(req);
        if (typeof d.active !== "boolean") return fail("INVALID_VALUE", 400);
        const result = await db.transaction(async (tx) => {
          await tx.insert(settings).values([{ key: "raffle_winner", value: "" }, { key: "raffle_active", value: "true" }]).onConflictDoNothing();
          const [winnerRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).for("update");
          if (winnerRow?.value && d.active) return "CLOSED" as const;
          await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_active")).for("update");
          await tx.update(settings).set({ value: String(d.active) }).where(eq(settings.key, "raffle_active"));
          return "SAVED" as const;
        });
        if (result === "CLOSED") return fail("RAFFLE_ALREADY_DRAWN", 409);
        return json({ ok: true, active: d.active });
      }
    }

    if (a === "raffle-schedule") {
      if (m === "GET") {
        const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_scheduled_at")).limit(1);
        return json({ scheduledAt: row?.value || "" });
      }
      if (m === "PUT") {
        const d = await body(req);
        const scheduledAt = str(d.scheduledAt, 40);
        const timestamp = Date.parse(scheduledAt);
        if (!scheduledAt || !Number.isFinite(timestamp) || timestamp <= Date.now()) return fail("INVALID_DATE", 400);
        await db.insert(settings).values({ key: "raffle_scheduled_at", value: new Date(timestamp).toISOString() }).onConflictDoUpdate({ target: settings.key, set: { value: new Date(timestamp).toISOString() } });
        return json({ ok: true, scheduledAt: new Date(timestamp).toISOString() });
      }
    }

    if (a === "raffle-winner" && m === "GET") {
      const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).limit(1);
      return json({ winner: row?.value ? JSON.parse(row.value) : null });
    }

    /* ---------- پرداخت و بلیت قرعه‌کشی ---------- */
    if (a === "raffle-payments") {
      if (m === "GET") {
        const [stored] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).limit(1);
        const [entryRow] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).limit(1);
        const records = stored?.value ? JSON.parse(stored.value) as Record<string, { paid: boolean; ticketCode: string; updatedAt: string; photoUrl?: string; firstName?: string; lastName?: string; name?: string; phone?: string }> : {};
        const entries = entryRow?.value ? JSON.parse(entryRow.value) as { customerId: number }[] : [];
        const ids = [...new Set(entries.map((entry) => entry.customerId).filter((id) => Number.isInteger(id) && id > 0))];
        if (!ids.length) return json([]);
        const customersRows = await db.select({ id: customers.id, name: customers.name, phone: customers.phone, createdAt: customers.createdAt }).from(customers).where(inArray(customers.id, ids));
        const byId = new Map(customersRows.map((customer) => [customer.id, customer]));
        return json(ids.map((id) => byId.get(id)).filter((customer): customer is NonNullable<typeof customer> => !!customer).map((customer) => ({ ...customer, ...(records[String(customer.id)] ?? { paid: false, ticketCode: "", updatedAt: "", photoUrl: "" }) })));
      }
      if (m === "POST") {
        const d = await body(req);
        const customerId = num(d.customerId);
        const ticketCode = str(d.ticketCode, 16).replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
        const firstName = str(d.firstName, 60);
        const lastName = str(d.lastName, 60);
        const phone = normPhone(d.phone);
        if (!customerId || d.paid !== true || !/^[0-9]{8}$/.test(ticketCode) || !firstName || !lastName || phone.replace(/\D/g, "").length < 8) return fail("INVALID_TICKET_DETAILS");
        const [customer] = await db.select({ id: customers.id, name: customers.name }).from(customers).where(eq(customers.id, customerId)).limit(1);
        if (!customer) return fail("NOT_FOUND", 404);
        const photoUrl = str(d.photoUrl, 500);
        const fullName = `${firstName} ${lastName}`.trim();
        const result = await db.transaction(async (tx) => {
          await tx.insert(settings).values({ key: "raffle_winner", value: "" }).onConflictDoNothing();
          const [winnerRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).for("update");
          if (winnerRow?.value) return "CLOSED" as const;

          await tx.insert(settings).values([{ key: "raffle_payments", value: "{}" }, { key: "raffle_entries", value: "[]" }]).onConflictDoNothing();
          const [paymentRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).for("update");
          const [entryRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).for("update");
          const records = paymentRow?.value ? JSON.parse(paymentRow.value) as Record<string, { paid: boolean; ticketCode: string; updatedAt: string; photoUrl?: string; firstName?: string; lastName?: string; name?: string; phone?: string }> : {};
          if (Object.entries(records).some(([id, record]) => id !== String(customerId) && record.ticketCode === ticketCode)) return "DUPLICATE" as const;

          const entries = entryRow?.value ? JSON.parse(entryRow.value) as { customerId: number; name: string; createdAt: string; ticketCode?: string }[] : [];
          const nextRecords = { ...records, [String(customerId)]: { paid: true, ticketCode, firstName, lastName, name: fullName, phone, photoUrl, updatedAt: new Date().toISOString() } };
          const existingEntry = entries.find((entry) => entry.customerId === customerId);
          if (existingEntry) {
            existingEntry.name = fullName;
            existingEntry.ticketCode = ticketCode;
          } else {
            entries.push({ customerId, name: fullName, createdAt: new Date().toISOString(), ticketCode });
          }
          await tx.update(settings).set({ value: JSON.stringify(nextRecords) }).where(eq(settings.key, "raffle_payments"));
          await tx.update(settings).set({ value: JSON.stringify(entries) }).where(eq(settings.key, "raffle_entries"));
          return "SAVED" as const;
        });
        if (result === "CLOSED") return fail("RAFFLE_CLOSED", 409);
        if (result === "DUPLICATE") return fail("TICKET_CODE_EXISTS", 409);
        return json({ ok: true, customerId, ticketCode, raffleRegistered: true });
      }
    }

    if (a === "raffle-payments" && m === "DELETE") {
      const customerId = num(new URL(req.url).searchParams.get("customerId"));
      if (!customerId) return fail("INVALID_CUSTOMER", 400);
      const result = await db.transaction(async (tx) => {
        await tx.insert(settings).values([{ key: "raffle_winner", value: "" }, { key: "raffle_payments", value: "{}" }, { key: "raffle_entries", value: "[]" }]).onConflictDoNothing();
        const [winnerRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).for("update");
        const winner = winnerRow?.value ? JSON.parse(winnerRow.value) as { customerId?: number } : null;
        if (winner?.customerId === customerId) return "WINNER" as const;
        const [paymentRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).for("update");
        const [entryRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).for("update");
        const records = paymentRow?.value ? JSON.parse(paymentRow.value) as Record<string, unknown> : {};
        const entries = entryRow?.value ? JSON.parse(entryRow.value) as { customerId: number }[] : [];
        delete records[String(customerId)];
        await tx.update(settings).set({ value: JSON.stringify(records) }).where(eq(settings.key, "raffle_payments"));
        await tx.update(settings).set({ value: JSON.stringify(entries.filter((entry) => entry.customerId !== customerId)) }).where(eq(settings.key, "raffle_entries"));
        return "DELETED" as const;
      });
      if (result === "WINNER") return fail("WINNER_TICKET_PROTECTED", 409);
      return json({ ok: true, customerId });
    }

    /* ---------- آغاز قرعه‌کشی از پنل مدیر ---------- */
    if (a === "raffle" && b === "draw" && m === "POST") {
      const result = await db.transaction(async (tx) => {
        await tx.insert(settings).values({ key: "raffle_winner", value: "" }).onConflictDoNothing();
        const [winnerRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).for("update");
        if (winnerRow?.value) return { error: "RAFFLE_ALREADY_DRAWN" as const };

        const [entryRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).limit(1);
        const [paidRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).limit(1);
        const entries = entryRow?.value ? JSON.parse(entryRow.value) as { customerId: number; name: string; ticketCode?: string }[] : [];
        const payments = paidRow?.value ? JSON.parse(paidRow.value) as Record<string, { paid: boolean; ticketCode: string; name?: string; phone?: string; photoUrl?: string }> : {};
        const uniqueEligible = new Map<number, { customerId: number; ticketCode: string }>();
        const seenTicketCodes = new Set<string>();
        for (const entry of entries) {
          const payment = payments[String(entry.customerId)];
          if (payment?.paid && /^\d{8}$/.test(payment.ticketCode || "") && entry.ticketCode === payment.ticketCode && !seenTicketCodes.has(payment.ticketCode)) {
            uniqueEligible.set(entry.customerId, { customerId: entry.customerId, ticketCode: payment.ticketCode });
            seenTicketCodes.add(payment.ticketCode);
          }
        }
        const eligible = [...uniqueEligible.values()];
        if (!eligible.length) return { error: "NO_PAID_TICKETS" as const };
        const picked = eligible[randomInt(eligible.length)];
        const [customer] = await tx.select({ name: customers.name, phone: customers.phone }).from(customers).where(eq(customers.id, picked.customerId)).limit(1);
        if (!customer) return { error: "CUSTOMER_NOT_FOUND" as const };
        const payment = payments[String(picked.customerId)];
        const startedAt = new Date();
        const winner = { customerId: picked.customerId, name: payment.name || customer.name, phone: payment.phone || customer.phone, ticketCode: payment.ticketCode, photoUrl: payment.photoUrl || "", drawnAt: startedAt.toISOString(), drawEndsAt: new Date(startedAt.getTime() + 60000).toISOString() };
        await tx.update(settings).set({ value: JSON.stringify(winner) }).where(eq(settings.key, "raffle_winner"));
        return { winner };
      });
      if ("error" in result) return fail(result.error ?? "DRAW_FAILED", result.error === "RAFFLE_ALREADY_DRAWN" ? 409 : result.error === "NO_PAID_TICKETS" ? 409 : 404);
      return json({ winner: result.winner });
    }

    /* ---------- آمار و گزارش ---------- */
    if (a === "stats" && m === "GET") {
      const [[p], [c], [o], [pend], [rv], [rev]] = await Promise.all([
        db.select({ n: count() }).from(products),
        db.select({ n: count() }).from(customers),
        db.select({ n: count() }).from(orders),
        db.select({ n: count() }).from(orders).where(eq(orders.status, "new")),
        db.select({ n: count(), avg: sql<number>`coalesce(round(avg(${reviews.rating})::numeric,1)::float,0)` }).from(reviews),
        db.select({ s: sql<number>`coalesce(sum(${orders.total}),0)::int` }).from(orders).where(sql`${orders.status} <> 'cancelled'`),
      ]);
      const [daily, weekly, monthly, top] = await Promise.all([
        report("day", "14 days"),
        report("week", "84 days"),
        report("month", "365 days"),
        db.execute(sql`
          select it->>'name' as name, sum((it->>'qty')::int)::int as qty
          from orders, jsonb_array_elements(items) it
          where status <> 'cancelled' group by 1 order by 2 desc limit 5`),
      ]);
      const sumLast = (rows: { revenue: number; orders: number }[], n: number) =>
        rows.slice(-n).reduce((s, r) => ({ revenue: s.revenue + r.revenue, orders: s.orders + r.orders }), { revenue: 0, orders: 0 });
      return json({
        counts: { products: p.n, customers: c.n, orders: o.n, newOrders: pend.n, reviews: rv.n, avgRating: rv.avg, revenue: rev.s },
        reports: { daily: daily.rows, weekly: weekly.rows, monthly: monthly.rows },
        top: top.rows,
        today: sumLast(daily.rows as never, 1),
        week: sumLast(daily.rows as never, 7),
        month: sumLast(daily.rows as never, 30),
      });
    }

    /* ---------- بارگذاری عکس ---------- */
    if (a === "upload" && m === "POST") {
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return fail("NO_FILE");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return fail("BAD_TYPE");
      if (file.size > 8 * 1024 * 1024) return fail("TOO_BIG");
      const data = Buffer.from(await file.arrayBuffer());
      const [img] = await db.insert(images).values({ mime: file.type, data }).returning({ id: images.id });
      return json({ url: `/api/images/${img.id}` });
    }

    if (a === "app-version") {
      if (m === "GET") {
        const all = await db.select().from(settings);
        const v = Object.fromEntries(all.map((r) => [r.key, r.value]));
        return json({ versionCode: Number(v.appVersionCode || 10), versionName: v.appVersionName || "1.0.9", downloadUrl: v.appDownloadUrl || "https://t.me/azimi800", notes: v.appUpdateNotes || "" });
      }
      if (m === "PUT") {
        const d = await body(req);
        const versionCode = Math.max(1, num(d.versionCode));
        const values = { appVersionCode: String(versionCode), appVersionName: str(d.versionName, 30) || "1.0.9", appDownloadUrl: str(d.downloadUrl, 500) || "https://t.me/azimi800", appUpdateNotes: str(d.notes, 1000) };
        for (const [key, value] of Object.entries(values)) await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
        await db.insert(notifications).values({ type: "message", title: "به‌روزرسانی فروشگاه عظیمی", body: values.appUpdateNotes || "نسخهٔ جدید برنامه آماده است.", link: values.appDownloadUrl });
        return json({ ok: true, versionCode });
      }
    }
    /* ---------- محصولات ---------- */
    if (a === "products") {
      if (m === "GET") return json(await db.select().from(products).orderBy(desc(products.createdAt)));
      if (m === "POST") {
        const d = parseProduct(await body(req));
        if (!d.name || d.price <= 0) return fail("INVALID");
        const [p] = await db.insert(products).values(d).returning();
        await db.insert(notifications).values({
          type: "product",
          title: `محصول جدید: ${p.name}`,
          body: p.salePrice ? `با تخفیف ویژه — قیمت ${p.salePrice} افغانی` : `قیمت ${p.price} افغانی`,
          link: `/product/${p.id}`,
        });
        return json(p);
      }
      if ((m === "PUT" || m === "DELETE") && b) {
        const id = Number(b);
        if (m === "DELETE") {
          await db.delete(products).where(eq(products.id, id));
          return json({ ok: true });
        }
        const [old] = await db.select().from(products).where(eq(products.id, id));
        if (!old) return fail("NOT_FOUND", 404);
        const d = parseProduct(await body(req));
        if (!d.name || d.price <= 0) return fail("INVALID");
        const [p] = await db.update(products).set(d).where(eq(products.id, id)).returning();
        const hadSale = old.salePrice != null && old.salePrice < old.price;
        const hasSale = p.salePrice != null && p.salePrice < p.price;
        if (hasSale && (!hadSale || p.salePrice! < old.salePrice!)) {
          const pct = Math.round(((p.price - p.salePrice!) / p.price) * 100);
          await db.insert(notifications).values({
            type: "discount",
            title: `${pct}٪ تخفیف ویژه: ${p.name}`,
            body: `قیمت قبلی ${p.price} ← قیمت جدید ${p.salePrice} افغانی`,
            link: `/product/${p.id}`,
          });
        }
        return json(p);
      }
    }

    /* ---------- دسته‌بندی‌ها ---------- */
    if (a === "categories") {
      if (m === "GET") return json(await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)));
      if (m === "POST" || (m === "PUT" && b)) {
        const d = await body(req);
        const v = {
          name: str(d.name, 100),
          namePs: str(d.namePs, 100) || null,
          nameEn: str(d.nameEn, 100) || null,
          icon: str(d.icon, 8) || "🛍️",
          sortOrder: num(d.sortOrder),
        };
        if (!v.name) return fail("INVALID");
        if (m === "POST") return json((await db.insert(categories).values(v).returning())[0]);
        return json((await db.update(categories).set(v).where(eq(categories.id, Number(b))).returning())[0]);
      }
      if (m === "DELETE" && b) {
        await db.delete(categories).where(eq(categories.id, Number(b)));
        return json({ ok: true });
      }
    }

    /* ---------- سفارش‌ها ---------- */
    if (a === "orders") {
      if (m === "POST") {
        const d = await body(req);
        const name = str(d.name, 100);
        const phone = normPhone(d.phone);
        const address = str(d.address, 500);
        const note = str(d.note, 500) || null;
        const customerId = d.customerId ? num(d.customerId) : null;
        const rawItems = Array.isArray(d.items) ? d.items.slice(0, 40) : [];
        if (name.length < 2 || phone.length < 9 || phone.length > 16 || address.length < 5 || !rawItems.length) return fail("INVALID");
        if (customerId) {
          const [customer] = await db.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)).limit(1);
          if (!customer) return fail("CUSTOMER_NOT_FOUND", 404);
        }
        const requested = new Map<number, number>();
        for (const item of rawItems) {
          const id = num((item as Record<string, unknown>)?.productId);
          const qty = num((item as Record<string, unknown>)?.qty);
          if (!Number.isInteger(id) || id < 1 || !Number.isInteger(qty) || qty < 1 || qty > 10000) return fail("INVALID_ITEMS");
          requested.set(id, (requested.get(id) ?? 0) + qty);
        }
        const ids = [...requested.keys()];
        let created: { error: "PRODUCT_NOT_AVAILABLE" | "STOCK" | "INVALID_ITEMS" } | { order: typeof orders.$inferSelect };
        try {
          created = await db.transaction(async (tx) => {
          const rows = await tx.select().from(products).where(inArray(products.id, ids));
          if (rows.length !== ids.length || rows.some((product) => !product.active)) return { error: "PRODUCT_NOT_AVAILABLE" as const };
          if (rows.some((product) => (requested.get(product.id) ?? 0) > product.stock)) return { error: "STOCK" as const };
          const lines = rows.map((product) => ({
            productId: product.id,
            name: product.name,
            price: product.salePrice && product.salePrice > 0 && product.salePrice < product.price ? product.salePrice : product.price,
            qty: requested.get(product.id) ?? 0,
            image: product.images[0] ?? null,
          }));
          if (lines.some((line) => line.qty < 1)) return { error: "INVALID_ITEMS" as const };
          for (const line of lines) {
            const changed = await tx.update(products).set({ stock: sql`${products.stock} - ${line.qty}` })
              .where(and(eq(products.id, line.productId), eq(products.active, true), sql`${products.stock} >= ${line.qty}`))
              .returning({ id: products.id });
            if (!changed.length) throw new Error("ORDER_STOCK_CONFLICT");
          }
          const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
          let saved: typeof orders.$inferSelect | undefined;
          for (let attempt = 0; attempt < 5; attempt++) {
            try {
              const [row] = await tx.insert(orders).values({
                code: genOrderCode(), customerId, sellerCustomerId: null, name, phone, address, note,
                items: lines, subtotal, discount: 0, pointsUsed: 0, couponCode: null, total: subtotal,
                status: "new", paymentMethod: "cod", paymentStatus: "unpaid",
              }).returning();
              saved = row;
              break;
            } catch (error) {
              if (attempt === 4) throw error;
            }
          }
          if (!saved) throw new Error("ORDER_CODE_GENERATION_FAILED");
          await tx.insert(manualSales).values(lines.map((line) => ({
            productId: line.productId, orderId: saved!.id, productName: line.name, qty: line.qty,
            salePrice: line.price, purchaseCost: rows.find((product) => product.id === line.productId)?.purchaseCost ?? 0,
            channel: "online",
          })));
          return { order: saved };
        });
        } catch (error) {
          if (error instanceof Error && error.message === "ORDER_STOCK_CONFLICT") return fail("STOCK", 409);
          throw error;
        }
        if ("error" in created) return fail(created.error, created.error === "STOCK" ? 409 : 400);
        return json({ ok: true, order: created.order, code: created.order.code, total: created.order.total });
      }
      if (m === "GET") return json(await db.select().from(orders).orderBy(desc(orders.createdAt)).limit(300));
      if (m === "PATCH" && b) {
        const d = await body(req);
        const id = Number(b);
        const [old] = await db.select().from(orders).where(eq(orders.id, id));
        if (!old) return fail("NOT_FOUND", 404);
        const patch: Partial<typeof orders.$inferInsert> = {};
        if (typeof d.status === "string" && STATUSES.includes(d.status)) patch.status = d.status;
        if (d.paymentStatus === "paid" || d.paymentStatus === "unpaid") patch.paymentStatus = d.paymentStatus;
        if (!Object.keys(patch).length) return fail("INVALID_UPDATE");
        if (old.status === "cancelled" && patch.status && patch.status !== "cancelled") return fail("ORDER_CANCELLED", 409);
        await db.transaction(async (tx) => {
          if (patch.status === "cancelled") {
            const [transition] = await tx.update(orders).set(patch)
              .where(and(eq(orders.id, id), sql`${orders.status} <> 'cancelled'`))
              .returning({ id: orders.id });
            if (transition) {
              // لغو سفارش: موجودی کالاها فقط یک‌بار برگردانده می‌شود.
              await tx.delete(manualSales).where(eq(manualSales.orderId, id));
              for (const it of old.items) {
                await tx.update(products).set({ stock: sql`${products.stock} + ${it.qty}` }).where(eq(products.id, it.productId));
              }
            } else if (patch.paymentStatus) {
              await tx.update(orders).set({ paymentStatus: patch.paymentStatus }).where(eq(orders.id, id));
            }
          } else {
            await tx.update(orders).set(patch).where(eq(orders.id, id));
          }
        });
        return json({ ok: true });
      }
      if (m === "DELETE" && b) {
        await db.delete(orders).where(eq(orders.id, Number(b)));
        return json({ ok: true });
      }
    }

    /* ---------- مشتریان ---------- */
    if (a === "customers" && m === "GET") {
      const rows = await db
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
          email: customers.email,
          points: customers.points,
          createdAt: customers.createdAt,
          active: customers.active,
          businessStatus: customers.businessStatus,
          businessExpiresAt: customers.businessExpiresAt,
          businessRequestedAt: customers.businessRequestedAt,
          businessTrialUsed: customers.businessTrialUsed,
          orders: sql<number>`(select count(*)::int from orders o where o.customer_id = ${customers.id})`,
          totalSpent: sql<number>`(select coalesce(sum(o.total),0)::int from orders o where o.customer_id = ${customers.id} and o.status <> 'cancelled')`,
        })
        .from(customers)
        .orderBy(desc(customers.createdAt))
        .limit(500);
      return json(rows);
    }

    /* ---------- دفتر فروش و سود محرمانه ---------- */
    if (a === "sales") {
      if (m === "GET") {
        const rows = await db.select().from(manualSales).orderBy(desc(manualSales.createdAt)).limit(500);
        const summary = await db.execute(sql.raw("select coalesce(sum(qty * sale_price),0)::int as revenue, coalesce(sum(qty * purchase_cost),0)::int as cost, coalesce(sum(qty * (sale_price - purchase_cost)),0)::int as profit, count(*)::int as entries from manual_sales where created_at::date = current_date"));
        return json({ rows, today: summary.rows[0] ?? { revenue: 0, cost: 0, profit: 0, entries: 0 } });
      }
      if (m === "POST") {
        const d = await body(req);
        const productId = num(d.productId);
        const qty = Math.max(1, Math.min(100000, num(d.qty)));
        const salePrice = Math.max(0, num(d.salePrice));
        const [p] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
        if (!p || salePrice <= 0) return fail("INVALID");
        const purchaseCost = Math.max(0, p.purchaseCost);
        const entry = await db.transaction(async (tx) => {
          const changed = await tx.update(products).set({ stock: sql`${products.stock} - ${qty}` }).where(and(eq(products.id, p.id), sql`${products.stock} >= ${qty}`)).returning({ id: products.id });
          if (!changed.length) return null;
          const [row] = await tx.insert(manualSales).values({ productId: p.id, productName: p.name, qty, salePrice, purchaseCost, channel: "offline" }).returning();
          return row;
        });
        if (!entry) return fail("STOCK", 409);
        return json(entry);
      }
      if (m === "DELETE" && b) {
        const id = Number(b);
        await db.transaction(async (tx) => {
          const [row] = await tx.select().from(manualSales).where(eq(manualSales.id, id)).limit(1);
          if (row?.productId && row.channel === "offline") {
            await tx.update(products).set({ stock: sql`${products.stock} + ${row.qty}` }).where(eq(products.id, row.productId));
          }
          await tx.delete(manualSales).where(eq(manualSales.id, id));
        });
        return json({ ok: true });
      }
    }

    if (a === "customers" && b && m === "PATCH") {
      const d = await body(req);
      if (typeof d.newPassword === "string") {
        if (!/^\d{8}$/.test(d.newPassword)) return fail("PASSWORD_MUST_BE_8_DIGITS");
        const customerId = Number(b);
        const [customer] = await db.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)).limit(1);
        if (!customer) return fail("NOT_FOUND", 404);
        await db.transaction(async (tx) => {
          await tx.update(customers).set({ passwordHash: hashPassword(d.newPassword as string) }).where(eq(customers.id, customerId));
          await tx.delete(customerSessions).where(eq(customerSessions.customerId, customerId));
        });
        return json({ ok: true });
      }
      if (d.businessPlan === "week" || d.businessPlan === "month" || d.businessPlan === "trial") {
        if (d.businessPlan === "trial") {
          const [current] = await db.select({ businessTrialUsed: customers.businessTrialUsed, businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, Number(b))).limit(1);
          if (!current || current.businessTrialUsed) return fail("BUSINESS_TRIAL_ALREADY_USED", 409);
          if (current.businessStatus === "active" && current.businessExpiresAt && current.businessExpiresAt > new Date()) return fail("BUSINESS_ALREADY_ACTIVE", 409);
        }
        const days = d.businessPlan === "month" ? 30 : 7;
        const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
        await db.update(customers).set({ businessStatus: "active", businessExpiresAt: expiresAt, ...(d.businessPlan === "trial" ? { businessTrialUsed: true } : {}) }).where(eq(customers.id, Number(b)));
        return json({ ok: true, businessStatus: "active", businessExpiresAt: expiresAt });
      }
      if (d.businessAction === "reject") {
        await db.update(customers).set({ businessStatus: "rejected", businessExpiresAt: null }).where(eq(customers.id, Number(b)));
        return json({ ok: true, businessStatus: "rejected" });
      }
      await db.update(customers).set({ active: !!d.active }).where(eq(customers.id, Number(b)));
      return json({ ok: true });
    }
    /* ---------- کد تخفیف ---------- */
    if (a === "coupons") {
      if (m === "GET") return json(await db.select().from(coupons).orderBy(desc(coupons.createdAt)));
      if (m === "POST") {
        const d = await body(req);
        const code = str(d.code, 40).toUpperCase().replace(/\s+/g, "");
        const type = d.type === "fixed" ? "fixed" : "percent";
        const value = num(d.value);
        if (!code || value <= 0 || (type === "percent" && value > 100)) return fail("INVALID");
        const exp = str(d.expiresAt, 30);
        try {
          const [c] = await db
            .insert(coupons)
            .values({
              code,
              type,
              value,
              minOrder: Math.max(0, num(d.minOrder)),
              maxUses: Math.max(0, num(d.maxUses)),
              expiresAt: exp ? new Date(exp + "T23:59:59") : null,
              note: str(d.note, 200) || null,
            })
            .returning();
          return json(c);
        } catch {
          return fail("CODE_EXISTS", 409);
        }
      }
      if (m === "PATCH" && b) {
        const d = await body(req);
        await db.update(coupons).set({ active: !!d.active }).where(eq(coupons.id, Number(b)));
        return json({ ok: true });
      }
      if (m === "DELETE" && b) {
        await db.delete(coupons).where(eq(coupons.id, Number(b)));
        return json({ ok: true });
      }
    }

    /* ---------- گفتگوی مشتریان ---------- */
    if (a === "chat") {
      if (m === "GET" && !b) {
        const rows = await db.select({
          id: chatMessages.id, customerId: chatMessages.customerId, sellerCustomerId: chatMessages.sellerCustomerId, senderRole: chatMessages.senderRole,
          message: chatMessages.message, mediaType: chatMessages.mediaType, status: chatMessages.status,
          createdAt: chatMessages.createdAt, customerName: customers.name, phone: customers.phone,
        }).from(chatMessages).innerJoin(customers, eq(customers.id, chatMessages.customerId))
          .orderBy(desc(chatMessages.createdAt)).limit(500);
        return json(rows);
      }
      if (b && m === "GET") {
        const customerId = Number(b);
        if (!Number.isInteger(customerId) || customerId < 1) return fail("NOT_FOUND", 404);
        const sellerId = Number(new URL(req.url).searchParams.get("sellerId") || 0);
        const scope = sellerId > 0 ? and(eq(chatMessages.customerId, customerId), eq(chatMessages.sellerCustomerId, sellerId)) : and(eq(chatMessages.customerId, customerId), sql`${chatMessages.sellerCustomerId} is null`);
        await db.update(chatMessages).set({ status: "read" }).where(and(scope, eq(chatMessages.senderRole, "customer")));
        return json(await db.select().from(chatMessages).where(scope).orderBy(asc(chatMessages.createdAt)).limit(200));
      }
      if (b && m === "POST") {
        const customerId = Number(b);
        if (!Number.isInteger(customerId) || customerId < 1) return fail("NOT_FOUND", 404);
        const [customer] = await db.select({ id: customers.id }).from(customers).where(eq(customers.id, customerId)).limit(1);
        if (!customer) return fail("NOT_FOUND", 404);
        const d = await body(req);
        const message = str(d.message, 2000);
        const mediaDataUrl = typeof d.mediaDataUrl === "string" ? d.mediaDataUrl : null;
        const mediaType = d.mediaType === "image" || d.mediaType === "audio" ? d.mediaType : null;
        if (!message && !mediaDataUrl) return fail("MESSAGE_FIELDS_REQUIRED");
        if (mediaDataUrl && (mediaDataUrl.length > 2_500_000 || !/^data:(image\/(jpeg|png|webp)|audio\/(webm|ogg|mp4|mpeg|wav));base64,/.test(mediaDataUrl))) return fail("INVALID_ATTACHMENT", 413);
        const sellerId = Number(new URL(req.url).searchParams.get("sellerId") || 0);
        if (sellerId > 0) {
          const [existing] = await db.select({ id: chatMessages.id }).from(chatMessages).where(and(eq(chatMessages.customerId, customerId), eq(chatMessages.sellerCustomerId, sellerId))).limit(1);
          if (!existing) return fail("CONVERSATION_NOT_FOUND", 404);
        }
        const [row] = await db.insert(chatMessages).values({ customerId, sellerCustomerId: sellerId || null, senderRole: "admin", message, mediaDataUrl, mediaType }).returning();
        return json(row);
      }
    }

    /* ---------- پیام‌های مشتریان ---------- */
    if (a === "messages") {
      if (m === "GET") {
        await db.update(customerMessages).set({ status: "read" }).where(eq(customerMessages.status, "new"));
        return json(await db.select().from(customerMessages).orderBy(desc(customerMessages.createdAt)).limit(500));
      }
      if (m === "PATCH" && b) {
        const d = await body(req);
        await db.update(customerMessages).set({ reply: str(d.reply, 2000), status: "answered" }).where(eq(customerMessages.id, Number(b)));
        return json({ ok: true });
      }
      if (m === "DELETE" && b) {
        await db.delete(customerMessages).where(eq(customerMessages.id, Number(b)));
        return json({ ok: true });
      }
    }

    /* ---------- نظرات ---------- */
    if (a === "reviews") {
      if (m === "GET") {
        return json(
          await db
            .select({
              id: reviews.id,
              name: reviews.name,
              rating: reviews.rating,
              comment: reviews.comment,
              createdAt: reviews.createdAt,
              productName: products.name,
              productId: products.id,
            })
            .from(reviews)
            .innerJoin(products, eq(products.id, reviews.productId))
            .orderBy(desc(reviews.createdAt))
            .limit(300),
        );
      }
      if (m === "DELETE" && b) {
        await db.delete(reviews).where(eq(reviews.id, Number(b)));
        return json({ ok: true });
      }
    }

    /* ---------- اعلان‌ها ---------- */
    if (a === "notifications") {
      if (m === "GET") return json(await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(200));
      if (m === "POST") {
        const d = await body(req);
        const title = str(d.title, 150);
        if (!title) return fail("INVALID");
        const [n] = await db
          .insert(notifications)
          .values({ type: "message", title, body: str(d.body, 1000), link: str(d.link, 200) || null })
          .returning();
        return json(n);
      }
      if (m === "DELETE" && b) {
        await db.delete(notifications).where(eq(notifications.id, Number(b)));
        return json({ ok: true });
      }
    }

    /* ---------- تنظیمات فروشگاه و بنر ---------- */
    if (a === "settings") {
      if (m === "GET") {
        const rows = await db.select().from(settings);
        return json(Object.fromEntries(rows.map((r) => [r.key, r.value])));
      }
      if (m === "PUT") {
        const d = await body(req);
        for (const key of SETTING_KEYS) {
          if (typeof d[key] === "string") {
            const value = (d[key] as string).slice(0, 1000);
            await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
          }
        }
        return json({ ok: true });
      }
    }
  } catch (e) {
    console.error("[admin-api]", e);
    return fail("SERVER_ERROR", 500);
  }

  return fail("NOT_FOUND", 404);
}

void and;
