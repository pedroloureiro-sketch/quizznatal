/**
 * Motor de jogo autoritativo. Todas as ações (capitães, animador, bots, temporizadores)
 * passam por esta classe, que corre num único thread — cada ação é atómica.
 * O estado é persistido e pode ser retomado após reinício do servidor.
 */
import crypto from 'node:crypto';
import type {
  AnswerRecord, Challenge, ChallengeRun, LogEntry, ParticipationMode, Participant, Project, SessionState,
  SurpriseType, Team, Turn, ScreenKey,
} from '../../shared/types';
import { rankTeams } from '../../shared/ranking';
import { TEAM_COLORS, TEAM_NAMES, TEAM_PAWNS } from '../../shared/theme';

export const ROLL_MS = 2600;
export const STEP_MS = 480;
export const SURPRISE_MS = 4200;
export const REVEAL_MS = 9000;

export type PendingAction =
  | 'roll_done' | 'move_done' | 'surprise_done' | 'bonus_done' | 'intro_done' | 'deadline' | 'after_reveal' | 'bot_roll';

export interface SessionDoc {
  id: string;
  state: SessionState;
  pending: { at: number; action: PendingAction } | null;
  resumeTurnPhase: Turn['phase'] | null;
  tokens: Record<string, string>; // token -> participantId
}

export interface Hooks {
  changed(s: GameSession): void;
  fx(s: GameSession, kind: string, data?: Record<string, unknown>): void;
  personal(s: GameSession, participantId: string): void;
}

export class ActionError extends Error {}
function fail(msg: string): never {
  throw new ActionError(msg);
}

export const rid = (n = 8) => crypto.randomBytes(n).toString('base64url').slice(0, n);
const rand = (min: number, max: number) => crypto.randomInt(min, max + 1);
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export const normalize = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function newTeam(i: number, partial: Partial<Team> = {}): Team {
  return {
    id: rid(6), name: TEAM_NAMES[i % TEAM_NAMES.length], color: TEAM_COLORS[i % TEAM_COLORS.length], pawn: TEAM_PAWNS[i % TEAM_PAWNS.length],
    position: 0, points: 0, captainId: null, members: [], memberNames: [], finishedAt: null, answerTimeMs: 0, correct: 0, bot: false,
    ...partial,
  };
}

export class GameSession {
  doc: SessionDoc;
  project: Project;
  challenges: Map<string, Challenge>;
  private timer: NodeJS.Timeout | null = null;
  private botTimers: NodeJS.Timeout[] = [];
  private sockets = new Map<string, number>(); // participantId -> nº de ligações
  private hostSockets = 0;

  constructor(doc: SessionDoc, project: Project, challenges: Challenge[], private hooks: Hooks) {
    this.doc = doc;
    this.project = project;
    this.challenges = new Map(challenges.map((c) => [c.id, c]));
  }

  get s() {
    return this.doc.state;
  }
  get last() {
    return this.s.board.length - 1;
  }

  /* ----------------------------------------------------------- utilidades */
  private log(text: string, kind: LogEntry['kind'] = 'info') {
    this.s.log.push({ at: Date.now(), text, kind });
    if (this.s.log.length > 80) this.s.log.splice(0, this.s.log.length - 80);
  }
  private commit() {
    this.s.version++;
    this.hooks.changed(this);
  }
  team(id: string | null | undefined) {
    return this.s.teams.find((t) => t.id === id) ?? null;
  }
  participant(id: string) {
    return this.s.participants.find((p) => p.id === id) ?? null;
  }
  participantByToken(token: string) {
    const pid = this.doc.tokens[token];
    return pid ? this.participant(pid) : null;
  }
  isCaptainConnected(teamId: string) {
    const t = this.team(teamId);
    return !!t?.captainId && (this.sockets.get(t.captainId) ?? 0) > 0;
  }
  private botControls(teamId: string) {
    const t = this.team(teamId);
    return !!t && (t.bot || this.s.bots) && !this.isCaptainConnected(teamId);
  }
  challengeData(run: ChallengeRun | null) {
    return run ? this.challenges.get(run.challengeId) ?? null : null;
  }

  private schedule(at: number, action: PendingAction) {
    this.doc.pending = { at, action };
    this.arm();
  }
  private clearPending() {
    this.doc.pending = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
  private arm() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const p = this.doc.pending;
    if (!p || this.s.paused) return;
    this.timer = setTimeout(() => this.fire(), Math.max(0, p.at - Date.now()));
  }
  private fire() {
    const p = this.doc.pending;
    if (!p || this.s.paused) return;
    this.doc.pending = null;
    this.timer = null;
    try {
      this.runPending(p.action);
    } catch (e) {
      console.error('[engine]', e);
    }
    this.commit();
  }
  /** Retoma temporizadores após reinício do servidor */
  resume() {
    this.arm();
    this.kickBots();
  }
  dispose() {
    this.clearPending();
    this.clearBots();
  }
  private clearBots() {
    this.botTimers.forEach(clearTimeout);
    this.botTimers = [];
  }

  private runPending(a: PendingAction) {
    switch (a) {
      case 'bot_roll':
        if (this.s.turn?.phase === 'await_roll' && this.botControls(this.s.turn.teamId)) this.doRoll('bot');
        break;
      case 'roll_done':
        return this.startMoving();
      case 'move_done':
        return this.land();
      case 'surprise_done':
        return this.startSurprise(this.s.challenge ? null : this.pendingSurprise ?? null);
      case 'bonus_done':
        return this.endTurn();
      case 'intro_done':
        return this.activate();
      case 'deadline':
        return this.onDeadline();
      case 'after_reveal':
        return this.afterReveal();
    }
  }
  private pendingSurprise: SurpriseType | null = null;

  /* ------------------------------------------------------- ligações */
  connect(participantId: string | null, host = false) {
    if (host) this.hostSockets++;
    if (participantId) {
      this.sockets.set(participantId, (this.sockets.get(participantId) ?? 0) + 1);
      const p = this.participant(participantId);
      if (p && !p.connected) {
        p.connected = true;
        this.commit();
      }
    }
  }
  disconnect(participantId: string | null, host = false) {
    if (host) this.hostSockets = Math.max(0, this.hostSockets - 1);
    if (participantId) {
      const n = (this.sockets.get(participantId) ?? 1) - 1;
      this.sockets.set(participantId, n);
      if (n <= 0) {
        const p = this.participant(participantId);
        if (p) {
          p.connected = false;
          this.commit();
          this.kickBots();
        }
      }
    }
  }

