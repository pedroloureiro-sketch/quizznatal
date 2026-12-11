/** Vistas por papel — as respostas corretas e segredos nunca saem do servidor antes da revelação. */
import type { Challenge, HostState, PlayerPrivate, PublicChallenge, PublicState } from '../../shared/types';
import type { GameSession } from './session';

export function publicChallenge(c: Challenge, revealed: boolean): PublicChallenge {
  const { correctIndex, acceptedAnswers, correctAnswer, hostNotes, secret, criteria, ...rest } = c;
  return {
    ...rest,
    correctIndex: revealed ? correctIndex : null,
    correctAnswer: revealed ? correctAnswer : '',
    hasSecret: !!secret,
  };
}

export function publicView(g: GameSession, joinUrl: string): PublicState {
  const s = g.s;
  const p = g.project;
  const run = s.challenge;
  const data = g.challengeData(run);
  const revealed = run?.phase === 'reveal';
  const hideResults = !!data && data.answerType !== 'none' && !revealed;
  const { participants, challenge, log, ...rest } = s;
  return {
    ...rest,
    serverNow: Date.now(),
    project: {
      id: p.id, name: p.name, client: p.client, date: p.date, location: p.location, cover: p.cover, lang: p.lang, categories: p.categories,
      theme: p.theme, rules: p.rules, teamMode: p.teamMode, orderMode: p.orderMode, durationMin: p.durationMin,
    },
    participantCount: participants.length,
    participantsLite: participants.map(({ id, name, teamId, isCaptain, connected }) => ({ id, name, teamId, isCaptain, connected })),
    challenge:
      run && data
        ? {
          ...run,
          results: hideResults ? Object.fromEntries(run.teamIds.map((id) => [id, null])) : run.results,
          data: publicChallenge(data, revealed),
          answered: Object.keys(run.answers),
          answers: revealed ? run.answers : null,
        }
        : null,
    log: log.slice(-12),
    joinUrl,
  };
}

export function hostView(g: GameSession, joinUrl: string): HostState {
  const pub = publicView(g, joinUrl);
  const run = g.s.challenge;
  const data = g.challengeData(run);
  return {
    ...pub,
    log: g.s.log,
    participantsFull: g.s.participants,
    challengeFull: run && data ? { ...run, data } : null,
    availableChallenges: [...g.challenges.values()].map((c) => ({ id: c.id, title: c.title, categoryKey: c.categoryKey, mode: c.mode, difficulty: c.difficulty })),
  };
}

export function playerPrivate(g: GameSession, participantId: string): PlayerPrivate | null {
  const s = g.s;
  const p = g.participant(participantId);
  if (!p) return null;
  const team = g.team(p.teamId);
  const isCaptain = !!team && team.captainId === p.id;
  const run = s.challenge;
  const data = g.challengeData(run);
  let canAnswer = false;
  let secret: string | null = null;
  if (run && data && team && run.teamIds.includes(team.id)) {
    const current = run.mode === 'turns' ? run.teamIds[run.turnsIdx] === team.id : true;
    canAnswer = isCaptain && run.phase === 'active' && current && data.answerType !== 'none' && !run.answers[team.id] && !s.paused;
    if (data.secret && run.phase !== 'reveal') {
      const performer = run.ownerTeamId ? run.ownerTeamId === team.id : run.mode === 'turns' ? current : true;
      if (performer) secret = data.secret;
    }
  }
  return {
    participant: p,
    team,
    isCaptain,
    canRoll: isCaptain && !!team && s.status === 'playing' && !s.paused && s.turn?.teamId === team.id && s.turn.phase === 'await_roll' && !s.challenge,
    canAnswer,
    myAnswer: run && team ? run.answers[team.id] ?? null : null,
    secret,
  };
}
