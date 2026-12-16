/**
 * نقطه توسعه پرداخت آنلاین.
 * برای افزودن درگاه (مثلاً حساب‌پرداز، مرچنت‌های محلی یا Stripe) کافی است یک
 * PaymentProvider جدید بنویسید و در `providers` ثبت کنید. ستون‌های
 * payment_method / payment_status / payment_ref در جدول سفارش‌ها آماده‌اند.
 */
export type PaymentInit = { orderCode: string; amount: number; returnUrl: string };
export type PaymentResult = { redirectUrl?: string; reference?: string };

export interface PaymentProvider {
  id: string;
  label: string;
  init(input: PaymentInit): Promise<PaymentResult>;
  verify(reference: string): Promise<boolean>;
}

export const providers: Record<string, PaymentProvider> = {
  // پرداخت در محل (پیش‌فرض)
  cod: {
    id: "cod",
    label: "پرداخت در محل",
    async init() {
      return {};
    },
    async verify() {
      return true;
    },
  },
};

export const enabledMethods = ["cod"];
