# ساخت APK اندروید «فروشگاه عظیمی»

وب‌اپ یک PWA کامل است (manifest، آیکون‌ها، service worker). دو راه برای داشتن APK:

## راه ۱ — نصب مستقیم از مرورگر (بدون APK)
در Chrome اندروید: منو ⋮ ← «Add to Home screen / نصب برنامه». برنامه مثل اپ معمولی با آیکون و تمام‌صفحه باز می‌شود.

## راه ۲ — ساخت فایل APK (حدود ۵ دقیقه)
1. پروژه را روی یک دامنه HTTPS منتشر کنید (مثلاً https://azimi-store.example).
2. به https://www.pwabuilder.com بروید، آدرس سایت را وارد کنید و «Package for stores ← Android» را بزنید.
3. گزینه APK (نه فقط AAB) را دانلود کنید؛ فایل `.apk` امضاشده آماده نصب است.

### یا با Bubblewrap (نیازمند Java و Android SDK)
```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://YOUR_DOMAIN/manifest.webmanifest
bubblewrap build        # خروجی: app-release-signed.apk
```
