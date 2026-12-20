import { Skeleton } from "@/components/ui/skeleton";

// Rows only. Used inside the table while another page is loading, so the
// summary, filters and pagination stay on screen.
export function SubmissionRowsSkeleton({
  columns,
  rows = 6,
}: {
  columns: number;
  rows?: number;
}) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div
          key={rowIndex}
          className="flex h-12 items-center gap-6 border-b border-black/10 dark:border-white/10 px-3"
        >
          {Array.from({ length: columns }).map((__, columnIndex) => (
            <Skeleton
              key={columnIndex}
              className={`h-4 rounded ${
                columnIndex === 1 ? "w-24 rounded-full" : "w-16"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

// Whole tab, used on the very first load when there is no data yet
function SubmissionTableSkeleton({ columns }: { columns: number }) {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-2.5 px-4 pt-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl border border-black/10 dark:border-white/10 bg-secondary px-3.5 py-3"
          >
            <Skeleton className="h-5 w-12 rounded" />
            <Skeleton className="mt-2 h-3 w-20 rounded" />
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex items-center gap-2 px-4 py-3">
        {[56, 80, 104, 88, 64].map((w, i) => (
          <Skeleton key={i} className="h-7 rounded-full" style={{ width: w }} />
        ))}
        <Skeleton className="ml-auto h-8 w-32 rounded-lg" />
      </div>

      {/* Rows */}
      <div className="flex-1 overflow-hidden px-4">
        <SubmissionRowsSkeleton columns={columns} />
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between border-t border-black/10 dark:border-white/10 px-4 py-2.5">
        <Skeleton className="h-4 w-24 rounded" />
        <Skeleton className="h-8 w-32 rounded-lg" />
      </div>
    </div>
  );
}

export function UserSubmissionsTableSkeleton() {
  return <SubmissionTableSkeleton columns={7} />;
}

export function AllSubmissionsTableSkeleton() {
  return <SubmissionTableSkeleton columns={7} />;
}
