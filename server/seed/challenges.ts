// Conteúdo inicial (seed) do banco global de desafios — Team Race by Experience Sport
// Todo o conteúdo é original. PT = português europeu; EN = tradução na mesma ordem.
import type { SeedChallenge } from '../../shared/types';

type Lang = SeedChallenge['lang'];

/** Campos comuns às duas línguas (modos, tempos, média, etc.) */
type Base = Partial<
  Omit<SeedChallenge, 'lang' | 'title' | 'description' | 'instructions' | 'hostNotes' | 'options' | 'criteria' | 'secret' | 'correctAnswer' | 'acceptedAnswers'>
> &
  Pick<SeedChallenge, 'categoryKey' | 'mode' | 'answerType' | 'timeLimit'>;

/** Campos traduzíveis */
type Txt = {
  title: string;
  description: string;
  instructions: string;
  hostNotes: string;
  options?: string[];
  criteria?: string;
  secret?: string;
};

const DEFAULTS: Omit<SeedChallenge, 'lang' | 'categoryKey' | 'title' | 'mode' | 'answerType' | 'timeLimit'> = {
  description: '',
  instructions: '',
  hostNotes: '',
  difficulty: 2,
  points: 10,
  bonusCells: 0,
  options: [],
  correctIndex: null,
  acceptedAnswers: [],
  correctAnswer: '',
  criteria: '',
  secret: '',
  image: '',
  audio: '',
  audioStart: 0,
  audioEnd: 0,
  video: '',
  subtitles: '',
  lyrics: '',
  tags: [],
};

const c = (base: Base, t: Txt, lang: Lang): SeedChallenge => {
  const options = t.options ?? [];
  const ci = base.correctIndex ?? null;
  const correct = ci !== null && options[ci] !== undefined ? options[ci] : '';
  return {
    ...DEFAULTS,
    ...base,
    ...t,
    lang,
    options,
    tags: [...(base.tags ?? [])],
    correctIndex: ci,
    correctAnswer: correct,
    acceptedAnswers: correct ? [correct] : [],
  };
};

const PAIRS: Array<[SeedChallenge, SeedChallenge]> = [];
const add = (base: Base, pt: Txt, en: Txt): void => {
  PAIRS.push([c(base, pt, 'pt'), c(base, en, 'en')]);
};

/* ------------------------------------------------------------------ */
/* QUIZ (18)                                                           */
/* ------------------------------------------------------------------ */
const quiz = (mode: Base['mode'], correctIndex: number, difficulty: 1 | 2 | 3, points: number, timeLimit: number): Base => ({
  categoryKey: 'quiz',
  answerType: 'options',
  mode,
  correctIndex,
  difficulty,
  points,
  timeLimit,
});

add(
  quiz('single', 1, 1, 10, 20),
  {
    title: 'Capital escondida',
    description: 'Qual é a capital da Austrália?',
    instructions: 'O capitão escolhe a resposta no telemóvel antes do fim do tempo.',
    hostNotes: 'Resposta: Camberra. Muita gente aposta em Sydney — é a maior cidade, não a capital.',
    options: ['Sydney', 'Camberra', 'Melbourne', 'Perth'],
  },
  {
    title: 'Hidden capital',
    description: 'What is the capital of Australia?',
    instructions: 'The captain picks the answer on the phone before time runs out.',
    hostNotes: 'Answer: Canberra. Many people go for Sydney — the largest city, not the capital.',
    options: ['Sydney', 'Canberra', 'Melbourne', 'Perth'],
  },
);

add(
  quiz('all', 1, 1, 10, 20),
  {
    title: 'Campeões da Europa',
    description: 'Em que ano Portugal se sagrou campeão europeu de futebol pela primeira vez?',
    instructions: 'Todas as equipas respondem ao mesmo tempo no telemóvel do capitão.',
    hostNotes: 'Resposta: 2016 (final em Paris, 1-0 à França). Em 2004 Portugal perdeu a final em casa.',
    options: ['2004', '2016', '2012', '2008'],
  },
  {
    title: 'Champions of Europe',
    description: 'In which year did Portugal first become European football champions?',
    instructions: 'All teams answer at the same time on the captain’s phone.',
    hostNotes: 'Answer: 2016 (final in Paris, 1-0 against France). In 2004 Portugal lost the final at home.',
    options: ['2004', '2016', '2012', '2008'],
  },
);

add(
  quiz('first', 0, 2, 15, 25),
  {
    title: 'Mapa de Portugal',
    description: 'Quantos distritos tem Portugal continental?',
    instructions: 'A primeira equipa a acertar ganha. Rapidez conta!',
    hostNotes: 'Resposta: 18 distritos. Os Açores e a Madeira são regiões autónomas, não distritos.',
    options: ['18', '20', '16', '22'],
  },
  {
    title: 'Map of Portugal',
    description: 'How many districts are there in mainland Portugal?',
    instructions: 'The first team to get it right wins. Speed matters!',
    hostNotes: 'Answer: 18 districts. The Azores and Madeira are autonomous regions, not districts.',
    options: ['18', '20', '16', '22'],
  },
);

add(
  quiz('single', 1, 2, 15, 25),
  {
    title: 'O rio mais longo',
    description: 'Qual é o rio mais longo da Península Ibérica, que desagua em Lisboa?',
    instructions: 'O capitão escolhe a resposta no telemóvel.',
    hostNotes: 'Resposta: Tejo (cerca de 1000 km). O Douro desagua no Porto e é um pouco mais curto.',
    options: ['Douro', 'Tejo', 'Guadiana', 'Mondego'],
  },
  {
    title: 'The longest river',
    description: 'Which is the longest river of the Iberian Peninsula, flowing into the sea at Lisbon?',
    instructions: 'The captain picks the answer on the phone.',
    hostNotes: 'Answer: Tagus (about 1000 km). The Douro reaches the sea at Porto and is slightly shorter.',
    options: ['Douro', 'Tagus', 'Guadiana', 'Mondego'],
  },
);

add(
  quiz('all', 1, 1, 10, 20),
  {
    title: 'Química de ouro',
    description: 'Qual é o símbolo químico do ouro?',
    instructions: 'Todas as equipas respondem em simultâneo.',
    hostNotes: 'Resposta: Au (do latim "aurum"). Ag é a prata.',
    options: ['Ag', 'Au', 'Go', 'Or'],
  },
  {
    title: 'Golden chemistry',
    description: 'What is the chemical symbol for gold?',
    instructions: 'All teams answer at the same time.',
    hostNotes: 'Answer: Au (from the Latin "aurum"). Ag is silver.',
    options: ['Ag', 'Au', 'Go', 'Or'],
  },
);

add(
  quiz('first', 2, 1, 10, 20),
  {
    title: 'Gigante do espaço',
    description: 'Qual é o maior planeta do Sistema Solar?',
    instructions: 'A primeira resposta certa ganha.',
    hostNotes: 'Resposta: Júpiter. Saturno é o segundo maior.',
    options: ['Saturno', 'Neptuno', 'Júpiter', 'Terra'],
  },
  {
    title: 'Space giant',
    description: 'What is the largest planet in the Solar System?',
    instructions: 'The first correct answer wins.',
    hostNotes: 'Answer: Jupiter. Saturn is the second largest.',
    options: ['Saturn', 'Neptune', 'Jupiter', 'Earth'],
  },
);

