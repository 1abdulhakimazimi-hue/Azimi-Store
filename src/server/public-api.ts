import { randomInt } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, desc, eq, ilike, inArray, isNotNull, or, sql, asc } from "drizzle-orm";
import { db } from "@/db";
import {
  categories,
  businessApplications,
  coupons,
  customers,
  customerMessages,
  chatMessages,
  images,
  manualSales,
  notifications,
  orders,
  products,
  reviews,
  settings,
  sellerLedger,
  wishlist,
} from "@/db/schema";
import {
  ADMIN_COOKIE,
  CUSTOMER_COOKIE,
  clearRate,
  cookieOpts,
  createCustomerSession,
  customerFromToken,
  destroyCustomerSession,
  hashPassword,
  rateLimit,
  verifyPassword,
  verifyAdminToken,
} from "./auth";
import { body, clientIp, fail, json, normPhone, num, str } from "./http";
import { DEFAULT_SETTINGS, ensureSeed } from "./seed";
import { ShopError, calcOrder, genOrderCode, withRatings } from "./shop";

function hideProductCost<T extends { purchaseCost?: number }>(p: T) { const { purchaseCost: _privateCost, ...safe } = p; return safe; }

async function currentCustomer(req: NextRequest) {
  const customer = await customerFromToken(req.cookies.get(CUSTOMER_COOKIE)?.value);
  return customer;
}

export async function getSettings() {
  const publicKeys = new Set(Object.keys(DEFAULT_SETTINGS));
  const rows = await db.select().from(settings);
  return Object.fromEntries(rows.filter((row) => publicKeys.has(row.key)).map((row) => [row.key, row.value]));
}

