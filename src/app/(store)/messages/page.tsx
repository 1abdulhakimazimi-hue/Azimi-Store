"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useStore} from "@/components/Providers";
import {api} from "@/lib/api";

type M={id:number;customerId:number;senderRole:string;message:string;mediaDataUrl:string|null;mediaType:string|null;status:string;createdAt:string};
type S={id:number;name:string;phone:string};
type I={customerId:number;customerName:string;phone:string;message:string;createdAt:string;unread:number};

const initials=(name:string)=>name?.trim()?.slice(0,1)||"؟";
const clock=(value:string)=>{try{return new Date(value).toLocaleTimeString("fa-IR",{hour:"2-digit",minute:"2-digit"});}catch{return "";}};

export default function MessagesPage(){
 const {customer,authLoaded,toast}=useStore();
 const [sellers,setSellers]=useState<S[]>([]);
 const [inbox,setInbox]=useState<I[]>([]);
 const [rows,setRows]=useState<M[]>([]);
 const [business,setBusiness]=useState(false);
 const [mode,setMode]=useState("customer");
 const [seller,setSeller]=useState<S|null>(null);
 const [target,setTarget]=useState<I|null>(null);
 const [supportOpen,setSupportOpen]=useState(false);
 const [msg,setMsg]=useState("");
 const [search,setSearch]=useState("");
 const [file,setFile]=useState<{data:string;type:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const bottom=useRef<HTMLDivElement>(null);

 const loadS=useCallback(async()=>{const r=await api<S[]>("/chat/sellers");if(r.ok&&Array.isArray(r.data))setSellers(r.data);},[]);
 const loadI=useCallback(async()=>{const r=await api<I[]>("/chat/inbox");if(r.ok&&Array.isArray(r.data))setInbox(r.data);},[]);
 const load=useCallback(async()=>{
  let url="/chat";
  if(mode==="seller"&&target)url="/chat/thread?customerId="+target.customerId;
  else if(mode==="customer"&&seller)url="/chat?sellerId="+seller.id;
  else if(mode==="seller")return;
  const r=await api<M[]>(url);
  if(r.ok&&Array.isArray(r.data))setRows(r.data);
 },[mode,target,seller]);

 useEffect(()=>{if(!customer)return;loadS();api<{active:boolean}>("/business/me").then(r=>{if(r.ok&&r.data?.active){setBusiness(true);setMode("seller");}});},[customer,loadS]);
 useEffect(()=>{
  if(!customer)return;
  load();
  if(mode==="seller")loadI();else loadS();
  const t=window.setInterval(()=>{load();if(mode==="seller")loadI();},5000);
  return()=>window.clearInterval(t);
 },[customer,mode,seller,target,load,loadI,loadS]);
 useEffect(()=>{bottom.current?.scrollIntoView({behavior:"smooth"});},[rows]);

 const send=async()=>{
  if((!msg.trim()&&!file)||busy)return;
  setBusy(true);
  const body=mode==="seller"&&target
   ?{customerId:target.customerId,message:msg.trim(),mediaDataUrl:file?.data,mediaType:file?.type}
   :{sellerId:seller?.id||0,message:msg.trim(),mediaDataUrl:file?.data,mediaType:file?.type};
  const r=await api("/chat",{method:"POST",body});
  setBusy(false);
  if(!r.ok){toast("ارسال پیام ناموفق بود");return;}
  setMsg("");setFile(null);await load();if(mode==="seller")await loadI();
 };
 const choose=(f?:File)=>{
  if(!f)return;
  if(!f.type.startsWith("image/")||f.size>1500000){toast("عکس باید کمتر از ۱٫۵ مگابایت باشد");return;}
  const rd=new FileReader();rd.onload=()=>setFile({data:String(rd.result),type:"image"});rd.readAsDataURL(f);
 };

 if(!authLoaded)return <main className="mx-auto max-w-4xl p-8 text-center text-slate-500">در حال بارگذاری پیام‌رسان…</main>;
 if(!customer)return <main className="mx-auto max-w-lg px-4 py-16 text-center"><div className="card p-8"><div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-navy-900 text-3xl text-white">✉</div><h1 className="text-xl font-black">پیام‌رسان فروشگاه عظیمی</h1><p className="mt-2 text-sm text-slate-500">برای گفتگو با فروشنده‌ها، لطفاً وارد حساب خود شوید.</p><Link href="/account" className="btn-gold mt-6 inline-flex rounded-xl px-6 py-3">ورود به حساب</Link></div></main>;

 const open=mode==="seller"?!!target:!!seller||supportOpen;
 const visibleSellers=sellers.filter(s=>(s.name+" "+s.phone).toLowerCase().includes(search.trim().toLowerCase()));
 const title=mode==="seller"?target?.customerName:seller?.name||(supportOpen?"پشتیبانی فروشگاه عظیمی":"پیام‌رسان");
 const back=()=>{if(mode==="seller")setTarget(null);else setSeller(null);setSupportOpen(false);setRows([]);};

 return <main className="mx-auto max-w-5xl px-3 py-4 pb-28 sm:px-5 sm:py-7">
  <section className="hero-bg pattern relative mb-5 overflow-hidden rounded-[1.7rem] p-5 text-white shadow-xl sm:p-7">
   <div className="relative z-10 flex items-center gap-3">
    <Link href="/" aria-label="بازگشت به فروشگاه" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/20 bg-white/10 text-xl transition hover:bg-white/20">←</Link>
    <div className="min-w-0 flex-1">
     <p className="text-xs font-semibold tracking-wide text-amber-200">AZIMI STORE · MESSENGER</p>
     <h1 className="mt-1 text-xl font-black sm:text-2xl">پیام‌رسان فروشگاه عظیمی</h1>
     <p className="mt-1 text-xs text-blue-100/80">گفتگوی مستقیم، امن و جداگانه</p>
    </div>
    <div className="hidden h-14 w-14 place-items-center rounded-2xl border border-amber-200/30 bg-amber-300/10 text-3xl sm:grid">✉️</div>
   </div>
   <div className="relative z-10 mt-5 flex flex-wrap items-center gap-2 text-[11px] text-blue-100">
    <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">● گفتگوهای اختصاصی</span>
    <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5">● بروزرسانی خودکار</span>
   </div>
  </section>

  {business&&<div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
   <button onClick={()=>{setMode("seller");setSeller(null);setTarget(null);setRows([]);}} className={"rounded-xl px-3 py-3 text-sm font-bold transition "+(mode==="seller"?"btn-gold":"text-slate-500 hover:bg-slate-50")}>📥 صندوق مشتریان</button>
   <button onClick={()=>{setMode("customer");setTarget(null);setSeller(null);setSupportOpen(false);setRows([]);}} className={"rounded-xl px-3 py-3 text-sm font-bold transition "+(mode==="customer"?"btn-gold":"text-slate-500 hover:bg-slate-50")}>🏬 گفتگو با فروشنده‌ها</button>
  </div>}

  {mode==="customer"&&!seller&&!supportOpen&&<section className="space-y-4">
   <div className="flex items-end justify-between px-1"><div><h2 className="text-lg font-black text-navy-900">گفتگوهای شما</h2><p className="mt-1 text-xs text-slate-500">یک فروشنده را انتخاب کنید تا گفتگوی اختصاصی باز شود.</p></div><span className="rounded-full bg-navy-50 px-3 py-1 text-xs font-bold text-navy-700">{sellers.length} فروشنده</span></div>
   <button className="group flex w-full items-center gap-3 rounded-2xl border border-amber-200 bg-gradient-to-l from-amber-50 to-white p-4 text-start shadow-sm transition hover:-translate-y-0.5 hover:shadow-md" onClick={()=>{setSeller(null);setSupportOpen(true);setRows([]);}}>
    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-navy-900 text-2xl text-white shadow-md">🎧</span>
    <span className="min-w-0 flex-1"><b className="block text-sm text-navy-900">پشتیبانی فروشگاه عظیمی</b><small className="mt-1 block text-xs text-slate-500">برای کمک و راهنمایی با ما گفتگو کنید</small></span>
    <span className="text-xl text-amber-600 transition group-hover:-translate-x-1">←</span>
   </button>
   <div className="mb-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"><label className="mb-1 block text-xs font-bold text-slate-500">جست‌وجوی فروشنده</label><input value={search} onChange={e=>setSearch(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:border-amber-400 focus:bg-white" placeholder="نام یا شماره فروشنده را بنویسید…"/></div>
   <div className="grid gap-3 sm:grid-cols-2">
    {visibleSellers.map(s=><button key={s.id} onClick={()=>{setSeller(s);setRows([]);}} className="group flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-start shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-md">
     <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-navy-700 to-navy-950 text-lg font-black text-amber-200">{initials(s.name)}</span>
     <span className="min-w-0 flex-1"><b className="block truncate text-sm text-navy-900">{s.name}</b><small className="mt-1 block text-xs text-slate-500" dir="ltr">{s.phone}</small><small className="mt-2 block text-[11px] font-bold text-amber-700">شروع گفتگو</small></span>
     <span className="text-lg text-slate-300 group-hover:text-amber-600">←</span>
    </button>)}
   </div>
   {!visibleSellers.length&&<div className="card px-5 py-12 text-center"><div className="text-4xl">🏬</div><p className="mt-3 font-bold text-slate-700">فعلاً فروشنده تجاری فعالی موجود نیست</p><p className="mt-1 text-xs text-slate-400">بعد از فعال‌شدن حساب‌های تجاری، اینجا نمایش داده می‌شوند.</p></div>}
  </section>}

  {mode==="seller"&&!target&&<section className="card overflow-hidden">
   <div className="border-b border-slate-100 bg-slate-50/80 p-4"><h2 className="font-black text-navy-900">📥 صندوق پیام‌های مشتریان</h2><p className="mt-1 text-xs text-slate-500">هر مشتری گفتگوی جداگانه خودش را دارد.</p></div>
   {inbox.map(i=><button key={i.customerId} onClick={()=>setTarget(i)} className="flex w-full items-center gap-3 border-b border-slate-100 p-4 text-start transition hover:bg-amber-50/50">
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy-100 font-black text-navy-800">{initials(i.customerName)}</span>
    <span className="min-w-0 flex-1"><b className="block truncate text-sm text-navy-900">{i.customerName}</b><small className="mt-0.5 block text-xs text-slate-400" dir="ltr">{i.phone}</small><small className="mt-1 block truncate text-xs text-slate-500">{i.message||"عکس یا پیام چندرسانه‌ای"}</small></span>
    <span className="text-end"><small className="block text-[10px] text-slate-400">{clock(i.createdAt)}</small>{i.unread>0&&<b className="mt-1 inline-flex min-w-6 justify-center rounded-full bg-red-500 px-2 py-1 text-[10px] text-white">{i.unread}</b>}</span>
   </button>)}
   {!inbox.length&&<div className="px-5 py-14 text-center"><div className="text-4xl">📭</div><p className="mt-3 font-bold text-slate-700">هنوز پیامی دریافت نکرده‌اید</p><p className="mt-1 text-xs text-slate-400">پیام‌های مشتریان در این بخش نمایش داده می‌شود.</p></div>}
  </section>}

  {open&&(mode==="customer"||target)&&<section className="overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white shadow-lg">
   <div className="flex items-center gap-3 border-b border-slate-100 bg-white p-3 sm:p-4">
    <button onClick={back} aria-label="برگشت" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-100 text-lg text-navy-800 transition hover:bg-amber-100">→</button>
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-navy-900 text-lg font-black text-amber-200">{mode==="seller"?initials(target?.customerName||""):supportOpen?"🎧":initials(seller?.name||"")}</span>
    <span className="min-w-0 flex-1"><b className="block truncate text-sm text-navy-900">{title}</b><small className="mt-1 flex items-center gap-1 text-[11px] text-emerald-600"><span>●</span> گفتگوی اختصاصی</small></span>
    <button onClick={load} aria-label="تازه‌سازی" className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-xl text-slate-500 hover:bg-amber-50 hover:text-amber-700">↻</button>
   </div>
   <div className="min-h-[48vh] max-h-[62vh] space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_top,_#ffffff_0,_#f1f5f9_68%)] p-3 sm:p-5">
    <div className="mx-auto mb-4 w-fit rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-[10px] text-slate-400">پیام‌های این گفتگو فقط در همین رشته نمایش داده می‌شود</div>
    {rows.map(r=>{
     const mine=mode==="seller"?r.senderRole!=="customer":r.senderRole==="customer";
     return <div key={r.id} className={"flex "+(mine?"justify-end":"justify-start")}>
      <div className={"max-w-[86%] rounded-2xl px-3.5 py-3 text-sm shadow-md sm:max-w-[75%] "+(mine?"rounded-br-md bg-navy-900 text-white":"rounded-bl-md border border-slate-100 bg-white text-slate-800")}>
       {r.message&&<p className="whitespace-pre-wrap break-words leading-7">{r.message}</p>}
       {r.mediaDataUrl&&r.mediaType==="image"&&<img src={r.mediaDataUrl} className="mt-2 max-h-64 rounded-xl object-contain" alt="عکس ارسال‌شده"/>}
       {r.mediaDataUrl&&r.mediaType==="audio"&&<audio controls src={r.mediaDataUrl} className="mt-2 max-w-full"/>}
       <small className={"mt-1 block text-end text-[10px] "+(mine?"text-blue-200":"text-slate-400")}>{clock(r.createdAt)}</small>
      </div>
     </div>;
    })}
    {!rows.length&&<div className="grid min-h-[30vh] place-items-center text-center"><div><div className="text-4xl">👋</div><p className="mt-3 font-bold text-slate-700">گفتگو را آغاز کنید</p><p className="mt-1 text-xs text-slate-400">پیام اول خود را در پایین بنویسید.</p></div></div>}
    <div ref={bottom}/>
   </div>
   <div className="border-t border-slate-100 bg-white p-3 sm:p-4">
    {file&&<div className="mb-2 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800"><span>🖼 عکس آماده ارسال است</span><button onClick={()=>setFile(null)} className="font-bold">حذف ×</button></div>}
    <textarea className="field min-h-[54px] resize-y rounded-2xl border-slate-200 bg-slate-50 focus:bg-white" rows={2} value={msg} onChange={e=>setMsg(e.target.value)} placeholder="پیام خود را بنویسید…"/>
    <div className="mt-2 flex items-center gap-2">
     <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-bold text-slate-600 transition hover:border-amber-300 hover:bg-amber-50">＋ عکس<input type="file" accept="image/*" className="hidden" onChange={e=>choose(e.target.files?.[0])}/></label>
     <span className="hidden text-[10px] text-slate-400 sm:block">حداکثر حجم عکس: ۱٫۵ مگابایت</span>
     <button disabled={(!msg.trim()&&!file)||busy} onClick={send} className="btn-gold ms-auto flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm">{busy?"در حال ارسال…":"ارسال پیام"} <span>➤</span></button>
    </div>
   </div>
  </section>}
 </main>;
}