add(
  quiz('single', 0, 1, 10, 20),
  {
    title: 'Noite da Consoada',
    description: 'Qual é o prato mais tradicional da ceia de 24 de dezembro em Portugal?',
    instructions: 'O capitão escolhe a resposta no telemóvel.',
    hostNotes: 'Resposta: bacalhau cozido com couves, batatas e ovo ("bacalhau com todos").',
    options: ['Bacalhau cozido com couves', 'Cabrito assado', 'Arroz de pato', 'Sardinhas assadas'],
  },
  {
    title: 'Christmas Eve dinner',
    description: 'What is the most traditional dish of the 24 December dinner in Portugal?',
    instructions: 'The captain picks the answer on the phone.',
    hostNotes: 'Answer: boiled salt cod with cabbage, potatoes and egg ("bacalhau com todos").',
    options: ['Boiled salt cod with cabbage', 'Roast kid goat', 'Duck rice', 'Grilled sardines'],
  },
);

add(
  quiz('all', 0, 2, 15, 25),
  {
    title: 'A fava do Bolo-Rei',
    description: 'Segundo a tradição, o que acontece a quem encontra a fava no Bolo-Rei?',
    instructions: 'Todas as equipas respondem ao mesmo tempo.',
    hostNotes: 'Resposta: paga o Bolo-Rei seguinte. Hoje a fava raramente vem no bolo, mas a tradição mantém-se.',
    options: ['Paga o Bolo-Rei seguinte', 'Pede um desejo', 'Ganha uma prenda', 'Faz um discurso'],
  },
  {
    title: 'The King Cake bean',
    description: 'According to tradition, what happens to whoever finds the bean in the Bolo-Rei (King Cake)?',
    instructions: 'All teams answer at the same time.',
    hostNotes: 'Answer: they pay for the next Bolo-Rei. The bean is rarely included today, but the tradition lives on.',
    options: ['Pays for the next cake', 'Makes a wish', 'Wins a present', 'Gives a speech'],
  },
);

add(
  quiz('single', 2, 3, 20, 30),
  {
    title: 'Mundial de 2006',
    description: 'Há 20 anos, no Mundial de 2006 na Alemanha, até que fase chegou Portugal?',
    instructions: 'O capitão escolhe a resposta no telemóvel. Pergunta difícil: vale mais pontos!',
    hostNotes: 'Resposta: meias-finais (perdeu com a França e terminou em 4.º lugar). A Itália foi campeã.',
    options: ['Fase de grupos', 'Quartos de final', 'Meias-finais', 'Final'],
  },
  {
    title: '2006 World Cup',
    description: '20 years ago, at the 2006 World Cup in Germany, how far did Portugal go?',
    instructions: 'The captain picks the answer on the phone. Tough one: worth more points!',
    hostNotes: 'Answer: semi-finals (lost to France and finished 4th). Italy won the tournament.',
    options: ['Group stage', 'Quarter-finals', 'Semi-finals', 'Final'],
  },
);

add(
  quiz('all', 1, 2, 15, 25),
  {
    title: 'Nascida em 2006',
    description: 'Que rede social, lançada em 2006, ficou famosa pelas mensagens curtas?',
    instructions: 'Todas as equipas respondem em simultâneo.',
    hostNotes: 'Resposta: Twitter (hoje chama-se X). Facebook é de 2004, LinkedIn de 2003, Instagram de 2010.',
    options: ['Facebook', 'Twitter', 'Instagram', 'LinkedIn'],
  },
  {
    title: 'Born in 2006',
    description: 'Which social network, launched in 2006, became famous for short messages?',
    instructions: 'All teams answer at the same time.',
    hostNotes: 'Answer: Twitter (now called X). Facebook dates from 2004, LinkedIn 2003, Instagram 2010.',
    options: ['Facebook', 'Twitter', 'Instagram', 'LinkedIn'],
  },
);

add(
  quiz('first', 1, 3, 20, 25),
  {
    title: 'Adeus, Plutão',
    description: 'Em que ano Plutão deixou oficialmente de ser considerado um planeta?',
    instructions: 'A primeira equipa a acertar ganha.',
    hostNotes: 'Resposta: 2006 — a União Astronómica Internacional reclassificou-o como planeta anão.',
    options: ['2000', '2006', '2010', '2015'],
  },
  {
    title: 'Goodbye, Pluto',
    description: 'In which year did Pluto officially stop being considered a planet?',
    instructions: 'The first team to get it right wins.',
    hostNotes: 'Answer: 2006 — the International Astronomical Union reclassified it as a dwarf planet.',
    options: ['2000', '2006', '2010', '2015'],
  },
);

add(
  quiz('single', 2, 1, 10, 20),
  {
    title: 'Onze em campo',
    description: 'Quantos jogadores de cada equipa estão em campo num jogo de futebol?',
    instructions: 'O capitão escolhe a resposta no telemóvel.',
    hostNotes: 'Resposta: 11 (incluindo o guarda-redes).',
    options: ['9', '10', '11', '12'],
  },
  {
    title: 'Eleven on the pitch',
    description: 'How many players per team are on the pitch in a football match?',
    instructions: 'The captain picks the answer on the phone.',
    hostNotes: 'Answer: 11 (including the goalkeeper).',
    options: ['9', '10', '11', '12'],
  },
);

add(
  quiz('all', 0, 1, 10, 20),
  {
    title: 'Linguagem de escritório',
    description: 'Num e-mail, o que significa "CC"?',
    instructions: 'Todas as equipas respondem em simultâneo.',
    hostNotes: 'Resposta: "Com cópia" (do inglês "carbon copy"). Bom momento para uma piada sobre e-mails com 40 pessoas em CC.',
    options: ['Com cópia', 'Confidencial', 'Caixa central', 'Copiar e colar'],
  },
  {
    title: 'Office lingo',
    description: 'In an e-mail, what does "CC" stand for?',
    instructions: 'All teams answer at the same time.',
    hostNotes: 'Answer: "Carbon copy". Good moment for a joke about e-mails with 40 people in CC.',
    options: ['Carbon copy', 'Confidential content', 'Central channel', 'Copy & clone'],
  },
);

add(
  quiz('first', 0, 1, 10, 20),
  {
    title: 'Botão de salvação',
    description: 'Na maioria dos programas, que atalho de teclado desfaz a última ação?',
    instructions: 'A primeira resposta certa ganha.',
    hostNotes: 'Resposta: Ctrl + Z (Cmd + Z no Mac). Ctrl + X corta.',
    options: ['Ctrl + Z', 'Ctrl + X', 'Ctrl + U', 'Ctrl + D'],
  },
  {
    title: 'Life-saving shortcut',
    description: 'In most programs, which keyboard shortcut undoes the last action?',
    instructions: 'The first correct answer wins.',
    hostNotes: 'Answer: Ctrl + Z (Cmd + Z on a Mac). Ctrl + X cuts.',
    options: ['Ctrl + Z', 'Ctrl + X', 'Ctrl + U', 'Ctrl + D'],
  },
);

add(
  quiz('single', 2, 2, 15, 25),
  {
    title: 'Palma de Ouro',
    description: 'Em que cidade se realiza o festival de cinema que atribui a Palma de Ouro?',
    instructions: 'O capitão escolhe a resposta no telemóvel.',
    hostNotes: 'Resposta: Cannes (França). Veneza atribui o Leão de Ouro e Berlim o Urso de Ouro.',
    options: ['Veneza', 'Berlim', 'Cannes', 'San Sebastián'],
  },
  {
    title: 'Palme d’Or',
    description: 'In which city is the film festival that awards the Palme d’Or held?',
    instructions: 'The captain picks the answer on the phone.',
    hostNotes: 'Answer: Cannes (France). Venice awards the Golden Lion and Berlin the Golden Bear.',
    options: ['Venice', 'Berlin', 'Cannes', 'San Sebastián'],
  },
);

