/**
 * Síntese de áudio original para a demonstração: melodias de domínio público
 * tocadas por um sintetizador simples (WAV), e instrumentais de karaoke com
 * letras originais sincronizadas (WebVTT).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { SeedChallenge } from '../../shared/types';

type N = [string, number]; // [nota, tempos]
const NOTE: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
const freq = (n: string) => {
  if (n === 'R') return 0;
  const m = n.match(/^([A-G]#?)(\d)$/)!;
  const midi = 12 * (Number(m[2]) + 1) + NOTE[m[1]];
  return 440 * Math.pow(2, (midi - 69) / 12);
};
const seq = (s: string): N[] =>
  s.trim().split(/\s+/).map((tok) => {
    const [n, d] = tok.split(':');
    return [n, Number(d ?? 1)];
  });

export const MELODIES: Record<string, { bpm: number; notes: N[]; root: string }> = {
  'jingle-bells': { bpm: 150, root: 'C3', notes: seq('E4 E4 E4:2 E4 E4 E4:2 E4 G4 C4:1.5 D4:0.5 E4:4 F4 F4 F4:1.5 F4:0.5 F4 E4 E4 E4:0.5 E4:0.5 E4 D4 D4 E4 D4:2 G4:2') },
  'we-wish-you': { bpm: 160, root: 'C3', notes: seq('G4 C5 C5:0.5 D5:0.5 C5:0.5 B4:0.5 A4 A4 A4 D5 D5:0.5 E5:0.5 D5:0.5 C5:0.5 B4 G4 G4 E5 E5:0.5 F5:0.5 E5:0.5 D5:0.5 C5 A4 G4:0.5 G4:0.5 A4 D5 B4 C5:3') },
  'deck-the-halls': { bpm: 140, root: 'C3', notes: seq('G4:1.5 F4:0.5 E4 D4 C4 D4 E4 C4 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4 B3 C4:2 G4:1.5 F4:0.5 E4 D4 C4 D4 E4 C4 D4:0.5 E4:0.5 F4:0.5 D4:0.5 E4:1.5 D4:0.5 C4 B3 C4:2') },
  'silent-night': { bpm: 100, root: 'C3', notes: seq('G4:1.5 A4:0.5 G4 E4:3 G4:1.5 A4:0.5 G4 E4:3 D5:2 D5 B4:3 C5:2 C5 G4:3 A4:2 A4 C5:1.5 B4:0.5 A4 G4:1.5 A4:0.5 G4 E4:3') },
  'ode-to-joy': { bpm: 120, root: 'C3', notes: seq('E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2') },
  twinkle: { bpm: 120, root: 'C3', notes: seq('C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2') },
  'adeste-fideles': { bpm: 110, root: 'C3', notes: seq('C4 C4:2 G3 C4 D4:2 G3:2 E4 D4 E4 F4 E4:2 D4 C4 C4:2 B3 A3 B3 C4 D4 E4 B3:1.5 A3:0.5 G3:3') },
  'happy-birthday': { bpm: 110, root: 'C3', notes: seq('G4:0.75 G4:0.25 A4 G4 C5 B4:2 G4:0.75 G4:0.25 A4 G4 D5 C5:2 G4:0.75 G4:0.25 G5 E5 C5 B4 A4:2 F5:0.75 F5:0.25 E5 C5 D5 C5:2') },
  'auld-lang-syne': { bpm: 100, root: 'F2', notes: seq('C4 F4:1.5 F4:0.5 F4 A4 G4:1.5 F4:0.5 G4 A4 F4:1.5 F4:0.5 A4 C5 D5:3') },
  'joy-to-the-world': { bpm: 110, root: 'C3', notes: seq('C5 B4:0.75 A4:0.25 G4:1.5 F4:0.5 E4 D4 C4:1.5 G4:0.5 A4:1.5 A4:0.5 B4:1.5 B4:0.5 C5:3') },
};

const RATE = 22050;

function render(notes: N[], bpm: number, root: string, repeat = 1, countIn = 0): { pcm: Int16Array; beatSec: number } {
  const beat = 60 / bpm;
  const all: N[] = [];
  for (let i = 0; i < countIn; i++) all.push(['CLICK', 1]);
  for (let r = 0; r < repeat; r++) all.push(...notes);
  const total = all.reduce((a, n) => a + n[1], 0) * beat + 1.2;
  const buf = new Float32Array(Math.ceil(total * RATE));
  let t = 0;
  const rootF = freq(root);
  for (const [n, d] of all) {
    const start = Math.floor(t * RATE);
    const dur = d * beat;
    const len = Math.floor(dur * RATE);
    if (n === 'CLICK') {
      for (let i = 0; i < 1800; i++) buf[start + i] += Math.sin((2 * Math.PI * 1600 * i) / RATE) * Math.exp(-i / 300) * 0.5;
    } else {
      const f = freq(n);
      for (let i = 0; i < len + RATE * 0.15; i++) {
        const x = i / RATE;
        const env = Math.min(1, x / 0.012) * Math.exp(-x * (2.2 / Math.max(0.35, dur))) * (i > len ? Math.max(0, 1 - (i - len) / (RATE * 0.15)) : 1);
        const ph = 2 * Math.PI * f * x;
        // "lead" com harmónicos suaves e ligeiro vibrato
        const vib = 1 + 0.004 * Math.sin(2 * Math.PI * 5.5 * x);
        const v = Math.sin(ph * vib) * 0.55 + Math.sin(2 * ph) * 0.18 + Math.sin(3 * ph) * 0.09 + (Math.sin(ph) > 0 ? 0.06 : -0.06);
        if (start + i < buf.length) buf[start + i] += v * env * 0.42;
      }
    }
    t += dur;
  }
  // baixo e batida suave por tempo
  const beats = Math.floor((total - 1.2) / beat);
  for (let b = countIn; b < beats; b++) {
    const s0 = Math.floor(b * beat * RATE);
    const bf = b % 2 === 0 ? rootF : rootF * 1.5;
    for (let i = 0; i < beat * RATE * 0.9; i++) {
      const x = i / RATE;
      const env = Math.exp(-x * 4);
      if (s0 + i < buf.length) buf[s0 + i] += Math.sin(2 * Math.PI * bf * x) * env * 0.22;
      if (i < 2500 && b % 2 === 0 && s0 + i < buf.length) buf[s0 + i] += Math.sin(2 * Math.PI * (90 - x * 400) * x) * Math.exp(-x * 30) * 0.35;
    }
  }
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const pcm = new Int16Array(buf.length);
  for (let i = 0; i < buf.length; i++) pcm[i] = Math.round((buf[i] / (peak || 1)) * 0.85 * 32767);
  return { pcm, beatSec: beat };
}

function wav(pcm: Int16Array): Buffer {
  const b = Buffer.alloc(44 + pcm.length * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + pcm.length * 2, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24);
  b.writeUInt32LE(RATE * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.writeUInt32LE(pcm.length * 2, 40);
  Buffer.from(pcm.buffer).copy(b, 44);
  return b;
}

const ts = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(3).padStart(6, '0')}`;
};

/* ------------------------- Karaoke: letras originais ------------------------- */
interface KaraokeSong {
  key: string;
  melody: string;
  repeat: number;
  beatsPerLine: number;
  lines: { pt: string[]; en: string[] };
}
export const KARAOKE: KaraokeSong[] = [
  {
    key: 'hino-team-race', melody: 'ode-to-joy', repeat: 2, beatsPerLine: 8,
    lines: {
      pt: [
        'Somos uma equipa unida,', 'vamos juntos até ao fim,', 'dado, peões e alegria,', 'esta noite é mesmo assim!',
        'Vinte anos de aventura,', 'Experience a brilhar,', 'ergam todos o sorriso,', 'que a corrida vai começar!',
      ],
      en: [
        'We are one united team,', 'all together to the end,', 'dice and pawns and lots of laughter,', 'every player is a friend!',
        'Twenty years of great adventure,', 'Experience shining bright,', 'raise your smiles up to the ceiling,', 'we are racing here tonight!',
      ],
    },
  },
  {
    key: 'natal-em-corrida', melody: 'jingle-bells', repeat: 2, beatsPerLine: 8,
    lines: {
      pt: [
        'Team Race, Team Race,', 'corre sem parar,', 'o dado vai rolar', 'e a meta vamos alcançar — ei!',
        'Team Race, Team Race,', 'toda a gente a cantar,', 'quem cumprir o desafio', 'vai o pódio conquistar!',
      ],
      en: [
        'Team Race, Team Race,', 'running all the way,', 'the dice is gonna roll', 'and we will win the race today — hey!',
        'Team Race, Team Race,', 'everybody sing,', 'complete the challenge right', 'and the podium is our thing!',
      ],
    },
  },
];

