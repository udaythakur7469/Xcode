import { Skeleton } from "@/components/helperComponents/aiChatDialog/motionPrimitives";
import type { SearchScope } from "@/features/chatStore";

interface NodeTreeSkeletonProps {
  scope: SearchScope;
}

const NodeTreeSkeleton = ({ scope }: NodeTreeSkeletonProps) => (
  <div
    role="status"
    aria-label={`Loading ${scope === "chat" ? "this chat" : "all chats"} node tree`}
    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-background/70"
  >
    {scope === "chat" ? (
      <div aria-hidden="true" className="relative h-64 w-full max-w-xl">
        <Skeleton className="absolute left-1/2 top-5 h-12 w-12 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute left-1/2 top-[68px] h-8 w-0.5 -translate-x-1/2 rounded-none" />
        <Skeleton className="absolute left-[24%] right-[24%] top-[100px] h-0.5 rounded-none" />
        <Skeleton className="absolute left-[24%] top-[100px] h-8 w-0.5 rounded-none" />
        <Skeleton className="absolute left-1/2 top-[100px] h-8 w-0.5 -translate-x-1/2 rounded-none" />
        <Skeleton className="absolute right-[24%] top-[100px] h-8 w-0.5 rounded-none" />
        <Skeleton className="absolute left-[24%] top-[128px] h-12 w-12 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute left-1/2 top-[128px] h-12 w-12 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute right-[24%] top-[128px] h-12 w-12 translate-x-1/2 rounded-full" />
      </div>
    ) : (
      <div aria-hidden="true" className="relative h-64 w-full max-w-xl">
        <Skeleton className="absolute left-1/2 top-3 h-10 w-40 -translate-x-1/2 rounded-lg" />
        <Skeleton className="absolute left-1/2 top-[52px] h-8 w-0.5 -translate-x-1/2 rounded-none" />
        <Skeleton className="absolute left-[25%] right-[25%] top-[84px] h-0.5 rounded-none" />
        <Skeleton className="absolute left-[25%] top-[84px] h-6 w-0.5 rounded-none" />
        <Skeleton className="absolute right-[25%] top-[84px] h-6 w-0.5 rounded-none" />
        <Skeleton className="absolute left-[25%] top-[108px] h-10 w-36 -translate-x-1/2 rounded-lg" />
        <Skeleton className="absolute right-[25%] top-[108px] h-10 w-36 translate-x-1/2 rounded-lg" />
        <Skeleton className="absolute left-[25%] top-[148px] h-6 w-0.5 rounded-none" />
        <Skeleton className="absolute right-[25%] top-[148px] h-6 w-0.5 rounded-none" />
        <Skeleton className="absolute left-[16%] top-[172px] h-12 w-12 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute left-[34%] top-[172px] h-12 w-12 -translate-x-1/2 rounded-full" />
        <Skeleton className="absolute right-[16%] top-[172px] h-12 w-12 translate-x-1/2 rounded-full" />
        <Skeleton className="absolute right-[34%] top-[172px] h-12 w-12 translate-x-1/2 rounded-full" />
      </div>
    )}
  </div>
);

export default NodeTreeSkeleton;
