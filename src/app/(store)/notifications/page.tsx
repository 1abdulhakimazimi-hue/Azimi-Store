"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useStore } from "@/components/Providers";
import { PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import { fmtDate } from "@/lib/i18n";

type N = { id: number; type: string; title: string; body: string; link: string | null; createdAt: string };

export default function NotificationsPage() {
  const { t, lang, markSeen } = useStore();
  const [list, setList] = useState<N[] | null>(null);
  const [seen, setSeen] = useState(0);

  useEffect(() => {
    setSeen(Number(localStorage.getItem("azimi_notif_seen") ?? 0));
    api<N[]>("/notifications").then((r) => {
      const d = Array.isArray(r.data) ? r.data : [];
      setList(d);
      if (d[0]) markSeen(d[0].id);
    });
  }, [markSeen]);

  const icon = (type: string) => (type === "discount" ? "🔥" : type === "product" ? "🆕" : "📢");

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <PageTitle>🔔 {t("notifications")}</PageTitle>
      {list?.length === 0 && <div className="card p-10 text-center text-navy-400">{t("notif_empty")}</div>}
      <div className="space-y-3">
        {list?.map((x) => {
          const inner = (
            <div className={`card flex gap-3 p-4 ${x.id > seen ? "border-gold-400 bg-gold-50" : ""}`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-navy-900 text-xl">{icon(x.type)}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-bold text-navy-900">{x.title}</h3>
                  {x.id > seen && <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-bold text-white">{t("notif_new")}</span>}
                </div>
                {x.body && <p className="mt-1 text-sm leading-7 text-navy-600">{x.body}</p>}
                <div className="mt-1 text-xs text-navy-300">{fmtDate(x.createdAt, lang)}</div>
              </div>
            </div>
          );
          return x.link ? <Link key={x.id} href={x.link}>{inner}</Link> : <div key={x.id}>{inner}</div>;
        })}
      </div>
    </div>
  );
}
