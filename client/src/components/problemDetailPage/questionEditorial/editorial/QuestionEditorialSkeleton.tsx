import { Skeleton } from "@/components/ui/skeleton";

export function QuestionEditorialSkeleton() {
  return (
    <div className="h-full w-full overflow-y-auto">
      {/* Sticky approach switcher */}
      <div className="flex items-center gap-3 border-b border-black/10 dark:border-white/10 px-6 py-2">
        <Skeleton className="h-8 w-[26rem] max-w-full rounded-lg" />
      </div>

      <div className="px-6 pb-12 pt-5">
        {/* Title */}
        <Skeleton className="h-7 w-64 rounded-md" />

        {/* Video solution */}
        <div className="mt-6">
          <Skeleton className="mb-3 h-5 w-32 rounded" />
          <Skeleton className="aspect-video w-full rounded-xl" />
        </div>

        {/* Solution article label */}
        <Skeleton className="mb-4 mt-8 h-5 w-36 rounded" />

        {/* Approach block, repeated for brute force / better / optimal */}
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className={
              i > 1
                ? "mt-8 border-t border-black/10 dark:border-white/10 pt-8"
                : ""
            }
          >
            <Skeleton className="mb-2 h-5 w-24 rounded-md" />
            <Skeleton className="h-6 w-56 rounded" />

            {/* Intuition */}
            <Skeleton className="mb-2 mt-5 h-4 w-24 rounded" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-[90%] rounded" />
              <Skeleton className="h-4 w-[75%] rounded" />
              <Skeleton className="h-4 w-[82%] rounded" />
            </div>

            {/* Algorithm */}
            <Skeleton className="mb-2 mt-5 h-4 w-24 rounded" />
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-[85%] rounded" />
              <Skeleton className="h-4 w-[70%] rounded" />
            </div>

            {/* Implementation / CodeTabs */}
            <Skeleton className="mb-2 mt-5 h-4 w-32 rounded" />
            <Skeleton className="h-44 w-full rounded-xl" />

            {/* Complexity */}
            <Skeleton className="mb-2 mt-5 h-4 w-40 rounded" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
