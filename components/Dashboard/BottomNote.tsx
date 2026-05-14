import type { AnalysisResult } from "@/lib/types";

interface BottomNoteProps {
  result: AnalysisResult;
}

// 분석 하단에는 실행 요약과 AI가 임의 추정한 입력값을 분리해 투명하게 표시한다.
export function BottomNote({ result }: BottomNoteProps) {
  return (
    <section className="grid gap-3 md:grid-cols-2">
      <div className="rounded-md border border-slate-200 bg-geo-card p-4">
        <h2 className="font-bold text-geo-ink">하단 요약</h2>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          현재 점수는 {result.scores.current_total}점이며, 제안 반영 후{" "}
          {result.scores.after_fix_total}점까지 개선될 수 있습니다. 우선순위가 높은 항목부터
          적용하면 내부 링크 추천과 GEO 구조 개선을 함께 진행할 수 있습니다.
        </p>
      </div>
      <div className="rounded-md border border-slate-200 bg-geo-card p-4">
        <h2 className="font-bold text-geo-ink">임의 추정 박스</h2>
        <dl className="mt-2 space-y-2 text-sm text-slate-700">
          <div className="flex justify-between gap-4">
            <dt className="font-semibold text-slate-500">콘텐츠 유형</dt>
            <dd className="text-right">{result.assumed.content_type || "미입력"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-semibold text-slate-500">타겟 키워드</dt>
            <dd className="text-right">{result.assumed.target_keyword || "미입력"}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="font-semibold text-slate-500">1순위 플랫폼</dt>
            <dd className="text-right">{result.assumed.target_platform || "미입력"}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
