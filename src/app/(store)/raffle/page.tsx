"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";

type RaffleState = {
  capacity: number;
  prize: number;
  count: number;
  scheduledAt?: string;
  joined: boolean;
  participants?: { name: string; photoUrl?: string }[];
  winner?: { name: string; phone?: string; ticketCode?: string; photoUrl?: string; drawnAt: string; drawEndsAt?: string } | null;
};

type MyRaffleTicket = { paid?: boolean; ticketCode?: string; firstName?: string; lastName?: string; name?: string; photoUrl?: string } | null;

export default function RafflePage() {
  const [raffle, setRaffle] = useState<RaffleState | null>(null);
  const [myTicket, setMyTicket] = useState<MyRaffleTicket>(null);
  const [loadError, setLoadError] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [countdownVoiceEnabled, setCountdownVoiceEnabled] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const playedDrawRef = useRef<string | null>(null);
  const spokenCountdownRef = useRef<string>("");

  const refresh = useCallback(async () => {
    const result = await api<RaffleState>("/raffle");
    if (result.ok) {
      setRaffle(result.data);
      setLoadError(false);
    } else {
      setLoadError(true);
    }
    const ticketResult = await api<MyRaffleTicket>("/raffle/ticket");
    if (ticketResult.ok) setMyTicket(ticketResult.data);
    else setMyTicket(null);
  }, []);

  useEffect(() => {
    void refresh();
    const poll = window.setInterval(() => { void refresh(); }, 2000);
    const tick = window.setInterval(() => setClock(Date.now()), 250);
    return () => { window.clearInterval(poll); window.clearInterval(tick); };
  }, [refresh]);


  useEffect(() => {
    const winner = raffle?.winner;
    if (!winner || !soundEnabled) return;
    const endAt = winner.drawEndsAt || winner.drawnAt;
    if (clock < new Date(endAt).getTime() || playedDrawRef.current === endAt) return;
    playedDrawRef.current = endAt;
    const audio = audioRef.current;
    if (!audio) return;
    void audio.resume();
    // Original celebratory plucked-string fanfare, generated in the browser.
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    notes.forEach((frequency, index) => {
      const start = audio.currentTime + index * 0.22;
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = "triangle";
      oscillator.frequency.setValueAtTime(frequency, start);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.72, start + 0.18);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.5);
    });
  }, [clock, raffle?.winner, soundEnabled]);

  const enableWinnerSound = async () => {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const audio = audioRef.current || new AudioContextClass();
    audioRef.current = audio;
    await audio.resume();
    setSoundEnabled(true);
  };

  useEffect(() => {
    if (!countdownVoiceEnabled || !raffle?.scheduledAt || raffle.winner) return;
    if (scheduleRemaining < 0 || scheduleRemaining > 10) return;
    const eventKey = raffle.scheduledAt + ":" + scheduleRemaining;
    if (spokenCountdownRef.current === eventKey) return;
    spokenCountdownRef.current = eventKey;
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(scheduleRemaining === 0 ? "زمان قرعه‌کشی فرا رسید. منتظر آغاز مدیر باشید." : String(scheduleRemaining));
    utterance.lang = "fa-IR";
    utterance.rate = 0.88;
    utterance.pitch = 1.25;
    utterance.volume = 1;
    const voices = window.speechSynthesis.getVoices();
    const persianVoice = voices.find((voice) => voice.lang.toLowerCase().startsWith("fa"));
    if (persianVoice) utterance.voice = persianVoice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [clock, countdownVoiceEnabled, raffle?.scheduledAt, raffle?.winner, scheduleRemaining]);

  const count = raffle?.count ?? 0;
  const phaseCapacity = 50;
  const percent = Math.min(100, count / phaseCapacity * 100);
  const scheduleMs = raffle?.scheduledAt ? new Date(raffle.scheduledAt).getTime() : 0;
  const scheduleRemaining = scheduleMs > clock ? Math.ceil((scheduleMs - clock) / 1000) : 0;
  const countdownDays = Math.floor(scheduleRemaining / 86400);
  const countdownHours = Math.floor((scheduleRemaining % 86400) / 3600);
  const countdownMinutes = Math.floor((scheduleRemaining % 3600) / 60);
  const countdownSeconds = scheduleRemaining % 60;

  return (
    <main dir="rtl" className="relative isolate min-h-[80vh] overflow-hidden bg-[#f4f6fa] px-3 py-7 sm:px-6 sm:py-12">
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[430px] bg-[radial-gradient(ellipse_at_top,#263b62_0%,#101a30_65%,#101a30_100%)]" />
      <div className="pointer-events-none absolute -left-24 top-24 -z-10 h-64 w-64 rounded-full border border-amber-300/10" />
      <div className="pointer-events-none absolute -right-28 top-40 -z-10 h-72 w-72 rounded-full border border-amber-300/10" />

      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-center justify-between gap-3 text-xs text-white/60">
          <Link href="/" className="transition hover:text-amber-300">فروشگاه عظیمی</Link>
          <span className="rounded-full border border-amber-300/25 bg-amber-200/10 px-3 py-1.5 font-bold text-amber-200">رویداد ویژه فروشگاه</span>
        </div>

        <section className="relative overflow-hidden rounded-[28px] border border-amber-200/20 bg-[#111d34] text-white shadow-[0_28px_80px_rgba(5,12,27,.35)]">
          <div className="absolute inset-0 opacity-20" style={{ backgroundImage: "radial-gradient(#f7d77b 0.7px, transparent 0.7px)", backgroundSize: "18px 18px" }} />
          <div className="relative grid gap-7 px-5 py-8 sm:px-10 sm:py-12 md:grid-cols-[1.05fr_.95fr] md:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-amber-200/10 px-3 py-1.5 text-xs font-extrabold text-amber-200">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
                قرعه‌کشی رسمی AZIMI STORE
              </div>
              <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-5xl">شانس بزرگ،<br /><span className="text-amber-300">جایزه ۵۰۰۰ افغانی</span></h1>
              <p className="mt-4 max-w-lg text-sm leading-8 text-slate-300 sm:text-base">برای درخواست ثبت‌نام، از طریق واتساپ با مدیریت فروشگاه تماس بگیرید. ثبت‌نام محدودیت ندارد؛ عدد ۵۰ فقط برای نمایش پیشرفت مرحلهٔ نخست است.</p>
              <div className="mt-6 flex flex-wrap gap-2 text-xs font-bold">
                <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">🎟️ ثبت‌نام از واتساپ</span>
                <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">🔐 یک اشتراک برای هر حساب</span>
                <span className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">🏆 یک برنده</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-sm">
              <div className="absolute -inset-3 rounded-[30px] bg-amber-300/10 blur-2xl" />
              <div className="relative overflow-hidden rounded-[26px] border border-amber-200/30 bg-gradient-to-br from-[#f8df91] via-[#d6a83e] to-[#93621a] p-1 shadow-2xl">
                <div className="rounded-[22px] border border-white/30 bg-gradient-to-br from-[#172641] to-[#0c1528] px-5 py-7 text-center">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200/30 bg-amber-200/10 text-4xl shadow-inner">🏆</div>
                  <p className="mt-5 text-sm font-bold text-amber-100/80">جایزه نقدی نفر اول</p>
                  <div className="mt-1 text-5xl font-black tracking-tight text-[#ffdc78] sm:text-6xl">۵٬۰۰۰</div>
                  <p className="mt-2 text-lg font-extrabold text-white">افغانی</p>
                  <div className="mx-auto mt-5 h-px max-w-[190px] bg-gradient-to-l from-transparent via-amber-200/50 to-transparent" />
                  <p className="mt-4 text-xs text-slate-300">نمایش پیشرفت مرحلهٔ نخست: ۵۰ نفر</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/10 bg-black/10 px-5 py-6 sm:px-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-slate-400">وضعیت مرحلهٔ اول ثبت‌نام</p>
                <p className="mt-1 text-2xl font-black text-white">{count.toLocaleString("fa-AF")} <span className="text-sm font-semibold text-slate-400">اشتراک تأییدشده؛ مقیاس نمایش ۵۰ نفر</span></p>
                
              </div>

            </div>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-white/10 p-[2px]">
              <div className="h-full rounded-full bg-gradient-to-l from-[#ffe49a] via-[#e8bd58] to-[#b77b20] transition-all duration-700" style={{ width: percent + "%" }} />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-slate-500">
              <span>اشتراک‌های تأییدشده</span><span>{Math.round(percent).toLocaleString("fa-AF")}٪ از مقیاس نمایشی</span><span>ثبت‌نام بدون محدودیت</span>
            </div>
          </div>
        </section>

        {raffle?.scheduledAt && !raffle.winner && (
          <section className="mt-5 rounded-3xl border border-amber-200 bg-gradient-to-br from-[#111d34] to-[#243b60] p-5 text-center text-white shadow-lg sm:p-7">
            <div className="text-2xl">⏳</div>
            <h2 className="mt-2 text-xl font-black text-amber-200">زمان قرعه‌کشی بزرگ</h2>
            <p className="mt-2 text-sm text-slate-300">{new Date(raffle.scheduledAt).toLocaleString("fa-AF", { dateStyle: "full", timeStyle: "short" })}</p>
            <button type="button" onClick={() => { if ("speechSynthesis" in window) { window.speechSynthesis.cancel(); setCountdownVoiceEnabled(true); const test = new SpeechSynthesisUtterance("صدای شمارش معکوس فعال شد"); test.lang = "fa-IR"; test.pitch = 1.25; test.rate = 0.88; const voice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith("fa")); if (voice) test.voice = voice; window.speechSynthesis.speak(test); } }} className="mt-4 rounded-full border border-amber-200/30 bg-amber-300/15 px-4 py-2 text-sm font-bold text-amber-100">{countdownVoiceEnabled ? "🔊 صدای شمارش معکوس فعال است" : "🔔 فعال‌کردن صدای شمارش معکوس"}</button>\n            {scheduleRemaining > 0 ? (
              <div className="mt-5 grid grid-cols-4 gap-2" dir="rtl">
                {[[countdownDays,"روز"],[countdownHours,"ساعت"],[countdownMinutes,"دقیقه"],[countdownSeconds,"ثانیه"]].map(([value,label]) => <div key={String(label)} className="rounded-2xl border border-amber-200/20 bg-white/10 px-2 py-3"><div className="text-2xl font-black tabular-nums text-amber-300">{Number(value).toLocaleString("fa-AF",{minimumIntegerDigits:2})}</div><div className="mt-1 text-xs text-slate-300">{label}</div></div>)}
              </div>
            ) : <p className="mt-4 rounded-xl bg-emerald-400/15 px-4 py-3 font-bold text-emerald-200">زمان تعیین‌شده فرا رسیده است!</p>}
          </section>
        )}
        <div className="mt-5 grid gap-5 md:grid-cols-[1.1fr_.9fr]">
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-2xl">🎟️</div>
              <div><h2 className="font-black text-slate-900">اشتراک در قرعه‌کشی</h2><p className="mt-1 text-xs text-slate-500">ثبت‌نام امن با حساب فروشگاه</p></div>
            </div>
            <p className="mt-4 text-sm leading-7 text-slate-600">برای ثبت‌نام، دکمهٔ زیر را بزنید تا واتساپ باز شود. پیام درخواست ثبت‌نام آماده است؛ آن را ارسال کنید تا مدیریت برای تکمیل مراحل با شما هماهنگ کند.</p>
            <a href="https://wa.me/989908561971?text=%D8%B3%D9%84%D8%A7%D9%85%D8%8C%20%D8%A8%D8%B1%D8%A7%DB%8C%20%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%DA%A9%20%D8%AF%D8%B1%20%D9%82%D8%B1%D8%B9%D9%87%E2%80%8C%DA%A9%D8%B4%DB%8C%20%D8%AC%D8%A7%DB%8C%D8%B2%D9%87%20%DB%B5%DB%B0%DB%B0%DB%B0%20%D8%A7%D9%81%D8%BA%D8%A7%D9%86%DB%8C%20%D9%85%DB%8C%E2%80%8C%D8%AE%D9%88%D8%A7%D9%87%D9%85%20%D8%AB%D8%A8%D8%AA%E2%80%8C%D9%86%D8%A7%D9%85%20%DA%A9%D9%86%D9%85.%20%D9%84%D8%B7%D9%81%D8%A7%D9%8B%20%D8%B1%D8%A7%D9%87%D9%86%D9%85%D8%A7%DB%8C%DB%8C%20%DA%A9%D9%86%DB%8C%D8%AF." target="_blank" rel="noopener noreferrer" className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#f4cf70] to-[#dca83c] px-5 py-4 text-sm font-black text-[#32230a] shadow-[0_8px_22px_rgba(192,139,35,.22)] transition hover:brightness-105">ثبت‌نام از طریق واتساپ</a>
            {loadError && <div role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">دریافت معلومات قرعه‌کشی ناموفق بود. لطفاً صفحه را تازه‌سازی کنید.</div>}
          </section>

          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="font-black text-slate-900">قوانین اشتراک</h2>
            <div className="mt-4 space-y-4">
              {[
                ["۰۱", "ثبت‌نام از واتساپ", "درخواست خود را در واتساپ برای مدیریت ارسال کنید."],
                ["۰۲", "هر حساب یک‌بار", "هر حساب کاربری فقط یک اشتراک می‌تواند ثبت کند."],
                ["۰۳", "ظرفیت مرحله‌ای", "ظرفیت نمایش‌داده‌شده برای این مرحله ۵۰ نفر است."],
                ["۰۴", "تأیید ثبت‌نام", "مدیریت پس از دریافت پیام، شرایط و مراحل ثبت‌نام را با شما هماهنگ می‌کند."],
              ].map(([number, title, detail]) => (
                <div key={number} className="flex gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-black text-slate-500">{number}</span>
                  <div><h3 className="text-sm font-extrabold text-slate-800">{title}</h3><p className="mt-1 text-xs leading-6 text-slate-500">{detail}</p></div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {myTicket?.paid && myTicket.ticketCode && (
          <section className="mt-5 rounded-3xl border border-amber-300/70 bg-gradient-to-br from-[#fff9e9] via-white to-[#fff1c9] p-4 shadow-md sm:p-6">
            <div className="mx-auto max-w-lg overflow-hidden rounded-3xl border-2 border-amber-300 bg-[#111d34] text-white shadow-xl">
              <div className="border-b border-dashed border-amber-200/40 px-5 py-4 text-center">
                <p className="text-xs font-bold tracking-widest text-amber-200">AZIMI STORE</p>
                <h2 className="mt-2 text-xl font-black text-white">بلیت رسمی قرعه‌کشی</h2>
                <p className="mt-1 text-xs text-slate-300">جایزهٔ بزرگ ۵٬۰۰۰ افغانی</p>
              </div>
              <div className="flex items-center gap-4 px-5 py-5">
                {myTicket.photoUrl ? <img src={myTicket.photoUrl} alt="عکس صاحب بلیت" className="h-20 w-20 shrink-0 rounded-2xl border-2 border-amber-300 object-cover" /> : <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-amber-100/10 text-3xl">👤</div>}
                <div className="min-w-0">
                  <p className="text-xs text-amber-200">صاحب بلیت</p>
                  <p className="mt-1 break-words text-lg font-black">{myTicket.firstName || myTicket.name || "مشتری"} {myTicket.lastName || ""}</p>
                  <p className="mt-2 text-xs text-emerald-300">ثبت‌نام و پرداخت تأیید شده</p>
                </div>
              </div>
              <div className="mx-5 border-t border-dashed border-amber-200/40" />
              <div className="grid grid-cols-2 gap-3 px-5 py-5 text-center">
                <div className="rounded-xl bg-white/10 p-3">
                  <p className="text-[11px] text-slate-300">شمارهٔ بلیت</p>
                  <p className="mt-2 text-xl font-black tracking-[0.2em] text-amber-300" dir="ltr">{myTicket.ticketCode}</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3">
                  <p className="text-[11px] text-slate-300">مبلغ اشتراک</p>
                  <p className="mt-2 text-xl font-black text-white">۵۰ افغانی</p>
                </div>
              </div>
              <div className="border-t border-amber-200/20 bg-black/20 px-5 py-3 text-center text-[11px] text-slate-300">
                این بلیت شخصی است؛ فقط صاحب حساب آن را می‌بیند.
              </div>
            </div>
          </section>
        )}


        <section className="mt-5 overflow-hidden rounded-3xl border border-slate-700 bg-gradient-to-br from-[#0c172b] via-[#172b49] to-[#08111f] p-5 text-white shadow-xl sm:p-7">
          <div className="text-center">
            <p className="text-xs font-black tracking-[0.2em] text-amber-300">AZIMI STORE • LIVE DRAW</p>
            <h2 className="mt-2 text-xl font-black text-white">جعبهٔ شیشه‌ای قرعه‌کشی</h2>
            <p className="mt-2 text-xs leading-6 text-slate-300">برای هر اشتراک تأییدشده یک توپ با نام همان شخص در جعبه قرار می‌گیرد؛ شمارهٔ بلیت‌ها محرمانه می‌مانند.</p>
          </div>
          <div className="relative mx-auto mt-5 flex h-64 max-w-xl items-center justify-center overflow-hidden rounded-[48%] border-[7px] border-white/35 bg-gradient-to-br from-white/20 via-sky-100/10 to-white/5 shadow-[inset_0_0_35px_rgba(255,255,255,.2),0_18px_45px_rgba(0,0,0,.35)] backdrop-blur-md">
            <div className="pointer-events-none absolute inset-3 rounded-[48%] border border-white/20" />
            <div className="pointer-events-none absolute left-[14%] top-5 h-20 w-10 rotate-12 rounded-full bg-white/15 blur-md" />
            {(raffle?.participants ?? []).map((person, index) => {
              const colors = ["from-amber-100 to-amber-500", "from-sky-100 to-sky-500", "from-rose-100 to-rose-500", "from-emerald-100 to-emerald-500", "from-violet-100 to-violet-500"];
              const left = 8 + ((index * 37) % 84);
              const top = 12 + ((index * 53) % 72);
              return <span key={index} title={person.name} className={"absolute flex h-12 min-w-12 max-w-24 items-center justify-center rounded-full border border-white/80 bg-gradient-to-br px-2 text-center text-[9px] font-black leading-tight text-slate-900 shadow-[0_3px_8px_rgba(0,0,0,.35)] " + colors[index % colors.length] + " " + (raffle?.winner ? "animate-bounce" : "animate-pulse")} style={{ left: String(left) + "%", top: String(top) + "%", animationDelay: String((index % 12) * 90) + "ms" }}>{person.name}</span>;
            })}
            {count === 0 && <span className="text-sm font-bold text-white/70">منتظر ثبت اولین بلیت...</span>}
            <div className="pointer-events-none absolute bottom-3 left-1/2 h-3 w-36 -translate-x-1/2 rounded-full bg-white/10 blur-sm" />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-center">
            <span className="rounded-full border border-amber-300/30 bg-amber-300/10 px-4 py-2 text-sm font-black text-amber-200">{count.toLocaleString("fa-AF")} توپ ثبت‌شده</span>
            <span className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-bold text-slate-300">شمارهٔ بلیت‌ها خصوصی است</span>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-slate-900">اشتراک‌کنندگان قرعه‌کشی</h2>
              <p className="mt-1 text-xs text-slate-500">نام و عکس کسانی که ثبت‌نام و پرداخت‌شان توسط مدیریت تأیید شده است.</p>
            </div>
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800">{(raffle?.participants?.length ?? 0).toLocaleString("fa-AF")} نفر</span>
          </div>
          {(raffle?.participants?.length ?? 0) > 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {raffle!.participants!.map((person, index) => (
                <div key={index} className="relative min-w-0 overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-[#fffaf0] to-white p-3 shadow-sm">
                  <div className="mb-2 flex items-center justify-between border-b border-dashed border-amber-200 pb-2">
                    <span className="text-[10px] font-black tracking-wider text-amber-800">AZIMI STORE</span>
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700">بلیت تأییدشده</span>
                  </div>
                  <div className="flex min-w-0 items-center gap-3">
                    {person.photoUrl ? <img src={person.photoUrl} alt={person.name} className="h-14 w-14 shrink-0 rounded-xl border-2 border-amber-200 object-cover" /> : <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-2xl">👤</div>}
                    <div className="min-w-0">
                      <p className="text-[10px] text-slate-500">صاحب بلیت</p>
                      <p className="min-w-0 break-words text-sm font-black text-slate-900">{person.name}</p>
                      <p className="mt-1 text-[10px] font-bold text-slate-500">اشتراک: ۵۰ افغانی</p>
                    </div>
                  </div>
                  <div className="mt-3 rounded-lg bg-slate-900 px-2 py-2 text-center text-[10px] font-bold text-amber-200">شمارهٔ بلیت محرمانه است</div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-5 rounded-2xl bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">هنوز اشتراک‌کنندهٔ تأییدشده‌ای ثبت نشده است.</p>
          )}
        </section>

        {raffle?.winner && (
          <section className="mt-5 rounded-3xl border border-amber-300 bg-gradient-to-l from-[#fff6db] to-white p-6 text-center shadow-sm">
            {clock < new Date(raffle.winner.drawEndsAt || raffle.winner.drawnAt).getTime() ? (
              <>
                <div className="mx-auto flex min-h-36 max-w-sm items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-amber-300 bg-slate-950 px-5 py-7 shadow-inner">
                  {["🎱","🟡","🔵","🔴","🟢","🟣","🎱"].map((ball, index) => <span key={index} style={{ animationDelay: `${index * 120}ms` }} className="inline-flex h-10 w-10 animate-bounce items-center justify-center rounded-full border-2 border-white/60 bg-gradient-to-br from-amber-200 to-amber-500 text-xl shadow-lg">{ball}</span>)}
                </div>
                <button type="button" onClick={() => { void enableWinnerSound(); }} className="mt-4 rounded-full border border-amber-300 bg-amber-100 px-4 py-2 text-sm font-extrabold text-amber-900 shadow-sm">{soundEnabled ? "🔊 صدای اعلام برنده فعال است" : "🔔 برای شنیدن موسیقی، صدا را فعال کن"}</button>
                <h2 className="mt-4 text-xl font-black text-slate-900">قرعه‌کشی زنده در جریان است!</h2>
                <p className="mt-2 text-sm text-slate-600">توپ‌ها در حال چرخیدن و بالا و پایین پریدن هستند؛ همهٔ کاربران آنلاین همین نمایش را می‌بینند.</p>
                <p className="mt-3 text-2xl font-black text-amber-700 tabular-nums">{Math.max(0, Math.ceil((new Date(raffle.winner.drawEndsAt || raffle.winner.drawnAt).getTime() - clock) / 1000)).toLocaleString("fa-AF")} ثانیه</p>
              </>
            ) : (
              <>
                <div className="text-3xl">🎉</div>
                <h2 className="mt-2 text-xl font-black text-slate-900">برنده این دوره اعلام شد</h2>
                <p className="mt-2 text-xs font-semibold text-emerald-700">{soundEnabled ? "🎶 موسیقی اعلام برنده پخش شد" : "برای شنیدن موسیقی، در زمان قرعه‌کشی صدا را فعال کنید."}</p>
                <div className="mx-auto mt-4 flex max-w-md flex-col items-center gap-3 rounded-2xl border border-amber-200 bg-white/80 p-5">
                  {raffle.winner.photoUrl ? <img src={raffle.winner.photoUrl} alt="عکس برنده" className="h-24 w-24 rounded-full border-4 border-amber-300 object-cover" /> : <div className="flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-300 bg-amber-50 text-4xl">👑</div>}
                  <p className="text-xl font-black text-amber-800">{raffle.winner.name}</p>
                  {raffle.winner.phone && <p className="text-sm text-slate-600" dir="ltr">{raffle.winner.phone}</p>}
                  {raffle.winner.ticketCode && <p className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-black tracking-widest text-amber-300" dir="ltr">بلیت: {raffle.winner.ticketCode}</p>}
                  <p className="text-xs text-slate-500">برنده جایزه ۵۰۰۰ افغانی</p>
                </div>
              </>
            )}
          </section>
        )}
        <p className="mx-auto mt-5 max-w-3xl text-center text-[11px] leading-6 text-slate-500">درخواست ثبت‌نام از طریق واتساپ انجام می‌شود. ارسال پیام به‌تنهایی به معنی تأیید نهایی اشتراک نیست؛ مدیریت باید ثبت‌نام را تأیید کند.</p>
      </div>
    </main>
  );
}
