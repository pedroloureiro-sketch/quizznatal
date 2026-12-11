import { useState } from 'react';
import type { Category, Cell, Project, Team, Theme } from '../../../shared/types';
import { FONTS, THEME_PRESETS } from '../../../shared/theme';
import { ThemeScope } from '../../lib/theme';
import { Board } from '../../components/Board';
import { Pawn } from '../../components/Pawn';
import { Particles } from '../../components/ui';
import { LangScope } from '../../lib/i18n';
import { Field } from './Layout';
import { MediaInput } from './ChallengeBank';

const sampleTeams = (n: number): Team[] =>
  Array.from({ length: n }, (_, i) => ({
    id: 't' + i, name: ['Renas Turbo', 'Duendes Néon', 'Estrelas 8-Bit', 'Bolas de Neve'][i % 4], color: ['#22d3ee', '#f472b6', '#facc15', '#4ade80'][i % 4], pawn: ['🚀', '🦄', '⚡', '🐉'][i % 4],
    position: [3, 5, 5, 9][i % 4], points: [40, 25, 30, 55][i % 4], captainId: null, members: [], memberNames: [], finishedAt: null, answerTimeMs: 0, correct: 0, bot: false,
  }));

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="w-9 h-9 rounded-lg bg-transparent border border-white/10" />
      <span className="flex-1">{label}</span>
      <input className="bo-input w-24! py-1! text-xs font-mono" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function ThemeEditor({ project, onChange }: { project: Project; onChange: (t: Theme, categories?: Category[]) => void }) {
  const t = project.theme;
  const set = <K extends keyof Theme>(k: K, v: Theme[K]) => onChange({ ...t, [k]: v });
  const [view, setView] = useState<'board' | 'challenge' | 'opening' | 'podium' | 'phone'>('board');
  return (
    <div className="grid grid-cols-1 2xl:grid-cols-[440px_1fr] gap-6">
      <div className="flex flex-col gap-5">
        <section className="bo-card p-4">
          <div className="bo-label">Modelos de identidade visual</div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            {Object.entries(THEME_PRESETS).map(([k, p]) => (
              <button key={k} onClick={() => onChange({ ...p.theme, logo: t.logo, logo2: t.logo2, openingTitle: k === t.preset ? t.openingTitle : p.theme.openingTitle, openingSubtitle: t.openingSubtitle, podiumTitle: t.podiumTitle })}
                className={`rounded-xl p-3 text-left border-2 ${t.preset === k ? 'border-violet-400' : 'border-transparent'}`} style={{ background: `linear-gradient(135deg, ${p.theme.bg}, ${p.theme.bg2})` }}>
                <div style={{ fontFamily: `'${p.theme.fontDisplay}'`, color: p.theme.primary }} className="text-sm">{p.label}</div>
                <div className="flex gap-1 mt-2">{[p.theme.primary, p.theme.secondary, p.theme.accent].map((c) => <span key={c} className="w-4 h-4 rounded-full" style={{ background: c }} />)}</div>
              </button>
            ))}
          </div>
        </section>
        <section className="bo-card p-4 flex flex-col gap-3">
          <div className="bo-label">Logótipos e fundo</div>
          <Field label="Logótipo principal"><MediaInput value={t.logo} onChange={(v) => set('logo', v)} kind="image" projectId={project.id} accept="image/*" /></Field>
          <Field label="Logótipo secundário"><MediaInput value={t.logo2} onChange={(v) => set('logo2', v)} kind="image" projectId={project.id} accept="image/*" /></Field>
          <Field label="Imagem de fundo"><MediaInput value={t.bgImage} onChange={(v) => set('bgImage', v)} kind="image" projectId={project.id} accept="image/*" /></Field>
          <Field label={`Opacidade do fundo sobre a imagem (${Math.round(t.bgOverlay * 100)}%)`}><input type="range" min={0} max={1} step={0.05} value={t.bgOverlay} onChange={(e) => set('bgOverlay', Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          <ColorField label="Cor de fundo" value={t.bg} onChange={(v) => set('bg', v)} />
          <ColorField label="Gradiente (2.ª cor)" value={t.bg2} onChange={(v) => set('bg2', v)} />
          <Field label={`Ângulo do gradiente (${t.gradientAngle}°)`}><input type="range" min={0} max={360} value={t.gradientAngle} onChange={(e) => set('gradientAngle', Number(e.target.value))} className="w-full accent-violet-500" /></Field>
        </section>
        <section className="bo-card p-4 flex flex-col gap-2">
          <div className="bo-label">Paleta</div>
          <ColorField label="Primária" value={t.primary} onChange={(v) => set('primary', v)} />
          <ColorField label="Secundária" value={t.secondary} onChange={(v) => set('secondary', v)} />
          <ColorField label="Destaque" value={t.accent} onChange={(v) => set('accent', v)} />
          <ColorField label="Texto" value={t.text} onChange={(v) => set('text', v)} />
          <ColorField label="Texto secundário" value={t.muted} onChange={(v) => set('muted', v)} />
          <ColorField label="Superfícies / cartões" value={t.surface} onChange={(v) => set('surface', v)} />
          <ColorField label="Sucesso" value={t.success} onChange={(v) => set('success', v)} />
          <ColorField label="Erro" value={t.danger} onChange={(v) => set('danger', v)} />
          <Field label={`Intensidade néon / brilho (${Math.round(t.glow * 100)}%)`}><input type="range" min={0} max={1} step={0.05} value={t.glow} onChange={(e) => set('glow', Number(e.target.value))} className="w-full accent-violet-500" /></Field>
        </section>
        <section className="bo-card p-4 grid grid-cols-2 gap-3">
          <div className="bo-label col-span-2">Tipografia e componentes</div>
          <Field label="Títulos"><select className="bo-input" value={t.fontDisplay} onChange={(e) => set('fontDisplay', e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></Field>
          <Field label="Textos"><select className="bo-input" value={t.fontBody} onChange={(e) => set('fontBody', e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></Field>
          <Field label="Estilo dos botões"><select className="bo-input" value={t.buttonStyle} onChange={(e) => set('buttonStyle', e.target.value as Theme['buttonStyle'])}><option value="neon">Néon</option><option value="solid">Sólido</option><option value="gradient">Gradiente</option><option value="outline">Contorno</option></select></Field>
          <ColorField label="Texto dos botões" value={t.buttonText} onChange={(v) => set('buttonText', v)} />
          <Field label={`Formato dos botões (raio ${t.buttonRadius}px)`}><input type="range" min={0} max={40} value={t.buttonRadius} onChange={(e) => set('buttonRadius', Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          <Field label={`Raio dos cartões (${t.cardRadius}px)`}><input type="range" min={0} max={40} value={t.cardRadius} onChange={(e) => set('cardRadius', Number(e.target.value))} className="w-full accent-violet-500" /></Field>
          <Field label="Estilo dos cartões"><select className="bo-input" value={t.cardStyle} onChange={(e) => set('cardStyle', e.target.value as Theme['cardStyle'])}><option value="glass">Vidro</option><option value="solid">Sólido</option><option value="neon">Néon</option><option value="flat">Plano</option></select></Field>
          <Field label="Estilo do tabuleiro"><select className="bo-input" value={t.boardStyle} onChange={(e) => set('boardStyle', e.target.value as Theme['boardStyle'])}><option value="3d">3D</option><option value="flat">Plano</option><option value="neon">Néon</option></select></Field>
          <Field label="Aparência dos peões"><select className="bo-input" value={t.pawnStyle} onChange={(e) => set('pawnStyle', e.target.value as Theme['pawnStyle'])}><option value="token">Peão 3D</option><option value="emoji">Emoji</option><option value="ring">Anel</option></select></Field>
          <Field label="Efeitos de fundo"><select className="bo-input" value={t.particles} onChange={(e) => set('particles', e.target.value as Theme['particles'])}><option value="grid">Grelha arcade</option><option value="stars">Estrelas</option><option value="snow">Neve</option><option value="notes">Notas musicais</option><option value="none">Nenhum</option></select></Field>
          <Field label="Animações"><select className="bo-input" value={t.animations} onChange={(e) => set('animations', e.target.value as Theme['animations'])}><option value="full">Completas</option><option value="reduced">Reduzidas</option></select></Field>
          <label className="flex items-center gap-2 text-sm self-end pb-2"><input type="checkbox" checked={t.confetti} onChange={(e) => set('confetti', e.target.checked)} /> Confettis</label>
        </section>
        <section className="bo-card p-4 flex flex-col gap-3">
          <div className="bo-label">Ecrã de abertura e pódio</div>
          <Field label="Título de abertura"><input className="bo-input" value={t.openingTitle} onChange={(e) => set('openingTitle', e.target.value)} /></Field>
          <Field label="Subtítulo"><input className="bo-input" value={t.openingSubtitle} onChange={(e) => set('openingSubtitle', e.target.value)} /></Field>
          <Field label="Título do pódio"><input className="bo-input" value={t.podiumTitle} onChange={(e) => set('podiumTitle', e.target.value)} /></Field>
        </section>
      </div>

      <div className="flex flex-col gap-3 2xl:sticky 2xl:top-20 self-start w-full">
        <div className="flex flex-wrap gap-2">
          {(['board', 'challenge', 'opening', 'podium', 'phone'] as const).map((v) => (
            <button key={v} className={`bo-btn sm ${view === v ? 'primary' : ''}`} onClick={() => setView(v)}>
              {{ board: 'Tabuleiro', challenge: 'Desafio', opening: 'Abertura', podium: 'Pódio', phone: 'Telemóvel' }[v]}
            </button>
          ))}
          <span className="text-xs text-white/50 self-center ml-2">Pré-visualização em tempo real (as alterações só ficam ativas depois de guardar)</span>
        </div>
        <LangScope lang={project.lang}>
          <ThemePreview project={project} view={view} />
        </LangScope>
      </div>
    </div>
  );
}

export function ThemePreview({ project, view }: { project: Project; view: string }) {
  const t = project.theme;
  const teams = sampleTeams(4);
  const board: Cell[] = project.board;
  if (view === 'phone') {
    return (
      <div className="mx-auto rounded-[40px] border-[10px] border-black overflow-hidden shadow-2xl" style={{ width: 340, height: 680 }}>
        <ThemeScope theme={t} className="h-full p-4 flex flex-col gap-3 relative">
          <Particles kind={t.particles === 'grid' ? 'stars' : t.particles} count={10} />
          <div className="tr-card p-3 flex items-center gap-3" style={{ borderTop: `6px solid ${teams[0].color}` }}>
            <Pawn team={teams[0]} size={44} style={t.pawnStyle} />
            <div className="flex-1"><div className="tr-display" style={{ color: teams[0].color }}>{teams[0].name}</div><div className="text-xs opacity-70">👑 Capitão</div></div>
            <div className="tr-display text-xl" style={{ color: 'var(--c-accent)' }}>40</div>
          </div>
          <div className="tr-display text-2xl text-center mt-6" style={{ color: teams[0].color }}>É a vossa vez!</div>
          <button className="tr-btn mx-auto w-44 h-44 flex-col text-lg" style={{ borderRadius: '50%' }}><span className="text-6xl">🎲</span>LANÇAR</button>
          <div className="grid grid-cols-1 gap-2 mt-auto">
            {['Lisboa', 'Porto'].map((o, i) => <div key={o} className="rounded-2xl px-4 py-3 font-bold" style={{ background: ['#3b82f6', '#ef4444'][i] }}>{'AB'[i]} · {o}</div>)}
          </div>
        </ThemeScope>
      </div>
    );
  }
  const W = 960, H = 540;
  return (
    <div className="w-full overflow-hidden rounded-xl border border-white/10" style={{ aspectRatio: '16/9' }}>
      <div style={{ width: W, height: H, transform: 'scale(var(--s))', transformOrigin: 'top left' }} ref={(el) => {
        if (!el?.parentElement) return;
        el.style.setProperty('--s', String(el.parentElement.clientWidth / W));
      }}>
        <ThemeScope theme={t} className="w-full h-full relative overflow-hidden">
          <Particles kind={t.particles} count={20} />
          {view === 'board' && (
            <div className="absolute inset-0 flex flex-col">
              <div className="h-14 px-5 flex items-center gap-3 border-b border-white/10">
                {t.logo ? <img src={t.logo} alt="" className="max-h-9" /> : <div className="tr-display text-xl tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t.openingTitle}</div>}
                <div className="flex-1" />
                <div className="tr-display text-xl">⏱ 32:10</div>
              </div>
              <div className="flex-1 flex items-center justify-center">
                <Board board={board} categories={project.categories} teams={teams} width={860} height={440} activeTeamId="t1" boardStyle={t.boardStyle} pawnStyle={t.pawnStyle} animate={false} />
              </div>
            </div>
          )}
          {view === 'challenge' && (
            <div className="absolute inset-0 p-8 flex flex-col gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-4xl" style={{ background: project.categories[0]?.color }}>{project.categories[0]?.icon}</div>
                <div className="tr-display text-4xl tr-glow-text">Capital Europeia</div>
              </div>
              <div className="text-2xl">Qual destas cidades foi Capital Europeia da Cultura em 1994?</div>
              <div className="grid grid-cols-2 gap-3 mt-auto">
                {['Lisboa', 'Porto', 'Guimarães', 'Braga'].map((o, i) => (
                  <div key={o} className="rounded-2xl px-5 py-3 text-2xl font-bold" style={{ background: ['#3b82f6', '#ef4444', '#eab308', '#22c55e'][i] }}>{'ABCD'[i]} · {o}</div>
                ))}
              </div>
              <div className="flex gap-3"><button className="tr-btn">Botão primário</button><button className="tr-btn secondary">Secundário</button><div className="tr-card px-4 py-2">Cartão</div></div>
            </div>
          )}
          {view === 'opening' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
              {t.logo && <img src={t.logo} alt="" className="max-h-20" />}
              <div className="tr-display text-7xl tr-glow-text" style={{ color: 'var(--c-primary)' }}>{t.openingTitle}</div>
              <div className="tr-display text-3xl" style={{ color: 'var(--c-secondary)' }}>{t.openingSubtitle}</div>
              <div className="text-xl opacity-80">{project.client} · {project.name}</div>
            </div>
          )}
          {view === 'podium' && (
            <div className="absolute inset-0 flex flex-col items-center p-6">
              <div className="tr-display text-5xl tr-glow-text" style={{ color: 'var(--c-accent)' }}>🏆 {t.podiumTitle}</div>
              <div className="flex-1 flex items-end gap-6">
                {[teams[1], teams[0], teams[2]].map((tm, i) => (
                  <div key={tm.id} className="flex flex-col items-center gap-2 w-48">
                    <Pawn team={tm} size={i === 1 ? 70 : 54} style={t.pawnStyle} />
                    <div className="tr-display" style={{ color: tm.color }}>{tm.name}</div>
                    <div className="w-full rounded-t-2xl tr-display text-5xl flex justify-center pt-3" style={{ height: [150, 210, 110][i], background: tm.color }}>{['2', '1', '3'][i]}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ThemeScope>
      </div>
    </div>
  );
}
