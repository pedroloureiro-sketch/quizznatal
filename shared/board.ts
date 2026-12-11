import type { Category, Cell } from './types';

/**
 * Gera um circuito equilibrado: casa 0 = partida, última = meta,
 * categorias distribuídas de forma rotativa e casas surpresa espaçadas.
 */
export function generateBoard(cellsCount: number, categories: Category[], surpriseCount = 2, bonusCount = 0): Cell[] {
  const n = Math.max(6, Math.min(80, cellsCount));
  const playable = categories.filter((c) => c.active && c.key !== 'surprise').map((c) => c.key);
  const board: Cell[] = [];
  board.push({ categoryKey: null, special: 'start' });
  const inner = n - 2;
  // posições das casas surpresa — espaçadas uniformemente
  const surprisePos = new Set<number>();
  for (let i = 0; i < surpriseCount; i++) {
    surprisePos.add(Math.round(((i + 1) * inner) / (surpriseCount + 1)));
  }
  const bonusPos = new Set<number>();
  for (let i = 0; i < bonusCount; i++) {
    let p = Math.round(((i + 0.5) * inner) / bonusCount);
    while (surprisePos.has(p) || bonusPos.has(p)) p = (p % inner) + 1;
    bonusPos.add(p);
  }
  let k = 0;
  for (let i = 1; i <= inner; i++) {
    if (surprisePos.has(i)) board.push({ categoryKey: 'surprise', special: 'surprise' });
    else if (bonusPos.has(i)) board.push({ categoryKey: null, special: 'bonus' });
    else {
      board.push({ categoryKey: playable.length ? playable[k % playable.length] : null, special: null });
      k++;
    }
  }
  board.push({ categoryKey: null, special: 'finish' });
  return board;
}

/** Ajusta um circuito existente a um novo número de casas, preservando o que for possível */
export function resizeBoard(board: Cell[], cellsCount: number, categories: Category[]): Cell[] {
  const fresh = generateBoard(cellsCount, categories, board.filter((c) => c.special === 'surprise').length || 2);
  for (let i = 1; i < fresh.length - 1 && i < board.length - 1; i++) {
    if (board[i].special !== 'start' && board[i].special !== 'finish') fresh[i] = { ...board[i] };
  }
  return fresh;
}

/** Layout serpenteante: devolve coordenadas (0..1) de cada casa */
export function serpentineLayout(n: number, cols?: number): Array<{ x: number; y: number; row: number; col: number }> {
  const c = cols ?? (n <= 12 ? 4 : n <= 20 ? 6 : n <= 32 ? 8 : 10);
  const rows = Math.ceil(n / c);
  const out: Array<{ x: number; y: number; row: number; col: number }> = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / c);
    const idx = i % c;
    const col = row % 2 === 0 ? idx : c - 1 - idx;
    out.push({
      x: (col + 0.5) / c,
      y: rows === 1 ? 0.5 : (rows - 1 - row + 0.5) / rows,
      row,
      col,
    });
  }
  return out;
}
