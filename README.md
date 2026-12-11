# Team Race by Experience Sport

Jogo multiplayer em tempo real para eventos corporativos (TeamBuilding, jantares de Natal, aniversários): concurso de TV + jogo de tabuleiro digital + desafios ao vivo. PT-PT e EN.

## Áreas

| Rota | Quem | O quê |
|---|---|---|
| `/admin` | Superadmin | Utilizadores, permissões, estatísticas, sessões ativas |
| `/backoffice` | Admin | Projetos (criar, editar, duplicar, arquivar), banco global de desafios, design system com pré-visualização |
| `/host/:code` | Animador | Consola de controlo ao vivo |
| `/screen/:code` | Projeção | Ecrã 16:9 (1920×1080 escalado), sem controlos |
| `/play/:code` | Capitão / jogador | App mobile (PWA) com inscrição por QR |
| `/demo` | Todos | Lançador da demo (consola, projeção, QR e um link de capitão por equipa) |

## Arranque

Requer **Node ≥ 22.13** (usa `node:sqlite`).

```bash
npm install
```

```bash
npm run dev
```

Abre `http://localhost:5173` (a API corre em `:3000`, com proxy do Vite).

Produção:

```bash
npm run build && npm start
```

Serve tudo em `http://<host>:3000`.

Teste ponta-a-ponta (com o servidor a correr em `:3000`):

```bash
npm test
```

### Credenciais iniciais

- Superadmin: `admin@teamrace.local` / `teamrace2026` (ou `ADMIN_EMAIL` / `ADMIN_PASSWORD`)
- Animador: `animador@teamrace.local` / `animador2026`

Muda-as no primeiro acesso em `/admin`.

### Variáveis de ambiente

| Variável | Por omissão | Descrição |
|---|---|---|
| `PORT` | `3000` | Porta HTTP |
| `DATA_DIR` | `./data` | Base de dados SQLite e uploads de média |
| `SQLITE_FILE` | `data/teamrace.db` | Ficheiro SQLite |
| `DATABASE_URL` | — | Se definido, usa Postgres (ex.: Supabase); tabelas `tr_*` criadas automaticamente |
| `PUBLIC_URL` | — | URL pública usada nos QR codes (senão usa o IP da rede local) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | — | Superadmin inicial |

## Demo

No arranque é criado o projeto **"Experience Sport — Christmas & Friends | 20 Anos"**:

- 60 participantes, 10 equipas de 6 com nomes fictícios
- 16 casas, 2 surpresa, 45 min
- 7 categorias + surpresa, visual néon arcade
- 72 desafios no projeto; 144 no banco global (PT + EN)

Para testar:

1. Abre `/demo`.
2. Abre a **Consola** e a **Projeção** (clica nela para ativar som e ecrã inteiro).
3. Abre 2–3 links de capitão noutras janelas, separadores anónimos ou telemóveis na mesma rede.
4. As equipas sem capitão ligado jogam sozinhas (bots), e os bots podem ser desligados na consola.
5. Na consola: Sorteio → Iniciar. Os capitães lançam o dado na sua vez e respondem; o animador valida, revela e avança.
6. **Terminar** mostra o pódio com confetis.

`/api/demo?fresh=1` cria uma sessão de demo nova.

## Arquitetura

- **Frontend:** React 19 + TypeScript + Tailwind v4 + Framer Motion, PWA (manifest + service worker), QR code.
- **Backend:** Express 5 + Socket.IO. Um motor de jogo autoritário por sessão (`server/engine/session.ts`), com estas responsabilidades:
  - dado gerado no servidor (`crypto.randomInt`), um lançamento por turno, validação de capitão/turno;
  - temporizadores centrais com relógio sincronizado nos clientes, e pausa que desloca os prazos;
  - modos de participação: individual, todas, primeiro a acertar (ordem decidida no servidor), palco (validação do animador), por turnos;
  - rondas surpresa, casas bónus/coletivas, regras de movimento configuráveis, condições de vitória e desempates.
- **Vistas por papel** (`server/engine/views.ts`): o público nunca recebe respostas certas, notas do animador nem segredos antes da revelação. A palavra secreta (mímica) só chega à equipa que a representa.
- **Persistência:** document-store em SQLite (por omissão) ou Postgres (`DATABASE_URL`). O estado das sessões é gravado continuamente e retomado após reinício. Cada capitão recupera a sessão com o seu token após refresh ou desligar.
- **Média:** upload de MP3/WAV/M4A/MP4/imagens/SRT/VTT (SRT convertido para WebVTT). O áudio sai do computador da projeção, e o animador controla play/pausa/reinício/avanço/volume/mute. As melodias da demo (domínio público) e os karaokes com letra original são gerados no arranque.

```
shared/   tipos, temas/presets, tabuleiro, ranking (partilhado cliente/servidor)
server/   API, auth, base de dados, motor de jogo, seeds (desafios, áudio, demo)
src/      páginas (backoffice, host, screen, play, admin, demo), componentes, i18n, sfx
scripts/  e2e.ts — teste ponta-a-ponta por sockets
```
