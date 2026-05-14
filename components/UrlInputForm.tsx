"use client";

import { ChevronDown, History, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoadingState } from "@/components/LoadingState";
import type { AnalysisResult } from "@/lib/types";

const RECENT_KEY = "geo-analyzer:recent";
const RESULT_PREFIX = "geo-analyzer:result:";

interface RecentResult {
  id: string;
  url: string;
  analyzed_at: string;
}

// 분석 결과를 네임스페이스 키로 저장하고 최근 10건 인덱스를 갱신한다.
function saveAnalysisResult(result: AnalysisResult) {
  window.localStorage.setItem(`${RESULT_PREFIX}${result.id}`, JSON.stringify(result));

  const previous = readRecentResults();
  const next = [
    { id: result.id, url: result.url, analyzed_at: result.analyzed_at },
    ...previous.filter((item) => item.id !== result.id),
  ].slice(0, 10);

  window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
}

// 최근 분석 목록은 입력 화면 헤더의 히스토리 영역에서 재사용한다.
function readRecentResults(): RecentResult[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);

    return raw ? (JSON.parse(raw) as RecentResult[]) : [];
  } catch {
    return [];
  }
}

// URL 입력과 선택 정보를 받아 분석 API를 호출하고 결과 페이지로 이동한다.
export function UrlInputForm() {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [contentType, setContentType] = useState("");
  const [targetKeyword, setTargetKeyword] = useState("");
  const [targetPlatform, setTargetPlatform] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [recentResults, setRecentResults] = useState<RecentResult[]>([]);

  useEffect(() => {
    setRecentResults(readRecentResults());
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          options: {
            contentType,
            targetKeyword,
            targetPlatform,
          },
        }),
      });
      const data = (await response.json()) as
        | { result: AnalysisResult }
        | { error: { code: string; message: string } };

      if (!response.ok || !("result" in data)) {
        throw new Error("error" in data ? data.error.message : "분석 요청에 실패했습니다.");
      }

      saveAnalysisResult(data.result);
      router.push(`/result/${data.result.id}`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "알 수 없는 오류가 발생했습니다.");
      setIsLoading(false);
    }
  }

  return (
    <section className="rounded-md border border-slate-200 bg-geo-card p-5 shadow-sm sm:p-7">
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">GEO Analyzer</p>
          <h1 className="mt-1 text-2xl font-bold tracking-normal text-geo-ink sm:text-3xl">
            분석할 페이지 URL을 입력하세요
          </h1>
        </div>
        <div className="min-w-28 rounded-md border border-slate-200 px-3 py-2 text-right">
          <div className="flex items-center justify-end gap-1 text-xs font-semibold text-slate-500">
            <History size={14} aria-hidden="true" />
            히스토리
          </div>
          <p className="mt-1 text-lg font-bold text-geo-ink">{recentResults.length}</p>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-geo-ink">URL</span>
          <input
            required
            type="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://example.com/blog/post"
            className="h-12 w-full rounded-md border border-slate-300 bg-white px-4 text-base outline-none transition focus:border-geo-ink focus:ring-2 focus:ring-slate-200"
          />
        </label>

        <div className="rounded-md border border-slate-200">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            className="flex h-12 w-full items-center justify-between px-4 text-left text-sm font-semibold text-geo-ink"
          >
            <span>추가 정보 (선택 - 미입력 시 자동 추정)</span>
            <ChevronDown
              size={18}
              className={expanded ? "rotate-180 transition" : "transition"}
              aria-hidden="true"
            />
          </button>
          {expanded ? (
            <div className="grid gap-4 border-t border-slate-200 p-4 sm:grid-cols-3">
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-slate-600">콘텐츠 유형</span>
                <select
                  value={contentType}
                  onChange={(event) => setContentType(event.target.value)}
                  className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">미입력</option>
                  <option value="블로그">블로그</option>
                  <option value="용어집">용어집</option>
                  <option value="전문가 컬럼">전문가 컬럼</option>
                  <option value="랜딩 페이지">랜딩 페이지</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-slate-600">타겟 키워드</span>
                <input
                  value={targetKeyword}
                  onChange={(event) => setTargetKeyword(event.target.value)}
                  className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                  placeholder="예: 크로스보더 물류"
                />
              </label>
              <label className="block">
                <span className="mb-2 block text-xs font-semibold text-slate-600">1순위 플랫폼</span>
                <select
                  value={targetPlatform}
                  onChange={(event) => setTargetPlatform(event.target.value)}
                  className="h-11 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="">미입력</option>
                  <option value="Google AI Overviews">Google AI Overviews</option>
                  <option value="ChatGPT Search">ChatGPT Search</option>
                  <option value="Perplexity">Perplexity</option>
                  <option value="Claude">Claude</option>
                  <option value="네이버 AI 검색">네이버 AI 검색</option>
                </select>
              </label>
            </div>
          ) : null}
        </div>

        {isLoading ? <LoadingState /> : null}

        {errorMessage ? (
          <p className="rounded-md border border-geo-current-border bg-geo-current-bg px-4 py-3 text-sm font-medium text-geo-must-text">
            {errorMessage}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={isLoading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-geo-ink px-5 text-sm font-bold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Search size={18} aria-hidden="true" />
          GEO 분석 시작
        </button>
      </form>

      {recentResults.length > 0 ? (
        <div className="mt-6 border-t border-slate-200 pt-4">
          <p className="mb-2 text-xs font-semibold text-slate-500">최근 분석</p>
          <div className="space-y-2">
            {recentResults.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => router.push(`/result/${item.id}`)}
                className="block w-full truncate rounded-md border border-slate-200 px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                {item.url}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
