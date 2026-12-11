import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Lang, L10n } from '../../shared/types';

const dict = {
  // geral
  appName: ['Team Race', 'Team Race'],
  by: ['by Experience Sport', 'by Experience Sport'],
  loading: ['A carregar…', 'Loading…'],
  save: ['Guardar', 'Save'],
  saved: ['Guardado', 'Saved'],
  cancel: ['Cancelar', 'Cancel'],
  delete: ['Eliminar', 'Delete'],
  edit: ['Editar', 'Edit'],
  duplicate: ['Duplicar', 'Duplicate'],
  archive: ['Arquivar', 'Archive'],
  unarchive: ['Desarquivar', 'Unarchive'],
  close: ['Fechar', 'Close'],
  confirm: ['Confirmar', 'Confirm'],
  search: ['Pesquisar…', 'Search…'],
  yes: ['Sim', 'Yes'],
  no: ['Não', 'No'],
  points: ['pontos', 'points'],
  pts: ['pts', 'pts'],
  cell: ['Casa', 'Square'],
  cells: ['casas', 'squares'],
  team: ['Equipa', 'Team'],
  teams: ['Equipas', 'Teams'],
  captain: ['Capitão', 'Captain'],
  members: ['Elementos', 'Members'],
  seconds: ['segundos', 'seconds'],
  start: ['Partida', 'Start'],
  finish: ['Meta', 'Finish'],
  surprise: ['Surpresa', 'Surprise'],
  bonus: ['Bónus', 'Bonus'],
  collective: ['Coletivo', 'Collective'],
  logout: ['Sair', 'Log out'],
  language: ['Idioma', 'Language'],
  // login
  login: ['Entrar', 'Sign in'],
  email: ['E-mail', 'Email'],
  password: ['Palavra-passe', 'Password'],
  invalid_credentials: ['Credenciais inválidas', 'Invalid credentials'],
  // home
  homeTitle: ['O jogo de tabuleiro ao vivo para eventos', 'The live board game for events'],
  homeLead: ['Concurso televisivo, tabuleiro digital e desafios ao vivo — tudo sincronizado entre projeção, animador e telemóveis dos capitães.', 'TV game show, digital board and live challenges — all synced across projection, host and captains’ phones.'],
  tryDemo: ['Experimentar a demonstração', 'Try the demo'],
  backoffice: ['Backoffice', 'Backoffice'],
  joinGame: ['Entrar num jogo', 'Join a game'],
  gameCode: ['Código do jogo', 'Game code'],
  // jogador
  joinTitle: ['Inscrição', 'Registration'],
  yourName: ['O teu nome', 'Your name'],
  emailOptional: ['E-mail (opcional)', 'Email (optional)'],
  chooseTeam: ['Escolhe a tua equipa', 'Choose your team'],
  teamName: ['Nome da equipa', 'Team name'],
  iAmCaptain: ['Sou o capitão da equipa', 'I am the team captain'],
  captainHint: ['Só o capitão lança o dado e envia respostas oficiais.', 'Only the captain rolls the dice and sends official answers.'],
  createTeam: ['Criar equipa (capitão)', 'Create team (captain)'],
  joinTeam: ['Juntar-me a uma equipa', 'Join a team'],
  enter: ['Entrar no jogo', 'Enter the game'],
  waitingTeams: ['A aguardar a formação das equipas…', 'Waiting for teams to be formed…'],
  waitingStart: ['Prepara-te! O jogo vai começar.', 'Get ready! The game is about to start.'],
  yourTurn: ['É a vossa vez!', 'Your turn!'],
  rollDice: ['LANÇAR O DADO', 'ROLL THE DICE'],
  rolling: ['A lançar…', 'Rolling…'],
  waitingFor: ['A jogar:', 'Now playing:'],
  position: ['Posição', 'Position'],
  rank: ['Lugar', 'Rank'],
  order: ['Ordem de jogo', 'Play order'],
  answerSent: ['Resposta enviada!', 'Answer sent!'],
  waitingReveal: ['Aguarda a revelação…', 'Wait for the reveal…'],
  typeAnswer: ['Escreve a resposta', 'Type your answer'],
  send: ['Enviar', 'Send'],
  onlyCaptain: ['Só o capitão pode responder. Ajuda a tua equipa!', 'Only the captain can answer. Help your team!'],
  stageChallenge: ['Desafio ao vivo — o animador valida.', 'Live challenge — the host validates.'],
  secretWord: ['Palavra secreta', 'Secret word'],
  holdToReveal: ['Mantém premido para ver', 'Hold to reveal'],
  secretHint: ['Mostra apenas a quem vai representar!', 'Show it only to the performer!'],
  correct: ['Certo!', 'Correct!'],
  wrong: ['Errado', 'Wrong'],
  success: ['Desafio cumprido!', 'Challenge completed!'],
  failed: ['Desafio falhado', 'Challenge failed'],
  notParticipating: ['Esta ronda é de outra equipa — acompanha no ecrã!', 'This round belongs to another team — watch the screen!'],
  reconnecting: ['A ligar…', 'Connecting…'],
  paused: ['Jogo em pausa', 'Game paused'],
  gameOver: ['Fim do jogo!', 'Game over!'],
  leaderboard: ['Classificação', 'Leaderboard'],
  sessionNotFound: ['Sessão não encontrada', 'Session not found'],
  registrationClosed: ['As inscrições estão fechadas', 'Registration is closed'],
  captainTaken: ['Esta equipa já tem capitão', 'This team already has a captain'],
  teamNameTaken: ['Esse nome de equipa já existe', 'That team name is taken'],
  name_required: ['Indica o teu nome', 'Enter your name'],
  team_required: ['Escolhe uma equipa', 'Choose a team'],
  leaveGame: ['Sair deste jogo', 'Leave this game'],
  // projeção
  scanToJoin: ['Lê o QR Code para entrares', 'Scan the QR code to join'],
  orGoTo: ['ou abre', 'or open'],
  code: ['código', 'code'],
  participants: ['participantes', 'participants'],
  rulesTitle: ['Regras do jogo', 'How to play'],
  drawTitle: ['Sorteio da ordem de jogo', 'Play order draw'],
  nowPlaying: ['A jogar', 'Now playing'],
  rollTheDice: ['Capitão, lança o dado!', 'Captain, roll the dice!'],
  getReady: ['Preparados?', 'Ready?'],
  go: ['JÁ!', 'GO!'],
  timeUp: ['Tempo!', 'Time!'],
  answers: ['respostas', 'answers'],
  theAnswer: ['Resposta', 'Answer'],
  surpriseSquare: ['CASA SURPRESA!', 'SURPRISE SQUARE!'],
  bonusSquare: ['CASA BÓNUS!', 'BONUS SQUARE!'],
  enableSound: ['Clica para ativar som e ecrã inteiro', 'Click to enable sound & fullscreen'],
  winner: ['Vencedor', 'Winner'],
  tie: ['Empate!', 'Tie!'],
  timeLeft: ['Tempo de jogo', 'Game time'],
  first: ['1.º', '1st'],
  second: ['2.º', '2nd'],
  third: ['3.º', '3rd'],
  everyone: ['Todas as equipas', 'All teams'],
  firstCorrect: ['Primeira resposta certa ganha!', 'First correct answer wins!'],
  turnsMode: ['Uma equipa de cada vez', 'One team at a time'],
  duel: ['Duelo', 'Duel'],
};