  /* ------------------------------------------------------- inscrição */
  join(input: { name: string; email?: string; teamId?: string; teamName?: string; captain?: boolean }) {
    const s = this.s;
    if (!s.registrationOpen) fail('registration_closed');
    const name = (input.name || '').trim().slice(0, 40);
    if (!name) fail('name_required');
    const p: Participant = {
      id: rid(8), name, email: (input.email || '').trim().slice(0, 80), teamId: null, isCaptain: false, connected: false, joinedAt: Date.now(),
    };
    const mode = this.project.teamMode;
    if (mode === 'captain') {
      if (input.captain) {
        const tname = (input.teamName || '').trim().slice(0, 30) || `Equipa ${p.name}`;
        if (s.teams.some((t) => normalize(t.name) === normalize(tname))) fail('team_name_taken');
        const t = newTeam(s.teams.length, { name: tname });
        s.teams.push(t);
        p.teamId = t.id;
        p.isCaptain = true;
        t.captainId = p.id;
        t.members.push(p.id);
        this.log(`${t.name} inscrita (capitão ${p.name})`);
      } else {
        const t = this.team(input.teamId) ?? fail('team_required');
        p.teamId = t.id;
        t.members.push(p.id);
      }
    } else if (mode === 'predefined') {
      const t = this.team(input.teamId) ?? fail('team_required');
      p.teamId = t.id;
      t.members.push(p.id);
      if (input.captain) {
        if (t.captainId && this.participant(t.captainId)) fail('captain_taken');
        t.captainId = p.id;
        p.isCaptain = true;
        t.bot = false;
      }
    } else {
      // aleatório: a equipa é atribuída quando o animador forma as equipas (ou já em jogo)
      p.isCaptain = !!input.captain; // intenção de ser capitão
      if (s.status !== 'lobby' || s.teams.some((t) => t.members.length)) this.assignBalanced(p);
    }
    s.participants.push(p);
    const token = crypto.randomBytes(18).toString('base64url');
    this.doc.tokens[token] = p.id;
    this.log(`${p.name} entrou`);
    this.commit();
    return { token, participant: p };
  }

  /** Modo demonstração: assumir o lugar de capitão de uma equipa fictícia */
  claimCaptain(teamId: string, name?: string) {
    const t = this.team(teamId) ?? fail('team_not_found');
    if (t.captainId) {
      const existing = this.participant(t.captainId);
      if (existing) {
        const token = Object.keys(this.doc.tokens).find((k) => this.doc.tokens[k] === existing.id)!;
        return { token, participant: existing };
      }
    }
    const p: Participant = {
      id: rid(8), name: name || t.memberNames[0] || `Capitão ${t.name}`, email: '', teamId: t.id, isCaptain: true, connected: false, joinedAt: Date.now(),
    };
    this.s.participants.push(p);
    t.members.push(p.id);
    t.captainId = p.id;
    const token = crypto.randomBytes(18).toString('base64url');
    this.doc.tokens[token] = p.id;
    this.log(`${p.name} é agora capitão de ${t.name}`);
    this.commit();
    return { token, participant: p };
  }

  private assignBalanced(p: Participant) {
    const teams = this.s.teams;
    if (!teams.length) return;
    const t = [...teams].sort((a, b) => a.members.length - b.members.length)[0];
    p.teamId = t.id;
    t.members.push(p.id);
    if (p.isCaptain && !t.captainId) t.captainId = p.id;
    else p.isCaptain = false;
    if (!t.captainId) {
      t.captainId = p.id;
      p.isCaptain = true;
    }
  }

  /** Formação aleatória equilibrada: capitães voluntários distribuídos primeiro */
  formTeams() {
    const s = this.s;
    if (!s.teams.length) fail('no_teams');
    s.teams.forEach((t) => {
      t.members = [];
      t.captainId = null;
    });
    const volunteers = shuffle(s.participants.filter((p) => p.isCaptain));
    const rest = shuffle(s.participants.filter((p) => !p.isCaptain));
    s.participants.forEach((p) => {
      p.teamId = null;
      p.isCaptain = false;
    });
    let i = 0;
    for (const p of volunteers) {
      const t = s.teams[i % s.teams.length];
      p.teamId = t.id;
      t.members.push(p.id);
      if (!t.captainId) {
        t.captainId = p.id;
        p.isCaptain = true;
      }
      i++;
    }
    for (const p of rest) {
      const t = [...s.teams].sort((a, b) => a.members.length - b.members.length)[0];
      p.teamId = t.id;
      t.members.push(p.id);
    }
    for (const t of s.teams) {
      if (!t.captainId && t.members.length) {
        t.captainId = t.members[0];
        this.participant(t.members[0])!.isCaptain = true;
      }
      if (t.members.length) t.bot = false;
    }
    this.log('Equipas formadas aleatoriamente', 'host');
    s.participants.forEach((p) => this.hooks.personal(this, p.id));
  }

  /* ------------------------------------------------------- ações do capitão */
  playerRoll(participantId: string, turnId: string) {
    const p = this.participant(participantId) ?? fail('unknown_participant');
    const t = this.team(p.teamId) ?? fail('no_team');
    if (t.captainId !== p.id) fail('not_captain');
    const turn = this.s.turn;
    if (!turn || turn.teamId !== t.id) fail('not_your_turn');
    if (turn.id !== turnId) fail('stale_turn');
    this.doRoll('captain');
    this.commit();
  }

  playerAnswer(participantId: string, instanceId: string, answer: number | string) {
    const p = this.participant(participantId) ?? fail('unknown_participant');
    const t = this.team(p.teamId) ?? fail('no_team');
    if (t.captainId !== p.id) fail('not_captain');
    this.recordAnswer(t.id, instanceId, answer);
    this.commit();
  }

  /* ------------------------------------------------------- dado e movimento */
  private doRoll(by: Turn['rolledBy']) {
    const s = this.s;
    const turn = s.turn;
    if (s.paused) fail('paused');
    if (s.status !== 'playing' || !turn) fail('not_playing');
    if (turn.phase !== 'await_roll' || turn.roll !== null) fail('already_rolled');
    const team = this.team(turn.teamId)!;
    turn.roll = rand(1, 6);
    turn.rolledBy = by;
    turn.from = team.position;
    turn.to = Math.min(this.last, team.position + turn.roll);
    turn.phase = 'rolling';
    this.log(`${team.name} lançou o dado: ${turn.roll}`, 'roll');
    this.hooks.fx(this, 'dice', { value: turn.roll, teamId: team.id });
    this.schedule(Date.now() + ROLL_MS, 'roll_done');
  }

