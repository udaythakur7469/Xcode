// ─── contestProblemSelection ─────────────────────────────────────────────
//
// The pure half of problem picking — given candidates (with when each was
// last used in a contest) choose a bucket of `count` problems. The DB half
// lives in contestProblemPicker.ts. Selection is least-recently-used
// first, so the bank is cycled through evenly and never-used problems come
// before anything that has already appeared; tag diversity is then applied
// within the front of that queue so one contest doesn't end up all on the
// same topic. The random number source is injected for testability.

export interface ProblemCandidate {
  id: number;
  difficulty: string;
  tags: string[];
  // Epoch ms of the most recent contest this problem appeared in; 0 = never used.
  lastUsedAt: number;
}

const overlapScore = (tags: string[], used: Set<string>): number =>
  tags.filter((t) => used.has(t)).length;

/** Fisher-Yates — used only to randomise the order of equally-recent candidates. */
function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function selectBucket(
  candidates: ProblemCandidate[],
  count: number,
  random: () => number = Math.random,
): ProblemCandidate[] {
  if (count <= 0 || candidates.length === 0) return [];

  // Shuffle first, then a stable sort by recency: equally-recent problems
  // keep their shuffled (random) relative order.
  const queue = shuffle(candidates, random).sort((a, b) => a.lastUsedAt - b.lastUsedAt);

  // Diversity only chooses among the least-recently-used front of the
  // queue, so recency stays the dominant rule.
  const pool = queue.slice(0, Math.max(count * 3, 10));
  const usedTags = new Set<string>();
  const bucket: ProblemCandidate[] = [];

  while (bucket.length < count && pool.length > 0) {
    let bestIndex = 0;
    let bestScore = overlapScore(pool[0].tags, usedTags);
    for (let i = 1; i < pool.length; i++) {
      const score = overlapScore(pool[i].tags, usedTags);
      if (score < bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }
    const [next] = pool.splice(bestIndex, 1);
    bucket.push(next);
    next.tags.forEach((t) => usedTags.add(t));
  }

  return bucket;
}
