import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "next/navigation";
import UserSubmissionsTable from "../submissionTable/UserSubmissionsTable";
import AllSubmissionsTable from "../submissionTable/AllSubmissionsTable";
import { useSubmissionStore } from "@/features/submissionStore";

type SubmissionTabsProps = {};

const TRIGGER_CLASS =
  "flex-1 gap-2 py-1.5 text-[13px] text-muted-foreground hover:text-foreground data-[state=active]:text-foreground data-[state=active]:shadow-sm";

// Counts are only known once a list has been loaded, so an unknown total
// shows no badge instead of a misleading 0
const CountBadge: React.FC<{ count: number | null }> = ({ count }) =>
  count ? (
    <span className="rounded-full bg-background px-1.5 text-[11.5px] text-muted-foreground">
      {count}
    </span>
  ) : null;

const SubmissionTabs: React.FC<SubmissionTabsProps> = () => {
  const searchParams = useSearchParams(); // Get search params
  const problemTitle: string | null = searchParams.get("title"); // Get the title query parameter
  const { submissionPagination, allSubmissionsPagination } =
    useSubmissionStore();

  return (
    <div className="h-full w-full overflow-hidden">
      <Tabs
        defaultValue="your-submissions"
        className="flex h-full w-full flex-col rounded-md "
      >
        <TabsList className="mx-4 mb-0 mt-3 flex h-auto shrink-0 bg-secondary p-1">
          <TabsTrigger value="your-submissions" className={TRIGGER_CLASS}>
            Your submissions
            <CountBadge count={submissionPagination.totalSubmissions} />
          </TabsTrigger>
          <TabsTrigger value="all-submissions" className={TRIGGER_CLASS}>
            All submissions
            <CountBadge count={allSubmissionsPagination.totalSubmissions} />
          </TabsTrigger>
        </TabsList>
        <div className="min-h-0 w-full flex-1">
          <TabsContent value="your-submissions" className="mt-0 h-full">
            <UserSubmissionsTable problemTitle={problemTitle ?? undefined} />
          </TabsContent>
          <TabsContent value="all-submissions" className="mt-0 h-full">
            <AllSubmissionsTable problemTitle={problemTitle ?? undefined} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
};

export default SubmissionTabs;
