interface CompareGridProps {
  current: string;
  improvement: string;
}

// 현재 상태와 개선안을 2열로 나란히 보여줘 수정 방향을 빠르게 비교하게 한다.
export function CompareGrid({ current, improvement }: CompareGridProps) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div className="rounded-md border border-geo-current-border bg-geo-current-bg p-3">
        <p className="mb-2 text-xs font-bold text-geo-must-text">현재</p>
        <p className="text-sm leading-6 text-slate-700">{current}</p>
      </div>
      <div className="rounded-md border border-geo-improved-border bg-geo-improved-bg p-3">
        <p className="mb-2 text-xs font-bold text-green-700">개선</p>
        <p className="text-sm leading-6 text-slate-700">{improvement}</p>
      </div>
    </div>
  );
}
