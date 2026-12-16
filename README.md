# فروشگاه عظیمی

فروشگاه اینترنتی کامل (Next.js + PostgreSQL + Drizzle) با سه زبان دری/پښتو/English.

## راه‌اندازی
```bash
cp .env.example .env      # ADMIN_PASSWORD و SESSION_SECRET را تنظیم کنید
npm install
npx drizzle-kit push      # ساخت جدول‌ها
npm run build && npm start
```
اولین درخواست، دسته‌ها/محصولات نمونه و کدهای تخفیف AZIMI10 و GIFT200 را می‌سازد.

- فروشگاه: `/`
- پنل مدیریت: `/admin` (رمز = `ADMIN_PASSWORD` در فایل `.env`)

## امنیت
- رمز مدیر فقط در متغیر محیطی سرور است (نه در کد). نشست مدیر با HMAC امضا و در کوکی HttpOnly نگهداری می‌شود.
- رمز مشتریان با scrypt هش می‌شود؛ نشست‌ها در پایگاه داده (فقط هش توکن) ذخیره می‌شوند.
- محدودیت تلاش ورود، پیگیری سفارش بدون نمایش شماره/آدرس مشتری.
- عکس‌ها در پایگاه داده ذخیره می‌شوند (بدون نیاز به دیسک ماندگار).

## پرداخت آنلاین (آینده)
جدول سفارش‌ها ستون‌های `payment_method`, `payment_status`, `payment_ref` دارد و رابط `PaymentProvider` در `src/server/payments.ts` آماده است.

## نسخه اندروید
فایل `ANDROID_APK.md` را ببینید.
