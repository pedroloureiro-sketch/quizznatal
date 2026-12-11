/**
 * Teste ponta-a-ponta do motor multiplayer via WebSockets (servidor tem de estar a correr).
 * Valida: login, sessão demo, inscrição QR, sorteio, dado pelo capitão (sem duplicados),
 * proteção das respostas, respostas simultâneas, validação de palco, pausa, surpresa e pódio.
 *   BASE=http://localhost:3000 npm test
 */
import { io, type Socket } from 'socket.io-client';
import type { HostState, PlayerPrivate, PublicState } from '../shared/types';

const BASE = process.env.BASE || 'http://localhost:3000';
const TURNS = Number(process.env.TURNS || 6);
let failures = 0;
const ok = (cond: unknown, msg: string) => {
  if (cond) console.log('  ✔', msg);
  else {
    failures++;
    console.error('  ✘', msg);
  }
};
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function http<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const r = await fetch(BASE + path, { ...init, headers: { 'Content-Type': 'application/json', ...(init.token ? { Authorization: `Bearer ${init.token}` } : {}) } });
  if (!r.ok) throw new Error(`${path} → ${r.status} ${await r.text()}`);
  return r.json() as Promise<T>;
}
const connect = () => new Promise<Socket>((res) => {
  const s = io(BASE, { transports: ['websocket'] });
  s.on('connect', () => res(s));
});
const call = <T = any>(s: Socket, ev: string, payload?: unknown) => new Promise<T & { error?: string }>((r) => s.emit(ev, payload, r));