  private startMoving() {
    const turn = this.s.turn!;
    const team = this.team(turn.teamId)!;
    turn.phase = 'moving';
    team.position = turn.to;
    const steps = Math.abs(turn.to - turn.from);
    this.hooks.fx(this, 'move', { teamId: team.id, from: turn.from, to: turn.to });
    this.schedule(Date.now() + steps * STEP_MS + 700, 'move_done');
  }

  private land() {
    const turn = this.s.turn!;
    const team = this.team(turn.teamId)!;
    const cell = this.s.board[turn.to];
    this.log(`${team.name} chegou à casa ${turn.to}`, 'move');
    if (cell.special === 'surprise') {
      turn.phase = 'surprise';
      const types = this.project.rules.surpriseTypes.length ? this.project.rules.surpriseTypes : (['flash_quiz'] as SurpriseType[]);
      this.pendingSurprise = types[rand(0, types.length - 1)];
      this.hooks.fx(this, 'surprise', { type: this.pendingSurprise });
      this.log(`Casa surpresa! ${this.pendingSurprise}`, 'surprise');
      this.schedule(Date.now() + SURPRISE_MS, 'surprise_done');
      return;
    }
    if (cell.special === 'bonus') {
      turn.phase = 'bonus';
      const r = this.project.rules;
      team.points += r.bonusCellPoints;
      team.position = Math.min(this.last, team.position + r.bonusCellCells);
      turn.to = team.position;
      this.hooks.fx(this, 'bonus', { teamId: team.id });
      this.log(`${team.name} ganhou bónus (+${r.bonusCellPoints} pts, +${r.bonusCellCells} casas)`, 'success');
      if (team.position >= this.last && !team.finishedAt) team.finishedAt = Date.now();
      this.schedule(Date.now() + 3500, 'bonus_done');
      return;
    }
    let catKey = cell.categoryKey;
    let mode: ParticipationMode | undefined;
    let teamIds: string[] | undefined;
    if (cell.special === 'collective') {
      mode = 'all';
      teamIds = this.activeTeamIds();
    }
    if (cell.special === 'finish' || !catKey) {
      const cats = this.project.categories.filter((c) => c.active && c.key !== 'surprise' && this.hasChallengesFor(c.key));
      catKey = cats.length ? cats[rand(0, cats.length - 1)].key : 'quiz';
    }
    const ch = this.pickChallenge((c) => c.categoryKey === catKey) ?? this.pickChallenge(() => true);
    if (!ch) {
      // sem desafios — conquista direta
      this.log('Sem desafios disponíveis — casa conquistada', 'info');
      this.markFinish(team);
      this.schedule(Date.now() + 1500, 'bonus_done');
      turn.phase = 'bonus';
      return;
    }
    this.startChallenge(ch, { kind: 'turn', ownerTeamId: team.id, mode, teamIds });
  }

  private hasChallengesFor(key: string) {
    for (const c of this.challenges.values()) if (c.categoryKey === key) return true;
    return false;
  }

  private pickChallenge(pred: (c: Challenge) => boolean, preferUnused = true): Challenge | null {
    const all = [...this.challenges.values()].filter(pred);
    if (!all.length) return null;
    const unused = all.filter((c) => !this.s.usedChallenges.includes(c.id));
    const pool = preferUnused && unused.length ? unused : all;
    return pool[rand(0, pool.length - 1)];
  }

  activeTeamIds() {
    return this.s.order.filter((id) => this.team(id) && !this.team(id)!.finishedAt).concat(
      this.s.order.length ? [] : this.s.teams.map((t) => t.id),
    );
  }

  /* ------------------------------------------------------- surpresas */
  private startSurprise(type: SurpriseType | null, opts: { challengeId?: string; teamIds?: string[] } = {}) {
    const t = type ?? 'flash_quiz';
    this.pendingSurprise = null;
    const owner = this.s.turn && this.s.turn.phase === 'surprise' ? this.s.turn.teamId : null;
    const teams = opts.teamIds?.length ? opts.teamIds : this.activeTeamIds();
    const surpriseTagged = (tag: string) => (c: Challenge) => c.categoryKey === 'surprise' && c.tags.includes(tag);
    let ch: Challenge | null = opts.challengeId ? this.challenges.get(opts.challengeId) ?? null : null;
    let mode: ParticipationMode = 'all';
    let teamIds = teams;
    switch (t) {
      case 'flash_quiz':
        ch ??= this.pickChallenge(surpriseTagged('flash_quiz')) ?? this.pickChallenge((c) => c.categoryKey === 'quiz' && c.answerType === 'options');
        mode = 'first';
        break;
      case 'music':
        ch ??= this.pickChallenge(surpriseTagged('music')) ?? this.pickChallenge((c) => c.categoryKey === 'music');
        mode = 'first';
        break;
      case 'mime':
        ch ??= this.pickChallenge(surpriseTagged('mime')) ?? this.pickChallenge((c) => c.categoryKey === 'mime');
        mode = 'stage';
        break;
      case 'figures':
        ch ??= this.pickChallenge(surpriseTagged('figures')) ?? this.pickChallenge((c) => c.categoryKey === 'figures');
        mode = 'stage';
        break;
      case 'duel': {
        ch ??= this.pickChallenge(surpriseTagged('duel')) ?? this.pickChallenge((c) => c.categoryKey === 'dexterity');
        mode = 'stage';
        if (!opts.teamIds?.length) {
          const a = owner ?? teams[rand(0, teams.length - 1)];
          const others = teams.filter((x) => x !== a);
          teamIds = others.length ? [a, others[rand(0, others.length - 1)]] : [a];
        }
        break;
      }
      case 'bonus':
        ch ??= this.pickChallenge(surpriseTagged('bonus'));
        if (!ch) {
          const lucky = this.team(owner ?? teams[rand(0, teams.length - 1)]);
          if (lucky) {
            lucky.points += this.project.rules.surprisePoints;
            this.log(`Bónus surpresa: ${lucky.name} +${this.project.rules.surprisePoints} pts`, 'success');
          }
          this.afterSurpriseWithoutChallenge();
          return;
        }
        mode = ch.mode === 'single' ? 'all' : ch.mode;
        break;
    }
    if (!ch) {
      this.log('Sem desafio para esta surpresa', 'info');
      this.afterSurpriseWithoutChallenge();
      return;
    }
    if (ch.answerType !== 'none' && (mode === 'stage' || mode === 'turns')) mode = 'first';
    this.startChallenge(ch, { kind: 'surprise', surpriseType: t, ownerTeamId: owner, mode, teamIds });
  }

