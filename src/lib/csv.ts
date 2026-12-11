import type { Challenge } from '../../shared/types';

const COLS = [
  'categoryKey', 'title', 'description', 'instructions', 'hostNotes', 'difficulty', 'timeLimit', 'points', 'bonusCells', 'mode', 'answerType', 'options', 'correctIndex',
  'acceptedAnswers', 'correctAnswer', 'criteria', 'secret', 'image', 'audio', 'audioStart', 'audioEnd', 'video', 'subtitles', 'lyrics', 'lang', 'tags',
] as const;
const LIST = new Set(['options', 'acceptedAnswers', 'tags']);

const esc = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function challengesToCsv(list: Challenge[]): string {
  const rows = [COLS.join(',')];
  for (const c of list) rows.push(COLS.map((k) => esc(LIST.has(k) ? (c[k] as string[]).join(' | ') : c[k])).join(','));
  return '﻿' + rows.join('\n');
}

export function parseCsv(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  const src = text.replace(/^﻿/, '');
  const sep = (src.split('\n')[0].match(/;/g)?.length ?? 0) > (src.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) {
      if (ch === '"' && src[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cur);
      cur = '';
      if (row.some((x) => x.trim())) out.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) out.push(row);
  return out;
}

export function csvToChallenges(text: string): Partial<Challenge>[] {
  const rows = parseCsv(text);
  if (rows.length < 2) return [];
  const head = rows[0].map((h) => h.trim());
  return rows.slice(1).map((r) => {
    const o: Record<string, unknown> = {};
    head.forEach((h, i) => {
      const v = r[i] ?? '';
      if (LIST.has(h)) o[h] = v.split('|').map((x) => x.trim()).filter(Boolean);
      else if (['difficulty', 'timeLimit', 'points', 'bonusCells', 'audioStart', 'audioEnd'].includes(h)) o[h] = Number(v) || 0;
      else if (h === 'correctIndex') o[h] = v === '' ? null : Number(v);
      else o[h] = v;
    });
    return o as Partial<Challenge>;
  });
}
