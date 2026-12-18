"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useStore } from "@/components/Providers";
import { api } from "@/lib/api";

type ChatMessage = { id: number; senderRole: "customer" | "admin"; message: string; mediaDataUrl: string | null; mediaType: string | null; status: string; createdAt: string };

export default function MessagesPage() {
  const { customer, authLoaded, t, toast } = useStore();
  const [rows, setRows] = useState<ChatMessage[]>([]);
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<{ data: string; type: "image" | "audio" } | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const bottom = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const r = await api<ChatMessage[]>("/chat");
    if (r.ok && Array.isArray(r.data)) setRows(r.data);
  }, []);

  useEffect(() => {
    if (!customer) return;
    load();
    const timer = window.setInterval(load, 5000);
    return () => window.clearInterval(timer);
  }, [customer, load]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: "smooth" }); }, [rows]);

  const chooseFile = async (file?: File) => {
    if (!file) return;
    const isImage = file.type.startsWith("image/");
    if (!isImage) { toast("فقط عکس یا پیام صوتی انتخاب کن"); return; }
    if (file.size > 1_500_000) { toast("حجم عکس باید کمتر از ۱٫۵ مگابایت باشد"); return; }
    const reader = new FileReader();
    reader.onload = () => setAttachment({ data: String(reader.result), type: "image" });
    reader.readAsDataURL(file);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size) chunks.current.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunks.current, { type: rec.mimeType || "audio/webm" });
        if (blob.size > 1_500_000) { toast("صدای ضبط‌شده خیلی بزرگ است"); }
        else {
          const reader = new FileReader();
          reader.onload = () => setAttachment({ data: String(reader.result), type: "audio" });
          reader.readAsDataURL(blob);
        }
        stream.getTracks().forEach(track => track.stop());
      };
      recorder.current = rec;
      rec.start();
      setRecording(true);
    } catch { toast("برای ضبط صدا اجازه میکروفون بده"); }
  };

  const stopRecording = () => { recorder.current?.stop(); setRecording(false); };

  const send = async () => {
    if ((!message.trim() && !attachment) || busy) return;
    setBusy(true);
    const r = await api<ChatMessage>("/chat", { body: { message: message.trim(), mediaDataUrl: attachment?.data, mediaType: attachment?.type } });
    setBusy(false);
    if (!r.ok) { toast(r.error === "SERVER_ERROR" ? "ارسال نشد؛ اینترنت را بررسی کن و دوباره بفرست" : "ارسال پیام ناموفق بود"); return; }
    setMessage(""); setAttachment(null);
    await load();
  };

  if (!authLoaded) return <div className="p-12 text-center">در حال بارگذاری…</div>;
  if (!customer) return <div className="mx-auto max-w-md px-4 py-16 text-center"><div className="card space-y-4 p-7"><div className="text-4xl">🔒</div><h1 className="text-xl font-black">برای پیام‌دادن وارد حساب شو</h1><Link href="/account" className="btn-gold inline-block rounded-xl px-6 py-3">ورود به حساب</Link></div></div>;

  return <main className="mx-auto max-w-3xl px-3 py-5 pb-28">
    <div className="mb-4 flex items-center gap-3"><Link href="/" className="rounded-full bg-white px-3 py-2">←</Link><div><h1 className="text-xl font-black">💬 پیام‌رسان فروشگاه عظیمی</h1><p className="text-xs text-navy-400">گفتگوی مستقیم با پشتیبانی فروشگاه</p></div><button onClick={load} className="ms-auto rounded-lg bg-white px-3 py-2 text-sm">↻</button></div>
    <section className="card min-h-[50vh] space-y-3 bg-slate-50 p-3">
      {!rows.length && <div className="py-16 text-center text-sm text-navy-400"><div className="mb-2 text-4xl">👋</div>سلام {customer.name}، پیام خود را بنویس.</div>}
      {rows.map(row => <div key={row.id} className={`flex ${row.senderRole === "customer" ? "justify-start" : "justify-end"}`}>
        <div className={`max-w-[85%] rounded-2xl px-4 py-3 shadow-sm ${row.senderRole === "customer" ? "bg-white text-navy-900" : "bg-emerald-100 text-navy-900"}`}>
          {row.message && <p className="whitespace-pre-wrap break-words text-sm leading-6">{row.message}</p>}
          {row.mediaDataUrl && row.mediaType === "image" && <img src={row.mediaDataUrl} alt="عکس ارسالی" className="mt-2 max-h-64 rounded-xl object-contain" />}
          {row.mediaDataUrl && row.mediaType === "audio" && <audio controls src={row.mediaDataUrl} className="mt-2 max-w-full" />}
          <div className="mt-1 flex items-center justify-end gap-2 text-[10px] text-slate-500"><span>{new Date(row.createdAt).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}</span>{row.senderRole === "customer" && <span>{row.status === "read" ? "✓✓ دیده شد" : "✓ ارسال شد"}</span>}</div>
        </div>
      </div>)}
      <div ref={bottom} />
    </section>
    <div className="card mt-3 space-y-2 p-3">
      {attachment && <div className="flex items-center justify-between rounded-lg bg-amber-50 p-2 text-sm"><span>{attachment.type === "image" ? "🖼 عکس آماده ارسال" : "🎙 صدای آماده ارسال"}</span><button onClick={() => setAttachment(null)} className="text-red-600">حذف</button></div>}
      <textarea value={message} onChange={e => setMessage(e.target.value)} rows={2} placeholder="پیام خود را بنویس…" className="field min-h-16 w-full resize-y" />
      <div className="flex flex-wrap items-center gap-2">
        <label className="cursor-pointer rounded-xl bg-slate-100 px-3 py-2 text-sm">🖼 عکس<input type="file" accept="image/*" className="hidden" onChange={e => chooseFile(e.target.files?.[0])} /></label>
        {!recording ? <button onClick={startRecording} className="rounded-xl bg-slate-100 px-3 py-2 text-sm">🎙 ضبط صدا</button> : <button onClick={stopRecording} className="rounded-xl bg-red-100 px-3 py-2 text-sm text-red-700">⏹ توقف ضبط</button>}
        <button disabled={busy || (!message.trim() && !attachment)} onClick={send} className="btn-gold ms-auto rounded-xl px-6 py-2.5 font-bold disabled:opacity-40">{busy ? "در حال ارسال…" : "ارسال ➤"}</button>
      </div>
    </div>
  </main>;
}