  private afterSurpriseWithoutChallenge() {
    if (this.s.turn && this.s.turn.phase === 'surprise') {
      this.s.turn.phase = 'bonus';
      this.schedule(Date.now() + 3000, 'bonus_done');
    } else this.restoreTurn();
  }

  /* ------------------------------------------------------- desafios */
  startChallenge(
    ch: Challenge,
    o: { kind: ChallengeRun['kind']; surpriseType?: SurpriseType; ownerTeamId: string | null; mode?: ParticipationMode; teamIds?: string[] },
  ) {
    const s = this.s;
    const mode = o.mode ?? ch.mode;
    let teamIds = o.teamIds ?? (mode === 'single' && o.ownerTeamId ? [o.ownerTeamId] : this.activeTeamIds());
    if (mode === 'single' && o.ownerTeamId) teamIds = [o.ownerTeamId];
    if (mode === 'turns' && o.ownerTeamId) teamIds = [o.ownerTeamId, ...teamIds.filter((x) => x !== o.ownerTeamId)];
    if (!teamIds.length) teamIds = s.teams.map((t) => t.id);
    const now = Date.now();
    const intro = Math.max(0, this.project.rules.introSeconds) * 1000;
    const run: ChallengeRun = {
      instanceId: rid(8), kind: o.kind, surpriseType: o.surpriseType, challengeId: ch.id, mode, teamIds, ownerTeamId: o.ownerTeamId,
      phase: 'intro', introEndsAt: now + intro, startedAt: now + intro, deadline: now + intro + ch.timeLimit * 1000, pausedRemaining: null,
      answers: {}, arrival: [], results: Object.fromEntries(teamIds.map((id) => [id, null])), turnsIdx: 0,
      rewardPoints: o.kind === 'surprise' && ch.categoryKey !== 'surprise' ? Math.max(ch.points, this.project.rules.surprisePoints) : ch.points,
      rewardCells: ch.bonusCells, applied: false,
    };
    s.challenge = run;
    if (!s.usedChallenges.includes(ch.id)) s.usedChallenges.push(ch.id);
    if (s.turn && o.kind === 'turn') s.turn.phase = 'challenge';
    s.media = {
      ...s.media, instanceId: run.instanceId, url: ch.video || ch.audio || '', kind: ch.video ? 'video' : ch.audio ? 'audio' : null, playing: false,
      position: ch.audioStart || 0, start: ch.audioStart || 0, end: ch.audioEnd || 0, updatedAt: now, lyricLine: -1,
    };
    this.log(`Desafio: ${ch.title}`, 'info');
    this.hooks.fx(this, 'challenge', { categoryKey: ch.categoryKey });
    this.schedule(run.introEndsAt, 'intro_done');
  }

  private activate() {
    const run = this.s.challenge;
    if (!run) return;
    const ch = this.challengeData(run)!;
    const now = Date.now();
    run.phase = 'active';
    run.startedAt = now;
    run.deadline = now + ch.timeLimit * 1000;
    if (this.s.media.url && this.s.media.instanceId === run.instanceId && (ch.audio || ch.video)) {
      this.s.media = { ...this.s.media, playing: true, position: this.s.media.start, updatedAt: now };
    }
    this.hooks.fx(this, 'go');
    this.schedule(run.deadline, 'deadline');
    this.scheduleBotAnswers();
  }

  private recordAnswer(teamId: string, instanceId: string, answer: number | string) {
    const s = this.s;
    const run = s.challenge;
    if (s.paused) fail('paused');
    if (!run || run.instanceId !== instanceId) fail('stale_challenge');
    if (run.answers[teamId]) fail('already_answered');
    if (run.phase !== 'active') fail('not_active');
    if (!run.teamIds.includes(teamId)) fail('not_participating');
    if (run.mode === 'turns' && run.teamIds[run.turnsIdx] !== teamId) fail('not_your_turn');
    const ch = this.challengeData(run)!;
    if (ch.answerType === 'none') fail('no_answer_needed');
    const now = Date.now();
    if (now > run.deadline + 300) fail('time_up');
    let correct = false;
    if (ch.answerType === 'options') {
      const idx = Number(answer);
      if (!Number.isInteger(idx) || idx < 0 || idx >= ch.options.length) fail('invalid_answer');
      correct = idx === ch.correctIndex;
      answer = idx;
    } else {
      const txt = String(answer).slice(0, 120);
      answer = txt;
      const n = normalize(txt);
      correct = !!n && [...ch.acceptedAnswers, ch.correctAnswer].filter(Boolean).some((a) => normalize(a) === n);
    }
    const rec: AnswerRecord = { teamId, answer, at: now - run.startedAt, correct };
    run.answers[teamId] = rec;
    run.arrival.push(teamId);
    this.hooks.fx(this, 'answer', { teamId });
    const t = this.team(teamId)!;
    this.log(`${t.name} respondeu`, 'info');
    if (run.mode === 'first') {
      if (correct && !Object.values(run.results).includes('success')) {
        run.results[teamId] = 'success';
        if (this.project.rules.firstCorrectEndsEarly) return this.judge();
      }
    }
    const pending = run.mode === 'turns' ? [] : run.teamIds.filter((id) => !run.answers[id]);
    if (run.mode === 'turns') {
      run.results[teamId] = correct ? 'success' : 'fail';
      return this.nextTurnsTeam();
    }
    if (!pending.length) this.judge();
  }

  private nextTurnsTeam() {
    const run = this.s.challenge!;
    const ch = this.challengeData(run)!;
    if (run.turnsIdx < run.teamIds.length - 1) {
      run.turnsIdx++;
      const now = Date.now();
      run.startedAt = now;
      run.deadline = now + ch.timeLimit * 1000;
      this.hooks.fx(this, 'go');
      this.schedule(run.deadline, 'deadline');
      this.scheduleBotAnswers();
    } else this.judge();
  }

  private onDeadline() {
    const run = this.s.challenge;
    if (!run || run.phase !== 'active') return;
    this.hooks.fx(this, 'timeup');
    if (run.mode === 'turns') {
      const ch = this.challengeData(run)!;
      const cur = run.teamIds[run.turnsIdx];
      if (ch.answerType !== 'none' && run.results[cur] == null) run.results[cur] = 'fail';
      // em desafios validados pelo animador, o resultado fica pendente para validação
      return this.nextTurnsTeam();
    }
    this.judge();
  }

