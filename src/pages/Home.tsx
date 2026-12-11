import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ThemeScope } from '../lib/theme';
import { DEFAULT_THEME } from '../../shared/theme';
import { Brand, Particles } from '../components/ui';
import { LangToggle, useI18n } from '../lib/i18n';
import { Pawn } from '../components/Pawn';

export default function Home() {
  const { t } = useI18n();
  const nav = useNavigate();
  const [code, setCode] = useState('');
  return (
    <ThemeScope theme={DEFAULT_THEME} className="min-h-full">
      <Particles kind="grid" />
      <div className="relative max-w-5xl mx-auto px-6 py-10 flex flex-col gap-12 min-h-dvh">
        <div className="flex items-center justify-between">
          <Brand />
          <div className="flex items-center gap-3">
            <Link to="/backoffice" className="text-sm font-semibold opacity-80 hover:opacity-100">{t('backoffice')}</Link>
            <LangToggle />
          </div>
        </div>
        <div className="flex-1 grid md:grid-cols-[1.2fr_1fr] gap-10 items-center">
          <div className="flex flex-col gap-6">
            <motion.h1 initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="tr-display text-5xl md:text-6xl leading-[1.05] tr-glow-text" style={{ color: 'var(--c-primary)' }}>
              {t('homeTitle')}
            </motion.h1>
            <p className="text-lg opacity-85 max-w-xl">{t('homeLead')}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/demo" className="tr-btn text-lg">🎮 {t('tryDemo')}</Link>
              <Link to="/backoffice" className="tr-btn ghost text-lg">{t('backoffice')}</Link>
            </div>
            <form className="tr-card p-4 flex gap-2 max-w-md" onSubmit={(e) => { e.preventDefault(); if (code.trim()) nav(`/play/${code.trim().toUpperCase()}`); }}>
              <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} placeholder={t('gameCode')} className="flex-1 rounded-xl px-4 py-3 bg-black/30 border border-white/15 tracking-[0.3em] tr-display" />
              <button className="tr-btn secondary">{t('joinGame')}</button>
            </form>
          </div>
          <div className="relative h-80">
            {['#22d3ee', '#f472b6', '#facc15', '#4ade80', '#a78bfa'].map((c, i) => (
              <motion.div key={c} className="absolute" style={{ left: `${10 + i * 17}%`, top: `${20 + (i % 2) * 30}%` }} animate={{ y: [0, -24, 0] }} transition={{ repeat: Infinity, duration: 1.6 + i * 0.2, delay: i * 0.15 }}>
                <Pawn team={{ color: c, pawn: ['🚀', '🦄', '⚡', '🐉', '🎸'][i], name: '' }} size={80 - i * 4} />
              </motion.div>
            ))}
          </div>
        </div>
        <div className="text-center text-xs opacity-50">© Experience Sport · Team Race</div>
      </div>
    </ThemeScope>
  );
}
