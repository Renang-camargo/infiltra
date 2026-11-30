# INFILTRA

Jogo multiplayer online de dedução social: todos recebem a mesma palavra secreta, menos o(s) impostor(es). Conversem, desconfiem e votem para descobrir quem está infiltrado.

## Como rodar

Requisitos: Node.js 18+.

```bash
npm install
npm run dev        # servidor (3001) + front-end com hot reload (5173)
```

Abra `http://localhost:5173`. Para jogar com outros aparelhos na mesma rede, use o IP do computador (o Vite já escuta em `0.0.0.0`), ex.: `http://192.168.0.10:5173`.

Produção (um único processo serve o front-end e o Socket.IO):

```bash
npm run build
npm start          # http://localhost:3001  (porta configurável via PORT)
```

Testes:

```bash
npm test           # controle de qualidade do banco de palavras + 16 cenários multiplayer reais
```

## Publicar online

Qualquer serviço que rode Node com WebSocket funciona (Render, Railway, Fly.io, VPS):

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Variáveis opcionais: `PORT`, `CORS_ORIGIN` (se o front-end ficar em outro domínio) e, no front-end, `VITE_SERVER_URL` apontando para o servidor.

As salas ficam em memória no servidor (rápido e sem dependências). Use **uma única instância** do servidor; para escalar horizontalmente seria necessário um adapter do Socket.IO (ex.: Redis).

## Arquitetura

```
shared/            tipos, regras numéricas (limite de 70%, impostores) e lista de temas
server/
  index.ts         Express + Socket.IO, serve o build em produção
  socket.ts        eventos em tempo real; toda ação é validada no servidor
  validation.ts    validação de perfil e configurações
  rooms/Room.ts    estado da sala, fases, papéis, votação, eliminação, vitória, visão individual
  rooms/RoomManager.ts  códigos de sala, envio do estado individual, limpeza
  game/draw.ts     sorteio de palavra e impostores (crypto.randomInt)
  game/voting.ts   apuração e desempate
  game/victory.ts  condições de vitória
  words/           10 temas, 563 pares palavra/dica
src/
  net/client.ts    conexão Socket.IO, reconexão e ações
  screens/         Início, Entrar, Perfil, Configurações, Sala, Revelação, Partida, Votação, Eliminação, Resultado
  components/      Avatar (24 personagens SVG), cartões, botões, fundo animado, toasts
  settings/ audio/ profile/   preferências locais, áudio sintetizado, perfil salvo
tests/             testes automatizados
```

### Segurança e integridade

- Sorteio de impostores e palavra acontece **somente no servidor**, com gerador criptográfico.
- Cada jogador recebe **apenas a sua visão** do estado: a palavra nunca é enviada a impostores, a dica nunca chega aos jogadores comuns e ninguém recebe o papel de outro. O resultado completo só é revelado no fim.
- Votos e pedidos de votação são únicos por jogador e por rodada; votos são secretos (só a contagem é pública).
- Somente o host altera configurações, remove jogadores e inicia partidas; se ele sair, a liderança passa automaticamente.
- Reconexão: cada aba tem um token de sessão; ao cair a internet ou recarregar a página, o jogador volta à mesma sala com o mesmo papel.

### Regras implementadas

- 3 a 12 jogadores, 1 a 3 impostores (impostores precisam ser minoria no início).
- Votação abre quando **mais de 70%** dos jogadores ativos pedem: `floor(70% × n) + 1` → 5→4, 8→6, 10→8, 12→9.
- Empate → nova votação só entre os empatados; se empatar de novo entre os mesmos, sorteio entre eles.
- Comuns vencem ao eliminar todos os impostores; impostores vencem ao igualar o número de comuns.
- Eliminados continuam na sala, sem votar nem pedir votação.
