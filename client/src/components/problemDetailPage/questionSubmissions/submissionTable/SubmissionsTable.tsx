import React, { useMemo, useState } from "react";
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { Submission } from "@/features/submissionStore";
import { useUserStore } from "@/features/userStore";
import CodeDialog from "../dialogBoxes/CodeDialog";
import {
  AllSubmissionsTableSkeleton,
  SubmissionRowsSkeleton,
  UserSubmissionsTableSkeleton,
} from "./SubmissionTableSkeleton";
import { SUBMISSIONS_PAGE_SIZE, formatMemory } from "./submissionFormat";
import {
  SubmissionTableMeta,
  SubmissionColumns,
  allSubmissionsColumns,
} from "./SubmissionColumns";

type Pagination = {
  currentPage: number;
  totalPages: number | null;
  totalSubmissions: number | null;
};

type SubmissionsTableProps = {
  variant: "user" | "all";
  submissions: Submission[];
  pagination: Pagination;
  isLoading: boolean;
  error: string | null;
  onPageChange: (page: number) => void;
  emptyMessage: string;
};

type StatusFilter =
  | "all"
  | "accepted"
  | "wrong_answer"
  | "time_limit_exceeded"
  | "other";

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "accepted", label: "Accepted" },
  { value: "wrong_answer", label: "Wrong answer" },
  { value: "time_limit_exceeded", label: "Time limit" },
  { value: "other", label: "Errors" },
];

const matchesStatus = (submission: Submission, filter: StatusFilter) => {
  if (filter === "all") return true;
  if (filter === "other") {
    return !["accepted", "wrong_answer", "time_limit_exceeded"].includes(
      submission.status,
    );
  }
  return submission.status === filter;
};

