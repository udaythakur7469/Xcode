import { Skeleton } from "@/components/ui/skeleton";

export function QuestionDataSkeleton() {
  return (
    <div className="h-full w-full overflow-y-auto px-6 pb-10 pt-5">
      {/* Title row */}
      <Skeleton className="h-7 w-72 max-w-full rounded-md" />

      {/* Difficulty pill, tags and action chips */}
      <div className="mt-4 flex flex-row flex-wrap items-center gap-2">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-6 w-16 rounded-md" />
        <Skeleton className="h-6 w-24 rounded-md" />
        <div className="ml-auto flex flex-row items-center gap-2">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-7 w-14 rounded-full" />
          <Skeleton className="h-7 w-12 rounded-full" />
          <Skeleton className="h-7 w-16 rounded-full" />
        </div>
      </div>

      {/* Description lines */}
      <div className="mt-6 flex max-w-[70ch] flex-col gap-3">
        <Skeleton className="h-4 w-[92%] rounded" />
        <Skeleton className="h-4 w-[78%] rounded" />
        <Skeleton className="h-4 w-[85%] rounded" />
        <Skeleton className="h-4 w-[40%] rounded" />
      </div>

      {/* Examples section */}
      <div className="mt-8">
        <Skeleton className="mb-3 h-5 w-24 rounded" />
        {[1, 2].map((i) => (
          <div
            key={i}
            className="mb-3 rounded-xl border border-black/10 dark:border-white/10 bg-secondary p-4"
          >
            <Skeleton className="mb-3 h-4 w-24 rounded" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-[60%] rounded" />
              <Skeleton className="h-4 w-[35%] rounded" />
              <Skeleton className="h-4 w-[75%] rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Constraints section */}
      <div className="mt-8">
        <Skeleton className="mb-3 h-5 w-28 rounded" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-[44%] rounded" />
          <Skeleton className="h-5 w-[38%] rounded" />
          <Skeleton className="h-5 w-[42%] rounded" />
          <Skeleton className="h-5 w-[50%] rounded" />
        </div>
      </div>
    </div>
  );
}
