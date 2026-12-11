// Tipos de domínio partilhados entre servidor e cliente — Team Race by Experience Sport

export type Lang = 'pt' | 'en';
export type Role = 'superadmin' | 'admin' | 'animator';
export type L10n = { pt: string; en: string };

/** Tipos de participação de um desafio */
export type ParticipationMode =
  | 'single' // só a equipa que está a jogar
  | 'all' // todas as equipas respondem em simultâneo
  | 'first' // primeira resposta correta (ordem determinada pelo servidor)
  | 'stage' // desafio de palco, validado manualmente pelo animador
  | 'turns'; // todas as equipas, uma de cada vez, com o mesmo tempo

/** Como a resposta é recolhida */
export type AnswerType =
  | 'options' // escolha múltipla nos telemóveis
  | 'text' // resposta escrita, comparada com respostas aceites
  | 'none'; // sem resposta digital — o animador valida

export type Difficulty = 1 | 2 | 3;

export interface Category {
  key: string;
  name: L10n;
  description: L10n;
  color: string;
  icon: string; // emoji
  image?: string;
  defaultMode: ParticipationMode;
  defaultTime: number; // segundos
  active: boolean;
}

export interface Challenge {
  id: string;
  projectId: string | null; // null = banco global
  lang: Lang;
  categoryKey: string;
  title: string;
  description: string; // texto público mostrado na projeção
  instructions: string; // instruções para os participantes
  hostNotes: string; // privado — só o animador vê
  difficulty: Difficulty;
  timeLimit: number; // segundos
  points: number;
  bonusCells: number; // casas de avanço adicional em caso de sucesso
  mode: ParticipationMode;
  answerType: AnswerType;
  options: string[];
  correctIndex: number | null;
  acceptedAnswers: string[]; // para answerType 'text'
  correctAnswer: string; // texto mostrado na revelação
  criteria: string; // critérios de avaliação
  secret: string; // palavra secreta (mímica) — só para quem representa
  image: string;
  audio: string;
  audioStart: number; // segundos
  audioEnd: number; // 0 = até ao fim
  video: string;
  subtitles: string; // ficheiro .vtt/.srt
  lyrics: string; // letra fornecida pelo organizador (sincronização manual)
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

/** Desafio de seed (sem campos gerados) */
export type SeedChallenge = Omit<Challenge, 'id' | 'projectId' | 'createdAt' | 'updatedAt'>;

export type CellSpecial = 'start' | 'finish' | 'surprise' | 'bonus' | 'collective' | null;

export interface Cell {
  categoryKey: string | null;
  special: CellSpecial;
}

export type SurpriseType = 'flash_quiz' | 'music' | 'mime' | 'figures' | 'duel' | 'bonus';

export interface Rules {
  endCondition: 'first_finish' | 'all_finish' | 'time';
  ranking: 'position' | 'points' | 'position_points';
  tiebreakers: Array<'points' | 'position' | 'answer_time' | 'finish_order'>;
  tiebreakChallenge: boolean; // permitir desafio de desempate no fim
  moveRule: 'conquer' | 'always' | 'penalty';
  othersReward: 'points' | 'cells' | 'both';
  othersCells: number;
  failPenaltyPoints: number;
  bonusCellPoints: number;
  bonusCellCells: number;
  surpriseTypes: SurpriseType[];
  surprisePoints: number;
  firstCorrectEndsEarly: boolean;
  autoReveal: boolean; // revelar automaticamente quando o tempo acaba
  introSeconds: number; // contagem antes de o desafio começar
}

export type ButtonStyle = 'solid' | 'neon' | 'gradient' | 'outline';
export type CardStyle = 'glass' | 'solid' | 'neon' | 'flat';
export type BoardStyle = '3d' | 'flat' | 'neon';
export type PawnStyle = 'token' | 'emoji' | 'ring';
export type Particles = 'stars' | 'snow' | 'notes' | 'grid' | 'none';

export interface Theme {
  preset: string;
  bg: string;
  bg2: string;
  gradientAngle: number;
  bgImage: string;
  bgOverlay: number; // 0..1
  primary: string;
  secondary: string;
  accent: string;
  text: string;
  muted: string;
  surface: string;
  success: string;
  danger: string;
  fontDisplay: string;
  fontBody: string;
  buttonRadius: number;
  buttonStyle: ButtonStyle;
  buttonText: string;
  cardStyle: CardStyle;
  cardRadius: number;
  boardStyle: BoardStyle;
  pawnStyle: PawnStyle;
  glow: number; // 0..1
  animations: 'full' | 'reduced';
  particles: Particles;
  logo: string;
  logo2: string;
  openingTitle: string;
  openingSubtitle: string;
  podiumTitle: string;
  confetti: boolean;
}

export interface TeamTemplate {
  id: string;
  name: string;
  color: string;
  pawn: string; // emoji
  captainName: string;
  members: string[];
}

export type TeamMode = 'random' | 'predefined' | 'captain';
export type OrderMode = 'random' | 'manual' | 'quiz';

export interface Project {
  id: string;
  name: string;
  client: string;
  date: string;
  location: string;
  cover: string;
  lang: Lang;
  participants: number;
  teamsCount: number;
  teamSize: number;
  durationMin: number;
  cellsCount: number;
  teamMode: TeamMode;
  orderMode: OrderMode;
  categories: Category[];
  board: Cell[];
  teams: TeamTemplate[];
  rules: Rules;
  theme: Theme;
  archived: boolean;
  isDemo: boolean;
  createdAt: number;
  updatedAt: number;
  ownerId: string | null;
}

export interface MediaItem {
  id: string;
  projectId: string | null;
  name: string;
  url: string;
  kind: 'image' | 'audio' | 'video' | 'subtitle' | 'other';
  size: number;
  createdAt: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  createdAt: number;
}

/* ------------------------------------------------------------------ */
/* Estado de sessão (jogo ao vivo)                                     */
/* ------------------------------------------------------------------ */

export type SessionStatus = 'lobby' | 'draw' | 'playing' | 'finished';
export type ScreenKey =
  | 'opening'
  | 'qr'
  | 'teams'
  | 'rules'
  | 'draw'
  | 'board'
  | 'leaderboard'
  | 'podium';

export interface Participant {
  id: string;
  name: string;
  email: string;
  teamId: string | null;
  isCaptain: boolean;
  connected: boolean;
  joinedAt: number;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  pawn: string;
  position: number;
  points: number;
  captainId: string | null;
  members: string[]; // participant ids
  memberNames: string[]; // nomes pré-definidos (equipas fictícias / backoffice)
  finishedAt: number | null;
  answerTimeMs: number; // soma de tempos de resposta corretos (desempate)
  correct: number;
  bot: boolean; // equipa fictícia controlada automaticamente
}

export type TurnPhase =
  | 'await_roll'
  | 'rolling'
  | 'moving'
  | 'surprise'
  | 'bonus'
  | 'challenge'
  | 'reveal'
  | 'returning'
  | 'done';

export interface Turn {
  id: string;
  number: number;
  teamId: string;
  phase: TurnPhase;
  roll: number | null;
  from: number;
  to: number;
  rolledBy: 'captain' | 'host' | 'bot' | null;
}

export type ChallengePhase = 'intro' | 'active' | 'judging' | 'reveal';

export interface AnswerRecord {
  teamId: string;
  answer: number | string | null;
  at: number; // ms desde o início do desafio (servidor)
  correct: boolean | null;
}

export interface ChallengeRun {
  instanceId: string;
  kind: 'turn' | 'surprise' | 'qualifier' | 'tiebreak';
  surpriseType?: SurpriseType;
  challengeId: string;
  mode: ParticipationMode;
  teamIds: string[]; // equipas que participam
  ownerTeamId: string | null; // equipa da vez (casa)
  phase: ChallengePhase;
  introEndsAt: number;
  startedAt: number;
  deadline: number;
  pausedRemaining: number | null;
  answers: Record<string, AnswerRecord>;
  arrival: string[]; // ordem de chegada (servidor)
  results: Record<string, 'success' | 'fail' | null>;
  turnsIdx: number; // modo 'turns'
  rewardPoints: number;
  rewardCells: number;
  applied: boolean;
}

export interface MediaState {
  instanceId: string | null;
  url: string;
  kind: 'audio' | 'video' | null;
  playing: boolean;
  position: number; // segundos no momento updatedAt
  updatedAt: number;
  start: number;
  end: number;
  volume: number;
  muted: boolean;
  lyricLine: number; // sincronização manual
}

export interface LogEntry {
  at: number;
  text: string;
  kind: 'info' | 'roll' | 'move' | 'success' | 'fail' | 'host' | 'surprise';
}

export interface SessionState {
  id: string;
  code: string;
  projectId: string;
  name: string;
  status: SessionStatus;
  screen: ScreenKey;
  paused: boolean;
  createdAt: number;
  startedAt: number | null;
  endsAt: number | null;
  pausedAt: number | null;
  participants: Participant[];
  teams: Team[];
  order: string[];
  orderRevealed: boolean;
  drawSeed: number;
  turnIdx: number;
  turn: Turn | null;
  challenge: ChallengeRun | null;
  board: Cell[];
  usedChallenges: string[];
  media: MediaState;
  sfx: { enabled: boolean; volume: number };
  bots: boolean;
  log: LogEntry[];
  winnerIds: string[];
  tie: boolean;
  registrationOpen: boolean;
  version: number;
}

/** Desafio sem segredos, como é enviado à projeção e aos capitães */
export type PublicChallenge = Omit<
  Challenge,
  'correctIndex' | 'acceptedAnswers' | 'correctAnswer' | 'hostNotes' | 'secret' | 'criteria'
> & {
  correctIndex: number | null; // só preenchido depois da revelação
  correctAnswer: string; // idem
  hasSecret: boolean;
};

export interface PublicState extends Omit<SessionState, 'participants' | 'challenge' | 'log'> {
  serverNow: number;
  project: Pick<
    Project,
    'id' | 'name' | 'client' | 'date' | 'location' | 'cover' | 'lang' | 'categories' | 'theme' | 'rules' | 'teamMode' | 'orderMode' | 'durationMin'
  >;
  participantCount: number;
  participantsLite: Array<Pick<Participant, 'id' | 'name' | 'teamId' | 'isCaptain' | 'connected'>>;
  challenge: (Omit<ChallengeRun, 'answers'> & {
    data: PublicChallenge;
    answered: string[]; // equipas que já responderam
    answers: Record<string, AnswerRecord> | null; // só depois da revelação
  }) | null;
  log: LogEntry[];
  joinUrl: string;
}

export interface HostState extends PublicState {
  participantsFull: Participant[];
  challengeFull: (ChallengeRun & { data: Challenge }) | null;
  availableChallenges: Array<Pick<Challenge, 'id' | 'title' | 'categoryKey' | 'mode' | 'difficulty'>>;
}

export interface PlayerPrivate {
  participant: Participant;
  team: Team | null;
  isCaptain: boolean;
  canRoll: boolean;
  canAnswer: boolean;
  myAnswer: AnswerRecord | null;
  secret: string | null; // palavra secreta (mímica), só para a equipa que representa
}
