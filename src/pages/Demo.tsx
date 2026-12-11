import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { api, auth, joinBaseUrl } from '../lib/api';
import { QR } from '../components/ui';

interface DemoInfo { project: { id: string; name: string; client: string }; code: string; sessionId: string; teams: Array<{ id: string; name: string; color: string; pawn: string }> }

export default function Demo() {
  const [d, setD] = useState<DemoInfo | null>(null);
  const [base, setBase] = useState('');
  const [err, setErr] = useState('');
  const load = (fresh = false) => api<DemoInfo>(`/api/demo${fresh ? '?fresh=1' : ''}`).then(setD).catch((e) => setErr(e.message));
  useEffect(() => {
    void load();
    void joinBaseUrl().then(setBase);
  }, []);
  if (!d) return <div className="bo h-full flex items-center justify-center text-white/60">{err || 'A preparar a demonstração…'}</div>;
  const open = (url: string, name: string, w = 1280, h = 760) => window.open(url, name, `width=${w},height=${h}`);
  return (
    <div className="bo min-h-full bg-[#0d0a1f] text-[#eef0ff]">
      <div className="max-w-6xl mx-auto p-6 flex flex-col gap-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1">
            <Link to="/" className="font-[Russo_One] text-[#a78bfa]">TEAM RACE</Link>
            <h1 className="text-3xl font-black mt-1">{d.project.client} — {d.project.name}</h1>
            <p className="text-white/60">Demonstração funcional · 60 participantes · 10 equipas de 6 · circuito de 16 casas com 2 surpresas · 45 minutos · 7 categorias</p>
          </div>
          <button className="bo-btn" onClick={() => load(true)}><RefreshCw size={16} /> Nova sessão de demo</button>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          <div className="bo-card p-5 flex flex-col gap-3">
            <div className="text-xs uppercase tracking-wider text-violet-300 font-bold">1 · Animador</div>
            <p className="text-sm text-white/70">Consola de controlo: ecrãs, sorteio, dado, validação, multimédia, pontos, pausa, rondas especiais.</p>
            {!auth.token && <p className="text-xs text-amber-300">Requer login (ex.: animador@teamrace.local / animador2026).</p>}
            <button className="bo-btn primary justify-center" onClick={() => open(`/host/${d.code}`, 'tr-host', 1500, 900)}>Abrir consola <ExternalLink size={14} /></button>
          </div>
          <div className="bo-card p-5 flex flex-col gap-3">
            <div className="text-xs uppercase tracking-wider text-violet-300 font-bold">2 · Projeção (16:9)</div>
            <p className="text-sm text-white/70">Ecrã gigante sem controlos. Clique uma vez para ativar o som e o ecrã inteiro.</p>
            <button className="bo-btn primary justify-center" onClick={() => open(`/screen/${d.code}`, 'tr-screen', 1280, 720)}>Abrir projeção <ExternalLink size={14} /></button>
          </div>
          <div className="bo-card p-5 flex flex-col items-center gap-2">
            <div className="text-xs uppercase tracking-wider text-violet-300 font-bold self-start">3 · Inscrição por QR Code</div>
            <QR text={`${base}/play/${d.code}`} size={150} />
            <a className="text-sm underline" href={`/play/${d.code}`} target="_blank" rel="noreferrer">{base}/play/{d.code}</a>
            <div className="text-xs text-white/50">Código <b className="text-[#facc15] tracking-widest">{d.code}</b></div>
          </div>
        </div>

        <div className="bo-card p-5">
          <div className="text-xs uppercase tracking-wider text-violet-300 font-bold mb-1">4 · Capitães das equipas fictícias</div>
          <p className="text-sm text-white/60 mb-4">Abra um ou vários capitães em janelas ou dispositivos diferentes. As equipas sem capitão ligado jogam sozinhas (bots) enquanto a opção “Bots” estiver ativa na consola.</p>
          <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
            {d.teams.map((t) => (
              <button key={t.id} onClick={() => open(`/play/${d.code}?claim=${t.id}`, `tr-cap-${t.id}`, 420, 820)} className="rounded-xl p-3 flex items-center gap-3 text-left hover:brightness-125 transition" style={{ background: `color-mix(in srgb, ${t.color} 22%, #16122f)`, borderLeft: `5px solid ${t.color}` }}>
                <span className="text-2xl">{t.pawn}</span>
                <span className="flex-1 font-semibold text-sm">{t.name}</span>
                <ExternalLink size={14} className="opacity-60" />
              </button>
            ))}
          </div>
        </div>

        <div className="bo-card p-5 text-sm text-white/70 leading-relaxed">
          <b className="text-white">Roteiro de teste sugerido</b>
          <ol className="list-decimal ml-5 mt-2 flex flex-col gap-1">
            <li>Na consola mostre <i>Abertura → QR Code</i> e inscreva-se com o telemóvel (escolha uma equipa e marque “Sou o capitão”).</li>
            <li>Mostre <i>Equipas</i> e <i>Regras</i>; carregue em <i>Sorteio animado</i>.</li>
            <li><i>Iniciar jogo</i>: na vez da sua equipa, o botão do dado aparece no telemóvel — o dado gira na projeção e o peão avança casa a casa.</li>
            <li>Os desafios abrem automaticamente com cronómetro centralizado; nos modos coletivos todos os capitães respondem em simultâneo e o servidor decide a ordem.</li>
            <li>Valide desafios de palco na consola, lance rondas surpresa, ajuste pontos, faça pausa, e termine para ver o pódio com confettis.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