add(
  quiz('first', 1, 1, 10, 20),
  {
    title: 'Cidade Invicta',
    description: 'Que cidade portuguesa é conhecida como a "Cidade Invicta"?',
    instructions: 'A primeira equipa a acertar ganha.',
    hostNotes: 'Resposta: Porto.',
    options: ['Coimbra', 'Porto', 'Braga', 'Guimarães'],
  },
  {
    title: 'The Unvanquished City',
    description: 'Which Portuguese city is known as the "Cidade Invicta" (Unvanquished City)?',
    instructions: 'The first team to get it right wins.',
    hostNotes: 'Answer: Porto.',
    options: ['Coimbra', 'Porto', 'Braga', 'Guimarães'],
  },
);

add(
  quiz('all', 1, 3, 20, 30),
  {
    title: 'O topo de Portugal',
    description: 'Qual é o ponto mais alto de Portugal?',
    instructions: 'Todas as equipas respondem em simultâneo. Cuidado com a resposta óbvia!',
    hostNotes: 'Resposta: Montanha do Pico, nos Açores (2351 m). A Torre, na Serra da Estrela, é o ponto mais alto do continente (1993 m).',
    options: ['Torre (Serra da Estrela)', 'Montanha do Pico', 'Pico Ruivo', 'Serra do Gerês'],
  },
  {
    title: 'Top of Portugal',
    description: 'What is the highest point in Portugal?',
    instructions: 'All teams answer at the same time. Beware of the obvious answer!',
    hostNotes: 'Answer: Mount Pico, in the Azores (2351 m). Torre, in Serra da Estrela, is the highest point on the mainland (1993 m).',
    options: ['Torre (Serra da Estrela)', 'Mount Pico', 'Pico Ruivo', 'Serra do Gerês'],
  },
);

add(
  quiz('first', 1, 2, 15, 25),
  {
    title: 'Esqueleto em números',
    description: 'Quantos ossos tem o corpo humano adulto?',
    instructions: 'A primeira resposta certa ganha.',
    hostNotes: 'Resposta: 206. Um bebé nasce com cerca de 300, que se vão fundindo.',
    options: ['106', '206', '306', '406'],
  },
  {
    title: 'Skeleton in numbers',
    description: 'How many bones are there in the adult human body?',
    instructions: 'The first correct answer wins.',
    hostNotes: 'Answer: 206. A baby is born with around 300, which fuse over time.',
    options: ['106', '206', '306', '406'],
  },
);

/* ------------------------------------------------------------------ */
/* MÚSICA (8)                                                          */
/* ------------------------------------------------------------------ */
const music = (audio: string, mode: Base['mode'], correctIndex: number, difficulty: 1 | 2 | 3, points: number): Base => ({
  categoryKey: 'music',
  answerType: 'options',
  mode,
  correctIndex,
  difficulty,
  points,
  timeLimit: 25,
  audio: `seed:${audio}`,
  audioStart: 0,
  audioEnd: 0,
});

const MUSIC_INSTR_PT = 'Ouçam a melodia e escolham o título no telemóvel do capitão.';
const MUSIC_INSTR_EN = 'Listen to the melody and choose the title on the captain’s phone.';

add(
  music('jingle-bells', 'first', 2, 1, 10),
  {
    title: 'Sinos a tocar',
    description: 'Ouçam com atenção: que melodia é esta?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Jingle Bells. Toque a melodia uma vez; repita só se nenhuma equipa responder.',
    options: ['Noite Feliz', 'Deck the Halls', 'Jingle Bells', 'Adeste Fideles'],
  },
  {
    title: 'Bells are ringing',
    description: 'Listen carefully: what tune is this?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: Jingle Bells. Play the melody once; repeat only if no team answers.',
    options: ['Silent Night', 'Deck the Halls', 'Jingle Bells', 'O Come, All Ye Faithful'],
  },
);

add(
  music('we-wish-you', 'all', 0, 1, 10),
  {
    title: 'Votos cantados',
    description: 'Ouçam com atenção: que melodia é esta?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: We Wish You a Merry Christmas. Desafie a sala a cantar o refrão no fim.',
    options: ['We Wish You a Merry Christmas', 'Jingle Bells', 'Parabéns a Você', 'Deck the Halls'],
  },
  {
    title: 'Sung wishes',
    description: 'Listen carefully: what tune is this?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: We Wish You a Merry Christmas. Challenge the room to sing the chorus at the end.',
    options: ['We Wish You a Merry Christmas', 'Jingle Bells', 'Happy Birthday', 'Deck the Halls'],
  },
);

add(
  music('deck-the-halls', 'first', 3, 2, 15),
  {
    title: 'Fa-la-la-la-la',
    description: 'Que melodia natalícia é esta? A primeira equipa a acertar ganha!',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Deck the Halls (a do "fa-la-la-la-la"). Se ninguém acertar, cante a pista.',
    options: ['Hino da Alegria', 'Jingle Bells', 'Auld Lang Syne (Canção do Adeus)', 'Deck the Halls'],
  },
  {
    title: 'Fa-la-la-la-la',
    description: 'Which Christmas tune is this? The first team to get it right wins!',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: Deck the Halls (the "fa-la-la-la-la" one). If nobody gets it, sing the hint.',
    options: ['Ode to Joy', 'Jingle Bells', 'Auld Lang Syne', 'Deck the Halls'],
  },
);

add(
  music('silent-night', 'all', 1, 1, 10),
  {
    title: 'Noite calma',
    description: 'Ouçam com atenção: que melodia é esta?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Noite Feliz. Peça silêncio antes de tocar — é uma melodia suave.',
    options: ['Adeste Fideles', 'Noite Feliz', 'Brilha, Brilha Estrelinha', 'Auld Lang Syne (Canção do Adeus)'],
  },
  {
    title: 'Calm night',
    description: 'Listen carefully: what tune is this?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: Silent Night. Ask for silence before playing — it is a gentle melody.',
    options: ['O Come, All Ye Faithful', 'Silent Night', 'Twinkle, Twinkle, Little Star', 'Auld Lang Syne'],
  },
);

add(
  music('ode-to-joy', 'first', 0, 2, 15),
  {
    title: 'Clássico europeu',
    description: 'Esta melodia clássica é também o hino da União Europeia. Qual é?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Hino da Alegria (Beethoven, 9.ª Sinfonia). É o hino oficial da UE.',
    options: ['Hino da Alegria', 'Noite Feliz', 'Adeste Fideles', 'Deck the Halls'],
  },
  {
    title: 'European classic',
    description: 'This classical melody is also the anthem of the European Union. Which one is it?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: Ode to Joy (Beethoven, 9th Symphony). It is the official EU anthem.',
    options: ['Ode to Joy', 'Silent Night', 'O Come, All Ye Faithful', 'Deck the Halls'],
  },
);

add(
  music('twinkle', 'first', 2, 1, 10),
  {
    title: 'Memórias de infância',
    description: 'Uma melodia que todos aprendemos em pequenos. Qual é?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Brilha, Brilha Estrelinha. Curiosidade: tem a mesma melodia da canção do ABC.',
    options: ['Parabéns a Você', 'Jingle Bells', 'Brilha, Brilha Estrelinha', 'Hino da Alegria'],
  },
  {
    title: 'Childhood memories',
    description: 'A melody we all learned as kids. Which one is it?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: Twinkle, Twinkle, Little Star. Fun fact: same melody as the ABC song.',
    options: ['Happy Birthday', 'Jingle Bells', 'Twinkle, Twinkle, Little Star', 'Ode to Joy'],
  },
);