  private judge() {
    const run = this.s.challenge;
    if (!run) return;
    const ch = this.challengeData(run)!;
    this.clearPending();
    run.phase = 'judging';
    if (this.s.media.instanceId === run.instanceId && this.s.media.kind === 'audio') this.mediaOp('pause');
    if (ch.answerType !== 'none') {
      for (const id of run.teamIds) {
        if (run.mode === 'first') run.results[id] = run.results[id] === 'success' ? 'success' : 'fail';
        else run.results[id] = run.answers[id]?.correct ? 'success' : 'fail';
      }
      if (this.project.rules.autoReveal) return this.reveal();
    } else if (run.teamIds.every((id) => run.results[id] != null) && this.allBots(run.teamIds)) {
      return this.reveal();
    }
  }

  private allBots(ids: string[]) {
    return ids.every((id) => this.botControls(id));
  }

  setResult(teamId: string, result: 'success' | 'fail' | null) {
    const run = this.s.challenge ?? fail('no_challenge');
    if (!run.teamIds.includes(teamId)) fail('not_participating');
    if (run.phase === 'reveal') fail('already_revealed');
    if (run.mode === 'first' && result === 'success') {
      for (const id of run.teamIds) if (id !== teamId && run.results[id] === 'success') run.results[id] = 'fail';
    }
    run.results[teamId] = result;
  }

  reveal() {
    const s = this.s;
    const run = s.challenge ?? fail('no_challenge');
    if (run.phase === 'reveal') fail('already_revealed');
    if (run.phase === 'intro' || run.phase === 'active') {
      // revelação antecipada pelo animador
      const ch = this.challengeData(run)!;
      if (ch.answerType !== 'none') {
        for (const id of run.teamIds) {
          if (run.results[id] == null) run.results[id] = run.mode === 'first' ? 'fail' : run.answers[id]?.correct ? 'success' : 'fail';
        }
      }
    }
    this.clearPending();
    this.clearBots();
    for (const id of run.teamIds) if (run.results[id] == null) run.results[id] = 'fail';
    run.phase = 'reveal';
    if (s.media.instanceId === run.instanceId && s.media.playing) this.mediaOp('pause');
    this.applyRewards(run);
    const anySuccess = Object.values(run.results).includes('success');
    this.hooks.fx(this, anySuccess ? 'correct' : 'wrong');
    if (s.turn && run.kind === 'turn') s.turn.phase = 'reveal';
    this.schedule(Date.now() + REVEAL_MS, 'after_reveal');
  }

  private applyRewards(run: ChallengeRun) {
    if (run.applied) return;
    run.applied = true;
    const r = this.project.rules;
    const s = this.s;
    const ch = this.challengeData(run)!;
    if (run.kind === 'qualifier') {
      const ranked = [...run.teamIds].sort((a, b) => {
        const A = run.answers[a], B = run.answers[b];
        const ca = run.results[a] === 'success' ? 1 : 0, cb = run.results[b] === 'success' ? 1 : 0;
        if (ca !== cb) return cb - ca;
        return (A?.at ?? 1e12) - (B?.at ?? 1e12);
      });
      s.order = ranked;
      s.orderRevealed = false;
      s.drawSeed = rand(1, 1e9);
      this.log('Ordem definida pelo quiz de qualificação', 'host');
      return;
    }
    for (const id of run.teamIds) {
      const t = this.team(id);
      if (!t) continue;
      const ok = run.results[id] === 'success';
      const ans = run.answers[id];
      if (ok && ans) {
        t.correct++;
        t.answerTimeMs += ans.at;
      }
      if (run.kind === 'tiebreak') {
        if (ok) t.points += 1;
        continue;
      }
      const isOwner = run.kind === 'turn' && id === run.ownerTeamId;
      if (isOwner) {
        const turn = s.turn!;
        if (ok) {
          t.points += run.rewardPoints;
          if (run.rewardCells) t.position = Math.min(this.last, t.position + run.rewardCells);
          this.log(`${t.name} cumpriu o desafio! +${run.rewardPoints} pts`, 'success');
        } else {
          if (r.moveRule === 'conquer') t.position = turn.from;
          else if (r.moveRule === 'penalty') t.position = Math.max(0, turn.from - 1);
          if (r.failPenaltyPoints) t.points = Math.max(0, t.points - r.failPenaltyPoints);
          this.log(`${t.name} falhou o desafio${r.moveRule === 'always' ? '' : ' — regressa à casa ' + t.position}`, 'fail');
        }
        this.markFinish(t);
      } else if (ok) {
        const pts = run.kind === 'surprise' ? run.rewardPoints : ch.points;
        if (r.othersReward !== 'cells') t.points += pts;
        if (r.othersReward !== 'points') t.position = Math.min(this.last, t.position + Math.max(1, r.othersCells));
        this.markFinish(t);
        this.log(`${t.name} ganhou a recompensa`, 'success');
      }
    }
  }

  private markFinish(t: Team) {
    if (t.position >= this.last && !t.finishedAt) {
      t.position = this.last;
      t.finishedAt = Date.now();
      this.log(`🏁 ${t.name} chegou à meta!`, 'success');
      this.hooks.fx(this, 'finish', { teamId: t.id });
    }
  }

  private afterReveal() {
    const run = this.s.challenge;
    this.clearPending();
    this.s.challenge = null;
    this.s.media = { ...this.s.media, instanceId: null, url: '', kind: null, playing: false };
    if (!run) return this.restoreTurn();
    if (run.kind === 'qualifier') {
      this.s.screen = 'draw';
      this.hooks.fx(this, 'draw');
      return;
    }
    if (run.kind === 'tiebreak') return this.finish();
    if (run.kind === 'turn' || (run.kind === 'surprise' && this.s.turn?.phase === 'surprise')) return this.endTurn();
    this.restoreTurn();
  }

  private restoreTurn() {
    const turn = this.s.turn;
    if (turn && this.doc.resumeTurnPhase) {
      turn.phase = this.doc.resumeTurnPhase;
      this.doc.resumeTurnPhase = null;
      if (turn.phase === 'await_roll') this.kickBots();
    }
  }

  /* ------------------------------------------------------- turnos */
  start() {
    const s = this.s;
    if (s.status === 'playing') fail('already_playing');
    if (!s.teams.length) fail('no_teams');
    if (!s.order.length || s.order.some((id) => !this.team(id)) || s.order.length !== s.teams.length) {
      s.order = shuffle(s.teams.map((t) => t.id));
    }
    s.status = 'playing';
    s.screen = 'board';
    s.registrationOpen = s.registrationOpen && this.project.teamMode !== 'random';
    const now = Date.now();
    s.startedAt = now;
    s.endsAt = now + this.project.durationMin * 60_000;
    s.turnIdx = -1;
    this.log('🚦 O jogo começou!', 'host');
    this.hooks.fx(this, 'start');
    this.beginTurn(0);
  }

