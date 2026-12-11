import type { Rules, Team } from './types';

type Cmp = (a: Team, b: Team) => number;

const byFinish: Cmp = (a, b) => {
  if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
  if (a.finishedAt) return -1;
  if (b.finishedAt) return 1;
  return 0;
};
const byPosition: Cmp = (a, b) => b.position - a.position;
const byPoints: Cmp = (a, b) => b.points - a.points;
const avgTime = (t: Team) => (t.correct ? t.answerTimeMs / t.correct : Number.POSITIVE_INFINITY);
const byAnswerTime: Cmp = (a, b) => {
  const x = avgTime(a), y = avgTime(b);
  return x === y ? 0 : x < y ? -1 : 1;
};

export function comparators(rules: Rules): Cmp[] {
  const main: Cmp[] =
    rules.ranking === 'points' ? [byPoints] : rules.ranking === 'position' ? [byFinish, byPosition] : [byFinish, byPosition, byPoints];
  const extra = rules.tiebreakers.map((t) =>
    t === 'points' ? byPoints : t === 'position' ? byPosition : t === 'answer_time' ? byAnswerTime : byFinish,
  );
  return [...main, ...extra];
}

/** Classificação ordenada + indicação de empate no topo */
export function rankTeams(teams: Team[], rules: Rules): { ranked: Team[]; tieTop: boolean; ranks: number[] } {
  const cmps = comparators(rules);
  const cmp = (a: Team, b: Team) => {
    for (const c of cmps) {
      const r = c(a, b);
      if (r) return r;
    }
    return 0;
  };
  const ranked = [...teams].sort(cmp);
  const ranks: number[] = [];
  ranked.forEach((t, i) => {
    ranks.push(i > 0 && cmp(ranked[i - 1], t) === 0 ? ranks[i - 1] : i + 1);
  });
  const tieTop = ranked.length > 1 && cmp(ranked[0], ranked[1]) === 0;
  return { ranked, tieTop, ranks };
}