async function main() {
  console.log('▶ Autenticação');
  const login = await http<{ token: string }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'animador@teamrace.local', password: 'animador2026' }) });
  ok(login.token, 'login do animador');
  const bad = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'x@y', password: 'z' }) });
  ok(bad.status === 401, 'credenciais erradas rejeitadas');
  const forbidden = await fetch(BASE + '/api/users', { headers: { Authorization: `Bearer ${login.token}` } });
  ok(forbidden.status === 403, 'animador não acede à gestão de utilizadores');

  console.log('▶ Sessão demo');
  const demo = await http<{ code: string; teams: Array<{ id: string; name: string }> }>('/api/demo?fresh=1');
  ok(demo.teams.length === 10, '10 equipas fictícias');

  const host = await connect();
  let h: HostState | null = null;
  host.on('host', (x: HostState) => (h = x));
  const hr = await call(host, 'hello', { code: demo.code, role: 'host', userToken: login.token });
  ok(hr.ok, 'animador ligado à sessão');
  const intruder = await connect();
  const ir = await call(intruder, 'hello', { code: demo.code, role: 'host', userToken: 'nope' });
  ok(ir.error === 'unauthorized', 'consola recusa token inválido');
  const ia = await call(intruder, 'host', { type: 'start' });
  ok(!!ia.error, 'socket não autenticado não consegue controlar o jogo');

  console.log('▶ Inscrição pelo QR Code');
  const phone = await connect();
  const joined = await call<{ token: string }>(phone, 'join', { code: demo.code, name: 'Teste QR', email: 'qr@example.com', teamId: demo.teams[1].id, captain: true });
  ok(joined.token, 'participante inscrito como capitão da 2.ª equipa');
  const dup = await call(phone, 'join', { code: demo.code, name: 'Outro', teamId: demo.teams[1].id, captain: true });
  ok(dup.error === 'captain_taken', 'segundo capitão na mesma equipa é recusado');
  let qrMe: PlayerPrivate | null = null;
  phone.on('me', (m: PlayerPrivate) => (qrMe = m));
  await call(phone, 'hello', { code: demo.code, role: 'player', token: joined.token });

  console.log('▶ Capitão da 1.ª equipa (modo demo)');
  const cap = await connect();
  const claim = await call<{ token: string }>(cap, 'claim', { code: demo.code, teamId: demo.teams[0].id });
  ok(claim.token, 'capitão assumido');
  let me: PlayerPrivate | null = null;
  let pub: PublicState | null = null;
  cap.on('me', (m: PlayerPrivate) => (me = m));
  let leaked = false;
  cap.on('state', (s: PublicState) => {
    pub = s;
    const c = s.challenge;
    if (c && c.phase !== 'reveal' && (c.data.correctIndex !== null || c.data.correctAnswer || (c.data as any).secret || (c.data as any).hostNotes || c.answers)) leaked = true;
  });
  let secretSeenByOther = false;
  phone.on('me', (m: PlayerPrivate) => {
    const run = pub?.challenge;
    if (m.secret && run && run.ownerTeamId && run.ownerTeamId !== m.team?.id) secretSeenByOther = true;
  });
  await call(cap, 'hello', { code: demo.code, role: 'player', token: claim.token });
  await sleep(500);
  ok(me && (me as PlayerPrivate).isCaptain, 'estado privado do capitão recebido');
  ok(qrMe && (qrMe as PlayerPrivate).team?.id === demo.teams[1].id, 'participante do QR está na equipa escolhida');

  console.log('▶ Sorteio e arranque');
  await call(host, 'host', { type: 'draw' });
  await sleep(300);
  ok(h!.order.length === 10 && h!.status === 'draw', 'ordem sorteada para 10 equipas');
  const early = await call(cap, 'roll', { turnId: 'x' });
  ok(!!early.error, 'dado recusado antes do início');
  await call(host, 'host', { type: 'start' });
  await sleep(300);
  ok(h!.status === 'playing' && h!.turn, 'jogo iniciado com turno ativo');

  console.log(`▶ A jogar ${TURNS} turnos (bots + capitães reais)`);
  let rolledMine = false, answeredMine = false, dupRollRejected = false, dupAnswerRejected = false, stageValidated = false, wrongTeamRollRejected = false;
  const seenModes = new Set<string>();
  const deadline = Date.now() + 1000 * 60 * 6;
  let lastTurn = '';
  while (Date.now() < deadline && h!.turn && h!.turn.number <= TURNS && h!.status === 'playing') {
    const s = h!;
    const turn = s.turn!;
    if (turn.id !== lastTurn) {
      lastTurn = turn.id;
      process.stdout.write(`    turno ${turn.number}: ${s.teams.find((t) => t.id === turn.teamId)?.name}\n`);
    }
    // capitão real lança o dado na sua vez
    if (turn.phase === 'await_roll' && !s.challenge) {
      if (turn.teamId === demo.teams[0].id) {
        const r = await call(cap, 'roll', { turnId: turn.id });
        if (!r.error) {
          rolledMine = true;
          const r2 = await call(cap, 'roll', { turnId: turn.id });
          dupRollRejected = !!r2.error;
        }
      } else if (turn.teamId === demo.teams[1].id) {
        await call(phone, 'roll', { turnId: turn.id });
      } else if (!wrongTeamRollRejected) {
        const r = await call(cap, 'roll', { turnId: turn.id });
        wrongTeamRollRejected = r.error === 'not_your_turn';
      }
    }
    const run = s.challengeFull;
    if (run) {
      seenModes.add(run.mode);
      if (run.phase === 'active') {
        for (const [sock, tid] of [[cap, demo.teams[0].id], [phone, demo.teams[1].id]] as const) {
          if (!run.teamIds.includes(tid) || run.answers[tid]) continue;
          if (run.mode === 'turns' && run.teamIds[run.turnsIdx] !== tid) continue;
          if (run.data.answerType === 'options') {
            const r = await call(sock, 'answer', { instanceId: run.instanceId, answer: run.data.correctIndex });
            if (!r.error && tid === demo.teams[0].id) {
              answeredMine = true;
              const r2 = await call(sock, 'answer', { instanceId: run.instanceId, answer: 0 });
              dupAnswerRejected = r2.error === 'already_answered';
            }
          } else if (run.data.answerType === 'text') {
            await call(sock, 'answer', { instanceId: run.instanceId, answer: run.data.acceptedAnswers[0] || run.data.correctAnswer });
          }
        }
        // desafios de palco com equipas humanas: o animador valida
        if (run.data.answerType === 'none') {
          for (const tid of run.teamIds) if (run.results[tid] == null) await call(host, 'host', { type: 'setResult', payload: { teamId: tid, result: 'success' } });
          await call(host, 'host', { type: 'reveal' });
          stageValidated = true;
        }
      }
      if (run.phase === 'judging') await call(host, 'host', { type: 'reveal' });
      if (run.phase === 'reveal') await call(host, 'host', { type: 'next' });
    }
    await sleep(350);
  }
  ok(rolledMine, 'capitão lançou o dado na sua vez');
  ok(dupRollRejected, 'segundo lançamento no mesmo turno recusado');
  ok(wrongTeamRollRejected, 'capitão não lança na vez de outra equipa');
  ok(!leaked, 'respostas corretas, notas e segredos nunca enviados ao público antes da revelação');
  ok(!secretSeenByOther, 'palavra secreta só chega à equipa que representa');
  console.log(`    modos vistos: ${[...seenModes].join(', ')} · respondeu: ${answeredMine} · palco validado: ${stageValidated}`);
  if (answeredMine) ok(dupAnswerRejected, 'segunda resposta da mesma equipa recusada');
  ok(h!.teams.some((t) => t.position > 0), 'peões avançaram no circuito');

  console.log('▶ Pausa, ronda surpresa e fim');
  while (h!.challenge) {
    if (h!.challenge.phase === 'reveal') await call(host, 'host', { type: 'next' });
    else await call(host, 'host', { type: 'reveal' });
    await sleep(400);
  }
  await sleep(400);
  await call(host, 'host', { type: 'pause' });
  await sleep(200);
  ok(h!.paused, 'pausa geral');
  const pr = await call(cap, 'roll', { turnId: h!.turn!.id });
  ok(!!pr.error, 'ações bloqueadas em pausa');
  await call(host, 'host', { type: 'resume' });
  await sleep(200);
  ok(!h!.paused, 'jogo retomado');
  if (h!.turn?.phase === 'await_roll') {
    const sr = await call(host, 'host', { type: 'surprise', payload: { type: 'flash_quiz' } });
    await sleep(300);
    ok(!sr.error && (h as HostState | null)?.challenge?.kind === 'surprise', 'ronda surpresa lançada manualmente');
    if (h!.challenge) await call(host, 'host', { type: 'cancelChallenge' });
  }
  await call(host, 'host', { type: 'adjust', payload: { teamId: demo.teams[0].id, points: 50 } });
  await call(host, 'host', { type: 'finish' });
  await sleep(400);
  ok(h!.status === 'finished' && h!.screen === 'podium' && h!.winnerIds.length === 1, 'jogo terminado com pódio e vencedor');

  console.log('▶ Recuperação de sessão (nova ligação com o mesmo token)');
  cap.disconnect();
  const cap2 = await connect();
  let me2: PlayerPrivate | null = null;
  cap2.on('me', (m: PlayerPrivate) => (me2 = m));
  const re = await call(cap2, 'hello', { code: demo.code, role: 'player', token: claim.token });
  await sleep(300);
  ok(re.ok && me2 && (me2 as PlayerPrivate).team?.id === demo.teams[0].id, 'capitão recupera a sessão após desligar');

  [host, intruder, phone, cap2].forEach((s) => s.disconnect());
  console.log(failures ? `\n✘ ${failures} verificação(ões) falharam` : '\n✔ Todas as verificações passaram');
  process.exit(failures ? 1 : 0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
