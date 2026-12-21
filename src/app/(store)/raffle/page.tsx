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
    <main dir="rtl" className="relative isolate min-h-screen overflow-hidden bg-[#08051d] px-3 pb-10 pt-5 text-white sm:px-6">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_0%,rgba(124,58,237,.45),transparent_42%),radial-gradient(ellipse_at_0%_55%,rgba(14,165,233,.2),transparent_34%),radial-gradient(ellipse_at_100%_65%,rgba(217,70,239,.2),transparent_34%),linear-gradient(180deg,#09051e,#13072b_58%,#07051a)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 opacity-50" style={{ backgroundImage: "radial-gradient(circle,#fff 1px,transparent 1.5px)", backgroundSize: "44px 44px" }} />
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <Link href="/" className="rounded-full border border-fuchsia-200/20 bg-black/30 px-4 py-2 text-xs font-black text-white shadow-lg backdrop-blur">AZIMI STORE</Link>
          <div className="flex items-center gap-2 rounded-full border border-emerald-300/30 bg-emerald-400/10 px-3 py-2 text-[11px] font-black text-emerald-200"><span className="h-2 w-2 animate-pulse rounded-full bg-emerald-300" /> قرعه‌کشی آنلاین</div>
        </header>

        <section className="relative overflow-hidden rounded-[30px] border border-amber-300/40 bg-gradient-to-b from-[#24104c]/95 via-[#100a2e]/95 to-[#08051d] px-4 pb-6 pt-5 shadow-[0_25px_90px_rgba(116,40,220,.25)] sm:px-7">
          <div className="pointer-events-none absolute -left-20 top-10 h-52 w-52 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -right-20 top-24 h-52 w-52 rounded-full bg-cyan-400/20 blur-3xl" />
          <div className="relative grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-fuchsia-200/30 bg-black/35 p-3 shadow-[inset_0_0_22px_rgba(168,85,247,.12)]">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-200"><span className="text-xl">👥</span> اشتراک‌کنندگان</div>
              <div className="mt-1 text-2xl font-black text-yellow-300">{displayCount.toLocaleString("fa-AF")} <span className="text-xs text-white/60">نفر</span></div>
              <div className="mt-1 text-[10px] text-white/55">نمایش عمومی تا ۵۰ نفر</div>
            </div>
            <div className="rounded-2xl border border-amber-200/35 bg-black/35 p-3 shadow-[inset_0_0_22px_rgba(251,191,36,.12)]">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-200"><span className="text-xl">🎁</span> جایزهٔ کل</div>
              <div className="mt-1 text-2xl font-black text-yellow-300">۵٬۰۰۰</div>
              <div className="mt-1 text-[10px] text-white/65">افغانی برای برنده</div>
            </div>
          </div>

          <div className="relative mx-auto mt-5 max-w-3xl text-center">
            <div className="text-5xl drop-shadow-[0_0_22px_rgba(255,205,70,.8)]">👑</div>
            <h1 className="mt-1 text-4xl font-black leading-tight text-transparent sm:text-6xl" style={{ backgroundImage: "linear-gradient(180deg,#fff8c7 0%,#ffdc4a 42%,#e87912 100%)", backgroundClip: "text", WebkitBackgroundClip: "text" }}>جایزه بزرگ</h1>
            <div className="mx-auto mt-3 inline-flex -rotate-1 items-center rounded-full border-2 border-fuchsia-300/80 bg-gradient-to-r from-[#5b16a4] via-[#a21caf] to-[#4c1d95] px-7 py-2 text-sm font-black text-white shadow-[0_0_28px_rgba(217,70,239,.5)] sm:text-lg">قرعه‌کشی آنلاین و رایگان</div>
            <p className="mx-auto mt-4 max-w-xl text-xs leading-7 text-slate-300 sm:text-sm">هر اشتراک تأییدشده یک توپ با نام صاحب آن دارد. توپ‌ها در محفظهٔ شیشه‌ای می‌چرخند و برنده به‌صورت زنده اعلام می‌شود.</p>
          </div>

          <div className="relative mt-6 grid items-center gap-5 lg:grid-cols-[.8fr_1.4fr_.8fr]">
            <aside className="order-2 rounded-2xl border border-amber-300/50 bg-gradient-to-b from-[#160b34] to-[#09061b] p-3 shadow-[0_0_25px_rgba(234,179,8,.12)] lg:order-1">
              <h2 className="mb-3 flex items-center gap-2 border-b border-amber-300/40 pb-3 text-sm font-black text-yellow-200">🏆 فهرست اشتراک‌کنندگان</h2>
              {people.length ? <div className="space-y-2">{people.slice(0, 8).map((person, index) => <div key={index} className="flex items-center gap-2 rounded-xl bg-white/[.06] px-2 py-2"><span className="w-5 text-center text-xs font-black text-amber-300">{(index + 1).toLocaleString("fa-AF")}</span>{person.photoUrl ? <img src={person.photoUrl} alt={person.name} className="h-8 w-8 rounded-full border border-amber-300 object-cover" /> : <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-900 text-sm">👤</span>}<span className="min-w-0 flex-1 truncate text-xs font-bold">{person.name}</span><span className="text-[9px] text-emerald-300">تأیید</span></div>)}</div> : <p className="py-5 text-center text-xs text-white/50">هنوز کسی ثبت‌نام نکرده است</p>}
              {people.length > 8 && <p className="mt-3 text-center text-[10px] font-bold text-yellow-200">و {(people.length - 8).toLocaleString("fa-AF")} نفر دیگر</p>}
            </aside>

            <div className="order-1 min-w-0 lg:order-2">
              <div className="relative mx-auto flex aspect-square w-full max-w-[430px] items-center justify-center rounded-full border-[9px] border-[#f8d36b] bg-[radial-gradient(circle_at_35%_20%,rgba(255,255,255,.55),transparent_9%),radial-gradient(circle_at_50%_45%,rgba(96,165,250,.28),rgba(22,12,65,.4)_55%,rgba(3,3,20,.96)_72%)] shadow-[0_0_0_5px_rgba(255,255,255,.16),0_0_45px_rgba(250,204,21,.55),inset_0_0_50px_rgba(255,255,255,.22)]">
                <div className="pointer-events-none absolute inset-3 rounded-full border border-white/40" />
                <div className="pointer-events-none absolute left-[17%] top-[10%] h-24 w-10 rotate-12 rounded-full bg-white/25 blur-md" />
                {people.map((person, index) => {
                  const angle = index * 137.5 * Math.PI / 180;
                  const radius = 17 + (index % 4) * 6;
                  const left = 50 + Math.cos(angle) * radius;
                  const top = 50 + Math.sin(angle) * radius;
                  const colors = ["from-yellow-100 to-amber-500","from-sky-100 to-blue-600","from-pink-100 to-rose-500","from-emerald-100 to-green-600","from-violet-100 to-purple-600","from-orange-100 to-orange-500"];
                  return <span key={index} title={person.name} aria-label={"اشتراک‌کننده: " + person.name} className={"absolute z-10 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-[3px] border-amber-200 bg-gradient-to-br p-[2px] shadow-[0_0_0_2px_rgba(255,255,255,.8),0_4px_14px_rgba(0,0,0,.55)] sm:h-12 sm:w-12 " + colors[index % colors.length] + (drawRunning ? " raffle-ball-tumble" : " animate-pulse")} style={{ left: left + "%", top: top + "%", transform: "translate(-50%,-50%)", animationDelay: String((index % 11) * -130) + "ms", animationDuration: String(1.1 + (index % 6) * .17) + "s" }}>{person.photoUrl ? <img src={person.photoUrl} alt={person.name} className="h-full w-full rounded-full object-cover" /> : <span className="flex h-full w-full items-center justify-center rounded-full bg-[#211044] text-lg text-amber-100">👤</span>}<span className="pointer-events-none absolute inset-0 rounded-full border border-white/70 shadow-[inset_0_0_8px_rgba(255,255,255,.55)]" /></span>;
                })}
                {people.length === 0 && <span className="text-center text-xs font-bold text-white/70">منتظر اولین اشتراک...</span>}
                <div className="pointer-events-none absolute inset-[34%] flex items-center justify-center rounded-full border-4 border-yellow-200 bg-[radial-gradient(circle_at_35%_25%,#fff5b4,#f8b923_55%,#a34c08)] text-5xl font-black text-[#311400] shadow-[0_0_28px_rgba(255,206,66,.85)]">۱</div>
                <div className="pointer-events-none absolute bottom-4 left-1/2 h-3 w-36 -translate-x-1/2 rounded-full bg-white/20 blur-md" />
              </div>
              <div className="mx-auto mt-[-2px] h-9 w-36 rounded-b-2xl border-x-4 border-b-4 border-yellow-300/80 bg-gradient-to-b from-yellow-400/60 to-amber-900 shadow-xl" />
              <div className="mx-auto mt-3 flex max-w-sm justify-center rounded-full border border-amber-300/40 bg-black/35 px-4 py-2 text-center text-[11px] font-black text-amber-200">🎱 هر توپ، یک اشتراک تأییدشده</div>
            </div>

            <aside className="order-3 rounded-2xl border border-amber-300/50 bg-gradient-to-b from-[#160b34] to-[#09061b] p-3 shadow-[0_0_25px_rgba(234,179,8,.12)]">
              <h2 className="mb-3 flex items-center gap-2 border-b border-amber-300/40 pb-3 text-sm font-black text-yellow-200">⭐ آخرین برنده</h2>
              {raffle?.winner && !drawRunning ? <div className="text-center">{raffle.winner.photoUrl ? <img src={raffle.winner.photoUrl} alt={raffle.winner.name} className="mx-auto h-24 w-24 rounded-full border-4 border-amber-300 object-cover shadow-[0_0_25px_rgba(250,204,21,.35)]" /> : <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full border-4 border-amber-300 bg-violet-950 text-4xl">👑</div>}<p className="mt-3 font-black text-white">{raffle.winner.name}</p><p className="mt-1 text-sm font-black text-yellow-300">۵٬۰۰۰ افغانی</p><p className="mt-2 text-[10px] text-white/55">شمارهٔ برنده در پایین نمایش داده می‌شود</p></div> : <div className="py-7 text-center"><div className="text-5xl">🌟</div><p className="mt-3 text-xs font-bold text-white/70">{drawRunning ? "توپ‌ها در حال برخورد هستند..." : "هنوز برنده‌ای تعیین نشده"}</p></div>}
            </aside>
          </div>

          <div className="relative mx-auto mt-6 max-w-xl rounded-2xl border border-amber-300/60 bg-gradient-to-r from-[#6417a8] via-[#a21caf] to-[#4c1d95] p-1 shadow-[0_0_35px_rgba(192,38,211,.4)]">
            <button type="button" onClick={() => void joinAndOpenWhatsApp()} disabled={joining || !!raffle?.winner || raffle?.active === false} className="flex w-full items-center justify-center gap-3 rounded-xl bg-gradient-to-b from-[#28104d] to-[#130727] px-4 py-4 text-xl font-black text-yellow-300 disabled:cursor-not-allowed disabled:opacity-60 sm:text-2xl"><span className="text-3xl">▶</span> {joining ? "در حال ثبت درخواست..." : raffle?.winner ? "ثبت‌نام این دوره بسته شد" : raffle?.active === false ? "ثبت‌نام موقتاً غیرفعال است" : "ثبت‌نام در قرعه‌کشی"}</button>
          </div>
          <p className="relative mt-3 text-center text-[10px] text-white/55">هزینهٔ اشتراک: ۵۰ افغانی · تأیید نهایی توسط مدیریت</p>
        </section>

        {raffle?.scheduledAt && !raffle.winner && <section className="mt-5 rounded-3xl border border-fuchsia-300/30 bg-[#130a2e] p-5 text-center shadow-[0_0_30px_rgba(168,85,247,.12)]"><h2 className="font-black text-amber-200">⏳ زمان قرعه‌کشی بزرگ</h2><p className="mt-2 text-xs text-white/60">{new Date(raffle.scheduledAt).toLocaleString("fa-AF",{dateStyle:"full",timeStyle:"short"})}</p><button type="button" onClick={() => { if ("speechSynthesis" in window) { window.speechSynthesis.cancel(); setCountdownVoiceEnabled(true); const test = new SpeechSynthesisUtterance("صدای شمارش معکوس فعال شد"); test.lang = "fa-IR"; window.speechSynthesis.speak(test); } }} className="mt-3 rounded-full border border-amber-300/40 bg-amber-300/10 px-4 py-2 text-xs font-bold text-amber-100">{countdownVoiceEnabled ? "🔊 صدا فعال است" : "🔔 فعال‌کردن صدای شمارش معکوس"}</button>{scheduleRemaining > 0 ? <div className="mt-4 grid grid-cols-4 gap-2">{[[countdownDays,"روز"],[countdownHours,"ساعت"],[countdownMinutes,"دقیقه"],[countdownSeconds,"ثانیه"]].map(([value,label]) => <div key={String(label)} className="rounded-xl border border-white/10 bg-white/5 p-3"><div className="text-xl font-black text-yellow-300">{Number(value).toLocaleString("fa-AF",{minimumIntegerDigits:2})}</div><div className="text-[10px] text-white/60">{label}</div></div>)}</div> : <p className="mt-4 text-sm font-bold text-emerald-300">زمان تعیین‌شده فرا رسیده است!</p>}</section>}

        {myTicket?.paid && myTicket.ticketCode && <section className="relative mt-6 overflow-hidden rounded-[2rem] border border-amber-300/70 bg-gradient-to-br from-[#fff5c9] via-white to-[#f8e6a3] p-3 text-slate-900 shadow-[0_24px_70px_-30px_rgba(217,160,20,.55)] sm:p-5"><div className="pointer-events-none absolute -left-12 -top-14 h-40 w-40 rounded-full border-[18px] border-amber-300/20"/><div className="relative mx-auto max-w-2xl overflow-hidden rounded-[1.5rem] border border-amber-300/60 bg-gradient-to-br from-[#0b1b43] via-[#111f48] to-[#060f2a] text-white shadow-2xl"><div className="flex items-center justify-between border-b border-dashed border-amber-300/40 px-5 py-4"><div><div className="text-[10px] font-black tracking-[.24em] text-amber-200">AZIMI STORE · OFFICIAL</div><h2 className="mt-1 text-lg font-black sm:text-xl">بلیت رسمی قرعه‌کشی</h2></div><div className="rounded-xl border border-amber-300/40 bg-amber-300/10 px-3 py-2 text-center"><div className="text-xl">🎟️</div><div className="text-[9px] font-bold text-amber-100">تأییدشده</div></div></div><div className="grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-center"><div className="flex items-center gap-3">{myTicket.photoUrl ? <img src={myTicket.photoUrl} alt="عکس صاحب بلیت" className="h-16 w-16 rounded-2xl border-2 border-amber-300 object-cover shadow-lg" /> : <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/40 bg-white/10 text-3xl">👤</span>}<div className="min-w-0"><p className="text-lg font-black">{myTicket.firstName || myTicket.name || "مشتری"} {myTicket.lastName || ""}</p><p className="mt-1 text-xs text-emerald-300">اشتراک پرداخت و تأیید شده</p><p className="mt-1 text-[10px] text-white/50">این بلیت مخصوص صاحب حساب است</p></div></div><div className="rounded-2xl border border-amber-300/40 bg-black/20 px-5 py-4 text-center"><p className="text-[10px] font-bold text-amber-100/70">شمارهٔ اختصاصی بلیت</p><p className="mt-2 text-3xl font-black tracking-[.2em] text-yellow-300" dir="ltr">{myTicket.ticketCode}</p><div className="mt-2 flex justify-center gap-1" aria-hidden="true">{Array.from({length:28},(_,i)=><span key={i} className="h-5 rounded-sm bg-white/70" style={{width: i%5===0?3:1}}/>)}</div></div></div><div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-amber-300/40 bg-white/5 px-5 py-3 text-[10px] text-white/60"><span>مبلغ اشتراک: ۵۰ افغانی</span><span>شماره بلیت را محرمانه نگه‌دارید</span><span className="font-black text-amber-200">AZIMI · 2026</span></div></div></section>}

        {drawRunning && raffle?.winner && <section className="mt-5 rounded-3xl border border-amber-300/50 bg-[#11092b] p-5 text-center shadow-[0_0_35px_rgba(250,204,21,.18)]"><button type="button" onClick={() => { void enableWinnerSound(); }} className="rounded-full border border-amber-300/40 bg-amber-300/10 px-4 py-2 text-xs font-black text-amber-100">{soundEnabled ? "🔊 صدای اعلام برنده فعال است" : "🔔 فعال‌کردن آهنگ و اعلام برنده"}</button><h2 className="mt-4 text-xl font-black text-yellow-200">🎱 توپ‌ها در حال برخورد هستند!</h2><p className="mt-2 text-sm text-white/60">۶۰ ثانیه تا اعلام نتیجهٔ نهایی</p><p className="mt-3 text-3xl font-black tabular-nums text-yellow-300">{Math.max(0,Math.ceil((new Date(raffle.winner.drawEndsAt || raffle.winner.drawnAt).getTime()-clock)/1000)).toLocaleString("fa-AF")} ثانیه</p></section>}

        {raffle?.winner && !drawRunning && <section className="mt-5 rounded-3xl border-2 border-amber-300 bg-gradient-to-br from-[#fff6c8] via-white to-[#ffe8a3] p-5 text-center text-slate-900 shadow-[0_0_45px_rgba(250,204,21,.2)]"><div className="text-4xl">🏆</div><h2 className="mt-2 text-2xl font-black">برندهٔ خوش‌شانس</h2>{raffle.winner.photoUrl && <img src={raffle.winner.photoUrl} alt={raffle.winner.name} className="mx-auto mt-4 h-28 w-28 rounded-full border-4 border-amber-400 object-cover" />}<p className="mt-3 text-2xl font-black text-amber-900">{raffle.winner.name}</p><p className="mt-2 text-sm font-bold text-emerald-700">جایزه: ۵٬۰۰۰ افغانی</p>{raffle.winner.ticketCode && <p className="mx-auto mt-3 inline-block rounded-xl bg-slate-950 px-5 py-3 font-black tracking-widest text-yellow-300" dir="ltr">شمارهٔ بلیت برنده: {raffle.winner.ticketCode}</p>}</section>}

        <section className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[["👑","رتبه‌بندی","#participants"],["📜","قوانین بازی","#rules"],["🎁","جوایز","#prize"],["⚙️","تنظیمات","/"]].map(([icon,label,href]) => <a key={label} href={href} className="rounded-2xl border border-amber-300/30 bg-gradient-to-b from-[#1a1040] to-[#08051d] px-3 py-4 text-center text-xs font-black text-white shadow-lg"><span className="block text-2xl">{icon}</span><span className="mt-2 block">{label}</span></a>)}
        </section>

        <section id="participants" className="mt-5 rounded-3xl border border-fuchsia-200/20 bg-[#110a2b] p-5"><h2 className="text-lg font-black text-amber-200">👥 اشتراک‌کنندگان تأییدشده</h2><p className="mt-1 text-xs text-white/55">فقط نام و عکس نمایش داده می‌شود؛ شمارهٔ بلیت محرمانه می‌ماند.</p>{people.length ? <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{people.map((person,index) => <div key={index} className="flex min-w-0 items-center gap-2 rounded-xl border border-white/10 bg-white/5 p-2">{person.photoUrl ? <img src={person.photoUrl} alt={person.name} className="h-9 w-9 rounded-full object-cover" /> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-violet-900">👤</span>}<span className="truncate text-xs font-bold">{person.name}</span></div>)}</div> : <p className="mt-4 text-center text-xs text-white/50">هنوز اشتراک‌کننده‌ای ثبت نشده است.</p>}</section>
        <section id="rules" className="mt-4 rounded-3xl border border-fuchsia-200/20 bg-[#110a2b] p-5"><h2 className="font-black text-amber-200">📜 قوانین اشتراک</h2><div className="mt-3 grid gap-2 text-xs leading-7 text-white/70 sm:grid-cols-2"><p>۱. هر حساب فقط یک اشتراک دارد.</p><p>۲. هزینهٔ اشتراک ۵۰ افغانی است.</p><p>۳. ثبت‌نام پس از بررسی و تأیید مدیریت نهایی می‌شود.</p><p>۴. ثبت‌نام محدودیت ندارد؛ فقط ۵۰ نفر در نمایش عمومی نشان داده می‌شوند.</p></div></section>
        <p id="prize" className="mx-auto mt-5 max-w-3xl text-center text-[10px] leading-6 text-white/45">ارسال درخواست در واتساپ به‌تنهایی به معنی تأیید نهایی اشتراک نیست. پس از بررسی مدیریت، بلیت شخصی برای صاحب حساب نمایش داده می‌شود.</p>
      </div>
    </main>
  );
}