add(
  music('adeste-fideles', 'all', 3, 3, 20),
  {
    title: 'Coro solene',
    description: 'Um clássico de Natal cantado em latim. Que melodia é esta?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Adeste Fideles. É a mais difícil da ronda — pode tocar duas vezes.',
    options: ['Noite Feliz', 'Hino da Alegria', 'We Wish You a Merry Christmas', 'Adeste Fideles'],
  },
  {
    title: 'Solemn choir',
    description: 'A Christmas classic often sung in Latin. What tune is this?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: O Come, All Ye Faithful (Adeste Fideles). Hardest of the round — you may play it twice.',
    options: ['Silent Night', 'Ode to Joy', 'We Wish You a Merry Christmas', 'O Come, All Ye Faithful'],
  },
);

add(
  music('happy-birthday', 'first', 1, 1, 10),
  {
    title: 'Faz anos a empresa',
    description: 'Para celebrar os 20 anos: que melodia é esta?',
    instructions: MUSIC_INSTR_PT,
    hostNotes: 'Resposta: Parabéns a Você. No fim, a sala toda canta os parabéns à empresa!',
    options: ['Brilha, Brilha Estrelinha', 'Parabéns a Você', 'Jingle Bells', 'Auld Lang Syne (Canção do Adeus)'],
  },
  {
    title: 'The company’s birthday',
    description: 'To celebrate 20 years: what tune is this?',
    instructions: MUSIC_INSTR_EN,
    hostNotes: 'Answer: Happy Birthday. At the end, the whole room sings happy birthday to the company!',
    options: ['Twinkle, Twinkle, Little Star', 'Happy Birthday', 'Jingle Bells', 'Auld Lang Syne'],
  },
);

/* ------------------------------------------------------------------ */
/* FIGURAS HUMANAS (8)                                                 */
/* ------------------------------------------------------------------ */
const figures = (slug: string, mode: Base['mode'], timeLimit: number, difficulty: 1 | 2 | 3, points: number): Base => ({
  categoryKey: 'figures',
  answerType: 'none',
  mode,
  timeLimit,
  difficulty,
  points,
  image: `/seed/figures/${slug}.svg`,
});

const FIG_CRIT_PT = 'Semelhança com a imagem, participação de todos, criatividade';
const FIG_CRIT_EN = 'Resemblance to the image, everyone taking part, creativity';
const FIG_INSTR_PT = 'Usem apenas os vossos corpos. Quando o tempo acabar, congelem a figura até o animador avaliar.';
const FIG_INSTR_EN = 'Use only your bodies. When time is up, freeze the figure until the host judges it.';

add(
  figures('torre-belem', 'stage', 90, 2, 15),
  {
    title: 'Torre de Belém',
    description: 'Reproduzam a Torre de Belém com os vossos corpos!',
    instructions: FIG_INSTR_PT,
    hostNotes: 'Valorize a torre central alta, as ameias (braços no ar) e alguém a fazer o rio. Peça uma salva de palmas no fim.',
    criteria: FIG_CRIT_PT,
  },
  {
    title: 'Belém Tower',
    description: 'Recreate Belém Tower with your bodies!',
    instructions: FIG_INSTR_EN,
    hostNotes: 'Reward a tall central tower, battlements (arms up) and someone playing the river. Ask for a round of applause at the end.',
    criteria: FIG_CRIT_EN,
  },
);

add(
  figures('eletrico', 'stage', 75, 1, 10),
  {
    title: 'O elétrico 28',
    description: 'Transformem a equipa num elétrico de Lisboa — com som e movimento!',
    instructions: 'Formem o elétrico em fila, com janelas, rodas e o trólei. Podem fazer o "tlim-tlim"!',
    hostNotes: 'Bónus para quem fizer o trólei (braço esticado para cima) e o guarda-freio. Podem deslocar-se uns passos.',
    criteria: 'Semelhança com a imagem, sincronização do movimento, criatividade',
  },
  {
    title: 'Tram 28',
    description: 'Turn your team into a Lisbon tram — with sound and movement!',
    instructions: 'Line up as the tram, with windows, wheels and the trolley pole. You may go "ding-ding"!',
    hostNotes: 'Extra credit for the trolley pole (arm stretched up) and the driver. They may move a few steps.',
    criteria: 'Resemblance to the image, synchronised movement, creativity',
  },
);

add(
  figures('arvore-natal', 'stage', 60, 1, 10),
  {
    title: 'Árvore de Natal',
    description: 'Construam uma árvore de Natal humana, com estrela no topo!',
    instructions: FIG_INSTR_PT,
    hostNotes: 'Procure a forma triangular (mais largo em baixo), a estrela no topo e "bolas" (punhos fechados). Podem usar guardanapos como enfeites.',
    criteria: FIG_CRIT_PT,
  },
  {
    title: 'Christmas tree',
    description: 'Build a human Christmas tree, with a star on top!',
    instructions: FIG_INSTR_EN,
    hostNotes: 'Look for the triangular shape (wider at the bottom), the star on top and "baubles" (closed fists). Napkins may be used as decorations.',
    criteria: FIG_CRIT_EN,
  },
);

add(
  figures('camelo', 'turns', 60, 2, 15),
  {
    title: 'O camelo',
    description: 'Duas bossas, pernas compridas e muita paciência: façam um camelo!',
    instructions: 'Cada equipa tem a sua vez, com o mesmo tempo. ' + FIG_INSTR_PT,
    hostNotes: 'Modo por turnos: todas as equipas fazem o camelo, uma de cada vez. Pontos extra se o camelo der três passos sem se desfazer.',
    criteria: FIG_CRIT_PT,
  },
  {
    title: 'The camel',
    description: 'Two humps, long legs and lots of patience: make a camel!',
    instructions: 'Each team takes a turn with the same time. ' + FIG_INSTR_EN,
    hostNotes: 'Turns mode: every team builds the camel, one at a time. Extra points if the camel walks three steps without falling apart.',
    criteria: FIG_CRIT_EN,
  },
);

add(
  figures('piramide-20', 'stage', 90, 3, 20),
  {
    title: 'Pirâmide dos 20 anos',
    description: 'Façam uma pirâmide humana e mostrem o número 20!',
    instructions: 'Formem uma pirâmide (pode ser de joelhos) e, ao mesmo tempo, o número 20 com braços ou corpos.',
    hostNotes: 'SEGURANÇA PRIMEIRO: pirâmide só de joelhos no chão, sem ninguém de pé em cima de outros. Valorize a legibilidade do "20".',
    criteria: 'Semelhança com a imagem, legibilidade do número, segurança, participação de todos',
  },
  {
    title: '20-year pyramid',
    description: 'Build a human pyramid and show the number 20!',
    instructions: 'Form a pyramid (kneeling is fine) and, at the same time, the number 20 with arms or bodies.',
    hostNotes: 'SAFETY FIRST: kneeling pyramid on the floor only, nobody standing on anyone. Reward how readable the "20" is.',
    criteria: 'Resemblance to the image, readability of the number, safety, everyone taking part',
  },
);

add(
  figures('ponte', 'stage', 75, 2, 15),
  {
    title: 'A ponte sobre o Tejo',
    description: 'Construam uma ponte suspensa com dois pilares e cabos!',
    instructions: FIG_INSTR_PT,
    hostNotes: 'Dois pilares (pessoas de pé com braços no ar), tabuleiro (braços dados na horizontal) e cabos. Bónus se alguém "passar" por baixo como um barco.',
    criteria: FIG_CRIT_PT,
  },
  {
    title: 'The bridge over the Tagus',
    description: 'Build a suspension bridge with two towers and cables!',
    instructions: FIG_INSTR_EN,
    hostNotes: 'Two towers (people standing, arms up), a deck (linked arms horizontally) and cables. Bonus if someone "sails" underneath like a boat.',
    criteria: FIG_CRIT_EN,
  },
);