export async function handlePublic(req: NextRequest, seg: string[]): Promise<NextResponse> {
  await ensureSeed();
  const m = req.method;
  const [a, b, c] = seg;
  const url = new URL(req.url);

  try {
    /* ---------- قرعه‌کشی بزرگ فروشگاه ---------- */
    if (a === "raffle" && !b && m === "GET") {
      await db.insert(settings).values({ key: "raffle_entries", value: "[]" }).onConflictDoNothing();
      const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).limit(1);
      const entries = JSON.parse(row?.value || "[]") as { customerId: number; name: string; createdAt: string }[];
      const viewer = await currentCustomer(req);
      const [scheduleRow] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_scheduled_at")).limit(1);
      const scheduledAt = scheduleRow?.value || "";
      const [activeRow] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_active")).limit(1);
      const active = activeRow?.value !== "false";
      const [winnerRow] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).limit(1);
      const storedWinner = winnerRow?.value ? JSON.parse(winnerRow.value) as { name?: string; ticketCode?: string; photoUrl?: string; drawnAt?: string; drawEndsAt?: string } : null;
      const drawFinished = !!storedWinner && (!storedWinner.drawEndsAt || Date.now() >= new Date(storedWinner.drawEndsAt).getTime());
      const winner = storedWinner ? {
        name: storedWinner.name || "برندهٔ قرعه‌کشی",
        ...(drawFinished ? { ticketCode: storedWinner.ticketCode || "" } : {}),
        photoUrl: storedWinner.photoUrl || "",
        drawnAt: storedWinner.drawnAt || "",
        drawEndsAt: storedWinner.drawEndsAt || "",
      } : null;
      const [paidRow] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).limit(1);
      const payments = paidRow?.value ? JSON.parse(paidRow.value) as Record<string, { paid?: boolean; name?: string; photoUrl?: string }> : {};
      const participants = entries.map((entry) => {
        const payment = payments[String(entry.customerId)];
        return payment?.paid ? { name: payment.name || entry.name || "اشتراک‌کننده", photoUrl: payment.photoUrl || "" } : null;
      }).filter((entry): entry is { name: string; photoUrl: string } => !!entry);
      const publicParticipants = participants.slice(0, 50);
      return json({ active, capacity: 50, prize: 5000, count: Math.min(participants.length, 50), scheduledAt, joined: !!viewer && entries.some((x) => x.customerId === viewer.id), winner, participants: publicParticipants, entries: publicParticipants.map((_, i) => ({ number: i + 1 })) });
    }
    if (a === "raffle" && b === "join" && m === "POST") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const result = await db.transaction(async (tx) => {
        await tx.insert(settings).values({ key: "raffle_winner", value: "" }).onConflictDoNothing();
        const [winnerRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).for("update");
        if (winnerRow?.value) return "CLOSED" as const;
        await tx.insert(settings).values({ key: "raffle_active", value: "true" }).onConflictDoNothing();
        const [activeRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_active")).for("update");
        if (activeRow?.value === "false") return "DISABLED" as const;
        await tx.insert(settings).values({ key: "raffle_entries", value: "[]" }).onConflictDoNothing();
        const [entryRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).for("update");
        const entries = entryRow?.value ? JSON.parse(entryRow.value) as { customerId: number; name: string; createdAt: string; ticketCode?: string }[] : [];
        if (entries.some((entry) => entry.customerId === cu.id)) return "ALREADY_JOINED" as const;
        entries.push({ customerId: cu.id, name: cu.name, createdAt: new Date().toISOString() });
        await tx.update(settings).set({ value: JSON.stringify(entries) }).where(eq(settings.key, "raffle_entries"));
        return "JOINED" as const;
      });
      if (result === "CLOSED") return fail("RAFFLE_CLOSED", 409);
      if (result === "DISABLED") return fail("RAFFLE_DISABLED", 409);
      if (result === "ALREADY_JOINED") return fail("ALREADY_JOINED", 409);
      return json({ ok: true, joined: true });
    }
    if (a === "raffle" && b === "draw" && m === "POST") {
      if (!verifyAdminToken(req.cookies.get(ADMIN_COOKIE)?.value)) return fail("UNAUTHORIZED", 401);
      const result = await db.transaction(async (tx) => {
        await tx.insert(settings).values({ key: "raffle_winner", value: "" }).onConflictDoNothing();
        const [winnerRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_winner")).for("update");
        if (winnerRow?.value) return { error: "RAFFLE_ALREADY_DRAWN" as const };
        const [row] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_entries")).limit(1);
        const [paidRow] = await tx.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).limit(1);
        const entries = row?.value ? JSON.parse(row.value) as { customerId: number; ticketCode?: string }[] : [];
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
    if (a === "raffle" && b === "ticket" && m === "GET") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const [row] = await db.select({ value: settings.value }).from(settings).where(eq(settings.key, "raffle_payments")).limit(1);
      const records = row?.value ? JSON.parse(row.value) as Record<string, { paid: boolean; ticketCode: string; updatedAt: string; photoUrl?: string; name?: string; firstName?: string; lastName?: string }> : {};
      const record = records[String(cu.id)];
      return json(record ? { ...record, name: record.name || cu.name, phone: cu.phone, prize: 5000, fee: 50 } : null);
    }
    /* ---------- تنظیمات و دسته‌ها ---------- */
    if (a === "settings" && m === "GET") return json(await getSettings());
    if (a === "app-version" && m === "GET") {
      const all = await getSettings();
      const configuredCode = Number(all.appVersionCode || 0);
      const versionCode = Math.max(configuredCode, 21);
      const versionName = configuredCode > 21 ? (all.appVersionName || "1.0.0") : "1.2.0";
      const downloadUrl = configuredCode > 21
        ? (all.appDownloadUrl || "https://t.me/azimi800")
        : "https://github.com/1abdulhakimazimi-hue/Azimi-Store/releases/download/v1.2.0/app-release.apk";
      const notes = configuredCode > 21
        ? (all.appUpdateNotes || "")
        : "بازطراحی پیام‌رسان، وضعیت دیده‌شدن پیام‌ها، مرتب‌سازی منو و جلوگیری از ثبت ایمیل تکراری.";
      return NextResponse.json({ versionCode, versionName, downloadUrl, notes }, { headers: { "Cache-Control": "no-store, max-age=0" } });
    }
    if (a === "categories" && m === "GET") {
      return json(await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)));
    }

    /* ---------- عکس‌ها ---------- */
    if (a === "images" && b && m === "GET") {
      const id = Number(b);
      if (!Number.isInteger(id)) return fail("not found", 404);
      const [img] = await db.select().from(images).where(eq(images.id, id)).limit(1);
      if (!img) return fail("not found", 404);
      return new NextResponse(new Uint8Array(img.data), {
        headers: { "Content-Type": img.mime, "Cache-Control": "public, max-age=31536000, immutable" },
      });
    }

    /* ---------- محصولات ---------- */
    if (a === "products" && !b && m === "GET") {
      const q = str(url.searchParams.get("q"), 80);
      const cat = num(url.searchParams.get("category"), 0);
      const sort = url.searchParams.get("sort") ?? "new";
      const ids = (url.searchParams.get("ids") ?? "")
        .split(",")
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0)
        .slice(0, 100);
      const conds = [eq(products.active, true), sql.raw("(seller_customer_id is null OR EXISTS (SELECT 1 FROM customers c WHERE c.id = seller_customer_id AND c.business_status = 'active' AND c.business_expires_at > now()))")];
      if (q) {
        const like = `%${q.replace(/[%_]/g, "")}%`;
        conds.push(
          or(
            ilike(products.name, like),
            ilike(products.nameEn, like),
            ilike(products.namePs, like),
            ilike(products.description, like),
          )!,
        );
      }
      if (cat) conds.push(eq(products.categoryId, cat));
      if (url.searchParams.get("sale") === "1") {
        conds.push(isNotNull(products.salePrice), sql`${products.salePrice} < ${products.price}`);
      }
      if (url.searchParams.get("featured") === "1") conds.push(eq(products.featured, true));
      if (url.searchParams.has("ids")) {
        if (!ids.length) return json([]);
        conds.push(inArray(products.id, ids));
      }
      const eff = sql`coalesce(nullif(${products.salePrice}, 0), ${products.price})`;
      const order =
        sort === "price-asc"
          ? asc(eff)
          : sort === "price-desc"
            ? desc(eff)
            : sort === "discount"
              ? desc(sql`(${products.price} - ${eff})::float / ${products.price}`)
              : desc(products.createdAt);
      // دریافت تمام محصولات فعال؛ بدون سقف ثابت تعداد
      const rows = await db.select().from(products).where(and(...conds)).orderBy(order, desc(products.id));
      return json((await withRatings(rows)).map(hideProductCost));
    }

    if (a === "products" && b && !c && m === "GET") {
      const id = Number(b);
      const [p] = await db.select().from(products).where(and(eq(products.id, id), eq(products.active, true), sql.raw("(seller_customer_id is null OR EXISTS (SELECT 1 FROM customers c WHERE c.id = seller_customer_id AND c.business_status = 'active' AND c.business_expires_at > now()))"))).limit(1);
      if (!p) return fail("NOT_FOUND", 404);
      const [full] = await withRatings([p]);
      const list = await db
        .select({
          id: reviews.id,
          name: reviews.name,
          rating: reviews.rating,
          comment: reviews.comment,
          createdAt: reviews.createdAt,
        })
        .from(reviews)
        .where(eq(reviews.productId, id))
        .orderBy(desc(reviews.createdAt))
        .limit(50);
      const related = p.categoryId
        ? await withRatings(
            await db
              .select()
              .from(products)
              .where(and(eq(products.categoryId, p.categoryId), eq(products.active, true), sql`${products.id} <> ${id}`))
              .limit(4),
          )
        : [];
      return json({ product: hideProductCost(full), reviews: list, related: related.map(hideProductCost) });
    }

    if (a === "products" && b && c === "reviews" && m === "POST") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const d = await body(req);
      const rating = num(d.rating);
      if (rating < 1 || rating > 5) return fail("RATING_INVALID");
      const productId = Number(b);
      const [p] = await db.select({ id: products.id }).from(products).where(eq(products.id, productId));
      if (!p) return fail("NOT_FOUND", 404);
      // هر مشتری یک نظر برای هر محصول؛ نظر جدید جایگزین قبلی می‌شود
      await db.delete(reviews).where(and(eq(reviews.productId, productId), eq(reviews.customerId, cu.id)));
      await db.insert(reviews).values({
        productId,
        customerId: cu.id,
        name: cu.name,
        rating,
        comment: str(d.comment, 1000),
      });
      return json({ ok: true });
    }

    /* ---------- سبد خرید / سفارش ---------- */
    if (a === "orders" && b === "quote" && m === "POST") {
      const d = await body(req);
      const cu = await currentCustomer(req);
      try {
        const r = await calcOrder({
          items: (d.items as { id: number; qty: number }[]) ?? [],
          couponCode: str(d.couponCode, 40),
          usePoints: !!d.usePoints,
          customerId: cu?.id,
        });
        return json(r);
      } catch (e) {
        if (e instanceof ShopError) return fail(e.message, e.status);
        throw e;
      }
    }

    if (a === "orders" && !b && m === "POST") {
      const d = await body(req);
      const cu = await currentCustomer(req);
      const name = str(d.name, 100), phone = normPhone(d.phone), address = str(d.address, 500);
      if (name.length < 2) return fail("NAME_REQUIRED");
      if (phone.length < 9 || phone.length > 16) return fail("PHONE_INVALID");
      if (address.length < 5) return fail("ADDRESS_REQUIRED");
      if (!rateLimit(`order:${clientIp(req)}`, 20, 60 * 60 * 1000)) return fail("TOO_MANY", 429);
      const q = await calcOrder({ items: (d.items as { id: number; qty: number }[]) ?? [], couponCode: str(d.couponCode, 40), usePoints: !!d.usePoints, customerId: cu?.id });
      if (q.problems.length) return json({ error: "STOCK", problems: q.problems }, 409);
      if (str(d.couponCode, 40) && q.couponError) return fail(q.couponError);
      const createdOrders = await db.transaction(async (tx) => {
        for (const line of q.lines) {
          const changed = await tx.update(products).set({ stock: sql`${products.stock} - ${line.qty}` })
            .where(and(eq(products.id, line.productId), sql`${products.stock} >= ${line.qty}`)).returning({ id: products.id });
          if (!changed.length) throw new ShopError("STOCK", 409);
        }
        if (q.couponCode) {
          const changed = await tx.update(coupons).set({ used: sql`${coupons.used} + 1` })
            .where(and(eq(coupons.code, q.couponCode), or(eq(coupons.maxUses, 0), sql`${coupons.used} < ${coupons.maxUses}`))).returning({ id: coupons.id });
          if (!changed.length) throw new ShopError("COUPON_USED_UP");
        }
        if (cu) {
          const pointsUpdated = await tx.update(customers)
            .set({ points: sql`${customers.points} - ${q.pointsUsed} + ${q.pointsEarned}` })
            .where(and(eq(customers.id, cu.id), sql`${customers.points} >= ${q.pointsUsed}`))
            .returning({ id: customers.id });
          if (!pointsUpdated.length) throw new ShopError("POINTS_CHANGED", 409);
        }
        const infoRows = await tx.select({ id: products.id, sellerCustomerId: products.sellerCustomerId, purchaseCost: products.purchaseCost })
          .from(products).where(inArray(products.id, q.lines.map((line) => line.productId)));
        const info = new Map(infoRows.map((row) => [row.id, row]));
        const grouped = new Map<string, typeof q.lines>();
        for (const line of q.lines) {
          const sellerId = info.get(line.productId)?.sellerCustomerId ?? null;
          const key = sellerId == null ? "store" : String(sellerId);
          grouped.set(key, [...(grouped.get(key) ?? []), line]);
        }
        const groups = [...grouped.entries()];
        let discountUsed = 0, pointsUsed = 0;
        const output: { code: string; total: number; sellerCustomerId: number | null }[] = [];
        for (let index = 0; index < groups.length; index++) {
          const [key, lines] = groups[index];
          const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
          const last = index === groups.length - 1;
          const discount = last ? q.discount - discountUsed : Math.floor(q.discount * subtotal / Math.max(1, q.subtotal));
          const points = last ? q.pointsUsed - pointsUsed : Math.floor(q.pointsUsed * subtotal / Math.max(1, q.subtotal));
          discountUsed += discount; pointsUsed += points;
          let saved: typeof orders.$inferSelect | undefined;
          for (let attempt = 0; attempt < 5; attempt++) {
            try {
              const [row] = await tx.insert(orders).values({
                code: genOrderCode(), customerId: cu?.id ?? null,
                sellerCustomerId: key === "store" ? null : Number(key),
                name, phone, address, note: str(d.note, 500) || null, items: lines,
                subtotal, discount, pointsUsed: points, couponCode: q.couponCode,
                total: Math.max(0, subtotal - discount - points),
              }).returning();
              saved = row; break;
            } catch (error) { if (attempt === 4) throw error; }
          }
          if (!saved) throw new Error("order code");
          await tx.insert(manualSales).values(lines.map((line) => ({
            productId: line.productId, orderId: saved!.id, productName: line.name, qty: line.qty,
            salePrice: line.price, purchaseCost: info.get(line.productId)?.purchaseCost ?? 0, channel: "online",
          })));
          output.push({ code: saved.code, total: saved.total, sellerCustomerId: saved.sellerCustomerId });
        }
        return output;
      });
      return json({ orders: createdOrders, code: createdOrders[0]?.code, total: q.total, pointsEarned: q.pointsEarned });
    }

    if (a === "orders" && b === "track" && m === "GET") {
      const code = str(url.searchParams.get("code"), 20).toUpperCase();
      if (!rateLimit(`track:${clientIp(req)}`, 40, 10 * 60 * 1000)) return fail("TOO_MANY", 429);
      const [o] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
      if (!o) return fail("NOT_FOUND", 404);
      // اطلاعات حساس مشتری مخفی می‌شود
      return json({
        code: o.code,
        status: o.status,
        createdAt: o.createdAt,
        items: o.items,
        subtotal: o.subtotal,
        discount: o.discount,
        pointsUsed: o.pointsUsed,
        total: o.total,
        paymentStatus: o.paymentStatus,
        nameMasked: o.name.slice(0, 1) + "•••",
      });
    }

    /* ---------- حساب کاربری ---------- */
    if (a === "auth" && b === "register" && m === "POST") {
      const d = await body(req);
      const name = str(d.name, 100);
      const phone = normPhone(d.phone);
      const password = typeof d.password === "string" ? d.password : "";
      if (name.length < 2) return fail("NAME_REQUIRED");
      if (!/^\+937\d{8}$/.test(phone)) return fail("PHONE_INVALID");
      const birthDate = str(d.birthDate, 10);
      const birthDateValue = new Date(`${birthDate}T00:00:00.000Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || Number.isNaN(birthDateValue.getTime()) || birthDateValue.toISOString().slice(0, 10) !== birthDate || birthDateValue >= new Date() || new Date().getUTCFullYear() - birthDateValue.getUTCFullYear() > 120) return fail("BIRTH_DATE_INVALID");
      if (password.length < 6 || password.length > 100) return fail("PASSWORD_SHORT");
      if (!rateLimit(`reg:${clientIp(req)}`, 10, 60 * 60 * 1000)) return fail("TOO_MANY", 429);
      const [exists] = await db.select({ id: customers.id }).from(customers).where(eq(customers.phone, phone));
      if (exists) return fail("PHONE_EXISTS", 409);
      const [cu] = await db
        .insert(customers)
        .values({ name, phone, birthDate, email: null, passwordHash: hashPassword(password), points: 20 })
        .returning({ id: customers.id });
      const token = await createCustomerSession(cu.id);
      const res = json({ ok: true });
      res.cookies.set(CUSTOMER_COOKIE, token, cookieOpts(30));
      return res;
    }

    if (a === "auth" && b === "login" && m === "POST") {
      const d = await body(req);
      const phone = normPhone(d.phone);
      const key = `login:${clientIp(req)}:${phone}`;
      if (!rateLimit(key)) return fail("TOO_MANY", 429);
      const [cu] = await db.select().from(customers).where(eq(customers.phone, phone)).limit(1);
      const pass = typeof d.password === "string" ? d.password : "";
      if (!cu) return fail("REGISTER_REQUIRED", 404);
      if (!cu.active || !verifyPassword(pass, cu.passwordHash)) return fail("LOGIN_INVALID", 401);
      clearRate(key);
      const token = await createCustomerSession(cu.id);
      const res = json({ ok: true });
      res.cookies.set(CUSTOMER_COOKIE, token, cookieOpts(30));
      return res;
    }

    if (a === "auth" && b === "logout" && m === "POST") {
      const t = req.cookies.get(CUSTOMER_COOKIE)?.value;
      if (t) await destroyCustomerSession(t);
      const res = json({ ok: true });
      res.cookies.delete(CUSTOMER_COOKIE);
      return res;
    }

    if (a === "auth" && b === "me") {
      const cu = await currentCustomer(req);
      if (m === "GET") return json({ customer: cu });
      if (m === "PATCH") {
        if (!cu) return fail("LOGIN_REQUIRED", 401);
        const d = await body(req);
        const name = str(d.name, 100) || cu.name;
        const email = str(d.email, 120).trim().toLowerCase();
        if (email) {
          const [emailExists] = await db.select({ id: customers.id }).from(customers)
            .where(sql`lower(${customers.email}) = ${email} and ${customers.id} <> ${cu.id}`).limit(1);
          if (emailExists) return fail("EMAIL_EXISTS", 409);
        }
        await db.update(customers).set({ name, email: email || null }).where(eq(customers.id, cu.id));
        return json({ ok: true });
      }
    }

    if (a === "customer-profile" && b && m === "GET") {
      const viewer = await currentCustomer(req);
      if (!viewer) return fail("LOGIN_REQUIRED", 401);
      const customerId = Number(b);
      if (!Number.isInteger(customerId) || customerId < 1) return fail("NOT_FOUND", 404);
      const rows = await db.select({
        id: customers.id,
        name: customers.name,
        points: customers.points,
        orderCount: sql.raw("count(case when orders.status <> 'cancelled' then orders.id end)::int"),
      }).from(customers)
        .leftJoin(orders, eq(orders.customerId, customers.id))
        .where(and(eq(customers.id, customerId), eq(customers.active, true)))
        .groupBy(customers.id)
        .limit(1);
      if (!rows.length) return fail("NOT_FOUND", 404);
      const all = await db.select({
        id: customers.id,
        points: customers.points,
      }).from(customers)
        .where(eq(customers.active, true))
        .orderBy(desc(customers.points), asc(customers.createdAt), asc(customers.id));
      const rank = all.findIndex((r) => r.id === customerId) + 1;
      const r = rows[0];
      return json({ id: r.id, name: r.name, points: r.points, orderCount: r.orderCount, rank });
    }

    if (a === "ranking" && m === "GET") {
      const viewer = await currentCustomer(req);
      if (!viewer) return fail("LOGIN_REQUIRED", 401);
      const rows = await db.select({
        id: customers.id,
        name: customers.name,
        points: customers.points,
        orderCount: sql.raw("count(case when orders.status <> 'cancelled' then orders.id end)::int"),
      }).from(customers)
        .leftJoin(orders, eq(orders.customerId, customers.id))
        .where(eq(customers.active, true))
        .groupBy(customers.id)
        .orderBy(desc(customers.points), asc(customers.createdAt), asc(customers.id))
        .limit(500);
      return json(rows.map((r, i) => ({ ...r, rank: i + 1 })));
    }

    /* ---------- ثبت درخواست حساب تجاری با نگهداری خصوصی مدرک ---------- */
    if (a === "business" && b === "application" && m === "POST") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const form = await req.formData();
      const firstName = str(form.get("firstName"), 60);
      const lastName = str(form.get("lastName"), 60);
      const phone = normPhone(str(form.get("phone"), 20));
      const province = str(form.get("province"), 80);
      const city = str(form.get("city"), 80);
      const plan = str(form.get("plan"), 20) || "month";
      const file = form.get("document");
      if (firstName.length < 2 || lastName.length < 2 || phone.replace(/\\D/g, "").length < 8 || !province || !city) return fail("APPLICATION_FIELDS_REQUIRED", 400);
      if (!["trial", "week", "month"].includes(plan)) return fail("INVALID_BUSINESS_PLAN", 400);
      if (!(file instanceof File)) return fail("DOCUMENT_REQUIRED", 400);
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024) return fail("DOCUMENT_INVALID", 413);
      const [current] = await db.select({ businessStatus: customers.businessStatus, businessTrialUsed: customers.businessTrialUsed, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
      if (current?.businessStatus === "pending") return fail("BUSINESS_APPLICATION_PENDING", 409);
      if (current?.businessStatus === "active" && current.businessExpiresAt && current.businessExpiresAt > new Date()) return fail("BUSINESS_ALREADY_ACTIVE", 409);
      if (plan === "trial" && current?.businessTrialUsed) return fail("BUSINESS_TRIAL_ALREADY_USED", 409);
      const documentData = Buffer.from(await file.arrayBuffer());
      await db.transaction(async (tx) => {
        await tx.insert(businessApplications).values({
          customerId: cu.id, firstName, lastName, phone, province, city,
          documentMime: file.type, documentData, requestedPlan: plan, status: "pending",
        });
        await tx.update(customers).set({ businessStatus: "pending", businessRequestedAt: new Date() }).where(eq(customers.id, cu.id));
      });
      return json({ ok: true, status: "pending" });
    }

    /* ---------- حساب تجاری مشتری ---------- */
    if (a === "business" && b === "me") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      if (m === "GET") {
        const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt, businessRequestedAt: customers.businessRequestedAt, businessTrialUsed: customers.businessTrialUsed }).from(customers).where(eq(customers.id, cu.id)).limit(1);
        const active = account?.businessStatus === "active" && !!account.businessExpiresAt && account.businessExpiresAt > new Date();
        const ownProducts = await db.select({ id: products.id, name: products.name, price: products.price, images: products.images, stock: products.stock, active: products.active, createdAt: products.createdAt }).from(products).where(eq(products.sellerCustomerId, cu.id)).orderBy(desc(products.createdAt)).limit(100);
        // After expiry, expose only the aggregate count; never send product details to the seller dashboard.
        return json({ ...account, active, productCount: ownProducts.length, products: active ? ownProducts : [] });
      }
      if (m === "POST") {
        const d = await body(req);
        const [current] = await db.select({ businessTrialUsed: customers.businessTrialUsed, businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
        if (d.plan === "trial" && (!current || current.businessTrialUsed)) return fail("BUSINESS_TRIAL_ALREADY_USED", 409);
        if (current?.businessStatus === "active" && current.businessExpiresAt && current.businessExpiresAt > new Date()) return fail("BUSINESS_ALREADY_ACTIVE", 409);
        if (!["trial", "week", "month"].includes(String(d.plan))) return fail("INVALID_BUSINESS_PLAN");
        await db.update(customers).set({ businessStatus: "pending", businessRequestedAt: new Date() }).where(eq(customers.id, cu.id));
        return json({ ok: true, status: "pending", requestedPlan: d.plan });
      }
    }

    /* ---------- دفتر حسابداری خصوصی فروشنده ---------- */
    if (a === "business" && b === "accounting" && !c) {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      if (m === "GET") {
        const rows = await db.select().from(sellerLedger).where(eq(sellerLedger.sellerCustomerId, cu.id)).orderBy(desc(sellerLedger.createdAt)).limit(500);
        const sales = await db.select({ total: orders.total, status: orders.status, paymentStatus: orders.paymentStatus, createdAt: orders.createdAt }).from(orders).where(eq(orders.sellerCustomerId, cu.id)).orderBy(desc(orders.createdAt)).limit(1000);
        const validSales = sales.filter((o) => o.status !== "cancelled");
        const revenue = validSales.reduce((sum, o) => sum + o.total, 0);
        const received = validSales.filter((o) => ["paid", "completed", "success", "succeeded"].includes(String(o.paymentStatus).toLowerCase())).reduce((sum, o) => sum + o.total, 0);
        const expenses = rows.filter((r) => r.type === "expense").reduce((sum, r) => sum + r.amount, 0);
        const withdrawals = rows.filter((r) => r.type === "withdrawal").reduce((sum, r) => sum + r.amount, 0);
        return json({ rows, summary: { revenue, received, due: Math.max(0, revenue - received), expenses, withdrawals, net: revenue - expenses - withdrawals, orderCount: validSales.length } });
      }
      if (m === "POST") {
        const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
        if (account?.businessStatus !== "active" || !account.businessExpiresAt || account.businessExpiresAt <= new Date()) return fail("BUSINESS_SUBSCRIPTION_EXPIRED", 403);
        const d = await body(req);
        const type = str(d.type, 20);
        const title = str(d.title, 120);
        const amount = Math.floor(num(d.amount));
        if (!["expense", "withdrawal"].includes(type) || title.length < 2 || amount <= 0 || amount > 1000000000) return fail("ACCOUNTING_ENTRY_INVALID", 400);
        const [entry] = await db.insert(sellerLedger).values({ sellerCustomerId: cu.id, type, title, amount, note: str(d.note, 500) }).returning();
        return json({ ok: true, entry });
      }
    }

    if (a === "business" && b === "upload" && m === "POST") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
      if (account?.businessStatus !== "active" || !account.businessExpiresAt || account.businessExpiresAt <= new Date()) return fail("BUSINESS_SUBSCRIPTION_EXPIRED", 403);
      const form = await req.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return fail("NO_FILE");
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return fail("BAD_TYPE");
      if (file.size > 8 * 1024 * 1024) return fail("TOO_BIG");
      const data = Buffer.from(await file.arrayBuffer());
      const [img] = await db.insert(images).values({ mime: file.type, data }).returning({ id: images.id });
      return json({ url: "/api/images/" + img.id });
    }

    if (a === "business" && b === "products" && m === "POST") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
      if (account?.businessStatus !== "active" || !account.businessExpiresAt || account.businessExpiresAt <= new Date()) return fail("BUSINESS_SUBSCRIPTION_EXPIRED", 403);
      const d = await body(req); const name = str(d.name, 200); const price = num(d.price);
      if (name.length < 2 || price <= 0) return fail("INVALID");
      const imgs = Array.isArray(d.images) ? d.images.filter((x): x is string => typeof x === "string").slice(0, 8) : [];
      const [p] = await db.insert(products).values({ name, description: str(d.description, 3000), price, salePrice: d.salePrice ? num(d.salePrice) : null, stock: Math.max(0, num(d.stock, 1)), images: imgs, categoryId: d.categoryId ? num(d.categoryId) : null, active: true, featured: false, purchaseCost: 0, sellerCustomerId: cu.id }).returning({ id: products.id, name: products.name });
      await db.insert(notifications).values({ type: "product", title: "محصول تجاری تازه: " + p.name, body: "محصول تازه از حساب تجاری مشتری", link: "/product/" + p.id });
      return json({ ok: true, product: p });
    }

    if (a === "business" && b === "orders") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      // Keep the seller dashboard and order history available after subscription expiry.
      // Product creation remains separately protected by the subscription check above.
      if (m === "GET") return json(await db.select().from(orders).where(eq(orders.sellerCustomerId, cu.id)).orderBy(desc(orders.createdAt)).limit(200));
      if (m === "PATCH" && c) {
        const d = await body(req), id = Number(c), status = str(d.status, 30);
        if (!["preparing", "shipped", "delivered", "cancelled"].includes(status)) return fail("INVALID_STATUS");
        const [old] = await db.select().from(orders).where(and(eq(orders.id, id), eq(orders.sellerCustomerId, cu.id))).limit(1);
        if (!old) return fail("NOT_FOUND", 404);
        if (old.status === "cancelled" && status !== "cancelled") return fail("ORDER_CANCELLED", 409);
        await db.transaction(async (tx) => {
          if (status === "cancelled") {
            const [transition] = await tx.update(orders).set({ status })
              .where(and(eq(orders.id, id), eq(orders.sellerCustomerId, cu.id), sql`${orders.status} <> 'cancelled'`))
              .returning({ id: orders.id });
            if (transition) {
              await tx.delete(manualSales).where(eq(manualSales.orderId, id));
              for (const item of old.items) await tx.update(products).set({ stock: sql`${products.stock} + ${item.qty}` })
                .where(and(eq(products.id, item.productId), eq(products.sellerCustomerId, cu.id)));
            }
          } else {
            await tx.update(orders).set({ status }).where(and(eq(orders.id, id), eq(orders.sellerCustomerId, cu.id)));
          }
        });
        return json({ ok: true });
      }
    }

    if (a === "account" && b === "orders" && m === "GET") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const rows = await db.select().from(orders).where(eq(orders.customerId, cu.id)).orderBy(desc(orders.createdAt)).limit(100);
      return json(rows);
    }

    /* ---------- علاقه‌مندی‌ها ---------- */
    if (a === "wishlist") {
      const cu = await currentCustomer(req);
      if (!cu) return m === "GET" ? json({ ids: [], products: [] }) : fail("LOGIN_REQUIRED", 401);
      if (m === "GET") {
        const rows = await db
          .select({ p: products })
          .from(wishlist)
          .innerJoin(products, eq(products.id, wishlist.productId))
          .where(and(eq(wishlist.customerId, cu.id), eq(products.active, true)))
          .orderBy(desc(wishlist.createdAt));
        const list = await withRatings(rows.map((r) => r.p));
        return json({ ids: list.map((p) => p.id), products: list.map(hideProductCost) });
      }
      if (m === "POST") {
        const d = await body(req);
        const productId = num(d.productId);
        await db.insert(wishlist).values({ customerId: cu.id, productId }).onConflictDoNothing();
        return json({ ok: true });
      }
      if (m === "DELETE" && b) {
        await db.delete(wishlist).where(and(eq(wishlist.customerId, cu.id), eq(wishlist.productId, Number(b))));
        return json({ ok: true });
      }
    }

    /* ---------- پیام مشتری به فروشگاه ---------- */
    if (a === "messages" && m === "POST") {
      const d = await body(req);
      const cu = await currentCustomer(req);
      const customerName = str(d.name, 100) || cu?.name || "";
      const phone = normPhone(str(d.phone, 20) || cu?.phone || "");
      const message = str(d.message, 2000);
      const mediaDataUrl = typeof d.mediaDataUrl === "string" ? d.mediaDataUrl : null;
      const mediaType = d.mediaType === "image" || d.mediaType === "audio" ? d.mediaType : null;
      if (mediaDataUrl && mediaDataUrl.length > 3_500_000) return fail("ATTACHMENT_TOO_LARGE", 413);
      if (customerName.length < 2 || phone.length < 9 || (message.length < 2 && !mediaDataUrl)) return fail("MESSAGE_FIELDS_REQUIRED");
      if (mediaDataUrl && !mediaDataUrl.startsWith("data:")) return fail("INVALID_ATTACHMENT");
      if (!rateLimit(`message:${clientIp(req)}`, 15, 60 * 60 * 1000)) return fail("TOO_MANY", 429);
      const [row] = await db.insert(customerMessages).values({ customerId: cu?.id ?? null, customerName, phone, message: message || (mediaType === "image" ? "عکس فرستاد" : "پیام صوتی فرستاد"), mediaDataUrl, mediaType }).returning({ id: customerMessages.id });
      return json({ ok: true, id: row.id });
    }
    if (a === "messages" && m === "GET") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      return json(await db.select({ id: customerMessages.id, message: customerMessages.message, reply: customerMessages.reply, mediaDataUrl: customerMessages.mediaDataUrl, mediaType: customerMessages.mediaType, status: customerMessages.status, createdAt: customerMessages.createdAt }).from(customerMessages).where(eq(customerMessages.customerId, cu.id)).orderBy(desc(customerMessages.createdAt)).limit(50));
    }

    /* ---------- پیام‌رسان مشتری و حساب‌های تجاری ---------- */
    if (a === "chat") {
      const cu = await currentCustomer(req);
      if (!cu) return fail("LOGIN_REQUIRED", 401);
      const sellerId = Number(url.searchParams.get("sellerId") || 0);
      const targetCustomerId = Number(url.searchParams.get("customerId") || 0);

      // فهرست حساب‌های تجاری فعال برای مشتریان
      if (m === "GET" && b === "sellers") {
        const sellers = await db.select({ id: customers.id, name: customers.name, phone: customers.phone })
          .from(customers).where(and(eq(customers.businessStatus, "active"), sql`${customers.businessExpiresAt} > now()`))
          .orderBy(asc(customers.name)).limit(200);
        return json(sellers);
      }

      // صندوق پیام فروشنده: فقط گفت‌وگوهای مربوط به حساب خودش
      if (m === "GET" && b === "inbox") {
        const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
        if (account?.businessStatus !== "active" || !account.businessExpiresAt || account.businessExpiresAt <= new Date()) return fail("BUSINESS_SUBSCRIPTION_EXPIRED", 403);
        const messages = await db.select({
          id: chatMessages.id, customerId: chatMessages.customerId, senderRole: chatMessages.senderRole,
          message: chatMessages.message, mediaType: chatMessages.mediaType, status: chatMessages.status,
          createdAt: chatMessages.createdAt, customerName: customers.name, phone: customers.phone,
        }).from(chatMessages).innerJoin(customers, eq(customers.id, chatMessages.customerId))
          .where(eq(chatMessages.sellerCustomerId, cu.id)).orderBy(desc(chatMessages.createdAt)).limit(500);
        const latest = new Map<number, typeof messages[number] & { unread: number }>();
        for (const row of messages) {
          const old = latest.get(row.customerId);
          if (!old) latest.set(row.customerId, { ...row, unread: row.senderRole === "customer" && row.status !== "read" ? 1 : 0 });
          else if (row.senderRole === "customer" && row.status !== "read") old.unread++;
        }
        return json([...latest.values()]);
      }

      // بازکردن گفت‌وگوی مشتری از صندوق فروشنده
      if (m === "GET" && b === "thread") {
        const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
        if (account?.businessStatus !== "active" || !account.businessExpiresAt || account.businessExpiresAt <= new Date()) return fail("BUSINESS_SUBSCRIPTION_EXPIRED", 403);
        if (!targetCustomerId) return fail("NOT_FOUND", 404);
        await db.update(chatMessages).set({ status: "read" }).where(and(eq(chatMessages.sellerCustomerId, cu.id), eq(chatMessages.customerId, targetCustomerId), eq(chatMessages.senderRole, "customer")));
        return json(await db.select().from(chatMessages).where(and(eq(chatMessages.sellerCustomerId, cu.id), eq(chatMessages.customerId, targetCustomerId))).orderBy(asc(chatMessages.createdAt)).limit(200));
      }

      // گفت‌وگوی مشتری با یک فروشنده؛ sellerId=0 یعنی پشتیبانی فروشگاه
      if (m === "GET" && !b) {
        if (sellerId > 0) {
          const [seller] = await db.select({ id: customers.id }).from(customers)
            .where(and(eq(customers.id, sellerId), eq(customers.businessStatus, "active"), sql`${customers.businessExpiresAt} > now()`)).limit(1);
          if (!seller) return fail("SELLER_NOT_AVAILABLE", 404);
          await db.update(chatMessages).set({ status: "read" }).where(and(eq(chatMessages.customerId, cu.id), eq(chatMessages.sellerCustomerId, sellerId), eq(chatMessages.senderRole, "business")));
          return json(await db.select().from(chatMessages).where(and(eq(chatMessages.customerId, cu.id), eq(chatMessages.sellerCustomerId, sellerId))).orderBy(asc(chatMessages.createdAt)).limit(200));
        }
        await db.update(chatMessages).set({ status: "read" }).where(and(eq(chatMessages.customerId, cu.id), sql`${chatMessages.sellerCustomerId} is null`, eq(chatMessages.senderRole, "admin")));
        return json(await db.select().from(chatMessages).where(and(eq(chatMessages.customerId, cu.id), sql`${chatMessages.sellerCustomerId} is null`)).orderBy(asc(chatMessages.createdAt)).limit(200));
      }

      if (m === "POST") {
        const d = await body(req);
        const message = str(d.message, 2000);
        const mediaDataUrl = typeof d.mediaDataUrl === "string" ? d.mediaDataUrl : null;
        const mediaType = d.mediaType === "image" || d.mediaType === "audio" ? d.mediaType : null;
        if (!message && !mediaDataUrl) return fail("MESSAGE_FIELDS_REQUIRED");
        if (mediaDataUrl && (mediaDataUrl.length > 2_500_000 || !/^data:(image\/(jpeg|png|webp)|audio\/(webm|ogg|mp4|mpeg|wav));base64,/.test(mediaDataUrl))) return fail("INVALID_ATTACHMENT", 413);
        if (!rateLimit(`chat:${cu.id}`, 40, 60 * 60 * 1000)) return fail("TOO_MANY", 429);

        // فروشنده فقط می‌تواند به مشتریانی پاسخ دهد که قبلاً به خودش پیام داده‌اند
        if (d.customerId) {
          const [account] = await db.select({ businessStatus: customers.businessStatus, businessExpiresAt: customers.businessExpiresAt }).from(customers).where(eq(customers.id, cu.id)).limit(1);
          if (account?.businessStatus !== "active" || !account.businessExpiresAt || account.businessExpiresAt <= new Date()) return fail("BUSINESS_SUBSCRIPTION_EXPIRED", 403);
          const customerId = Number(d.customerId);
          const [existing] = await db.select({ id: chatMessages.id }).from(chatMessages).where(and(eq(chatMessages.sellerCustomerId, cu.id), eq(chatMessages.customerId, customerId))).limit(1);
          if (!existing) return fail("CONVERSATION_NOT_FOUND", 404);
          const [row] = await db.insert(chatMessages).values({ customerId, sellerCustomerId: cu.id, senderRole: "business", message, mediaDataUrl, mediaType }).returning();
          return json(row);
        }

        const requestedSellerId = Number(d.sellerId || 0);
        if (requestedSellerId > 0) {
          const [seller] = await db.select({ id: customers.id }).from(customers)
            .where(and(eq(customers.id, requestedSellerId), eq(customers.businessStatus, "active"), sql`${customers.businessExpiresAt} > now()`)).limit(1);
          if (!seller) return fail("SELLER_NOT_AVAILABLE", 404);
        }
        const [row] = await db.insert(chatMessages).values({ customerId: cu.id, sellerCustomerId: requestedSellerId || null, senderRole: "customer", message, mediaDataUrl, mediaType }).returning();
        return json(row);
      }
    }

    /* ---------- اعلان‌ها ---------- */
    if (a === "notifications" && m === "GET") {
      return json(await db.select().from(notifications).orderBy(desc(notifications.createdAt)).limit(40));
    }
  } catch (e) {
    if (e instanceof ShopError) return fail(e.message, e.status);
    console.error("[api]", e);
    return fail("SERVER_ERROR", 500);
  }

  return fail("NOT_FOUND", 404);
}
