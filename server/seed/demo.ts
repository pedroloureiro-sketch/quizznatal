import type { Store } from '../db';
import type { Challenge, Lang, Project, SeedChallenge, TeamTemplate } from '../../shared/types';
import { DEFAULT_CATEGORIES, DEFAULT_RULES, THEME_PRESETS, TEAM_COLORS, TEAM_PAWNS } from '../../shared/theme';
import { generateBoard } from '../../shared/board';
import { SEED_EN, SEED_PT } from './challenges';
import { karaokeChallenges } from './audio';
import { rid } from '../engine/session';

const resolveMedia = (c: SeedChallenge): SeedChallenge => ({
  ...c,
  audio: c.audio.startsWith('seed:') ? `/media/seed/${c.audio.slice(5)}.wav` : c.audio,
});

export function materialize(c: SeedChallenge, projectId: string | null): Challenge {
  const now = Date.now();
  return { ...resolveMedia(c), id: rid(10), projectId, createdAt: now, updatedAt: now };
}

export async function seedGlobalBank(store: Store) {
  const existing = await store.list<Challenge>('challenges', { projectId: null });
  if (existing.length) return 0;
  const all = [...SEED_PT, ...karaokeChallenges('pt'), ...SEED_EN, ...karaokeChallenges('en')];
  for (const c of all) await store.put('challenges', materialize(c, null), { projectId: null });
  return all.length;
}

const FIRST = ['Ana', 'João', 'Marta', 'Rui', 'Inês', 'Tiago', 'Sofia', 'Pedro', 'Beatriz', 'Miguel', 'Carla', 'Nuno', 'Rita', 'Hugo', 'Joana', 'Filipe', 'Catarina', 'André', 'Leonor', 'Bruno', 'Mariana', 'Diogo', 'Teresa', 'Ricardo', 'Helena', 'Gonçalo', 'Patrícia', 'Luís', 'Sara', 'Vasco'];
const LAST = ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Lopes', 'Marques', 'Almeida', 'Ribeiro'];
const DEMO_TEAMS = ['Renas Turbo', 'Duendes Néon', 'Estrelas 8-Bit', 'Pinheiros Rebeldes', 'Bolas de Neve', 'Sinos Elétricos', 'Trenó Veloz', 'Biscoitos Ninja', 'Laços Dourados', 'Cometas Arcade'];

export function demoTeams(count: number, size: number): TeamTemplate[] {
  let k = 0;
  return Array.from({ length: count }, (_, i) => {
    const names = Array.from({ length: size }, () => {
      const n = `${FIRST[k % FIRST.length]} ${LAST[(k * 7 + 3) % LAST.length]}`;
      k++;
      return n;
    });
    return {
      id: rid(6), name: DEMO_TEAMS[i % DEMO_TEAMS.length], color: TEAM_COLORS[i % TEAM_COLORS.length], pawn: TEAM_PAWNS[i % TEAM_PAWNS.length],
      captainName: names[0], members: names.slice(1),
    };
  });
}

export function blankProject(partial: Partial<Project> = {}): Project {
  const now = Date.now();
  const categories = DEFAULT_CATEGORIES.map((c) => ({ ...c, name: { ...c.name }, description: { ...c.description } }));
  return {
    id: rid(10), name: 'Novo evento', client: '', date: '', location: '', cover: '', lang: 'pt', participants: 40, teamsCount: 6, teamSize: 6,
    durationMin: 45, cellsCount: 16, teamMode: 'random', orderMode: 'random', categories, board: generateBoard(16, categories, 2), teams: [],
    rules: { ...DEFAULT_RULES, tiebreakers: [...DEFAULT_RULES.tiebreakers], surpriseTypes: [...DEFAULT_RULES.surpriseTypes] },
    theme: { ...THEME_PRESETS.arcade.theme }, archived: false, isDemo: false, createdAt: now, updatedAt: now, ownerId: null,
    ...partial,
  };
}

/** Copia os desafios do banco global para um projeto (por idioma e categorias ativas) */
export async function importBankIntoProject(store: Store, project: Project, lang: Lang, categoryKeys?: string[]) {
  const bank = await store.list<Challenge>('challenges', { projectId: null });
  const keys = new Set(categoryKeys ?? project.categories.filter((c) => c.active).map((c) => c.key));
  let n = 0;
  for (const c of bank) {
    if (c.lang !== lang || !keys.has(c.categoryKey)) continue;
    const now = Date.now();
    await store.put('challenges', { ...c, id: rid(10), projectId: project.id, createdAt: now, updatedAt: now }, { projectId: project.id });
    n++;
  }
  return n;
}

export async function seedDemo(store: Store) {
  const projects = await store.list<Project>('projects');
  if (projects.some((p) => p.isDemo)) return null;
  const categories = DEFAULT_CATEGORIES.map((c) => ({ ...c, name: { ...c.name }, description: { ...c.description } }));
  // 7 categorias de desafios + casas surpresa
  const seven = ['quiz', 'music', 'karaoke', 'figures', 'mime', 'dexterity', 'creativity'];
  categories.forEach((c) => (c.active = seven.includes(c.key) || c.key === 'surprise'));
  const theme = {
    ...THEME_PRESETS.arcade.theme,
    openingTitle: 'CHRISTMAS & FRIENDS',
    openingSubtitle: 'Experience Sport · 20 Anos',
    podiumTitle: 'Campeões do Natal',
  };
  const project = blankProject({
    name: 'Christmas & Friends | 20 Anos',
    client: 'Experience Sport',
    date: '2026-12-18',
    location: 'Lisboa',
    cover: '/seed/cover-demo.svg',
    participants: 60,
    teamsCount: 10,
    teamSize: 6,
    durationMin: 45,
    cellsCount: 16,
    teamMode: 'predefined',
    orderMode: 'random',
    categories,
    board: generateBoard(16, categories, 2),
    teams: demoTeams(10, 6),
    theme,
    isDemo: true,
  });
  await store.put('projects', project);
  const n = await importBankIntoProject(store, project, 'pt', [...seven, 'surprise']);
  return { project, challenges: n };
}
