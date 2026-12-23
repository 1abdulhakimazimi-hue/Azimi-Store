"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { useStore } from "@/components/Providers";
import { whatsappLink } from "@/components/ui";

type RaffleState = {
  active?: boolean;
  capacity: number;
  prize: number;
  count: number;
  scheduledAt?: string;
  joined: boolean;
  participants?: { name: string; photoUrl?: string }[];
  winner?: { name: string; ticketCode?: string; photoUrl?: string; drawnAt: string; drawEndsAt?: string } | null;
};

type MyRaffleTicket = { paid?: boolean; ticketCode?: string; firstName?: string; lastName?: string; name?: string; photoUrl?: string } | null;

export default function RafflePage() {
  const { settings } = useStore();
  const [raffle, setRaffle] = useState<RaffleState | null>(null);
  const [myTicket, setMyTicket] = useState<MyRaffleTicket>(null);
  const [loadError, setLoadError] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [countdownVoiceEnabled, setCountdownVoiceEnabled] = useState(false);
  const [joining, setJoining] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const playedDrawRef = useRef<string | null>(null);
  const spokenCountdownRef = useRef<string>("");
  const spokenDrawRef = useRef<string>("");

  const count = raffle?.count ?? 0;
  const phaseCapacity = 50;
  const percent = Math.min(100, count / phaseCapacity * 100);
  const scheduleMs = raffle?.scheduledAt ? new Date(raffle.scheduledAt).getTime() : 0;
  const scheduleRemaining = scheduleMs > clock ? Math.ceil((scheduleMs - clock) / 1000) : 0;
  const countdownDays = Math.floor(scheduleRemaining / 86400);
  const countdownHours = Math.floor((scheduleRemaining % 86400) / 3600);
  const countdownMinutes = Math.floor((scheduleRemaining % 3600) / 60);
  const countdownSeconds = scheduleRemaining % 60;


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
    const endMs = new Date(endAt).getTime();
    const remaining = Math.ceil((endMs - clock) / 1000);
    if (remaining > 0 && remaining <= 10) {
      const key = endAt + ":" + remaining;
      if (spokenDrawRef.current !== key && "speechSynthesis" in window) {
        spokenDrawRef.current = key;
        const voice = new SpeechSynthesisUtterance(String(remaining));
        voice.lang = "fa-IR"; voice.rate = 0.82; voice.pitch = 1.15; voice.volume = 1;
        const faVoice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith("fa"));
        if (faVoice) voice.voice = faVoice;
        window.speechSynthesis.speak(voice);
      }
      return;
    }
    if (remaining > 0 || !winner.ticketCode || playedDrawRef.current === endAt) return;
    playedDrawRef.current = endAt;
    const audio = audioRef.current;
    if (audio) {
      void audio.resume();
      const melody = [659.25,783.99,987.77,1318.51,1174.66,987.77,783.99,1046.5,1318.51,1567.98,1318.51,1046.5,783.99,987.77,1318.51,1760];
      melody.forEach((frequency, index) => {
        const startAt = audio.currentTime + index * 0.24;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = index % 4 === 0 ? "sine" : "triangle";
        oscillator.frequency.setValueAtTime(frequency, startAt);
        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.exponentialRampToValueAtTime(0.13, startAt + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.32);
        oscillator.connect(gain); gain.connect(audio.destination);
        oscillator.start(startAt); oscillator.stop(startAt + 0.34);
      });
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const announcement = new SpeechSynthesisUtterance("برندهٔ قرعه‌کشی " + winner.name + " است. شمارهٔ بلیت برنده: " + (winner.ticketCode || "ثبت نشده") + ". تبریک می‌گوییم!");
      announcement.lang = "fa-IR"; announcement.rate = 0.86; announcement.pitch = 1.12; announcement.volume = 1;
      const faVoice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith("fa"));
      if (faVoice) announcement.voice = faVoice;
      window.setTimeout(() => window.speechSynthesis.speak(announcement), 4300);
    }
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
    const persianVoice = window.speechSynthesis.getVoices().find((voice) => voice.lang.toLowerCase().startsWith("fa"));
    if (persianVoice) utterance.voice = persianVoice;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [clock, countdownVoiceEnabled, raffle?.scheduledAt, raffle?.winner, scheduleRemaining]);

  const joinAndOpenWhatsApp = async () => {
    if (joining) return;
    setJoining(true);
    const result = await api<{ joined?: boolean }>("/raffle/join", { method: "POST" });
    setJoining(false);
    if (!result.ok && result.error === "LOGIN_REQUIRED") {
      window.location.href = "/login?next=%2Fraffle";
      return;
    }
    if (!result.ok && result.error !== "ALREADY_JOINED") {
      window.alert(result.error === "RAFFLE_CLOSED" ? "ثبت‌نام این دوره بسته شده است." : result.error === "RAFFLE_DISABLED" ? "ثبت‌نام قرعه‌کشی فعلاً توسط مدیریت غیرفعال شده است." : "ثبت درخواست ناموفق بود؛ اتصال اینترنت را بررسی کن و دوباره تلاش کن.");
      return;
    }
    const message = "سلام، برای اشتراک در قرعه‌کشی جایزه بزرگ AZIMI STORE درخواست ثبت‌نام دارم. لطفاً پرداخت و مشخصات حسابم را بررسی کنید.";
    window.location.href = whatsappLink(settings.whatsapp || "09908561971", message);
  };

  const people = (raffle?.participants ?? []).slice(0, 50);
  const displayCount = Math.min(count, 50);
  const drawRunning = !!raffle?.winner && clock < new Date(raffle.winner.drawEndsAt || raffle.winner.drawnAt).getTime();

  return (
    <main dir="rtl" className="relative isolate min-h-screen overflow-hidden bg-[#06132d] px-3 pb-12 pt-4 text-white sm:px-6 sm:pt-6">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_-10%,rgba(59,130,246,.38),transparent_48%),radial-gradient(ellipse_at_0%_55%,rgba(14,165,233,.15),transparent_35%),linear-gradient(180deg,#071a3b_0%,#06132d_48%,#030b1d_100%)]" />
      <div className="pointer-events-none absolute inset-0 -z-10 opacity-[.12]" style={{backgroundImage:"linear-gradient(rgba(255,255,255,.15) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.15) 1px,transparent 1px)",backgroundSize:"42px 42px"}} />
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[.06] px-3 py-3 shadow-xl backdrop-blur-xl sm:px-5">
          <Link href="/" className="flex items-center gap-2"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-300/50 bg-gradient-to-br from-blue-500 to-blue-950 text-xl shadow-lg">👑</span><span><b className="block text-sm font-black tracking-wide text-white">AZIMI STORE</b><small className="text-[9px] font-bold text-blue-200/70">قرعه‌کشی رسمی فروشگاه</small></span></Link>
          <div className="flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-3 py-2 text-[10px] font-black text-emerald-200"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300"/> قرعه‌کشی آنلاین</div>
        </header>

        <section className="relative overflow-hidden rounded-[28px] border border-amber-300/35 bg-gradient-to-b from-[#102b59]/95 via-[#0a1d40]/95 to-[#07142e] p-4 shadow-[0_28px_90px_rgba(0,0,0,.4)] sm:rounded-[36px] sm:p-7">
          <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-blue-400/15 blur-3xl"/>
          <div className="pointer-events-none absolute -left-20 bottom-0 h-64 w-64 rounded-full bg-amber-300/10 blur-3xl"/>
          <div className="relative grid grid-cols-2 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-blue-200/20 bg-[#06152e]/70 p-3 shadow-inner sm:p-4"><div className="flex items-center gap-2 text-[11px] font-bold text-blue-100/80"><span className="text-lg">👥</span> اشتراک‌کنندگان</div><div className="mt-1 text-2xl font-black tabular-nums text-amber-300 sm:text-3xl">{displayCount.toLocaleString("fa-AF")} <span className="text-[10px] text-white/55">نفر</span></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-l from-amber-300 to-blue-400" style={{width:percent+"%"}}/></div><div className="mt-1 text-[9px] text-white/45">ظرفیت نمایشی این مرحله: ۵۰ نفر</div></div>
            <div className="rounded-2xl border border-amber-200/25 bg-[#06152e]/70 p-3 shadow-inner sm:p-4"><div className="flex items-center gap-2 text-[11px] font-bold text-blue-100/80"><span className="text-lg">🎁</span> جایزهٔ بزرگ</div><div className="mt-1 text-2xl font-black text-amber-300 sm:text-3xl">۵٬۰۰۰</div><div className="mt-1 text-[10px] font-bold text-white/65">افغانی برای برندهٔ خوش‌شانس</div><div className="mt-2 text-[9px] text-amber-200/70">یک برنده · یک جایزهٔ ویژه</div></div>
          </div>

          <div className="relative mx-auto mt-7 max-w-2xl text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-200/50 bg-gradient-to-br from-amber-200 via-yellow-500 to-amber-800 text-4xl shadow-[0_0_35px_rgba(251,191,36,.25)]">👑</div>
            <p className="mt-4 text-[10px] font-black tracking-[.28em] text-blue-200">AZIMI STORE · GRAND EVENT</p>
            <h1 className="mt-1 text-4xl font-black leading-tight text-transparent sm:text-6xl" style={{backgroundImage:"linear-gradient(180deg,#fff8d8 0%,#facc15 48%,#d97706 100%)",backgroundClip:"text",WebkitBackgroundClip:"text"}}>جایزهٔ بزرگ</h1>
            <div className="mx-auto mt-3 inline-flex rounded-full border border-amber-200/40 bg-amber-300/10 px-5 py-2 text-xs font-black text-amber-100 shadow-lg sm:text-sm">قرعه‌کشی آنلاین و هیجان‌انگیز</div>
            <p className="mx-auto mt-4 max-w-lg text-xs leading-7 text-blue-100/65 sm:text-sm">هر اشتراک تأییدشده با عکس پروفایل صاحب حساب در محفظهٔ قرعه‌کشی نمایش داده می‌شود. انتخاب برنده به‌صورت تصادفی انجام می‌شود.</p>
          </div>

          <section aria-label="قطار عکس اشتراک‌کنندگان" className="relative mt-6 overflow-hidden rounded-2xl border border-amber-200/25 bg-[#06152e]/75 p-3 shadow-xl">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-black text-amber-200 sm:text-sm">🚆 قطار اشتراک‌کنندگان</h2>
              <span className="rounded-full bg-blue-400/10 px-2 py-1 text-[9px] font-bold text-blue-100/70">{people.length.toLocaleString("fa-AF")} عکس</span>
            </div>
            {people.length ? <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain pb-2 [scrollbar-width:thin] [scrollbar-color:#d6a83b_transparent]">{people.map((person,index)=><div key={person.name+"-"+index} title={person.name} className="flex shrink-0 flex-col items-center gap-1">
              <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-amber-300/80 bg-gradient-to-br from-blue-500/30 to-[#07142e] p-1 shadow-[0_0_14px_rgba(250,204,21,.14)] sm:h-16 sm:w-16">
                {person.photoUrl ? <img src={person.photoUrl} alt={person.name+"، عکس پروفایل"} loading="lazy" className="h-full w-full rounded-xl object-cover"/> : <span className="flex h-full w-full items-center justify-center rounded-xl bg-blue-950 text-xl">👤</span>}
              </div>
              <span className="max-w-16 truncate text-[9px] font-bold text-blue-100/75">{person.name}</span>
            </div>)}</div> : <p className="py-4 text-center text-[10px] text-white/45">با ثبت اشتراک‌های تأییدشده، عکس‌ها در این قطار ظاهر می‌شوند.</p>}
          </section>

          <div className="relative mt-7 grid items-start gap-5 lg:grid-cols-[.82fr_1.35fr_.82fr]">
            <aside className="order-2 rounded-2xl border border-blue-200/15 bg-[#06152e]/75 p-4 shadow-xl backdrop-blur lg:order-1">
              <h2 className="mb-3 flex items-center justify-between border-b border-white/10 pb-3 text-sm font-black text-amber-200"><span>🏆 اشتراک‌کنندگان</span><span className="rounded-full bg-blue-400/10 px-2 py-1 text-[9px] text-blue-200">{people.length.toLocaleString("fa-AF")} نفر</span></h2>
              {people.length ? <div className="space-y-2">{people.slice(0,8).map((person,index)=><div key={index} className="flex items-center gap-2 rounded-xl border border-white/[.06] bg-white/[.04] px-2 py-2">{person.photoUrl?<img src={person.photoUrl} alt={person.name} className="h-9 w-9 rounded-full border-2 border-amber-300/80 object-cover"/>:<span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-amber-300/70 bg-blue-950">👤</span>}<span className="min-w-0 flex-1 truncate text-[11px] font-bold">{person.name}</span><span className="text-[9px] text-emerald-300">تأیید ✓</span></div>)}</div>:<p className="py-7 text-center text-xs text-white/45">هنوز اشتراک‌کننده‌ای ثبت نشده است</p>}
              {people.length>8&&<p className="mt-3 text-center text-[10px] font-bold text-blue-200">و {(people.length-8).toLocaleString("fa-AF")} نفر دیگر</p>}
            </aside>

            <div className="order-1 min-w-0 lg:order-2">
              <div className="relative mx-auto flex aspect-square w-full max-w-[430px] items-center justify-center rounded-full border-[8px] border-amber-300 bg-[radial-gradient(circle_at_34%_22%,rgba(255,255,255,.28),transparent_14%),radial-gradient(circle_at_50%_50%,#173c72_0%,#0b2148_48%,#030b1d_75%)] shadow-[0_0_0_5px_rgba(255,255,255,.08),0_0_55px_rgba(250,204,21,.24),inset_0_0_55px_rgba(96,165,250,.18)] sm:border-[10px]">
                <div className="pointer-events-none absolute inset-3 rounded-full border border-blue-100/35"/>
                <div className="pointer-events-none absolute inset-7 rounded-full border border-dashed border-amber-200/20"/>
                <div className="pointer-events-none absolute left-[15%] top-[12%] h-28 w-10 rotate-12 rounded-full bg-white/15 blur-md"/>
                {people.map((person,index)=>{const angle=index*137.5*Math.PI/180;const radius=17+(index%4)*6;const left=50+Math.cos(angle)*radius;const top=50+Math.sin(angle)*radius;return <span key={index} title={person.name} aria-label={"اشتراک‌کننده: "+person.name} className={"absolute z-10 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-[3px] border-amber-200 bg-gradient-to-br p-[2px] shadow-[0_0_0_2px_rgba(255,255,255,.75),0_4px_14px_rgba(0,0,0,.55)] sm:h-12 sm:w-12 "+(drawRunning?"raffle-ball-tumble":"animate-pulse")} style={{left:left+"%",top:top+"%",transform:"translate(-50%,-50%)",animationDelay:String((index%11)*-130)+"ms",animationDuration:String(1.1+(index%6)*.17)+"s"}}>{person.photoUrl?<img src={person.photoUrl} alt={person.name} className="h-full w-full rounded-full object-cover"/>:<span className="flex h-full w-full items-center justify-center rounded-full bg-[#10264c] text-lg text-amber-100">👤</span>}<span className="pointer-events-none absolute inset-0 rounded-full border border-white/70 shadow-[inset_0_0_8px_rgba(255,255,255,.55)]"/></span>})}
                {people.length===0&&<span className="text-center text-xs font-bold text-white/65">منتظر اولین اشتراک...</span>}
                <div className="pointer-events-none absolute inset-[35%] flex items-center justify-center rounded-full border-4 border-amber-100 bg-[radial-gradient(circle_at_35%_25%,#fff8d2,#facc15_58%,#a65a08)] text-5xl font-black text-[#332000] shadow-[0_0_32px_rgba(250,204,21,.5)]">۱</div>
                <div className="pointer-events-none absolute bottom-5 left-1/2 h-3 w-36 -translate-x-1/2 rounded-full bg-white/20 blur-md"/>
              </div>
              <div className="mx-auto h-8 w-32 rounded-b-2xl border-x-4 border-b-4 border-amber-300/80 bg-gradient-to-b from-amber-400/60 to-blue-950 shadow-xl"/>
              <div className="mx-auto mt-3 flex max-w-sm items-center justify-center gap-2 rounded-full border border-amber-200/25 bg-[#06152e]/75 px-4 py-2 text-center text-[10px] font-black text-amber-100"><span>🎱</span> هر حلقه، عکس یک اشتراک تأییدشده</div>
            </div>

            <aside className="order-3 rounded-2xl border border-amber-200/20 bg-[#06152e]/75 p-4 shadow-xl backdrop-blur">
              <h2 className="mb-3 border-b border-white/10 pb-3 text-sm font-black text-amber-200">⭐ آخرین برنده</h2>
              {raffle?.winner&&!drawRunning?<div className="text-center">{raffle.winner.photoUrl?<img src={raffle.winner.photoUrl} alt={raffle.winner.name} className="mx-auto h-24 w-24 rounded-full border-4 border-amber-300 object-cover shadow-[0_0_28px_rgba(250,204,21,.2)]"/>:<div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-300 bg-blue-950 text-4xl">👑</div>}<p className="mt-3 font-black">{raffle.winner.name}</p><p className="mt-1 text-sm font-black text-amber-300">۵٬۰۰۰ افغانی</p><p className="mt-2 text-[10px] text-white/45">برندهٔ دورهٔ جاری</p></div>:<div className="py-8 text-center"><div className="text-5xl">🌟</div><p className="mt-3 text-xs font-bold text-white/60">{drawRunning?"توپ‌ها در حال چرخش هستند...":"هنوز برنده‌ای تعیین نشده است"}</p></div>}
            </aside>
          </div>

          <div className="relative mx-auto mt-7 max-w-xl rounded-2xl bg-gradient-to-r from-amber-200 via-yellow-500 to-amber-700 p-[1.5px] shadow-[0_0_30px_rgba(250,204,21,.15)]">
            <button type="button" onClick={()=>void joinAndOpenWhatsApp()} disabled={joining||!!raffle?.winner||raffle?.active===false} className="flex w-full items-center justify-center gap-3 rounded-[14px] bg-gradient-to-b from-[#163c75] to-[#071a39] px-4 py-4 text-lg font-black text-amber-200 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xl"><span className="text-2xl">🟢</span>{joining?"در حال ثبت درخواست...":raffle?.winner?"ثبت‌نام این دوره بسته شد":raffle?.active===false?"ثبت‌نام موقتاً غیرفعال است":"ثبت‌نام در قرعه‌کشی از طریق واتساپ"}</button>
          </div>
          <p className="relative mt-3 text-center text-[10px] text-blue-100/55">هزینهٔ اشتراک: ۵۰ افغانی · تأیید نهایی توسط مدیریت</p>
        </section>

        {raffle?.scheduledAt&&!raffle.winner&&<section className="mt-5 rounded-3xl border border-blue-200/15 bg-[#0b2045]/90 p-5 text-center shadow-xl"><h2 className="font-black text-amber-200">⏳ زمان قرعه‌کشی بزرگ</h2><p className="mt-2 text-xs text-blue-100/60">{new Date(raffle.scheduledAt).toLocaleString("fa-AF",{dateStyle:"full",timeStyle:"short"})}</p><button type="button" onClick={()=>{if("speechSynthesis"in window){window.speechSynthesis.cancel();setCountdownVoiceEnabled(true);const test=new SpeechSynthesisUtterance("صدای شمارش معکوس فعال شد");test.lang="fa-IR";window.speechSynthesis.speak(test)}}} className="mt-3 rounded-full border border-amber-300/35 bg-amber-300/10 px-4 py-2 text-xs font-bold text-amber-100">{countdownVoiceEnabled?"🔊 صدا فعال است":"🔔 فعال‌کردن صدای شمارش معکوس"}</button>{scheduleRemaining>0?<div className="mt-4 grid grid-cols-4 gap-2">{[[countdownDays,"روز"],[countdownHours,"ساعت"],[countdownMinutes,"دقیقه"],[countdownSeconds,"ثانیه"]].map(([value,label])=><div key={String(label)} className="rounded-xl border border-white/10 bg-white/[.05] p-3"><div className="text-xl font-black text-amber-300">{Number(value).toLocaleString("fa-AF",{minimumIntegerDigits:2})}</div><div className="text-[10px] text-blue-100/55">{label}</div></div>)}</div>:<p className="mt-4 text-sm font-bold text-emerald-300">زمان تعیین‌شده فرا رسیده است!</p>}</section>}

        {myTicket?.paid&&myTicket.ticketCode&&<section className="relative mt-6 overflow-hidden rounded-[28px] border border-amber-300/60 bg-gradient-to-br from-[#fff7d6] via-white to-[#f7df9a] p-3 text-slate-900 shadow-2xl sm:p-5"><div className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-amber-300/60 bg-gradient-to-br from-[#0b2854] to-[#06132d] text-white shadow-xl"><div className="flex items-center justify-between border-b border-dashed border-amber-300/35 px-5 py-4"><div><div className="text-[9px] font-black tracking-[.22em] text-amber-200">AZIMI STORE · OFFICIAL</div><h2 className="mt-1 text-lg font-black">بلیت رسمی قرعه‌کشی</h2></div><div className="rounded-xl border border-amber-300/35 bg-amber-300/10 px-3 py-2 text-center"><div className="text-xl">🎟️</div><div className="text-[9px] font-bold text-amber-100">تأییدشده</div></div></div><div className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center"><div className="flex items-center gap-3">{myTicket.photoUrl?<img src={myTicket.photoUrl} alt="عکس صاحب بلیت" className="h-16 w-16 rounded-2xl border-2 border-amber-300 object-cover"/>:<span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/40 bg-white/10 text-3xl">👤</span>}<div className="min-w-0"><p className="text-lg font-black">{myTicket.firstName||myTicket.name||"مشتری"} {myTicket.lastName||""}</p><p className="mt-1 text-xs text-emerald-300">اشتراک پرداخت و تأیید شده</p><p className="mt-1 text-[10px] text-white/50">این بلیت مخصوص صاحب حساب است</p></div></div><div className="rounded-2xl border border-amber-300/40 bg-black/20 px-5 py-4 text-center"><p className="text-[10px] font-bold text-amber-100/70">شمارهٔ اختصاصی بلیت</p><p className="mt-2 text-3xl font-black tracking-[.2em] text-yellow-300" dir="ltr">{myTicket.ticketCode}</p></div></div><div className="flex flex-wrap justify-between gap-2 border-t border-dashed border-amber-300/35 bg-white/5 px-5 py-3 text-[10px] text-white/60"><span>مبلغ اشتراک: ۵۰ افغانی</span><span>شماره بلیت را محرمانه نگه‌دارید</span><b className="text-amber-200">AZIMI · 2026</b></div></div></section>}

        {drawRunning&&raffle?.winner&&<section className="mt-5 rounded-3xl border border-amber-300/40 bg-[#0b2045] p-5 text-center shadow-xl"><button type="button" onClick={()=>{void enableWinnerSound()}} className="rounded-full border border-amber-300/35 bg-amber-300/10 px-4 py-2 text-xs font-black text-amber-100">{soundEnabled?"🔊 صدای اعلام برنده فعال است":"🔔 فعال‌کردن آهنگ و اعلام برنده"}</button><h2 className="mt-4 text-xl font-black text-amber-200">🎱 توپ‌ها در حال چرخش هستند!</h2><p className="mt-2 text-sm text-blue-100/60">۶۰ ثانیه تا اعلام نتیجهٔ نهایی</p><p className="mt-3 text-3xl font-black tabular-nums text-amber-300">{Math.max(0,Math.ceil((new Date(raffle.winner.drawEndsAt||raffle.winner.drawnAt).getTime()-clock)/1000)).toLocaleString("fa-AF")} ثانیه</p></section>}

        {raffle?.winner&&!drawRunning&&<section className="mt-5 rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-[#fff7d6] via-white to-[#f4dfa0] p-5 text-center text-slate-900 shadow-2xl"><div className="text-4xl">🏆</div><h2 className="mt-2 text-2xl font-black">برندهٔ خوش‌شانس</h2>{raffle.winner.photoUrl&&<img src={raffle.winner.photoUrl} alt={raffle.winner.name} className="mx-auto mt-4 h-28 w-28 rounded-full border-4 border-amber-400 object-cover"/>}<p className="mt-3 text-2xl font-black text-blue-950">{raffle.winner.name}</p><p className="mt-2 text-sm font-bold text-emerald-700">جایزه: ۵٬۰۰۰ افغانی</p>{raffle.winner.ticketCode&&<p className="mx-auto mt-3 inline-block rounded-xl bg-slate-950 px-5 py-3 font-black tracking-widest text-yellow-300" dir="ltr">شمارهٔ بلیت برنده: {raffle.winner.ticketCode}</p>}</section>}

        <section className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">{[["👑","اشتراک‌کنندگان","#participants"],["📜","قوانین قرعه‌کشی","#rules"],["🎁","جایزه‌ها","#prize"],["🏠","صفحهٔ اصلی","/"]].map(([icon,label,href])=><a key={label} href={href} className="rounded-2xl border border-blue-200/15 bg-[#0b2045]/80 px-3 py-4 text-center text-xs font-black text-white shadow-lg transition hover:border-amber-300/50"><span className="block text-2xl">{icon}</span><span className="mt-2 block">{label}</span></a>)}</section>

        <section id="participants" className="mt-5 rounded-3xl border border-blue-200/15 bg-[#0b2045]/85 p-4 shadow-xl sm:p-5"><h2 className="text-lg font-black text-amber-200">👥 اشتراک‌کنندگان تأییدشده</h2><p className="mt-1 text-xs text-blue-100/55">عکس پروفایل و نام اشتراک‌کنندگان نمایش داده می‌شود؛ شمارهٔ بلیت محرمانه می‌ماند.</p>{people.length?<div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">{people.map((person,index)=><div key={index} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] p-2">{person.photoUrl?<img src={person.photoUrl} alt={person.name} className="h-10 w-10 rounded-full border-2 border-amber-300/70 object-cover"/>:<span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-300/70 bg-blue-950">👤</span>}<span className="truncate text-[11px] font-bold">{person.name}</span></div>)}</div>:<p className="mt-4 text-center text-xs text-white/50">هنوز اشتراک‌کننده‌ای ثبت نشده است.</p>}</section>
        <section id="rules" className="mt-4 rounded-3xl border border-blue-200/15 bg-[#0b2045]/85 p-5"><h2 className="font-black text-amber-200">📜 قوانین اشتراک</h2><div className="mt-3 grid gap-2 text-xs leading-7 text-blue-100/70 sm:grid-cols-2"><p>۱. هر حساب فقط یک اشتراک دارد.</p><p>۲. هزینهٔ اشتراک ۵۰ افغانی است.</p><p>۳. ثبت‌نام پس از بررسی و تأیید مدیریت نهایی می‌شود.</p><p>۴. فقط اشتراک‌های تأییدشده در قرعه‌کشی حضور دارند.</p></div></section>
        <p id="prize" className="mx-auto mt-5 max-w-3xl text-center text-[10px] leading-6 text-blue-100/40">ارسال درخواست در واتساپ به‌تنهایی به معنی تأیید نهایی اشتراک نیست. پس از بررسی مدیریت، بلیت شخصی برای صاحب حساب نمایش داده می‌شود.</p>
      </div>
    </main>
  );
}