add(
  figures('bolo-aniversario', 'turns', 60, 1, 10),
  {
    title: 'Bolo de aniversário',
    description: 'Um bolo de andares com velas acesas. Parabéns à empresa!',
    instructions: 'Cada equipa tem a sua vez. Façam o bolo com andares e velas (dedos no ar = chamas).',
    hostNotes: 'Modo por turnos. No fim de cada bolo, a sala "sopra as velas" e as velas sentam-se. Valorize os andares e as velas.',
    criteria: FIG_CRIT_PT,
  },
  {
    title: 'Birthday cake',
    description: 'A tiered cake with lit candles. Happy birthday to the company!',
    instructions: 'Each team takes a turn. Build the cake with tiers and candles (fingers up = flames).',
    hostNotes: 'Turns mode. After each cake, the room "blows out the candles" and the candles sit down. Reward the tiers and candles.',
    criteria: FIG_CRIT_EN,
  },
);

add(
  figures('podio', 'stage', 60, 1, 10),
  {
    title: 'Pódio olímpico',
    description: 'Recriem um pódio com 1.º, 2.º e 3.º lugares — e muita emoção!',
    instructions: 'Formem os três degraus e os medalhados. Hino e lágrimas de alegria são bem-vindos.',
    hostNotes: 'Os degraus podem ser pessoas agachadas a alturas diferentes. Os medalhados ficam ao lado/à frente (sem subir para cima de ninguém).',
    criteria: 'Semelhança com a imagem, teatralidade, participação de todos',
  },
  {
    title: 'Olympic podium',
    description: 'Recreate a podium with 1st, 2nd and 3rd places — and lots of emotion!',
    instructions: 'Form the three steps and the medallists. Anthem and tears of joy are welcome.',
    hostNotes: 'The steps can be people crouching at different heights. Medallists stand beside/in front (nobody climbs on anyone).',
    criteria: 'Resemblance to the image, theatricality, everyone taking part',
  },
);

/* ------------------------------------------------------------------ */
/* MÍMICA (10)                                                         */
/* ------------------------------------------------------------------ */
const mime = (mode: Base['mode'], difficulty: 1 | 2 | 3, points: number): Base => ({
  categoryKey: 'mime',
  answerType: 'none',
  mode,
  timeLimit: 60,
  difficulty,
  points,
});

const MIME_DESC_PT = 'Um elemento da equipa representa, sem falar, o que aparece no telemóvel do capitão.';
const MIME_DESC_EN = 'One team member acts out, without speaking, what appears on the captain’s phone.';
const MIME_INSTR_PT = 'Proibido falar, fazer sons com palavras ou apontar para objetos com o nome escrito. A equipa tem de adivinhar em voz alta.';
const MIME_INSTR_EN = 'No talking, no word sounds and no pointing at objects with the name written on them. The team must guess out loud.';
const MIME_CRIT_PT = 'A equipa diz a resposta (ou algo muito próximo) dentro do tempo';
const MIME_CRIT_EN = 'The team says the answer (or something very close) within the time limit';

const mimeTxt = (title: string, secret: string, extra: string, pt: boolean): Txt => ({
  title,
  description: pt ? MIME_DESC_PT : MIME_DESC_EN,
  instructions: pt ? MIME_INSTR_PT : MIME_INSTR_EN,
  hostNotes: (pt ? 'Resposta: ' : 'Answer: ') + secret + '. ' + extra,
  criteria: pt ? MIME_CRIT_PT : MIME_CRIT_EN,
  secret,
});

add(
  mime('single', 1, 10),
  mimeTxt('Entrega especial', 'Pai Natal a descer a chaminé', 'Aceite "Pai Natal na chaminé".', true),
  mimeTxt('Special delivery', 'Santa Claus coming down the chimney', 'Accept "Santa in the chimney".', false),
);
add(
  mime('single', 2, 15),
  mimeTxt('Está alguém aí?', 'Reunião por videochamada sem som', 'Aceite "videochamada com o microfone desligado".', true),
  mimeTxt('Can anyone hear me?', 'Video call meeting with no sound', 'Accept "video call on mute".', false),
);
add(
  mime('single', 2, 15),
  mimeTxt('Problema técnico', 'Fotocopiadora avariada', 'Aceite "impressora encravada".', true),
  mimeTxt('Technical issue', 'Broken photocopier', 'Accept "jammed printer".', false),
);
add(
  mime('single', 1, 10),
  mimeTxt('Fim de turno', 'Rena cansada', 'Aceite "rena exausta" ou "rena do Pai Natal cansada".', true),
  mimeTxt('End of shift', 'Tired reindeer', 'Accept "exhausted reindeer" or "Santa’s tired reindeer".', false),
);
add(
  mime('single', 2, 15),
  mimeTxt('Onda gigante', 'Surfista na Nazaré', 'Aceite "surfar ondas gigantes". Bónus de aplauso se a onda for épica.', true),
  mimeTxt('Giant wave', 'Surfer at Nazaré', 'Accept "surfing giant waves". Applause bonus if the wave is epic.', false),
);
add(
  mime('single', 3, 20),
  mimeTxt('Acabado de fazer', 'Pastel de nata a sair do forno', 'Difícil: aceite "pastel de nata" se perceberem o forno/calor.', true),
  mimeTxt('Freshly baked', 'Custard tart (pastel de nata) coming out of the oven', 'Hard one: accept "pastel de nata" if they get the oven/heat idea.', false),
);
add(
  mime('single', 2, 15),
  mimeTxt('Missão impossível', 'Embrulhar uma prenda com fita-cola que não descola', 'Aceite "embrulhar uma prenda".', true),
  mimeTxt('Mission impossible', 'Wrapping a present with sticky tape that won’t come off the roll', 'Accept "wrapping a present".', false),
);
add(
  mime('stage', 2, 15),
  mimeTxt('Hora de ponta', 'Correr para apanhar o autocarro', 'Modo palco: toda a sala pode adivinhar, mas só a equipa da vez pontua. Aceite "perder o autocarro".', true),
  mimeTxt('Rush hour', 'Running to catch the bus', 'Stage mode: the whole room may guess, but only the playing team scores. Accept "missing the bus".', false),
);
add(
  mime('stage', 3, 20),
  mimeTxt('Segunda-feira de manhã', 'Elevador cheio na segunda-feira de manhã', 'Modo palco: o representante pode usar 2 colegas como "figurantes" calados. Aceite "elevador cheio".', true),
  mimeTxt('Monday morning', 'Packed lift on a Monday morning', 'Stage mode: the performer may use 2 silent teammates as "extras". Accept "crowded lift/elevator".', false),
);
add(
  mime('stage', 1, 10),
  mimeTxt('Brinde final', 'Discurso do diretor no jantar de Natal', 'Modo palco. Aceite "discurso de Natal" ou "brinde do chefe". Mantenha o tom simpático.', true),
  mimeTxt('Final toast', 'The director’s speech at the Christmas dinner', 'Stage mode. Accept "Christmas speech" or "the boss’s toast". Keep it good-natured.', false),
);

/* ------------------------------------------------------------------ */
/* DESTREZA (8)                                                        */
/* ------------------------------------------------------------------ */
const dex = (mode: Base['mode'], timeLimit: number, difficulty: 1 | 2 | 3, points: number): Base => ({
  categoryKey: 'dexterity',
  answerType: 'none',
  mode,
  timeLimit,
  difficulty,
  points,
});

