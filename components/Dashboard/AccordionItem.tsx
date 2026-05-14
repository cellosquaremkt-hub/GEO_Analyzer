"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { CompareGrid } from "@/components/Dashboard/CompareGrid";
import type { AnalysisItem, AnalysisPriority } from "@/lib/types";

interface AccordionItemProps {
  priority: AnalysisPriority;
  title: string;
  items: AnalysisItem[];
}

const priorityStyle = {
  must: {
    badge: "bg-geo-must-bg text-geo-must-text",
    border: "border-geo-current-border",
  },
  recommend: {
    badge: "bg-geo-recommend-bg text-geo-recommend-text",
    border: "border-yellow-200",
  },
  enhance: {
    badge: "bg-geo-enhance-bg text-geo-enhance-text",
    border: "border-blue-200",
  },
};

// must/recommend/enhance 그룹별 개선 항목을 아코디언으로 묶어 표시한다.
export function AccordionItem({ priority, title, items }: AccordionItemProps) {
  const [open, setOpen] = useState(priority === "must");
  const style = priorityStyle[priority];

  return (
    <section className={`rounded-md border bg-geo-card ${style.border}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <div className="flex items-center gap-2">
          <span className={`rounded-md px-2 py-1 text-xs font-bold ${style.badge}`}>{title}</span>
          <span className="text-sm font-semibold text-slate-600">{items.length}개</span>
        </div>
        <ChevronDown size={18} className={open ? "rotate-180 transition" : "transition"} />
      </button>

      {open ? (
        <div className="space-y-3 border-t border-slate-200 p-4">
          {items.length > 0 ? (
            items.map((item) => (
              <article key={item.id} className="rounded-md border border-slate-200 p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-geo-ink">{item.title}</h3>
                    <p className="mt-1 text-xs font-semibold text-slate-500">{item.score_impact}</p>
                  </div>
                  <span className={`rounded-md px-2 py-1 text-xs font-bold ${style.badge}`}>
                    {priority}
                  </span>
                </div>
                <CompareGrid current={item.current} improvement={item.improvement} />
                <div className="mt-3 space-y-2">
                  {item.actions.map((action) => (
                    <p key={`${item.id}-${action.role}-${action.action}`} className="text-sm text-slate-700">
                      <span className="font-bold text-geo-ink">{action.role}</span>: {action.action}
                    </p>
                  ))}
                </div>
                <p className="mt-3 text-xs text-slate-500">기준: {item.reference}</p>
              </article>
            ))
          ) : (
            <p className="text-sm text-slate-500">해당 우선순위의 개선 항목이 없습니다.</p>
          )}
        </div>
      ) : null}
    </section>
  );
}
