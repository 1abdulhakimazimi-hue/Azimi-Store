"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Providers";
import { api } from "@/lib/api";

type M = { id: number; customerId: number; senderRole: string; message: string; mediaDataUrl: string | null; mediaType: string | null; status: string; createdAt: string };
type S = { id: number; name: string; phone: string };
type I = { customerId: number; customerName: string; phone: string; message: string; createdAt: string; unread: number };

const initials = (name: string) => name?.trim()?.slice(0, 1) || "؟";
const clock = (value: string) => { try { return new Date(value).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }); } catch { return ""; } };
const dayLabel = (value: string) => { try { return new Date(value).toLocaleDateString("fa-AF", { day: "numeric", month: "short" }); } catch { return ""; } };

export function MessagesPage({ conversation }: { conversation?: { kind: "seller" | "customer" | "support"; id?: number } }) {
  const { customer, authLoaded, toast } = useStore();
  const router = useRouter();
  const [routeReady, setRouteReady] = useState(false);
  const [routeSellerId, setRouteSellerId] = useState(0);
  const [routeCustomerId, setRouteCustomerId] = useState(0);
  const [sellers, setSellers] = useState<S[]>([]);
  const [inbox, setInbox] = useState<I[]>([]);
  const [rows, setRows] = useState<M[]>([]);
  const [business, setBusiness] = useState(false);
  const [mode, setMode] = useState<"customer" | "seller">("customer");
  const [seller, setSeller] = useState<S | null>(null);
  const [target, setTarget] = useState<I | null>(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [search, setSearch] = useState("");
  const [file, setFile] = useState<{ data: string; type: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sendingError, setSendingError] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const threadRequest = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const loadS = useCallback(async () => {
    const r = await api<S[]>("/chat/sellers");
    if (r.ok && Array.isArray(r.data)) setSellers(r.data);
  }, []);
  const loadI = useCallback(async () => {
    const r = await api<I[]>("/chat/inbox");
    if (r.ok && Array.isArray(r.data)) setInbox(r.data);
  }, []);
  const load = useCallback(async (quiet = false) => {
    let url = "/chat";
    if (mode === "seller" && target) url = "/chat/thread?customerId=" + target.customerId;
    else if (mode === "customer" && seller) url = "/chat?sellerId=" + seller.id;
    else if (mode === "seller") return;
    const requestId = ++threadRequest.current;
    if (!quiet) setLoadingThread(true);
    const r = await api<M[]>(url);
    if (requestId !== threadRequest.current) return;
    if (r.ok && Array.isArray(r.data)) setRows(r.data);
    if (!quiet) setLoadingThread(false);
  }, [mode, target, seller]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sellerId = conversation?.kind === "seller" ? Number(conversation.id || 0) : Number(params.get("sellerId") || 0);
    const customerId = conversation?.kind === "customer" ? Number(conversation.id || 0) : Number(params.get("customerId") || 0);
    setRouteSellerId(sellerId);
    setRouteCustomerId(customerId);
    setSupportOpen(conversation?.kind === "support" || params.get("support") === "1");
    if (customerId) setMode("seller");
    setRouteReady(true);
  }, [conversation]);

  useEffect(() => {
    if (!customer) return;
    void loadS();
    api<{ active: boolean }>("/business/me").then(r => {
      if (r.ok && r.data?.active) { setBusiness(true); setMode("seller"); }
    });
  }, [customer, loadS]);

  useEffect(() => {
    if (!customer || !routeReady) return;
    if (mode === "customer" && routeSellerId && sellers.length) {
      const selected = sellers.find(item => item.id === routeSellerId);
      if (selected) setSeller(selected);
    }
    if (mode === "seller" && routeCustomerId && inbox.length) {
      const selected = inbox.find(item => item.customerId === routeCustomerId);
      if (selected) setTarget(selected);
    }
  }, [customer, routeReady, routeSellerId, routeCustomerId, mode, sellers, inbox]);

  useEffect(() => {
    if (!customer) return;
    void load(true);
    if (mode === "seller") void loadI();
    else void loadS();
    const timer = window.setInterval(() => {
      void load(true);
      if (mode === "seller") void loadI();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [customer, mode, seller, target, load, loadI, loadS]);

  useEffect(() => { if (nearBottom.current) bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [rows]);

  const send = async () => {
    if ((!msg.trim() && !file) || busy) return;
    setBusy(true);
    setSendingError("");
    const body = mode === "seller" && target
      ? { customerId: target.customerId, message: msg.trim(), mediaDataUrl: file?.data, mediaType: file?.type }
      : { sellerId: seller?.id || 0, message: msg.trim(), mediaDataUrl: file?.data, mediaType: file?.type };
    const r = await api("/chat", { method: "POST", body });
    setBusy(false);
    if (!r.ok) { setSendingError("پیام ارسال نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید."); return; }
    setMsg("");
    setFile(null);
    if (fileInput.current) fileInput.current.value = "";
    await load(true);
    if (mode === "seller") await loadI();
  };

  const choose = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 1_500_000) {
      toast("عکس باید از نوع تصویر و کمتر از ۱٫۵ مگابایت باشد");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setFile({ data: String(reader.result), type: "image" });
    reader.readAsDataURL(f);
  };

  const back = () => {
    router.push("/messages");
    setRouteSellerId(0);
    setRouteCustomerId(0);
    threadRequest.current += 1;
    nearBottom.current = true;
    if (mode === "seller") setTarget(null);
    else { setSeller(null); setSupportOpen(false); }
    setRows([]);
    setMsg("");
    setFile(null);
    setSendingError("");
  };

  const isOpen = mode === "seller" ? !!target : !!seller || supportOpen;
  const title = mode === "seller" ? target?.customerName : seller?.name || (supportOpen ? "پشتیبانی فروشگاه عظیمی" : "");
  const filteredSellers = useMemo(() => sellers.filter(s => (s.name + " " + s.phone).toLowerCase().includes(search.trim().toLowerCase())), [sellers, search]);
  const filteredInbox = useMemo(() => inbox.filter(i => (i.customerName + " " + i.phone + " " + i.message).toLowerCase().includes(search.trim().toLowerCase())), [inbox, search]);
  const unreadTotal = inbox.reduce((sum, item) => sum + item.unread, 0);

  if (!authLoaded) return <main className="mx-auto max-w-5xl px-4 py-20 text-center text-slate-500">در حال آماده‌سازی پیام‌رسان…</main>;
  if (!customer) return (
    <main className="mx-auto max-w-lg px-4 py-20 text-center" dir="rtl">
      <section className="overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-xl">
        <div className="bg-gradient-to-l from-slate-950 to-indigo-950 px-6 py-10 text-white"><div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl border border-white/15 bg-white/10 text-4xl">✉️</div><h1 className="mt-5 text-2xl font-black">پیام‌رسان AZIMI STORE</h1><p className="mt-2 text-sm text-white/70">ارتباط مستقیم با فروشنده و پشتیبانی</p></div>
        <div className="p-7"><p className="text-sm leading-7 text-slate-600">برای استفاده از گفتگوی اختصاصی، ابتدا وارد حساب خود شوید.</p><Link href="/account" className="btn-gold mt-6 inline-flex w-full justify-center rounded-xl px-6 py-3.5 font-black text-slate-950">ورود به حساب کاربری</Link></div>
      </section>
    </main>
  );

  return (
    <main className={"mx-auto max-w-7xl px-3 sm:px-5 " + (isOpen ? "min-h-[100dvh] py-3 pb-4" : "py-5 pb-24 sm:py-8")} dir="rtl">
      {!isOpen && <>
      <header className="relative mb-5 overflow-hidden rounded-[1.8rem] bg-gradient-to-l from-[#06143a] via-[#073aa8] to-[#071b58] p-5 text-white shadow-xl sm:p-7">
        <div className="pointer-events-none absolute -left-12 -top-20 h-56 w-56 rounded-full border-[28px] border-amber-300/10" />
        <div className="pointer-events-none absolute -bottom-24 right-1/3 h-56 w-56 rounded-full bg-blue-400/10 blur-3xl" />
        <div className="relative flex flex-wrap items-center gap-4">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-amber-200/30 bg-white/10 text-3xl shadow-inner">👑</div>
          <div className="min-w-0 flex-1"><p className="text-[11px] font-black tracking-[.18em] text-amber-200">AZIMI STORE · MESSENGER</p><h1 className="mt-1 text-2xl font-black sm:text-3xl">پیام‌رسان فروشگاه عظیمی</h1><p className="mt-1 text-xs text-blue-100/80 sm:text-sm">ارتباط مستقیم، خصوصی و سریع با فروشنده‌ها و پشتیبانی</p></div>
          <Link href="/shop" className="rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-white/20">بازگشت به فروشگاه ←</Link>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-2 text-[11px] font-semibold">
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-2">🔒 گفتگوی اختصاصی</span>
          <span className="rounded-full border border-white/15 bg-white/10 px-3 py-2">↻ تازه‌سازی خودکار</span>
          {business && <span className="rounded-full border border-amber-200/20 bg-amber-300/15 px-3 py-2 text-amber-100">📥 {inbox.length} گفتگو · {unreadTotal} خوانده‌نشده</span>}
        </div>
      </header>

      {business && (
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
          <button onClick={() => { setMode("seller"); setSeller(null); setTarget(null); setSupportOpen(false); setRows([]); setSearch(""); }} className={"rounded-xl px-3 py-3 text-sm font-black transition " + (mode === "seller" ? "bg-gradient-to-l from-[#06143a] to-[#0b45bd] text-white shadow-md" : "text-slate-500 hover:bg-slate-50")}>📥 صندوق مشتریان {unreadTotal > 0 && <span className="ms-1 rounded-full bg-red-500 px-2 py-0.5 text-[10px] text-white">{unreadTotal}</span>}</button>
          <button onClick={() => { setMode("customer"); setTarget(null); setSeller(null); setSupportOpen(false); setRows([]); setSearch(""); }} className={"rounded-xl px-3 py-3 text-sm font-black transition " + (mode === "customer" ? "bg-slate-950 text-white shadow-md" : "text-slate-500 hover:bg-slate-50")}>🏬 گفتگو با فروشنده‌ها</button>
        </div>
      )}

      </>}
      <section className={"grid gap-4 " + (isOpen ? "h-[calc(100dvh-24px)] min-h-[560px] grid-cols-1" : "min-h-[620px] lg:grid-cols-[350px_minmax(0,1fr)]")}>
        <aside className={(isOpen ? "hidden" : "flex") + " min-h-[520px] flex-col overflow-hidden rounded-[1.6rem] border border-blue-100 bg-white shadow-[0_12px_35px_rgba(12,48,110,.12)]"}>
          <div className="border-b border-slate-100 bg-slate-50/80 p-4">
            <div className="flex items-center justify-between gap-3"><div><h2 className="font-black text-slate-900">{mode === "seller" ? "صندوق پیام‌ها" : "گفتگوهای شما"}</h2><p className="mt-1 text-[11px] text-slate-500">{mode === "seller" ? "پیام‌های مشتریان شما" : "فروشنده یا پشتیبانی را انتخاب کنید"}</p></div><span className="rounded-xl bg-white px-3 py-2 text-xs font-black text-slate-600 shadow-sm">{mode === "seller" ? inbox.length : sellers.length}</span></div>
            <div className="relative mt-4"><span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span><input value={search} onChange={e => setSearch(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-white py-3 pe-9 ps-3 text-sm outline-none transition focus:border-amber-400 focus:ring-4 focus:ring-amber-100" placeholder={mode === "seller" ? "جست‌وجوی مشتری…" : "جست‌وجوی فروشنده…"}/></div>
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {mode === "customer" && (
              <>
                <button onClick={() => { nearBottom.current = true; router.push("/messages/chat/support"); setSeller(null); setSupportOpen(true); setRows([]); }} className={"mb-2 flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition " + (supportOpen ? "border-amber-300 bg-amber-50" : "border-amber-100 bg-gradient-to-l from-amber-50/80 to-white hover:border-amber-300")}>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-950 text-2xl text-amber-200 shadow">🎧</span><span className="min-w-0 flex-1"><b className="block text-sm text-slate-900">پشتیبانی فروشگاه عظیمی</b><small className="mt-1 block text-xs text-slate-500">راهنمایی و پاسخ‌گویی</small></span><span className="text-amber-600">←</span>
                </button>
                {filteredSellers.map(s => <button key={s.id} onClick={() => { nearBottom.current = true; router.push("/messages/chat/seller/" + s.id); setSeller(s); setSupportOpen(false); setRows([]); }} className={"mb-1 flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition hover:border-amber-200 hover:bg-amber-50/50 " + (seller?.id === s.id ? "border-amber-300 bg-amber-50" : "border-transparent")}>
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-950 text-lg font-black text-amber-200">{initials(s.name)}</span><span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{s.name}</b><small className="mt-1 block text-xs text-slate-400" dir="ltr">{s.phone}</small><small className="mt-1 block text-[10px] font-bold text-emerald-600">حساب تجاری فعال</small></span><span className="text-slate-300">←</span>
                </button>)}
                {!filteredSellers.length && <div className="px-4 py-10 text-center"><div className="text-3xl">🏬</div><p className="mt-3 text-sm font-bold text-slate-700">{sellers.length ? "فروشنده‌ای پیدا نشد" : "فروشنده فعالی موجود نیست"}</p><p className="mt-1 text-xs leading-6 text-slate-400">فروشنده‌های دارای حساب تجاری فعال در این بخش نمایش داده می‌شوند.</p></div>}
              </>
            )}
            {mode === "seller" && (
              <>
                {filteredInbox.map(i => <button key={i.customerId} onClick={() => { nearBottom.current = true; router.push("/messages/chat/customer/" + i.customerId); setTarget(i); }} className={"mb-1 flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition hover:border-amber-200 hover:bg-amber-50/50 " + (target?.customerId === i.customerId ? "border-amber-300 bg-amber-50" : "border-transparent")}>
                  <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-100 to-slate-200 text-lg font-black text-slate-700">{initials(i.customerName)}{i.unread > 0 && <i className="absolute -left-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-red-500"/>}</span><span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{i.customerName}</b><small className="mt-1 block truncate text-xs text-slate-500">{i.message || "عکس یا پیام چندرسانه‌ای"}</small><small className="mt-1 block text-[10px] text-slate-400" dir="ltr">{i.phone}</small></span><span className="text-left"><small className="block text-[10px] text-slate-400">{clock(i.createdAt)}</small>{i.unread > 0 && <b className="mt-1 inline-flex min-w-6 justify-center rounded-full bg-red-500 px-2 py-1 text-[10px] text-white">{i.unread}</b>}</span>
                </button>)}
                {!filteredInbox.length && <div className="px-4 py-12 text-center"><div className="text-4xl">📭</div><p className="mt-3 text-sm font-bold text-slate-700">{inbox.length ? "موردی پیدا نشد" : "صندوق پیام خالی است"}</p><p className="mt-1 text-xs leading-6 text-slate-400">وقتی مشتری به شما پیام بدهد، گفتگو در اینجا ظاهر می‌شود.</p></div>}
              </>
            )}
          </div>
          <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3 text-[10px] text-slate-400">پیام‌ها به‌صورت خودکار تازه می‌شوند.</div>
        </aside>

        <section className={(isOpen ? "flex h-full min-h-0" : "hidden lg:flex min-h-[620px]") + " flex-col overflow-hidden rounded-[1.6rem] border border-blue-100 bg-white shadow-[0_12px_35px_rgba(12,48,110,.12)]"}>
          {isOpen ? (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 bg-white px-3 py-3.5 sm:px-5">
                <button onClick={back} aria-label="بازگشت به گفتگوها" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg text-slate-700 transition hover:bg-amber-100">→</button>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-slate-950 text-lg font-black text-amber-200">{mode === "seller" ? initials(target?.customerName || "") : supportOpen ? "🎧" : initials(seller?.name || "")}</span>
                <span className="min-w-0 flex-1"><b className="block truncate text-sm text-slate-900">{title}</b><small className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500"/> گفتگوی اختصاصی</small></span>
                <button onClick={() => void load()} aria-label="تازه‌سازی پیام‌ها" className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-xl text-slate-500 transition hover:bg-amber-50 hover:text-amber-700">↻</button>
              </div>
              <div onScroll={(event) => { const el = event.currentTarget; nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120; }} className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[radial-gradient(circle_at_15%_20%,rgba(59,130,246,.10)_0_2px,transparent_3px),radial-gradient(circle_at_80%_70%,rgba(59,130,246,.08)_0_2px,transparent_3px),linear-gradient(145deg,#eaf3ff,#dceaff_55%,#f2f7ff)] p-3 sm:p-6">
                <div className="mx-auto mb-2 rounded-full border border-slate-200/80 bg-white/80 px-4 py-1.5 text-[10px] text-slate-400 shadow-sm">🔒 گفتگو فقط میان طرفین همین مکالمه است</div>
                {loadingThread && !rows.length && <div className="space-y-3">{[1,2,3].map(x => <div key={x} className={"h-14 w-2/3 animate-pulse rounded-2xl bg-slate-200/70 " + (x % 2 ? "me-auto" : "ms-auto")}/>)}</div>}
                {rows.map(r => {
                  const mine = mode === "seller" ? r.senderRole !== "customer" : r.senderRole === "customer";
                  return <div key={r.id} className={"flex " + (mine ? "justify-start" : "justify-end")}>
                    <div className={"max-w-[88%] rounded-2xl px-4 py-3 shadow-sm sm:max-w-[76%] " + (mine ? "rounded-tr-md bg-gradient-to-br from-[#087bff] via-[#0759ed] to-[#0736c8] text-white shadow-[0_8px_24px_rgba(0,82,220,.22)]" : "rounded-tl-md border border-blue-100 bg-white text-[#10234b] shadow-[0_7px_20px_rgba(30,80,150,.10)]")}>
                      {r.message && <p className="whitespace-pre-wrap break-words text-sm leading-7">{r.message}</p>}
                      {r.mediaDataUrl && r.mediaType === "image" && <a href={r.mediaDataUrl} target="_blank" rel="noreferrer"><img src={r.mediaDataUrl} className="mt-2 max-h-72 rounded-xl object-contain" alt="عکس ارسال‌شده"/></a>}
                      {r.mediaDataUrl && r.mediaType === "audio" && <audio controls src={r.mediaDataUrl} className="mt-2 max-w-full"/>}
                      <div className={"mt-2 flex items-center justify-end gap-2 text-[10px] " + (mine ? "text-blue-200/80" : "text-slate-400")}><span>{dayLabel(r.createdAt)}</span><span>{clock(r.createdAt)}</span>{mine && <span aria-label="پیام ارسال شد">✓</span>}</div>
                    </div>
                  </div>;
                })}
                {!loadingThread && !rows.length && <div className="m-auto max-w-sm py-12 text-center"><div className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-white text-4xl shadow-sm ring-1 ring-slate-200">👋</div><h3 className="mt-5 font-black text-slate-800">گفتگو را شروع کنید</h3><p className="mt-2 text-xs leading-6 text-slate-400">پیام خود را بنویسید. پاسخ‌ها در همین صفحه نمایش داده می‌شوند.</p></div>}
                <div ref={bottom}/>
              </div>
              <div className="border-t border-slate-100 bg-white p-3 sm:p-4">
                {file && <div className="mb-3 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-2.5"><img src={file.data} alt="پیش‌نمایش عکس" className="h-12 w-12 rounded-lg object-cover"/><span className="flex-1 text-xs font-bold text-amber-900">عکس آماده ارسال است</span><button onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ""; }} className="rounded-lg px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-100">حذف</button></div>}
                {sendingError && <p role="alert" className="mb-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">{sendingError}</p>}
                <div className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-gradient-to-l from-blue-50 to-white p-2 transition focus-within:border-blue-300 focus-within:bg-white focus-within:ring-4 focus-within:ring-amber-100">
                  <button type="button" onClick={() => fileInput.current?.click()} aria-label="افزودن عکس" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-xl text-slate-500 shadow-sm ring-1 ring-slate-200 transition hover:text-amber-700">＋</button>
                  <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={e => choose(e.target.files?.[0])}/>
                  <textarea rows={1} value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} className="max-h-32 min-h-11 flex-1 resize-y bg-transparent px-2 py-3 text-sm leading-6 outline-none placeholder:text-slate-400" placeholder="پیام خود را بنویسید…"/>
                  <button disabled={(!msg.trim() && !file) || busy} onClick={() => void send()} className="btn-gold flex h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-sm font-black text-slate-950 disabled:opacity-50">{busy ? <span className="animate-pulse">…</span> : "ارسال"} <span>➤</span></button>
                </div>
                <p className="mt-2 px-1 text-[10px] text-slate-400">برای ارسال سریع Enter را بزنید؛ برای خط جدید Shift + Enter. عکس تا حجم ۱٫۵ مگابایت پشتیبانی می‌شود.</p>
              </div>
            </>
          ) : (
            <div className="m-auto max-w-md px-6 py-16 text-center">
              <div className="mx-auto grid h-24 w-24 place-items-center rounded-[2rem] bg-gradient-to-br from-slate-900 to-blue-900 text-5xl text-amber-200 shadow-xl">✉️</div>
              <p className="mt-6 text-xs font-black tracking-widest text-amber-600">AZIMI STORE</p><h2 className="mt-2 text-2xl font-black text-slate-900">پیام‌رسان شما آماده است</h2><p className="mt-3 text-sm leading-7 text-slate-500">برای مشاهده پیام‌ها یا شروع گفتگوی تازه، یکی از گفتگوهای فهرست را انتخاب کنید.</p>
              <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-400"><span className="h-2 w-2 rounded-full bg-emerald-500"/> اتصال گفتگو فعال است</div>
            </div>
          )}
        </section>
      </section>
    </main>
  );
}


export default MessagesPage;