  private beginTurn(idx: number) {
    const s = this.s;
    const active = s.order.filter((id) => !this.team(id)?.finishedAt);
    if (!active.length) return this.finish();
    let i = ((idx % s.order.length) + s.order.length) % s.order.length;
    for (let k = 0; k < s.order.length && this.team(s.order[i])?.finishedAt; k++) i = (i + 1) % s.order.length;
    s.turnIdx = i;
    const team = this.team(s.order[i])!;
    s.turn = {
      id: rid(8), number: (s.turn?.number ?? 0) + 1, teamId: team.id, phase: 'await_roll', roll: null, from: team.position, to: team.position, rolledBy: null,
    };
    this.log(`Vez de ${team.name}`, 'info');
    this.hooks.fx(this, 'turn', { teamId: team.id });
    this.kickBots();
  }

  private endTurn() {
    const s = this.s;
    if (s.status !== 'playing') return;
    if (s.turn) s.turn.phase = 'done';
    const r = this.project.rules;
    const finished = s.teams.filter((t) => t.finishedAt);
    const timeUp = s.endsAt !== null && Date.now() >= s.endsAt;
    if (timeUp) this.log('⏱ Tempo de jogo esgotado', 'host');
    if (timeUp || (r.endCondition === 'first_finish' && finished.length > 0) || finished.length === s.teams.length) return this.finish();
    this.beginTurn(s.turnIdx + 1);
  }

  skipTurn() {
    const s = this.s;
    if (s.status !== 'playing') fail('not_playing');
    this.clearPending();
    this.clearBots();
    if (s.challenge) {
      // desfaz movimento provisório da equipa da vez
      const turn = s.turn;
      if (turn && s.challenge.kind === 'turn' && !s.challenge.applied) this.team(turn.teamId)!.position = turn.from;
      s.challenge = null;
      s.media = { ...s.media, instanceId: null, url: '', kind: null, playing: false };
    } else if (s.turn && s.turn.phase !== 'await_roll' && s.turn.phase !== 'done' && s.turn.phase !== 'bonus') {
      this.team(s.turn.teamId)!.position = s.turn.from;
    }
    this.doc.resumeTurnPhase = null;
    this.log('Turno saltado pelo animador', 'host');
    this.beginTurn(s.turnIdx + 1);
  }

  finish() {
    const s = this.s;
    this.clearPending();
    this.clearBots();
    s.challenge = null;
    s.status = 'finished';
    s.screen = 'podium';
    if (s.turn) s.turn.phase = 'done';
    const { ranked, tieTop } = rankTeams(s.teams, this.project.rules);
    s.tie = tieTop;
    s.winnerIds = ranked.length ? [ranked[0].id] : [];
    this.log('🏆 Fim do jogo!', 'host');
    this.hooks.fx(this, 'fanfare');
  }

  /* ------------------------------------------------------- bots (equipas fictícias) */
  kickBots() {
    const s = this.s;
    this.clearBots();
    if (s.paused || s.status !== 'playing') return;
    const turn = s.turn;
    if (turn && turn.phase === 'await_roll' && !s.challenge && this.botControls(turn.teamId)) {
      this.botTimers.push(
        setTimeout(() => {
          if (this.s.turn?.id === turn.id && this.s.turn.phase === 'await_roll' && this.botControls(turn.teamId) && !this.s.paused) {
            try {
              this.doRoll('bot');
              this.commit();
            } catch {
              /* ignorado */
            }
          }
        }, 2600),
      );
    }
    if (s.challenge?.phase === 'active') this.scheduleBotAnswers();
  }

  private scheduleBotAnswers() {
    const run = this.s.challenge;
    if (!run || run.phase !== 'active' || this.s.paused) return;
    const ch = this.challengeData(run)!;
    const remaining = run.deadline - Date.now();
    const ids = run.mode === 'turns' ? [run.teamIds[run.turnsIdx]] : run.teamIds;
    for (const id of ids) {
      if (!this.botControls(id) || run.answers[id] || run.results[id] != null) continue;
      const delay = rand(2500, Math.max(3000, Math.min(remaining - 1500, ch.answerType === 'none' ? remaining * 0.7 : 14000)));
      this.botTimers.push(
        setTimeout(() => {
          const r = this.s.challenge;
          if (!r || r.instanceId !== run.instanceId || r.phase !== 'active' || this.s.paused || !this.botControls(id)) return;
          try {
            if (ch.answerType === 'none') {
              // validação automática apenas em demonstração com equipas fictícias
              r.results[id] = Math.random() < 0.7 ? 'success' : 'fail';
              if (r.mode === 'turns') this.nextTurnsTeam();
              else if (r.teamIds.every((x) => r.results[x] != null) && this.allBots(r.teamIds)) this.judge();
            } else {
              const good = Math.random() < 0.65;
              let ans: number | string;
              if (ch.answerType === 'options') {
                const wrong = ch.options.map((_, i) => i).filter((i) => i !== ch.correctIndex);
                ans = good ? ch.correctIndex ?? 0 : wrong[rand(0, Math.max(0, wrong.length - 1))] ?? 0;
              } else ans = good ? ch.acceptedAnswers[0] || ch.correctAnswer : '???';
              this.recordAnswer(id, r.instanceId, ans);
            }
            this.commit();
          } catch {
            /* corrida inofensiva */
          }
        }, delay),
      );
    }
  }

  /* ------------------------------------------------------- multimédia */
  mediaOp(op: string, value?: number) {
    const m = this.s.media;
    const now = Date.now();
    const cur = m.playing ? m.position + (now - m.updatedAt) / 1000 : m.position;
    switch (op) {
      case 'play':
        if (!m.url) fail('no_media');
        Object.assign(m, { playing: true, position: cur, updatedAt: now });
        break;
      case 'pause':
        Object.assign(m, { playing: false, position: cur, updatedAt: now });
        break;
      case 'restart':
        Object.assign(m, { position: m.start, updatedAt: now, lyricLine: -1 });
        break;
      case 'seek':
        Object.assign(m, { position: Math.max(0, cur + (value ?? 5)), updatedAt: now });
        break;
      case 'volume':
        m.volume = Math.max(0, Math.min(1, value ?? 1));
        break;
      case 'mute':
        m.muted = !m.muted;
        break;
      case 'line':
        m.lyricLine = Math.max(-1, m.lyricLine + (value ?? 1));
        break;
      default:
        fail('bad_media_op');
    }
  }