export type DictKey = keyof typeof dict;

const MODE_LABEL: Record<string, [string, string]> = {
  single: ['Equipa da vez', 'Current team'],
  all: ['Todas as equipas', 'All teams'],
  first: ['Primeira resposta certa', 'First correct answer'],
  stage: ['Desafio de palco', 'Stage challenge'],
  turns: ['Por turnos', 'In turns'],
};
const SURPRISE_LABEL: Record<string, [string, string]> = {
  flash_quiz: ['Quiz relâmpago', 'Flash quiz'],
  music: ['Adivinha a música', 'Name that tune'],
  mime: ['Mímica coletiva', 'Group charades'],
  figures: ['Figuras humanas', 'Human figures'],
  duel: ['Duelo entre equipas', 'Team duel'],
  bonus: ['Bónus de pontos', 'Points bonus'],
};

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: DictKey, vars?: Record<string, string | number>) => string;
  l: (v: L10n | string | undefined) => string;
  mode: (m: string) => string;
  surprise: (m: string) => string;
}
const I18n = createContext<Ctx | null>(null);

export function I18nProvider({ children, initial }: { children: ReactNode; initial?: Lang }) {
  const [lang, setLangState] = useState<Lang>(() => initial || (localStorage.getItem('tr-lang') as Lang) || (navigator.language.startsWith('pt') ? 'pt' : 'en'));
  const value = useMemo<Ctx>(() => {
    const i = lang === 'en' ? 1 : 0;
    return {
      lang,
      setLang: (l) => {
        localStorage.setItem('tr-lang', l);
        setLangState(l);
      },
      t: (k, vars) => {
        let s = dict[k]?.[i] ?? String(k);
        if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
        return s;
      },
      l: (v) => (typeof v === 'string' ? v : v ? v[lang] || v.pt : ''),
      mode: (m) => MODE_LABEL[m]?.[i] ?? m,
      surprise: (m) => SURPRISE_LABEL[m]?.[i] ?? m,
    };
  }, [lang]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

export function useI18n() {
  const c = useContext(I18n);
  if (!c) throw new Error('I18nProvider em falta');
  return c;
}

/** Força um idioma numa subárvore (ex.: idioma do projeto na projeção) */
export function LangScope({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <I18nProvider initial={lang} key={lang}>{children}</I18nProvider>;
}

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang } = useI18n();
  return (
    <button className={`text-xs font-bold rounded-full px-3 py-1 bg-white/10 hover:bg-white/20 ${className}`} onClick={() => setLang(lang === 'pt' ? 'en' : 'pt')}>
      {lang === 'pt' ? 'EN' : 'PT'}
    </button>
  );
}

export const errorText = (code: string, t: Ctx['t']) => {
  const map: Record<string, DictKey> = {
    session_not_found: 'sessionNotFound', registration_closed: 'registrationClosed', captain_taken: 'captainTaken', team_name_taken: 'teamNameTaken',
    name_required: 'name_required', team_required: 'team_required', invalid_credentials: 'invalid_credentials',
  };
  return map[code] ? t(map[code]) : code;
};
