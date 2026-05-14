"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { ScoreDetailItem } from "@/lib/types";

interface ScoreDetailProps {
  items: ScoreDetailItem[];
}

const statusClass = {
  pass: "bg-geo-improved-bg text-green-700 border-geo-improved-border",
  partial: "bg-geo-recommend-bg text-geo-recommend-text border-geo-recommend-bg",
  fail: "bg-geo-current-bg text-geo-must-text border-geo-current-border",
};

// 35점 체크리스트 세부 점수는 접었다 펼 수 있게 제공한다.
export function ScoreDetail({ items }: ScoreDetailProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="rounded-md border border-slate-200 bg-geo-card">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="font-bold text-geo-ink">점수 상세</span>
        <ChevronDown size={18} className={open ? "rotate-180 transition" : "transition"} />
      </button>
      {open ? (
        <div className="space-y-2 border-t border-slate-200 p-4">
          {items.map((item) => (
            <div
              key={`${item.label}-${item.max_pt}`}
              className="grid gap-3 rounded-md border border-slate-200 p-3 sm:grid-cols-[1fr_auto]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-geo-ink">{item.label}</p>
                  <span className={`rounded-md border px-2 py-1 text-xs ${statusClass[item.status]}`}>
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-600">{item.note}</p>
              </div>
              <p className="font-mono text-sm font-bold text-geo-ink">
                {item.current_pt}/{item.max_pt}
              </p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}