add(
  dex('stage', 60, 2, 15),
  {
    title: 'Torre de copos',
    description: 'Construam a pirâmide de copos de plástico mais alta possível!',
    instructions: 'Só copos de plástico, sem fita-cola. A torre tem de ficar de pé 3 segundos depois do tempo acabar.',
    hostNotes: 'Precisa de 15–21 copos por equipa. Sucesso: pirâmide com 4+ níveis de pé no final.',
    criteria: 'Altura da torre, estabilidade, trabalho de equipa',
  },
  {
    title: 'Cup tower',
    description: 'Build the tallest plastic-cup pyramid you can!',
    instructions: 'Plastic cups only, no tape. The tower must stand for 3 seconds after time is up.',
    hostNotes: 'Needs 15–21 cups per team. Success: pyramid of 4+ levels still standing at the end.',
    criteria: 'Tower height, stability, teamwork',
  },
);

add(
  dex('turns', 45, 1, 10),
  {
    title: 'Moeda certeira',
    description: 'Atirem moedas para dentro de um copo a dois metros de distância.',
    instructions: 'Cada elemento lança uma moeda à vez, atrás da linha. Contam as que ficam dentro do copo.',
    hostNotes: 'Use moedas de 1 cêntimo e um copo largo. Sucesso: pelo menos 2 moedas dentro. Devolva as moedas no fim!',
    criteria: 'Número de moedas dentro do copo',
  },
  {
    title: 'Coin toss',
    description: 'Toss coins into a cup two metres away.',
    instructions: 'Each member throws one coin in turn, from behind the line. Only coins staying in the cup count.',
    hostNotes: 'Use small coins and a wide cup. Success: at least 2 coins in. Give the coins back at the end!',
    criteria: 'Number of coins in the cup',
  },
);

add(
  dex('stage', 60, 2, 15),
  {
    title: 'Equilíbrio de rolhas',
    description: 'Empilhem rolhas na vertical e façam a torre mais alta da sala!',
    instructions: 'Só rolhas, uma em cima da outra, sem cola. Uma mão por pessoa.',
    hostNotes: 'Peça rolhas ao restaurante. Sucesso: 5+ rolhas empilhadas no final. Em empate, vence a torre mais alta.',
    criteria: 'Número de rolhas empilhadas, estabilidade',
  },
  {
    title: 'Cork balance',
    description: 'Stack corks upright and build the tallest tower in the room!',
    instructions: 'Corks only, one on top of another, no glue. One hand per person.',
    hostNotes: 'Ask the venue for corks. Success: 5+ corks stacked at the end. In a tie, the tallest tower wins.',
    criteria: 'Number of corks stacked, stability',
  },
);

add(
  dex('stage', 45, 1, 10),
  {
    title: 'Balão no ar',
    description: 'Mantenham o balão no ar sem usar as mãos!',
    instructions: 'Podem usar cabeça, ombros, joelhos ou sopro. Se o balão tocar no chão, perdem.',
    hostNotes: 'Um balão por equipa. Sucesso: o balão não toca no chão durante 45 segundos. Afaste copos e garrafas!',
    criteria: 'O balão não toca no chão, coordenação',
  },
  {
    title: 'Balloon up',
    description: 'Keep the balloon in the air without using your hands!',
    instructions: 'You may use heads, shoulders, knees or blowing. If the balloon touches the floor, you lose.',
    hostNotes: 'One balloon per team. Success: it doesn’t touch the floor for 45 seconds. Move glasses and bottles away!',
    criteria: 'Balloon never touches the floor, coordination',
  },
);

add(
  dex('turns', 45, 2, 15),
  {
    title: 'Avião de papel',
    description: 'Dobrem um avião com uma folha A4 e façam-no voar o mais longe possível!',
    instructions: 'Uma folha A4 por equipa, sem cortes nem fita-cola. Um único lançamento atrás da linha.',
    hostNotes: 'Modo por turnos: 30 s para dobrar e 1 lançamento. Marque a distância de cada equipa; vence a maior. Sucesso mínimo: 4 metros.',
    criteria: 'Distância do voo',
  },
  {
    title: 'Paper plane',
    description: 'Fold a plane from an A4 sheet and make it fly as far as possible!',
    instructions: 'One A4 sheet per team, no cuts, no tape. A single throw from behind the line.',
    hostNotes: 'Turns mode: 30 s to fold and 1 throw. Mark each team’s distance; the longest wins. Minimum success: 4 metres.',
    criteria: 'Flight distance',
  },
);

add(
  dex('stage', 60, 2, 15),
  {
    title: 'Corrente sem mãos',
    description: 'Passem um copo de plástico por toda a equipa sem usar as mãos!',
    instructions: 'Usem cotovelos, pulsos ou queixo. Se o copo cair, recomeça no primeiro elemento.',
    hostNotes: 'Copo vazio! Sucesso: o copo chega ao último elemento dentro do tempo.',
    criteria: 'Copo chega ao fim da fila, sem quedas',
  },
  {
    title: 'Hands-free chain',
    description: 'Pass a plastic cup along the whole team without using your hands!',
    instructions: 'Use elbows, wrists or chin. If the cup drops, restart from the first person.',
    hostNotes: 'Empty cup! Success: the cup reaches the last person within the time.',
    criteria: 'Cup reaches the end of the line, no drops',
  },
);

add(
  dex('turns', 45, 1, 10),
  {
    title: 'Cesto de papel',
    description: 'Façam bolas de guardanapo e acertem num copo no centro da mesa.',
    instructions: 'Cada elemento lança uma bola à vez, sentado no seu lugar.',
    hostNotes: 'Sucesso: pelo menos 3 bolas dentro do copo. Desafio rápido, ideal para manter o ritmo do jantar.',
    criteria: 'Número de acertos',
  },
  {
    title: 'Napkin basketball',
    description: 'Make napkin balls and land them in a cup in the middle of the table.',
    instructions: 'Each member throws one ball in turn, seated in their place.',
    hostNotes: 'Success: at least 3 balls in the cup. Quick challenge, ideal for keeping the dinner flowing.',
    criteria: 'Number of hits',
  },
);

add(
  dex('stage', 60, 3, 20),
  {
    title: 'Estafeta de copos',
    description: 'Virem copos de plástico com um só toque, em estafeta, até ao fim da mesa!',
    instructions: 'Copo na beira da mesa, boca para cima. Com um toque, façam-no rodar e cair de boca para baixo. Só depois avança o próximo.',
    hostNotes: 'Um copo por elemento, em fila. Sucesso: todos os copos virados dentro do tempo. Muito divertido para assistir!',
    criteria: 'Todos os copos virados, rapidez',
  },
  {
    title: 'Cup-flip relay',
    description: 'Flip plastic cups with a single tap, relay style, down the table!',
    instructions: 'Cup on the table edge, mouth up. With one tap, flip it to land mouth down. Only then does the next person go.',
    hostNotes: 'One cup per member, in a line. Success: all cups flipped within the time. Great fun to watch!',
    criteria: 'All cups flipped, speed',
  },
);

/* ------------------------------------------------------------------ */
/* CRIATIVIDADE (8)                                                    */
/* ------------------------------------------------------------------ */
const crea = (mode: Base['mode'], timeLimit: number, difficulty: 1 | 2 | 3, points: number): Base => ({
  categoryKey: 'creativity',
  answerType: 'none',
  mode,
  timeLimit,
  difficulty,
  points,
});

add(
  crea('all', 60, 1, 10),
  {
    title: 'Slogan relâmpago',
    description: 'Criem um slogan para a empresa com uma rima e a palavra "vinte".',
    instructions: 'Todas as equipas trabalham ao mesmo tempo. No fim, o capitão lê o slogan em voz alta.',
    hostNotes: 'Peça a cada capitão que leia o seu. Sucesso: tem rima e a palavra "vinte". A sala pode eleger o melhor com aplausos.',
    criteria: 'Rima, uso da palavra "vinte", originalidade',
  },
  {
    title: 'Lightning slogan',
    description: 'Create a slogan for the company with a rhyme and the word "twenty".',
    instructions: 'All teams work at the same time. At the end, the captain reads the slogan out loud.',
    hostNotes: 'Ask each captain to read theirs. Success: it rhymes and includes "twenty". The room can pick the best by applause.',
    criteria: 'Rhyme, use of the word "twenty", originality',
  },
);

