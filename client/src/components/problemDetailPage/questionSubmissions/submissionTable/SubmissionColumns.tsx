import { ColumnDef } from "@tanstack/react-table";
import { Zap } from "lucide-react";
import { Submission } from "@/features/submissionStore";
import {
  InitialAvatar,
  LanguageBadge,
  SubmissionStatusPill,
  formatExactDate,
  formatMemory,
  formatRelativeDate,
} from "./submissionFormat";

// Values the cells need but can not compute from a single row. SubmissionsTable
// passes them to the table through `meta`.
export type SubmissionTableMeta = {
  totalSubmissions: number | null;
  page: number;
  pageSize: number;
  bestRuntime: number | null;
  bestMemory: number | null;
  maxRuntime: number;
  maxMemory: number;
  currentUserId?: number;
};

const getMeta = (table: { options: { meta?: unknown } }) =>
  table.options.meta as SubmissionTableMeta;

const Header = ({
  label,
  align = "left",
}: {
  label: string;
  align?: "left" | "right";
}) => (
  <div
    className={`text-[12.5px] font-medium text-muted-foreground ${
      align === "right" ? "text-right" : "text-left"
    }`}
  >
    {label}
  </div>
);

// Runtime and memory share the same look: the value with a thin bar under it
// that shows how it compares with the other rows on the page
const Metric = ({
  text,
  ratio,
  isBest,
  bestLabel,
}: {
  text: string;
  ratio: number;
  isBest: boolean;
  bestLabel: string;
}) => (
  <div className="flex flex-col items-end gap-1">
    <span className="inline-flex items-center gap-1 text-[13.5px]">
      {text}
      {isBest && (
        <Zap
          aria-label={bestLabel}
          className="h-3.5 w-3.5 text-brand"
          strokeWidth={2.4}
        />
      )}
    </span>
    <span className="h-[3px] w-14 overflow-hidden rounded-full bg-secondary">
      <span
        className={`block h-full rounded-full ${
          isBest ? "bg-brand" : "bg-muted-foreground opacity-60"
        }`}
        style={{ width: `${Math.min(100, Math.max(6, ratio * 100))}%` }}
      />
    </span>
  </div>
);

const attemptColumn: ColumnDef<Submission> = {
  id: "attempt",
  header: () => <Header label="Attempt" />,
  size: 80,
  cell: ({ row, table }) => {
    const meta = getMeta(table);
    // Newest first, so the first row of page 1 is the latest attempt. Falls
    // back to the row position until the total is known.
    const number =
      meta.totalSubmissions !== null
        ? meta.totalSubmissions - (meta.page - 1) * meta.pageSize - row.index
        : row.index + 1;
    return <span className="text-muted-foreground">#{number}</span>;
  },
};

const userColumn: ColumnDef<Submission> = {
  id: "user",
  header: () => <Header label="User" />,
  size: 170,
  cell: ({ row, table }) => {
    const name = row.original.user?.name ?? "Unknown";
    const isCurrentUser =
      getMeta(table).currentUserId !== undefined &&
      row.original.userId === getMeta(table).currentUserId;
    return (
      <span className="flex items-center gap-2.5">
        <InitialAvatar name={name} />
        <span className="truncate">{name}</span>
        {isCurrentUser && (
          <span className="text-[11.5px] font-medium text-brand">you</span>
        )}
      </span>
    );
  },
};

const statusColumn: ColumnDef<Submission> = {
  accessorKey: "status",
  header: () => <Header label="Status" />,
  size: 170,
  cell: ({ row }) => <SubmissionStatusPill status={row.original.status} />,
};

const languageColumn: ColumnDef<Submission> = {
  accessorKey: "language",
  header: () => <Header label="Language" />,
  size: 110,
  cell: ({ row }) => <LanguageBadge language={row.original.language} />,
};

const runtimeColumn: ColumnDef<Submission> = {
  accessorKey: "runtime",
  header: () => <Header label="Runtime" align="right" />,
  size: 110,
  cell: ({ row, table }) => {
    const meta = getMeta(table);
    const runtime = row.original.runtime;
    return (
      <Metric
        text={`${runtime} ms`}
        ratio={meta.maxRuntime > 0 ? runtime / meta.maxRuntime : 0}
        isBest={
          row.original.status === "accepted" && runtime === meta.bestRuntime
        }
        bestLabel="Best runtime"
      />
    );
  },
};

const memoryColumn: ColumnDef<Submission> = {
  accessorKey: "memory",
  header: () => <Header label="Memory" align="right" />,
  size: 110,
  cell: ({ row, table }) => {
    const meta = getMeta(table);
    const memory = row.original.memory;
    return (
      <Metric
        text={formatMemory(memory)}
        ratio={meta.maxMemory > 0 ? memory / meta.maxMemory : 0}
        isBest={
          row.original.status === "accepted" && memory === meta.bestMemory
        }
        bestLabel="Best memory"
      />
    );
  },
};

const testCasesColumn: ColumnDef<Submission> = {
  accessorKey: "testCasesPassed",
  header: () => <Header label="Test cases" align="right" />,
  size: 120,
  cell: ({ row }) => {
    const { testCasesPassed, totalTestCases } = row.original;
    const ratio = totalTestCases > 0 ? testCasesPassed / totalTestCases : 0;
    const allPassed = totalTestCases > 0 && testCasesPassed === totalTestCases;
    return (
      <div className="flex items-center justify-end gap-2.5">
        <span className="text-[13.5px]">
          {testCasesPassed}/{totalTestCases}
        </span>
        <span
          className={`h-1 w-11 overflow-hidden rounded-full ${
            allPassed ? "bg-red-500/15" : "bg-secondary"
          }`}
        >
          <span
            className={`block h-full rounded-full ${
              allPassed ? "bg-green-500" : "bg-yellow-500"
            }`}
            style={{ width: `${ratio * 100}%` }}
          />
        </span>
      </div>
    );
  },
};

const submittedColumn: ColumnDef<Submission> = {
  accessorKey: "createdAt",
  header: () => <Header label="Submitted" />,
  size: 130,
  cell: ({ row }) => (
    <span
      className="text-muted-foreground"
      title={formatExactDate(row.original.createdAt)}
    >
      {formatRelativeDate(row.original.createdAt)}
    </span>
  ),
};

export const SubmissionColumns: ColumnDef<Submission>[] = [
  attemptColumn,
  statusColumn,
  languageColumn,
  runtimeColumn,
  memoryColumn,
  testCasesColumn,
  submittedColumn,
];

export const allSubmissionsColumns: ColumnDef<Submission>[] = [
  userColumn,
  statusColumn,
  languageColumn,
  runtimeColumn,
  memoryColumn,
  testCasesColumn,
  submittedColumn,
];
