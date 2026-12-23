import React, { useEffect } from "react";
import { useSubmissionStore } from "@/features/submissionStore";
import { useUserStore } from "@/features/userStore";
import SubmissionsTable from "./SubmissionsTable";
import SubmissionsAuthGate from "./SubmissionsAuthGate";

const UserSubmissionsTable: React.FC<{ problemTitle?: string }> = ({
  problemTitle,
}) => {
  const {
    userSubmissions,
    isLoading,
    error,
    submissionPagination,
    getUserSubmissions,
  } = useSubmissionStore();
  const { isUserAuthenticated } = useUserStore();

  // Fetch user submissions when the component mounts or when page changes.
  // Only fetches while logged in — "Your Submissions" is inherently
  // per-user data, so there's nothing to fetch (and no point hitting a
  // 401) while logged out. The gated view below handles that state
  // instead of falling through to the loading/error/table branches.
  useEffect(() => {
    if (!isUserAuthenticated) return;
    getUserSubmissions(submissionPagination.currentPage, problemTitle);
  }, [
    submissionPagination.currentPage,
    getUserSubmissions,
    problemTitle,
    isUserAuthenticated,
  ]);

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!isUserAuthenticated ? (
        <SubmissionsAuthGate
          title="Log in to view your submissions"
          description="Your submission history is tied to your account. Log in or sign up to see it here."
        />
      ) : (
        <SubmissionsTable
          variant="user"
          submissions={userSubmissions}
          pagination={submissionPagination}
          isLoading={isLoading}
          error={error}
          onPageChange={(page) => getUserSubmissions(page, problemTitle)}
          emptyMessage="No submissions found."
        />
      )}
    </div>
  );
};

export default UserSubmissionsTable;
