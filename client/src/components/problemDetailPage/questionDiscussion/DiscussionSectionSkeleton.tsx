import { Skeleton } from "@/components/ui/skeleton";

export function PostCardSkeleton() {
  return (
    <div className="flex w-full flex-row gap-3 rounded-xl px-3 py-3">
      {/* Avatar */}
      <Skeleton className="mt-0.5 h-9 w-9 flex-shrink-0 rounded-full" />

      {/* Content */}
      <div className="flex flex-1 flex-col gap-2">
        {/* Author name */}
        <Skeleton className="h-3 w-24 rounded" />
        {/* Post title */}
        <Skeleton className="h-5 w-[65%] rounded" />
        {/* Tags row */}
        <div className="flex flex-row flex-wrap gap-1.5">
          <Skeleton className="h-5 w-20 rounded-md" />
          <Skeleton className="h-5 w-24 rounded-md" />
          <Skeleton className="h-5 w-16 rounded-md" />
        </div>
        {/* Footer reactions */}
        <div className="mt-1 flex flex-row gap-3">
          <Skeleton className="h-6 w-12 rounded-md" />
          <Skeleton className="h-6 w-12 rounded-md" />
          <Skeleton className="h-6 w-12 rounded-md" />
        </div>
      </div>
    </div>
  );
}

export function DiscussionSectionSkeleton() {
  return (
    <div className="flex h-full w-full flex-col gap-2 px-3">
      {/* TopSection — search bar */}
      <div className="flex h-[50px] items-center">
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>

      {/* MiddleSection */}
      <div className="flex h-[90px] flex-col gap-2">
        {/* PostsTags — tag pills */}
        <div className="flex h-3/5 items-center overflow-hidden">
          <div className="flex flex-row gap-2">
            {[72, 88, 112, 128, 104, 120, 96].map((w, i) => (
              <Skeleton
                key={i}
                className="h-7 flex-shrink-0 rounded-full"
                style={{ width: w }}
              />
            ))}
          </div>
        </div>

        {/* ShareSolution — status + submit button */}
        <div className="flex h-2/5 items-center">
          <div className="flex w-full flex-row items-center gap-3 rounded-xl bg-muted px-3 py-2">
            <Skeleton className="h-5 w-5 flex-shrink-0 rounded" />
            <Skeleton className="h-4 w-56 rounded" />
            <Skeleton className="ml-auto h-7 w-40 rounded-xl" />
          </div>
        </div>
      </div>

      {/* BottomSection — post cards */}
      <div className="flex-1 overflow-hidden">
        <div className="mt-1 flex flex-col gap-1">
          {[1, 2, 3, 4].map((i) => (
            <PostCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