export function karaokeVtt(song: KaraokeSong, lang: 'pt' | 'en', beatSec: number, countIn: number): string {
  const lines = song.lines[lang];
  let out = 'WEBVTT\n\n';
  lines.forEach((l, i) => {
    const a = (countIn + i * song.beatsPerLine) * beatSec;
    const b = a + song.beatsPerLine * beatSec - 0.05;
    out += `${i + 1}\n${ts(a)} --> ${ts(b)}\n${l}\n\n`;
  });
  return out;
}

/** Gera os ficheiros de áudio/legendas da demonstração (idempotente) */
export function ensureSeedMedia(uploadsDir: string) {
  const dir = path.join(uploadsDir, 'seed');
  fs.mkdirSync(dir, { recursive: true });
  for (const [key, m] of Object.entries(MELODIES)) {
    const f = path.join(dir, `${key}.wav`);
    if (!fs.existsSync(f)) fs.writeFileSync(f, wav(render(m.notes, m.bpm, m.root).pcm));
  }
  for (const song of KARAOKE) {
    const m = MELODIES[song.melody];
    const countIn = 4;
    const f = path.join(dir, `${song.key}.wav`);
    const { pcm, beatSec } = render(m.notes, m.bpm * 0.85, m.root, song.repeat, countIn);
    if (!fs.existsSync(f)) fs.writeFileSync(f, wav(pcm));
    for (const lang of ['pt', 'en'] as const) {
      const v = path.join(dir, `${song.key}.${lang}.vtt`);
      if (!fs.existsSync(v)) fs.writeFileSync(v, karaokeVtt(song, lang, beatSec, countIn));
    }
  }
}

