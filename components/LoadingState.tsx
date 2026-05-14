"use client";

import { useEffect, useState } from "react";

const loadingSteps = [
  { message: "페이지 크롤링 중...", from: 0 },
  { message: "내부 콘텐츠 DB 매칭 중...", from: 5 },
  { message: "GEO 기준으로 평가 중...", from: 7 },
  { message: "내부 링크 추천 정리 중...", from: 25 },
];

// 기획서 8.3 시퀀스에 맞춰 경과 시간별 분석 진행 메시지를 보여준다.
export function LoadingState() {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);

    return () => window.clearInterval(timer);
  }, []);

  const activeStep =
    [...loadingSteps].reverse().find((step) => elapsedSeconds >= step.from) ?? loadingSteps[0];

  return (
    <div className="rounded-md border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-geo-ink">{activeStep.message}</p>
        <span className="font-mono text-xs text-slate-500">{elapsedSeconds}s</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-geo-ink transition-all duration-500"
          style={{ width: `${Math.min(96, 18 + elapsedSeconds * 3)}%` }}
        />
      </div>
    </div>
  );
}
