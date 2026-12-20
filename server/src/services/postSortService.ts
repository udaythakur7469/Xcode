import { Prisma } from "@prisma/client";
import prisma from "../configs/db.js";

/**
 * Orderings the discussion list can be requested in.
 *
 * - relevance: best match first while searching. With no search text there is
 *   nothing to match, so it is the normal feed order (newest first).
 * - newest / oldest: by creation date.
 * - liked / disliked / commented: by reaction and comment counts.
 * - viewed: by the number of times the full post was opened.
 */
export const POST_SORTS = [
  "relevance",
  "newest",
  "oldest",
  "liked",
  "disliked",
  "commented",
  "viewed",
] as const;

export type PostSort = (typeof POST_SORTS)[number];

/** Unknown or missing values fall back to "relevance", the default. */
export const parsePostSort = (value: unknown): PostSort =>
  typeof value === "string" && (POST_SORTS as readonly string[]).includes(value)
    ? (value as PostSort)
    : "relevance";

/**
 * "newest" and "relevance without a search text" are the order the list always
 * had (createdAt descending, paged with the id of the last post as cursor).
 * They keep that code path unchanged. Every other ordering is computed in SQL
 * and paged with an offset.
 */
export const usesLegacyOrder = (sort: PostSort, hasQuery: boolean): boolean =>
  sort === "newest" || (sort === "relevance" && !hasQuery);

// LIKE treats % and _ as wildcards. Escape them (and the escape character) so
// the user's text is always matched literally.
const escapeLike = (text: string): string => text.replace(/[\\%_]/g, "\\$&");

type SortedPostIdsParams = {
  /** Limit the list to one problem. Leave out to search every problem. */
  problemId?: number;
  /** Search text, matched against the title and the tags. */
  query?: string;
  sort: PostSort;
  offset: number;
  limit: number;
};

/**
 * Returns the ids of one page of posts, already in the requested order.
 * Callers load the post data for these ids with Prisma and keep this order.
 */
export const getSortedPostIds = async ({
  problemId,
  query,
  sort,
  offset,
  limit,
}: SortedPostIdsParams): Promise<number[]> => {
  const text = query?.trim();
  const contains = text ? `%${escapeLike(text)}%` : null;
  const startsWith = text ? `${escapeLike(text)}%` : null;

  const problemFilter =
    problemId !== undefined
      ? Prisma.sql`AND p."problemId" = ${problemId}`
      : Prisma.empty;

  const searchFilter = text
    ? Prisma.sql`AND (
        p."title" ILIKE ${contains}
        OR EXISTS (
          SELECT 1 FROM "PostTags" t
          WHERE t."PostId" = p."id" AND t."name" ILIKE ${contains}
        )
      )`
    : Prisma.empty;

  // Higher is a better match: exact title, title contains the text, title
  // starts with the text, a tag contains the text.
  const score = text
    ? Prisma.sql`(
        (CASE WHEN lower(p."title") = lower(${text}) THEN 4 ELSE 0 END)
        + (CASE WHEN p."title" ILIKE ${contains} THEN 3 ELSE 0 END)
        + (CASE WHEN p."title" ILIKE ${startsWith} THEN 1 ELSE 0 END)
        + (CASE WHEN EXISTS (
            SELECT 1 FROM "PostTags" t
            WHERE t."PostId" = p."id" AND t."name" ILIKE ${contains}
          ) THEN 2 ELSE 0 END)
      )`
    : Prisma.sql`0`;

  // Ties are always broken by newest first and then by id, so the order is
  // stable and paging with an offset never repeats or skips a post.
  const newestFirst = Prisma.sql`f."createdAt" DESC, f."id" DESC`;
  const orderBy: Record<PostSort, Prisma.Sql> = {
    relevance: Prisma.sql`f."score" DESC, COALESCE(r."likes", 0) DESC, ${newestFirst}`,
    newest: newestFirst,
    oldest: Prisma.sql`f."createdAt" ASC, f."id" ASC`,
    liked: Prisma.sql`COALESCE(r."likes", 0) DESC, ${newestFirst}`,
    disliked: Prisma.sql`COALESCE(r."dislikes", 0) DESC, ${newestFirst}`,
    commented: Prisma.sql`COALESCE(c."comments", 0) DESC, ${newestFirst}`,
    viewed: Prisma.sql`f."views" DESC, ${newestFirst}`,
  };

  const rows = await prisma.$queryRaw<{ id: number }[]>(Prisma.sql`
    WITH filtered AS (
      SELECT p."id", p."createdAt", p."views", ${score} AS "score"
      FROM "Post" p
      WHERE p."isDraftPost" = false
      ${problemFilter}
      ${searchFilter}
    ),
    r AS (
      SELECT pr."postId",
        (COUNT(*) FILTER (WHERE pr."type" = 'like'))::int AS "likes",
        (COUNT(*) FILTER (WHERE pr."type" = 'dislike'))::int AS "dislikes"
      FROM "PostReaction" pr
      WHERE pr."postId" IN (SELECT "id" FROM filtered)
      GROUP BY pr."postId"
    ),
    c AS (
      SELECT cm."postId", COUNT(*)::int AS "comments"
      FROM "Comment" cm
      WHERE cm."postId" IN (SELECT "id" FROM filtered)
      GROUP BY cm."postId"
    )
    SELECT f."id"
    FROM filtered f
    LEFT JOIN r ON r."postId" = f."id"
    LEFT JOIN c ON c."postId" = f."id"
    ORDER BY ${orderBy[sort]}
    LIMIT ${limit} OFFSET ${offset}
  `);

  return rows.map((row) => row.id);
};

/**
 * Adds one view to a post and returns how many posts were updated (0 or 1).
 *
 * Drafts are never counted, and neither are views by the post's own author.
 * This is raw SQL on purpose: a Prisma update would also move the post's
 * updatedAt, which readers see as "Updated <date>".
 */
export const incrementPostViews = async (
  postId: number,
  viewerUserId?: number,
): Promise<number> =>
  prisma.$executeRaw(Prisma.sql`
    UPDATE "Post"
    SET "views" = "views" + 1
    WHERE "id" = ${postId}
      AND "isDraftPost" = false
      ${viewerUserId ? Prisma.sql`AND "authorId" <> ${viewerUserId}` : Prisma.empty}
  `);
