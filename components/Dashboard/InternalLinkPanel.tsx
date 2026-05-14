"use client";

import { Copy, ExternalLink } from "lucide-react";
import { useState } from "react";
import type { InternalLinkSuggestion } from "@/lib/types";

interface InternalLinkPanelProps {
  suggestions: InternalLinkSuggestion[];
}

// 내부 링크 추천 목록은 URL 복사와 새 탭 열기 액션을 함께 제공한다.
export function InternalLinkPanel({ suggestions }: InternalLinkPanelProps) {
  const [copiedUrl, setCopiedUrl] = useState("");

  async function copyUrl(url: string) {
    await navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    window.setTimeout(() => setCopiedUrl(""), 1600);
  }

  return (
    <section className="rounded-md border border-geo-link-border bg-geo-link-bg p-4">
      <div className="mb-4">
        <p className="text-xs font-bold text-geo-enhance-text">내부 링크 추천</p>
        <h2 className="mt-1 text-lg font-bold text-geo-ink">관련 콘텐츠 최대 5개</h2>
      </div>

      {suggestions.length === 0 ? (
        <p className="rounded-md bg-white p-4 text-sm text-slate-600">
          내부 DB에서 관련 콘텐츠를 찾지 못했습니다.
        </p>
      ) : (
        <div className="space-y-3">
          {suggestions.map((item) => (
            <article key={`${item.rank}-${item.url}`} className="rounded-md border border-geo-link-border bg-white p-4">
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-geo-enhance-bg px-2 py-1 text-xs font-bold text-geo-enhance-text">
                      #{item.rank}
                    </span>
                    <h3 className="font-bold text-geo-ink">{item.title}</h3>
                  </div>
                  <p className="mt-2 text-xs text-slate-500">키워드: {item.keywords.join(", ") || "없음"}</p>
                </div>
              </div>

              <div className="space-y-2 text-sm text-slate-700">
                <p>
                  <span className="font-bold text-geo-ink">추천 이유:</span> {item.relevance_reason}
                </p>
                <p>
                  <span className="font-bold text-geo-ink">앵커 텍스트:</span>{" "}
                  <span>&quot;{item.suggested_anchor}&quot;</span>
                </p>
                <p>
                  <span className="font-bold text-geo-ink">삽입 위치:</span> {item.suggested_placement}
                </p>
                <p className="line-clamp-2">
                  <span className="font-bold text-geo-ink">요약:</span> {item.summary}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => copyUrl(item.url)}
                  className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm font-semibold text-geo-ink hover:bg-slate-50"
                >
                  <Copy size={15} aria-hidden="true" />
                  {copiedUrl === item.url ? "복사 완료" : "URL 복사"}
                </button>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-2 rounded-md bg-geo-ink px-3 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  <ExternalLink size={15} aria-hidden="true" />새 탭에서 열기
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