  /* ------------------------------------------------------- ações do animador */
  host(type: string, p: Record<string, any>) {
    const s = this.s;
    switch (type) {
      case 'screen':
        s.screen = p.screen as ScreenKey;
        if (p.screen === 'draw') this.hooks.fx(this, 'draw');
        break;
      case 'registration':
        s.registrationOpen = !!p.open;
        break;
      case 'formTeams':
        this.formTeams();
        break;
      case 'moveParticipant': {
        const part = this.participant(p.participantId) ?? fail('unknown_participant');
        const from = this.team(part.teamId);
        if (from) {
          from.members = from.members.filter((x) => x !== part.id);
          if (from.captainId === part.id) {
            from.captainId = from.members[0] ?? null;
            if (from.captainId) this.participant(from.captainId)!.isCaptain = true;
          }
        }
        part.isCaptain = false;
        const to = this.team(p.teamId);
        part.teamId = to?.id ?? null;
        if (to) {
          to.members.push(part.id);
          to.bot = false;
          if (!to.captainId) {
            to.captainId = part.id;
            part.isCaptain = true;
          }
        }
        this.hooks.personal(this, part.id);
        if (from?.captainId) this.hooks.personal(this, from.captainId);
        break;
      }
      case 'setCaptain': {
        const t = this.team(p.teamId) ?? fail('team_not_found');
        const part = this.participant(p.participantId) ?? fail('unknown_participant');
        if (part.teamId !== t.id) fail('not_in_team');
        const prev = t.captainId ? this.participant(t.captainId) : null;
        if (prev) prev.isCaptain = false;
        t.captainId = part.id;
        part.isCaptain = true;
        t.bot = false;
        this.log(`${part.name} é o novo capitão de ${t.name}`, 'host');
        if (prev) this.hooks.personal(this, prev.id);
        this.hooks.personal(this, part.id);
        break;
      }
      case 'removeParticipant': {
        const part = this.participant(p.participantId) ?? fail('unknown_participant');
        const t = this.team(part.teamId);
        if (t) {
          t.members = t.members.filter((x) => x !== part.id);
          if (t.captainId === part.id) {
            t.captainId = t.members[0] ?? null;
            if (t.captainId) this.participant(t.captainId)!.isCaptain = true;
          }
        }
        s.participants = s.participants.filter((x) => x.id !== part.id);
        for (const k of Object.keys(this.doc.tokens)) if (this.doc.tokens[k] === part.id) delete this.doc.tokens[k];
        break;
      }
      case 'updateTeam': {
        const t = this.team(p.teamId) ?? fail('team_not_found');
        if (typeof p.name === 'string' && p.name.trim()) t.name = p.name.trim().slice(0, 30);
        if (typeof p.color === 'string') t.color = p.color;
        if (typeof p.pawn === 'string') t.pawn = p.pawn;
        if (typeof p.bot === 'boolean') t.bot = p.bot;
        break;
      }
      case 'addTeam': {
        const t = newTeam(s.teams.length);
        s.teams.push(t);
        if (s.status === 'playing') s.order.push(t.id);
        break;
      }
      case 'removeTeam': {
        const t = this.team(p.teamId) ?? fail('team_not_found');
        if (s.turn?.teamId === t.id && s.status === 'playing') fail('team_is_playing');
        s.teams = s.teams.filter((x) => x.id !== t.id);
        s.order = s.order.filter((x) => x !== t.id);
        s.participants.forEach((x) => {
          if (x.teamId === t.id) {
            x.teamId = null;
            x.isCaptain = false;
          }
        });
        if (s.turnIdx >= s.order.length) s.turnIdx = 0;
        break;
      }
      case 'draw':
        if (s.status === 'playing') fail('already_playing');
        s.order = shuffle(s.teams.map((t) => t.id));
        s.drawSeed = rand(1, 1e9);
        s.orderRevealed = false;
        s.status = 'draw';
        s.screen = 'draw';
        this.log('Sorteio da ordem de jogo', 'host');
        this.hooks.fx(this, 'draw');
        break;
      case 'setOrder': {
        const order: string[] = Array.isArray(p.order) ? p.order.filter((id: string) => this.team(id)) : [];
        if (order.length !== s.teams.length) fail('invalid_order');
        s.order = order;
        s.drawSeed = rand(1, 1e9);
        if (s.status === 'lobby') s.status = 'draw';
        break;
      }
      case 'revealOrder':
        s.orderRevealed = true;
        break;
      case 'qualifier': {
        if (s.challenge) fail('challenge_running');
        const ch = (p.challengeId && this.challenges.get(p.challengeId)) ||
          this.pickChallenge((c) => c.answerType === 'options' && (c.categoryKey === 'quiz' || c.tags.includes('flash_quiz')));
        if (!ch) fail('no_quiz_available');
        s.status = 'draw';
        s.screen = 'board';
        this.startChallenge(ch as Challenge, { kind: 'qualifier', ownerTeamId: null, mode: 'all', teamIds: s.teams.map((t) => t.id) });
        break;
      }
      case 'start':
        this.start();
        break;
      case 'pause':
        this.pause();
        break;
      case 'resume':
        this.unpause();
        break;
      case 'roll':
        this.doRoll('host');
        break;
      case 'skipTurn':
        this.skipTurn();
        break;
      case 'setResult':
        this.setResult(p.teamId, p.result ?? null);
        break;
      case 'judge': {
        const run = s.challenge ?? fail('no_challenge');
        if (run.phase === 'active' && run.mode === 'turns') {
          this.nextTurnsTeam();
          break;
        }
        this.reveal();
        break;
      }
      case 'reveal':
        this.reveal();
        break;
      case 'next':
        if (s.challenge?.phase === 'reveal' || !s.challenge) this.afterReveal();
        else fail('challenge_not_revealed');
        break;
      case 'cancelChallenge': {
        const run = s.challenge ?? fail('no_challenge');
        this.clearPending();
        this.clearBots();
        s.challenge = null;
        s.media = { ...s.media, instanceId: null, url: '', kind: null, playing: false };
        if (run.kind === 'turn' && s.turn) {
          this.team(s.turn.teamId)!.position = s.turn.from;
          this.log('Desafio anulado pelo animador', 'host');
          this.endTurn();
        } else if (run.kind === 'surprise' && s.turn?.phase === 'surprise') this.endTurn();
        else this.restoreTurn();
        break;
      }
      case 'adjust': {
        const t = this.team(p.teamId) ?? fail('team_not_found');
        if (typeof p.points === 'number') t.points = Math.max(0, t.points + p.points);
        if (typeof p.cells === 'number') {
          t.position = Math.max(0, Math.min(this.last, t.position + p.cells));
          if (t.position < this.last) t.finishedAt = null;
          this.markFinish(t);
        }
        this.log(`Ajuste manual: ${t.name} ${p.points ? (p.points > 0 ? '+' : '') + p.points + ' pts' : ''} ${p.cells ? (p.cells > 0 ? '+' : '') + p.cells + ' casas' : ''}`, 'host');
        break;
      }
      case 'surprise': {
        if (s.challenge) fail('challenge_running');
        if (s.status !== 'playing') fail('not_playing');
        if (s.turn && s.turn.phase !== 'await_roll' && s.turn.phase !== 'done') fail('wait_turn');
        this.clearBots();
        this.clearPending();
        this.doc.resumeTurnPhase = s.turn?.phase ?? null;
        this.hooks.fx(this, 'surprise', { type: p.type });
        this.startSurprise((p.type as SurpriseType) || 'flash_quiz', { challengeId: p.challengeId, teamIds: p.teamIds });
        break;
      }
      case 'launchChallenge': {
        if (s.challenge) fail('challenge_running');
        const ch = this.challenges.get(p.challengeId) ?? fail('challenge_not_found');
        this.clearBots();
        this.clearPending();
        this.doc.resumeTurnPhase = s.turn?.phase ?? null;
        this.startChallenge(ch, { kind: 'surprise', ownerTeamId: null, mode: p.mode || (ch.mode === 'single' ? 'all' : ch.mode), teamIds: p.teamIds });
        break;
      }
      case 'tiebreak': {
        if (s.challenge) fail('challenge_running');
        const { ranked } = rankTeams(s.teams, this.project.rules);
        const top = ranked.filter((t, i) => i === 0 || (rankTeams([ranked[0], t], this.project.rules).tieTop));
        const ch = this.pickChallenge((c) => c.answerType === 'options') ?? fail('no_quiz_available');
        s.status = 'playing';
        s.screen = 'board';
        this.startChallenge(ch, { kind: 'tiebreak', ownerTeamId: null, mode: 'first', teamIds: top.map((t) => t.id) });
        break;
      }
      case 'addTime': {
        const run = s.challenge ?? fail('no_challenge');
        run.deadline += (Number(p.seconds) || 10) * 1000;
        if (this.doc.pending?.action === 'deadline') this.schedule(run.deadline, 'deadline');
        break;
      }
      case 'restartTimer': {
        const run = s.challenge ?? fail('no_challenge');
        const ch = this.challengeData(run)!;
        if (run.phase === 'judging') run.phase = 'active';
        if (run.phase !== 'active') fail('not_active');
        run.startedAt = Date.now();
        run.deadline = run.startedAt + ch.timeLimit * 1000;
        this.schedule(run.deadline, 'deadline');
        break;
      }
      case 'media':
        this.mediaOp(p.op, p.value);
        break;
      case 'sfx':
        if (typeof p.enabled === 'boolean') s.sfx.enabled = p.enabled;
        if (typeof p.volume === 'number') s.sfx.volume = Math.max(0, Math.min(1, p.volume));
        break;
      case 'bots':
        s.bots = !!p.enabled;
        this.kickBots();
        break;
      case 'finish':
        this.finish();
        break;
      case 'setCell': {
        const i = Number(p.index);
        if (!(i > 0 && i < this.last)) fail('invalid_cell');
        s.board[i] = { categoryKey: p.categoryKey ?? null, special: p.special ?? null };
        break;
      }
      case 'reset':
        this.clearPending();
        this.clearBots();
        s.status = 'lobby';
        s.screen = 'opening';
        s.turn = null;
        s.challenge = null;
        s.turnIdx = 0;
        s.startedAt = s.endsAt = null;
        s.paused = false;
        s.winnerIds = [];
        s.tie = false;
        s.usedChallenges = [];
        s.orderRevealed = false;
        s.teams.forEach((t) => Object.assign(t, { position: 0, points: 0, finishedAt: null, answerTimeMs: 0, correct: 0 }));
        this.log('Jogo reiniciado', 'host');
        break;
      default:
        fail('unknown_action');
    }
    this.commit();
  }

