import { useState } from 'react';
import { DEFAULT_CATEGORIES } from '../../../shared/theme';
import { BoLayout } from './Layout';
import { ChallengeBank } from './ChallengeBank';

export default function Bank() {
  const [lang, setLang] = useState<'pt' | 'en'>('pt');
  return (
    <BoLayout title="Banco global de desafios" actions={
      <select className="bo-input w-40" value={lang} onChange={(e) => setLang(e.target.value as 'pt' | 'en')}>
        <option value="pt">Novos em PT</option><option value="en">New in EN</option>
      </select>
    }>
      <p className="text-sm text-white/60 mb-4">Desafios reutilizáveis em qualquer projeto. Em cada projeto, use «Do banco global» para os copiar; nos desafios de um projeto, o ícone 🌐 envia-os para aqui.</p>
      <ChallengeBank projectId={null} categories={DEFAULT_CATEGORIES} lang={lang} />
    </BoLayout>
  );
}
