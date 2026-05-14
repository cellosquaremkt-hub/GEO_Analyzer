"use client";

import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AccordionItem } from "@/components/Dashboard/AccordionItem";
import { BottomNote } from "@/components/Dashboard/BottomNote";
import { InternalLinkPanel } from "@/components/Dashboard/InternalLinkPanel";
import { ScoreCards } from "@/components/Dashboard/ScoreCards";
import { ScoreDetail } from "@/components/Dashboard/ScoreDetail";
import type { AnalysisItem, AnalysisPriority, AnalysisResult } from "@/lib/types";

const RESULT_PREFIX = "geo-analyzer:result:";

const priorityLabels: Record<AnalysisPriority, string> = {
  must: "필수 항목",
  recommend: "권장 항목",
  enhance: "보강 항목",
};

// UTC ISO8601 저장값을 UI에서만 KST 기준으로 표시한다.
function formatKstDate(value: string): string {
  try {
    return new Intl.DateTimeFormat("ko-KR", {
      timeZone: "Asia/Seoul",
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

// LocalStorage에 저장된 분석 결과를 id 기반 네임스페이스 키로 읽는다.
function readStoredResult(id: string): AnalysisResult | null {
  try {
    const raw = window.localStorage.getItem(`${RESULT_PREFIX}${id}`);

    return raw ? (JSON.parse(raw) as AnalysisResult) : null;
  } catch {
    return null;
  }
}

// 현재 브라우저에 렌더링된 결과 페이지를 정적 HTML 파일로 다운로드한다.
function downloadCurrentHtml(id: string) {
  const html = `<!doctype html>${document.documentElement.outerHTML}`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = `geo-analysis-${id}.html`;
  anchor.click();
  window.URL.revokeObjectURL(url);
}

// 우선순위별로 개선 항목을 묶어 아코디언 렌더링에 사용한다.
function groupItems(items: AnalysisItem[]): Record<AnalysisPriority, AnalysisItem[]> {
  return {
    must: items.filter((item) => item.priority === "must"),
    recommend: items.filter((item) => item.priority === "recommend"),
    enhance: items.filter((item) => item.priority === "enhance"),
  };
}

export default function ResultPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setResult(readStoredResult(id));
    setLoaded(true);
  }, [id]);

  const groupedItems = useMemo(() => (result ? groupItems(result.items) : null), [result]);

  if (!loaded) {
    return (
      <main className="min-h-screen bg-geo-bg px-4 py-8 text-geo-ink">
        <div className="mx-auto max-w-5xl rounded-md bg-geo-card p-6">결과를 불러오는 중...</div>
      </main>
    );
  }

  if (!result || !groupedItems) {
    return (
      <main className="min-h-screen bg-geo-bg px-4 py-8 text-geo-ink">
        <div className="mx-auto max-w-3xl rounded-md border border-slate-200 bg-geo-card p-6">
          <h1 className="text-xl font-bold">저장된 분석 결과를 찾을 수 없습니다.</h1>
          <p className="mt-2 text-sm text-slate-600">
            LocalStorage에 해당 id의 결과가 없습니다. 입력 화면에서 다시 분석을 시작하세요.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-10 items-center rounded-md bg-geo-ink px-4 text-sm font-bold text-white"
          >
            입력 화면으로 이동
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-geo-bg px-4 py-6 text-geo-ink sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-geo-card p-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-300 text-geo-ink hover:bg-slate-50"
              aria-label="뒤로"
            >
              <ArrowLeft size={18} aria-hidden="true" />
            </Link>
            <div>
              <p className="text-xs font-semibold text-slate-500">GEO 실무 수정 가이드</p>
              <h1 className="text-lg font-bold text-geo-ink sm:text-xl">결과 대시보드</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() => downloadCurrentHtml(result.id)}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-geo-ink px-4 text-sm font-bold text-white hover:bg-slate-800"
          >
            <Download size={16} aria-hidden="true" />
            HTML 다운로드
          </button>
        </header>

        <section className="rounded-md border border-slate-200 bg-geo-card p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <p className="text-xs font-semibold text-slate-500">URL</p>
              <p className="mt-1 break-all text-sm font-semibold text-geo-ink">{result.url}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">콘텐츠 유형</p>
              <p className="mt-1 text-sm font-semibold text-geo-ink">
                {result.assumed.content_type || "미입력"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">분석 일시</p>
              <p className="mt-1 text-sm font-semibold text-geo-ink">
                {formatKstDate(result.analyzed_at)}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">타겟 키워드</p>
              <p className="mt-1 text-sm font-semibold text-geo-ink">
                {result.assumed.target_keyword || "미입력"}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">1순위 플랫폼</p>
              <p className="mt-1 text-sm font-semibold text-geo-ink">
                {result.assumed.target_platform || "미입력"}
              </p>
            </div>
          </div>
        </section>

        <ScoreCards result={result} />
        <ScoreDetail items={result.scores.detail} />

        <div className="space-y-3">
          {(["must", "recommend", "enhance"] as AnalysisPriority[]).map((priority) => (
            <AccordionItem
              key={priority}
              priority={priority}
              title={priorityLabels[priority]}
              items={groupedItems[priority]}
            />
          ))}
        </div>

        <InternalLinkPanel suggestions={result.internal_link_suggestions} />
        <BottomNote result={result} />
      </div>
    </main>
  );
}
