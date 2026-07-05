interface PaginationProps {
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({
  currentPage,
  totalItems,
  itemsPerPage,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-center gap-2 mt-6">
      <button
        onClick={() => onPageChange(Math.max(0, currentPage - 1))}
        disabled={currentPage === 0}
        className="px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-slate-300 text-sm hover:bg-white/10 disabled:opacity-30 transition"
      >
        Prev
      </button>
      <div className="flex items-center gap-1">
        {Array.from({ length: totalPages }, (_, i) => (
          <button
            key={i}
            onClick={() => onPageChange(i)}
            className={`w-8 h-8 rounded-lg text-sm font-medium transition ${
              currentPage === i
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/30"
                : "bg-white/[0.03] border border-white/5 text-slate-400 hover:bg-white/5"
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <button
        onClick={() => onPageChange(Math.min(totalPages - 1, currentPage + 1))}
        disabled={currentPage === totalPages - 1}
        className="px-3 py-1.5 rounded-lg bg-white/[0.05] border border-white/10 text-slate-300 text-sm hover:bg-white/10 disabled:opacity-30 transition"
      >
        Next
      </button>
      <span className="text-xs text-slate-500 ml-2">
        {totalItems} total
      </span>
    </div>
  );
}
