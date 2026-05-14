import type { AnalysisResult } from "@/lib/types";

interface ScoreCardsProps {
  result: AnalysisResult;
}

const sectionLabels = {
  structure: "구조",
  content: "콘텐츠",
  multimodal: "멀티모달",
  technical: "기술",
};

// 총점과 4개 점수 영역을 기획서 8.1의 카드 형태로 요약한다.
export function ScoreCards({ result }: ScoreCardsProps) {
  const cards = [
    {
      label: "현재 점수",
      value: `${result.scores.current_total}/${result.scores.max_total}`,
      tone: "border-geo-current-border bg-geo-current-bg",
    },
    {
      label: "수정 후 예상",
      value: `${result.scores.after_fix_total}/${result.scores.max_total}`,
      tone: "border-geo-improved-border bg-geo-improved-bg",
    },
    {
      label: "통과 여부",
      value: result.scores.pass ? "PASS" : "개선 필요",
      tone: result.scores.pass
        ? "border-geo-improved-border bg-geo-improved-bg"
        : "border-geo-current-border bg-geo-current-bg",
    },
    {
      label: "상승 여지",
      value: `+${Math.max(0, result.scores.after_fix_total - result.scores.current_total)}pt`,
      tone: "border-geo-link-border bg-geo-link-bg",
    },
  ];

  return (
    <section className="grid gap-3 md:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className={`rounded-md border p-4 ${card.tone}`}>
          <p className="text-xs font-semibold text-slate-600">{card.label}</p>
          <p className="mt-2 text-2xl font-bold text-geo-ink">{card.value}</p>
        </div>
      ))}
      <div className="rounded-md border border-slate-200 bg-geo-card p-4 md:col-span-4">
        <div className="grid gap-3 sm:grid-cols-4">
          {Object.entries(result.scores.breakdown).map(([key, score]) => (
            <div key={key} className="rounded-md bg-slate-50 px-3 py-2">
              <p className="text-xs font-semibold text-slate-500">
                {sectionLabels[key as keyof typeof sectionLabels]}
              </p>
              <p className="mt-1 font-mono text-sm font-bold text-geo-ink">
                {score.current}/{score.max}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
