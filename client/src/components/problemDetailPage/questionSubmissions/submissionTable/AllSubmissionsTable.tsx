import React, { useEffect } from "react";
import { useSubmissionStore } from "@/features/submissionStore";
import { useUserStore } from "@/features/userStore";
import SubmissionsTable from "./SubmissionsTable";
import SubmissionsAuthGate from "./SubmissionsAuthGate";

const AllSubmissionsTable: React.FC<{ problemTitle?: string }> = ({
  problemTitle,
}) => {
  const {
    allSubmissions,
    isLoading,
    error,
    allSubmissionsPagination,
    getAllSubmissions,
  } = useSubmissionStore();
  const { isUserAuthenticated } = useUserStore();

  // Fetch all submissions for a problem when the component mounts or when
  // page changes. Only fetches while logged in, mirroring
  // UserSubmissionsTable — the gated view below handles the logged-out
  // state instead of falling through to the loading/error/table branches.
  useEffect(() => {
    if (!isUserAuthenticated) return;
    if (problemTitle) {
      getAllSubmissions(problemTitle, allSubmissionsPagination.currentPage);
    }
  }, [
    allSubmissionsPagination.currentPage,
    getAllSubmissions,
    problemTitle,
    isUserAuthenticated,
  ]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!isUserAuthenticated ? (
        <SubmissionsAuthGate
          title="Log in to view submissions"
          description="Submission history is tied to your account. Log in or sign up to see it here."
        />
      ) : (
        <SubmissionsTable
          variant="all"
          submissions={allSubmissions}
          pagination={allSubmissionsPagination}
          isLoading={isLoading}
          error={error}
          onPageChange={(page) => {
            if (problemTitle) getAllSubmissions(problemTitle, page);
          }}
          emptyMessage="No submissions found for this problem."
        />
      )}
    </div>
  );
};

export default AllSubmissionsTable;