const base = {
  description: '', instructions: '', hostNotes: '', difficulty: 2 as const, points: 15, bonusCells: 0, options: [], correctIndex: null,
  acceptedAnswers: [], correctAnswer: '', criteria: '', secret: '', image: '', audio: '', audioStart: 0, audioEnd: 0, video: '', subtitles: '', lyrics: '', tags: [],
};

/** 4 desafios de karaoke (PT e EN) */
export function karaokeChallenges(lang: 'pt' | 'en'): SeedChallenge[] {
  const pt = lang === 'pt';
  return [
    {
      ...base, lang, categoryKey: 'karaoke', mode: 'single', answerType: 'none', timeLimit: 90, points: 20,
      title: pt ? 'Hino da Team Race' : 'The Team Race Anthem',
      description: pt ? 'A equipa sobe ao palco e canta o hino oficial com a letra no ecrã!' : 'The team takes the stage and sings the official anthem with the lyrics on screen!',
      instructions: pt ? 'Toda a equipa canta. Afinação conta menos do que a energia!' : 'The whole team sings. Energy beats perfect pitch!',
      hostNotes: pt ? 'Carregar em ▶ quando a equipa estiver pronta. Validar se cantaram até ao fim com entusiasmo.' : 'Press ▶ when the team is ready. Validate if they sang to the end with enthusiasm.',
      criteria: pt ? 'Energia, participação de todos, chegar ao fim' : 'Energy, everyone joining in, reaching the end',
      audio: '/media/seed/hino-team-race.wav', subtitles: `/media/seed/hino-team-race.${lang}.vtt`, tags: ['karaoke'],
    },
    {
      ...base, lang, categoryKey: 'karaoke', mode: 'turns', answerType: 'none', timeLimit: 60, points: 15,
      title: pt ? 'Natal em Corrida' : 'Christmas on the Run',
      description: pt ? 'Todas as equipas cantam, uma de cada vez. Quem fizer o melhor espetáculo?' : 'Every team sings, one at a time. Who puts on the best show?',
      instructions: pt ? 'Cada equipa tem o mesmo tempo. Coreografia é bem-vinda!' : 'Each team gets the same time. Choreography welcome!',
      hostNotes: pt ? 'Reiniciar a música no início de cada equipa (botão ⟲). Validar cada equipa à vez.' : 'Restart the track for each team (⟲). Validate each team in turn.',
      criteria: pt ? 'Ritmo, coreografia, animação do público' : 'Rhythm, choreography, crowd reaction',
      audio: '/media/seed/natal-em-corrida.wav', subtitles: `/media/seed/natal-em-corrida.${lang}.vtt`, tags: ['karaoke'],
    },
    {
      ...base, lang, categoryKey: 'karaoke', mode: 'stage', answerType: 'none', timeLimit: 75, points: 15,
      title: pt ? 'Parabéns, Experience!' : 'Happy Birthday, Experience!',
      description: pt ? 'Cantem os parabéns pelos 20 anos com a letra especial. O animador avança as linhas.' : 'Sing a special birthday song for the 20th anniversary. The host advances the lines.',
      instructions: pt ? 'Sigam a letra no ecrã gigante.' : 'Follow the lyrics on the big screen.',
      hostNotes: pt ? 'Letra com sincronização manual: usar o botão "Linha seguinte".' : 'Manually synced lyrics: use the "Next line" button.',
      criteria: pt ? 'Entusiasmo e sincronização do grupo' : 'Enthusiasm and group sync',
      audio: '/media/seed/happy-birthday.wav',
      lyrics: pt
        ? 'Parabéns, Experience,\nvinte anos a brilhar,\nmuitas equipas felizes,\ne mais vinte para contar!'
        : 'Happy birthday, Experience,\ntwenty years shining bright,\nso many happy teams,\nand twenty more in sight!',
      tags: ['karaoke', 'manual'],
    },
    {
      ...base, lang, categoryKey: 'karaoke', mode: 'all', answerType: 'none', timeLimit: 70, points: 10,
      title: pt ? 'Coro da Noite de Festa' : 'Party Night Choir',
      description: pt ? 'Todas as equipas em coro! A sala inteira canta ao mesmo tempo.' : 'All teams in chorus! The whole room sings together.',
      instructions: pt ? 'Levantem-se e cantem juntos.' : 'Stand up and sing together.',
      hostNotes: pt ? 'Validar as equipas que participaram por completo.' : 'Validate the teams that fully took part.',
      criteria: pt ? 'Participação de todos os elementos' : 'Every member taking part',
      audio: '/media/seed/silent-night.wav',
      lyrics: pt
        ? 'Noite de festa, noite de luz,\ntodos juntos, a mesa conduz,\num brinde à equipa e à amizade,\nque esta noite é pura verdade.'
        : 'Night of party, night of light,\nall together, the table is bright,\na toast to the team and friendship too,\ntonight is the night for me and you.',
      tags: ['karaoke', 'manual'],
    },
  ];
}