add(
  crea('stage', 90, 2, 15),
  {
    title: 'Jingle dos 20 anos',
    description: 'Inventem e cantem um jingle de 15 segundos para os 20 anos da empresa!',
    instructions: 'Podem usar uma melodia tradicional ou inventar uma. Toda a equipa canta!',
    hostNotes: 'Dê 60 s de preparação e 30 s de atuação. Sucesso: jingle com o nome da empresa, cantado por todos.',
    criteria: 'Ritmo, letra original, participação de todos',
  },
  {
    title: '20th anniversary jingle',
    description: 'Invent and sing a 15-second jingle for the company’s 20th anniversary!',
    instructions: 'You may use a traditional tune or make one up. The whole team sings!',
    hostNotes: 'Give 60 s to prepare and 30 s to perform. Success: jingle includes the company name and is sung by everyone.',
    criteria: 'Rhythm, original lyrics, everyone taking part',
  },
);

add(
  crea('stage', 90, 2, 15),
  {
    title: 'Anúncio impossível',
    description: 'Façam um anúncio de televisão de 30 segundos para um produto absurdo de escritório.',
    instructions: 'Inventem o produto (ex.: "agrafador que responde a e-mails"), o nome e a frase final.',
    hostNotes: 'Sucesso: anúncio com produto, nome e slogan final. Valorize humor e convicção na venda.',
    criteria: 'Humor, convicção, estrutura do anúncio',
  },
  {
    title: 'Impossible ad',
    description: 'Perform a 30-second TV ad for an absurd office product.',
    instructions: 'Invent the product (e.g. "a stapler that answers e-mails"), its name and a closing line.',
    hostNotes: 'Success: ad with product, name and final slogan. Reward humour and a convincing pitch.',
    criteria: 'Humour, conviction, ad structure',
  },
);

add(
  crea('stage', 75, 2, 15),
  {
    title: 'Mensagem do Pai Natal',
    description: 'Um elemento faz de Pai Natal e dá uma mensagem de 30 segundos à empresa.',
    instructions: 'O resto da equipa ajuda com sons, renas e duendes. Tom divertido e simpático!',
    hostNotes: 'Sucesso: discurso com pelo menos um elogio à equipa e um desejo para o próximo ano. Evite piadas que visem pessoas concretas.',
    criteria: 'Interpretação, humor, mensagem positiva',
  },
  {
    title: 'Message from Santa',
    description: 'One member plays Santa Claus and gives the company a 30-second message.',
    instructions: 'The rest of the team helps with sounds, reindeer and elves. Keep it fun and friendly!',
    hostNotes: 'Success: speech with at least one compliment to the team and one wish for next year. Avoid jokes aimed at specific people.',
    criteria: 'Acting, humour, positive message',
  },
);

add(
  crea('all', 60, 1, 10),
  {
    title: 'Poema de Natal',
    description: 'Escrevam uma quadra de Natal sobre o dia a dia no escritório.',
    instructions: 'Quatro versos, com rima. Escrevam num guardanapo e o capitão lê no fim.',
    hostNotes: 'Todas as equipas em simultâneo. Sucesso: quatro versos com rima. Escolha a melhor para pontos extra, se quiser.',
    criteria: 'Rima, humor, tema do escritório',
  },
  {
    title: 'Christmas poem',
    description: 'Write a four-line Christmas rhyme about everyday office life.',
    instructions: 'Four lines that rhyme. Write it on a napkin and the captain reads it at the end.',
    hostNotes: 'All teams at once. Success: four rhyming lines. Pick the best one for extra points if you wish.',
    criteria: 'Rhyme, humour, office theme',
  },
);

add(
  crea('stage', 90, 3, 20),
  {
    title: 'Notícias de 2046',
    description: 'Apresentem o telejornal de daqui a 20 anos: que notícia vai dar a empresa?',
    instructions: 'Um pivô, um repórter em direto e um entrevistado. 45 segundos de reportagem!',
    hostNotes: 'Sucesso: reportagem com pivô, repórter e entrevista, sobre o futuro da empresa. Valorize o otimismo e a criatividade.',
    criteria: 'Criatividade, interpretação, estrutura de notícia',
  },
  {
    title: 'News from 2046',
    description: 'Present the TV news 20 years from now: what headline will the company make?',
    instructions: 'One anchor, one live reporter and one interviewee. 45 seconds of report!',
    hostNotes: 'Success: report with anchor, reporter and interview about the company’s future. Reward optimism and creativity.',
    criteria: 'Creativity, acting, news structure',
  },
);

add(
  crea('all', 60, 1, 10),
  {
    title: 'O brinde perfeito',
    description: 'Criem uma frase de brinde original para esta noite, com no máximo 12 palavras.',
    instructions: 'Todas as equipas ao mesmo tempo. O capitão diz o brinde e a equipa levanta os copos.',
    hostNotes: 'Sucesso: brinde original com 12 palavras ou menos, dito em uníssono. Lembre: pode ser com água!',
    criteria: 'Originalidade, sincronização, energia',
  },
  {
    title: 'The perfect toast',
    description: 'Create an original toast for tonight, 12 words maximum.',
    instructions: 'All teams at once. The captain says the toast and the team raises their glasses.',
    hostNotes: 'Success: original toast of 12 words or fewer, said in unison. Remember: water counts too!',
    criteria: 'Originality, synchronisation, energy',
  },
);

add(
  crea('stage', 75, 2, 15),
  {
    title: 'Coreografia relâmpago',
    description: 'Inventem uma coreografia de 20 segundos — uma por cada ano da empresa!',
    instructions: 'Todos dançam em sincronia. O animador põe a música e vocês mostram o que valem.',
    hostNotes: 'Use qualquer música animada do sistema. Sucesso: 20 segundos com pelo menos 3 passos repetidos em sincronia.',
    criteria: 'Sincronização, energia, participação de todos',
  },
  {
    title: 'Lightning choreography',
    description: 'Invent a 20-second dance — one second for every year of the company!',
    instructions: 'Everyone dances in sync. The host plays the music and you show your moves.',
    hostNotes: 'Use any upbeat music from the system. Success: 20 seconds with at least 3 repeated moves in sync.',
    criteria: 'Synchronisation, energy, everyone taking part',
  },
);

/* ------------------------------------------------------------------ */
/* SURPRESA (8)                                                        */
/* ------------------------------------------------------------------ */
add(
  { categoryKey: 'surprise', answerType: 'options', mode: 'first', timeLimit: 15, correctIndex: 2, difficulty: 1, points: 10, tags: ['flash_quiz'] },
  {
    title: 'Quiz relâmpago: Reis',
    description: 'Em que dia se celebra o Dia de Reis?',
    instructions: 'Só 15 segundos! A primeira equipa a acertar ganha.',
    hostNotes: 'Resposta: 6 de janeiro — o dia tradicional para comer o Bolo-Rei e cantar as Janeiras.',
    options: ['25 de dezembro', '1 de janeiro', '6 de janeiro', '2 de fevereiro'],
  },
  {
    title: 'Flash quiz: Epiphany',
    description: 'On which day is Epiphany (Three Kings’ Day) celebrated?',
    instructions: 'Only 15 seconds! The first team to get it right wins.',
    hostNotes: 'Answer: 6 January — the traditional day for King Cake and the "Janeiras" carol singing in Portugal.',
    options: ['25 December', '1 January', '6 January', '2 February'],
  },
);