const median = (values: number[]): number | null => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const SummaryCard: React.FC<{
  value: React.ReactNode;
  unit?: string;
  label: string;
  highlight?: boolean;
}> = ({ value, unit, label, highlight = false }) => (
  <div className="rounded-xl border border-black/10 dark:border-white/10 bg-secondary px-3.5 py-3">
    <p
      className={`flex items-baseline gap-1 text-xl font-semibold tracking-tight ${
        highlight ? "text-brand" : ""
      }`}
    >
      {value}
      {unit && (
        <span className="text-xs font-medium text-muted-foreground">
          {unit}
        </span>
      )}
    </p>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

const SubmissionsTable: React.FC<SubmissionsTableProps> = ({
  variant,
  submissions,
  pagination,
  isLoading,
  error,
  onPageChange,
  emptyMessage,
}) => {
  const { userData } = useUserStore();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [userQuery, setUserQuery] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const columns: ColumnDef<Submission>[] =
    variant === "user" ? SubmissionColumns : allSubmissionsColumns;

  const languages = useMemo(
    () => Array.from(new Set(submissions.map((s) => s.language))).sort(),
    [submissions],
  );

  // Filters work on the submissions of the page that is loaded. The backend
  // paginates, so nothing outside the current page is available to filter.
  const visibleSubmissions = useMemo(() => {
    const query = userQuery.trim().toLowerCase();
    return submissions.filter(
      (submission) =>
        matchesStatus(submission, statusFilter) &&
        (languageFilter === "all" || submission.language === languageFilter) &&
        (!query || (submission.user?.name ?? "").toLowerCase().includes(query)),
    );
  }, [submissions, statusFilter, languageFilter, userQuery]);

  const stats = useMemo(() => {
    const accepted = submissions.filter((s) => s.status === "accepted");
    return {
      acceptedCount: accepted.length,
      bestRuntime: accepted.length
        ? Math.min(...accepted.map((s) => s.runtime))
        : null,
      bestMemory: accepted.length
        ? Math.min(...accepted.map((s) => s.memory))
        : null,
      medianRuntime: median(accepted.map((s) => s.runtime)),
      acceptanceRate: submissions.length
        ? Math.round((accepted.length / submissions.length) * 100)
        : 0,
      languageCount: languages.length,
    };
  }, [submissions, languages]);

  const meta: SubmissionTableMeta = {
    totalSubmissions: pagination.totalSubmissions,
    page: pagination.currentPage,
    pageSize: SUBMISSIONS_PAGE_SIZE,
    bestRuntime: stats.bestRuntime,
    bestMemory: stats.bestMemory,
    maxRuntime: Math.max(0, ...visibleSubmissions.map((s) => s.runtime)),
    maxMemory: Math.max(0, ...visibleSubmissions.map((s) => s.memory)),
    currentUserId: userData?.id,
  };

  const table = useReactTable({
    data: visibleSubmissions,
    columns,
    getCoreRowModel: getCoreRowModel(),
    meta,
  });

  const selectedIndex = visibleSubmissions.findIndex(
    (s) => s.id === selectedId,
  );
  const selectedSubmission =
    selectedIndex >= 0 ? visibleSubmissions[selectedIndex] : null;

  const totalPages = pagination.totalPages || 1;
  const total = pagination.totalSubmissions ?? submissions.length;
  const rangeStart = submissions.length
    ? (pagination.currentPage - 1) * SUBMISSIONS_PAGE_SIZE + 1
    : 0;
  const rangeEnd = rangeStart ? rangeStart + submissions.length - 1 : 0;

  const hasActiveFilters =
    statusFilter !== "all" || languageFilter !== "all" || userQuery !== "";

  const clearFilters = () => {
    setStatusFilter("all");
    setLanguageFilter("all");
    setUserQuery("");
  };

  // First load, nothing to show yet
  if (isLoading && submissions.length === 0) {
    return variant === "user" ? (
      <UserSubmissionsTableSkeleton />
    ) : (
      <AllSubmissionsTableSkeleton />
    );
  }

  if (error) {
    return (
      <div className="flex h-full items-center justify-center px-6">
        <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-500">
          Error: {error}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-full min-h-0 w-full flex-col">
        {/* Summary of the loaded page */}
        <div className="grid grid-cols-2 gap-2.5 px-4 pt-3 sm:grid-cols-4">
          {variant === "user" ? (
            <>
              <SummaryCard value={total} label="Attempts" />
              <SummaryCard
                value={stats.acceptedCount}
                label="Accepted on this page"
                highlight
              />
              <SummaryCard
                value={stats.bestRuntime ?? "–"}
                unit={stats.bestRuntime !== null ? "ms" : undefined}
                label="Best runtime on this page"
              />
              <SummaryCard
                value={
                  stats.bestMemory !== null
                    ? formatMemory(stats.bestMemory)
                    : "–"
                }
                label="Best memory on this page"
              />
            </>
          ) : (
            <>
              <SummaryCard value={total} label="Submissions" />
              <SummaryCard
                value={stats.acceptanceRate}
                unit="%"
                label="Acceptance on this page"
                highlight
              />
              <SummaryCard
                value={stats.medianRuntime ?? "–"}
                unit={stats.medianRuntime !== null ? "ms" : undefined}
                label="Median runtime on this page"
              />
              <SummaryCard
                value={stats.languageCount}
                label="Languages on this page"
              />
            </>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter by status"
          >
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                aria-pressed={statusFilter === filter.value}
                className={`rounded-full border px-3 py-1 text-[12.5px] transition-colors ${
                  statusFilter === filter.value
                    ? "border-transparent bg-brand-muted font-semibold text-brand"
                    : "border-black/10 dark:border-white/10 text-muted-foreground hover:border-black/25 dark:hover:border-white/25 hover:text-foreground"
                }`}
              >
                {filter.label}
                <span className="ml-1.5 opacity-70">
                  {
                    submissions.filter((s) => matchesStatus(s, filter.value))
                      .length
                  }
                </span>
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {variant === "all" && (
              <label className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  value={userQuery}
                  onChange={(event) => setUserQuery(event.target.value)}
                  placeholder="Find user"
                  aria-label="Find user"
                  className="h-8 w-36 rounded-lg border border-black/10 dark:border-white/10 bg-secondary pl-8 pr-2 text-[13px] placeholder:text-muted-foreground focus:border-brand focus:outline-none"
                />
              </label>
            )}
            <select
              value={languageFilter}
              onChange={(event) => setLanguageFilter(event.target.value)}
              aria-label="Filter by language"
              className="h-8 rounded-lg border border-black/10 dark:border-white/10 bg-secondary px-2 text-[13px] focus:border-brand focus:outline-none"
            >
              <option value="all">All languages</option>
              {languages.map((language) => (
                <option key={language} value={language}>
                  {language}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          {isLoading ? (
            <SubmissionRowsSkeleton columns={columns.length} />
          ) : visibleSubmissions.length === 0 ? (
            <div className="flex h-full min-h-[200px] flex-col items-center justify-center gap-2 text-center">
              <p className="text-sm font-semibold">
                {submissions.length > 0
                  ? "No submissions match these filters"
                  : emptyMessage}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-lg border border-black/10 dark:border-white/10 px-3 py-1.5 text-[12.5px] font-medium transition-colors hover:bg-secondary"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <Table className="w-full">
              <TableHeader>
                {table.getHeaderGroups().map((headerGroup) => (
                  <TableRow
                    key={headerGroup.id}
                    className="hover:bg-transparent"
                  >
                    {headerGroup.headers.map((header) => (
                      <TableHead
                        key={header.id}
                        style={{ width: `${header.getSize()}px` }}
                        className="sticky top-0 z-10 h-10 bg-background px-3"
                      >
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </TableHead>
                    ))}
                  </TableRow>
                ))}
              </TableHeader>
              <TableBody>
                {table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    tabIndex={0}
                    aria-label="View submitted code"
                    className="cursor-pointer border-black/10 dark:border-white/10 transition-colors hover:bg-secondary focus-visible:bg-secondary focus-visible:outline-none"
                    onClick={() => setSelectedId(row.original.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedId(row.original.id);
                      }
                    }}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        style={{ width: `${cell.column.getSize()}px` }}
                        className="h-12 whitespace-nowrap px-3 py-0"
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext(),
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>

        {/* Pagination */}
        {submissions.length > 0 && (
          <div className="flex items-center justify-between border-t border-black/10 dark:border-white/10 px-4 py-2.5 text-[12.5px] text-muted-foreground">
            <span>
              {rangeStart}–{rangeEnd} of {total}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPageChange(pagination.currentPage - 1)}
                disabled={pagination.currentPage === 1 || isLoading}
                aria-label="Previous page"
                className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-1">
                Page {pagination.currentPage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => onPageChange(pagination.currentPage + 1)}
                disabled={
                  pagination.currentPage === pagination.totalPages ||
                  !pagination.totalPages ||
                  isLoading
                }
                aria-label="Next page"
                className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-secondary hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <CodeDialog
        isOpen={selectedSubmission !== null}
        onClose={() => setSelectedId(null)}
        submission={selectedSubmission}
        onPrevious={
          selectedIndex > 0
            ? () => setSelectedId(visibleSubmissions[selectedIndex - 1].id)
            : undefined
        }
        onNext={
          selectedIndex >= 0 && selectedIndex < visibleSubmissions.length - 1
            ? () => setSelectedId(visibleSubmissions[selectedIndex + 1].id)
            : undefined
        }
      />
    </>
  );
};

export default SubmissionsTable;