  pause() {
    const s = this.s;
    if (s.paused) return;
    s.paused = true;
    s.pausedAt = Date.now();
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.clearBots();
    if (s.media.playing) this.mediaOp('pause');
    this.log('⏸ Jogo em pausa', 'host');
  }

  unpause() {
    const s = this.s;
    if (!s.paused) return;
    const delta = Date.now() - (s.pausedAt ?? Date.now());
    s.paused = false;
    s.pausedAt = null;
    if (this.doc.pending) this.doc.pending.at += delta;
    if (s.challenge) {
      s.challenge.introEndsAt += delta;
      s.challenge.startedAt += delta;
      s.challenge.deadline += delta;
    }
    if (s.endsAt) s.endsAt += delta;
    this.log('▶ Jogo retomado', 'host');
    this.arm();
    this.kickBots();
  }
}

export function freshState(project: Project, code: string, name: string): SessionState {
  const teams: Team[] =
    project.teamMode === 'captain'
      ? []
      : project.teamMode === 'predefined' && project.teams.length
        ? project.teams.map((t, i) =>
          newTeam(i, { id: rid(6), name: t.name, color: t.color, pawn: t.pawn, memberNames: [t.captainName, ...t.members].filter(Boolean), bot: project.isDemo }),
        )
        : Array.from({ length: Math.max(1, project.teamsCount) }, (_, i) =>
          project.teams[i]
            ? newTeam(i, { name: project.teams[i].name, color: project.teams[i].color, pawn: project.teams[i].pawn, memberNames: [project.teams[i].captainName, ...project.teams[i].members].filter(Boolean), bot: project.isDemo })
            : newTeam(i, { bot: project.isDemo }),
        );
  return {
    id: rid(10), code, projectId: project.id, name, status: 'lobby', screen: 'opening', paused: false, createdAt: Date.now(), startedAt: null, endsAt: null,
    pausedAt: null, participants: [], teams, order: [], orderRevealed: false, drawSeed: 1, turnIdx: 0, turn: null, challenge: null,
    board: project.board.map((c) => ({ ...c })), usedChallenges: [],
    media: { instanceId: null, url: '', kind: null, playing: false, position: 0, updatedAt: Date.now(), start: 0, end: 0, volume: 1, muted: false, lyricLine: -1 },
    sfx: { enabled: true, volume: 0.7 }, bots: project.isDemo, log: [], winnerIds: [], tie: false, registrationOpen: true, version: 1,
  };
}