add(
  { categoryKey: 'surprise', answerType: 'options', mode: 'first', timeLimit: 15, correctIndex: 1, difficulty: 1, points: 10, tags: ['flash_quiz'] },
  {
    title: 'Quiz relâmpago: calendário',
    description: 'Quantos dias tem um ano bissexto?',
    instructions: 'Só 15 segundos! A primeira equipa a acertar ganha.',
    hostNotes: 'Resposta: 366 (fevereiro tem 29 dias).',
    options: ['365', '366', '364', '360'],
  },
  {
    title: 'Flash quiz: calendar',
    description: 'How many days are there in a leap year?',
    instructions: 'Only 15 seconds! The first team to get it right wins.',
    hostNotes: 'Answer: 366 (February has 29 days).',
    options: ['365', '366', '364', '360'],
  },
);

add(
  { categoryKey: 'surprise', answerType: 'options', mode: 'first', timeLimit: 25, correctIndex: 0, difficulty: 2, points: 15, tags: ['music'], audio: 'seed:joy-to-the-world', audioStart: 0, audioEnd: 0 },
  {
    title: 'Ronda musical surpresa',
    description: 'Todas as equipas a jogo: que melodia de Natal é esta?',
    instructions: 'Ouçam e respondam no telemóvel do capitão. A primeira resposta certa ganha.',
    hostNotes: 'Resposta: Joy to the World. Começa com uma escala descendente bem reconhecível.',
    options: ['Joy to the World', 'Hino da Alegria', 'Noite Feliz', 'Auld Lang Syne (Canção do Adeus)'],
  },
  {
    title: 'Surprise music round',
    description: 'All teams play: which Christmas tune is this?',
    instructions: 'Listen and answer on the captain’s phone. The first correct answer wins.',
    hostNotes: 'Answer: Joy to the World. It opens with a very recognisable descending scale.',
    options: ['Joy to the World', 'Ode to Joy', 'Silent Night', 'Auld Lang Syne'],
  },
);

add(
  { categoryKey: 'surprise', answerType: 'none', mode: 'stage', timeLimit: 60, difficulty: 2, points: 15, tags: ['mime'] },
  {
    title: 'Mímica coletiva',
    description: 'Um representante por equipa, todos com o mesmo segredo, ao mesmo tempo, em palco!',
    instructions: 'Os representantes recebem o segredo e representam lado a lado, sem falar. A sala tenta adivinhar.',
    hostNotes: 'Segredo: turistas a tirar selfies em Sintra. Quem adivinhar primeiro dá pontos à equipa do representante. Premeie também a melhor interpretação.',
    criteria: 'Rapidez com que a sala adivinha, expressividade',
    secret: 'Turistas a tirar selfies em Sintra',
  },
  {
    title: 'Group mime',
    description: 'One performer per team, all with the same secret, at the same time, on stage!',
    instructions: 'Performers get the secret and act it out side by side, without speaking. The room tries to guess.',
    hostNotes: 'Secret: tourists taking selfies in Sintra. Whoever guesses first earns points for that performer’s team. Also reward the best performance.',
    criteria: 'How fast the room guesses, expressiveness',
    secret: 'Tourists taking selfies in Sintra',
  },
);

add(
  { categoryKey: 'surprise', answerType: 'none', mode: 'stage', timeLimit: 75, difficulty: 1, points: 15, tags: ['figures'], image: '/seed/figures/boneco-neve.svg' },
  {
    title: 'Bonecos de neve',
    description: 'Todas as equipas ao mesmo tempo: construam um boneco de neve humano!',
    instructions: FIG_INSTR_PT + ' Cachecóis e guardanapos são permitidos.',
    hostNotes: 'Todas as equipas em simultâneo. Valorize as três bolas, o chapéu e o nariz de cenoura. A sala vota o melhor com aplausos.',
    criteria: FIG_CRIT_PT,
  },
  {
    title: 'Snowmen',
    description: 'All teams at once: build a human snowman!',
    instructions: FIG_INSTR_EN + ' Scarves and napkins are allowed.',
    hostNotes: 'All teams simultaneously. Reward the three snowballs, the hat and the carrot nose. The room votes for the best by applause.',
    criteria: FIG_CRIT_EN,
  },
);

add(
  { categoryKey: 'surprise', answerType: 'none', mode: 'stage', timeLimit: 60, difficulty: 2, points: 20, tags: ['duel'] },
  {
    title: 'Duelo de palavras',
    description: 'Duas equipas frente a frente: digam palavras de Natal à vez. Quem hesitar, perde!',
    instructions: 'Um representante por equipa. Cada um tem 3 segundos para dizer uma palavra nova sobre o Natal.',
    hostNotes: 'Perde quem repetir uma palavra, hesitar mais de 3 segundos ou sair do tema. Quem vence ganha os 20 pontos.',
    criteria: 'Rapidez, palavras não repetidas, dentro do tema',
  },
  {
    title: 'Word duel',
    description: 'Two teams face to face: take turns saying Christmas words. Whoever hesitates loses!',
    instructions: 'One representative per team. Each has 3 seconds to say a new Christmas-related word.',
    hostNotes: 'You lose by repeating a word, hesitating more than 3 seconds or going off-topic. The winner takes the 20 points.',
    criteria: 'Speed, no repeated words, on topic',
  },
);

add(
  { categoryKey: 'surprise', answerType: 'none', mode: 'stage', timeLimit: 45, difficulty: 2, points: 20, tags: ['duel'] },
  {
    title: 'Duelo de copos',
    description: 'Duas equipas, seis copos: quem monta e desmonta a pirâmide mais depressa?',
    instructions: 'Montem uma pirâmide 3-2-1 com copos de plástico e voltem a empilhá-los numa só coluna.',
    hostNotes: 'Um representante por equipa, lado a lado. Ganha quem terminar primeiro com a coluna feita. Se a pirâmide cair, recomeça.',
    criteria: 'Rapidez, pirâmide completa antes de desmontar',
  },
  {
    title: 'Cup duel',
    description: 'Two teams, six cups: who can build and unstack the pyramid fastest?',
    instructions: 'Build a 3-2-1 pyramid with plastic cups, then stack them back into a single column.',
    hostNotes: 'One representative per team, side by side. First to finish with the column wins. If the pyramid falls, start again.',
    criteria: 'Speed, complete pyramid before unstacking',
  },
);

add(
  { categoryKey: 'surprise', answerType: 'none', mode: 'all', timeLimit: 30, difficulty: 1, points: 10, tags: ['bonus'] },
  {
    title: 'Brinde de bónus',
    description: 'Todas as equipas que fizerem um brinde coordenado ganham pontos!',
    instructions: 'Ao sinal do animador, toda a equipa levanta os copos e diz "Saúde!" ao mesmo tempo.',
    hostNotes: 'Pontos de oferta para todas as equipas que o façam em sincronia, com todos os elementos. Momento ideal para fotos!',
    criteria: 'Todos os elementos participam, em sincronia',
  },
  {
    title: 'Bonus toast',
    description: 'Every team that makes a coordinated toast earns points!',
    instructions: 'On the host’s signal, the whole team raises their glasses and says "Cheers!" together.',
    hostNotes: 'Free points for every team that does it in sync, with all members. Perfect photo moment!',
    criteria: 'All members take part, in sync',
  },
);

export const SEED_PT: SeedChallenge[] = PAIRS.map((p) => p[0]);
export const SEED_EN: SeedChallenge[] = PAIRS.map((p) => p[1]);
