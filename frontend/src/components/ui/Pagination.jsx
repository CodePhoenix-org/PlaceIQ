import { Button } from "./Button";

export function Pagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizes = [15, 25, 50],
}) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  const pages = [];
  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, page + 2);
  for (let p = windowStart; p <= windowEnd; p += 1) {
    pages.push(p);
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 mt-4 border-t border-[#EFE7DA]">
      <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
        <span className="font-mono tabular-nums">
          Showing <strong className="text-stone-800">{start}–{end}</strong> of{" "}
          <strong className="text-stone-800">{totalItems}</strong>
        </span>
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span>Rows:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-lg border border-[#DDD3C4] bg-[#FAF6F0] px-2 py-1 text-xs font-mono font-semibold text-stone-800 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              {pageSizes.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            ← Prev
          </Button>

          {windowStart > 1 && (
            <>
              <button
                type="button"
                onClick={() => onPageChange(1)}
                className="w-8 h-8 rounded-full text-xs font-mono font-bold text-stone-600 hover:bg-[#EFE7DA] transition-colors cursor-pointer"
              >
                1
              </button>
              {windowStart > 2 && <span className="text-stone-400 text-xs px-1">…</span>}
            </>
          )}

          {pages.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              className={`w-8 h-8 rounded-full text-xs font-mono font-bold transition-colors cursor-pointer ${
                p === page
                  ? "bg-[#1B4332] text-[#FAF6F0] shadow-xs"
                  : "text-stone-600 hover:bg-[#EFE7DA]"
              }`}
            >
              {p}
            </button>
          ))}

          {windowEnd < totalPages && (
            <>
              {windowEnd < totalPages - 1 && (
                <span className="text-stone-400 text-xs px-1">…</span>
              )}
              <button
                type="button"
                onClick={() => onPageChange(totalPages)}
                className="w-8 h-8 rounded-full text-xs font-mono font-bold text-stone-600 hover:bg-[#EFE7DA] transition-colors cursor-pointer"
              >
                {totalPages}
              </button>
            </>
          )}

          <Button
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next →
          </Button>
        </div>
      )}
    </div>
  );
}

export default Pagination;
