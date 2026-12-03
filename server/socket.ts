import type { Server, Socket } from 'socket.io';
import type { Ack, RoomPreview } from '../shared/types.js';
import { RoomManager } from './rooms/RoomManager.js';
import type { Player, Room } from './rooms/Room.js';
import { cleanProfile, cleanSettingsPatch, isMode } from './validation.js';

type Reply<T = object> = (res: Ack<T>) => void;

/** Garante que o callback de confirmação existe e só responde uma vez. */
function ackOf<T>(cb: unknown): Reply<T> {
  let done = false;
  return (res) => {
    if (done || typeof cb !== 'function') return;
    done = true;
    (cb as Reply<T>)(res);
  };
}

const fail = (error: string) => ({ ok: false as const, error });

export function registerSocketHandlers(io: Server, manager: RoomManager) {
  // Toda conexão precisa de um token de sessão (gerado pelo navegador e guardado por aba).
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== 'string' || token.length < 16 || token.length > 128) {
      return next(new Error('Sessão inválida'));
    }
    socket.data.token = token;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const token: string = socket.data.token;

    /** Liga este socket ao jogador, substituindo uma conexão antiga do mesmo token. */
    const bind = (room: Room, player: Player) => {
      if (player.socketId && player.socketId !== socket.id) {
        io.sockets.sockets.get(player.socketId)?.emit('room:left', { reason: 'Sessão aberta em outra aba.' });
        io.sockets.sockets.get(player.socketId)?.leave(room.code);
      }
      socket.join(room.code);
      socket.data.roomCode = room.code;
      socket.data.playerId = player.id;
      room.attach(player, socket.id);
    };

    /** Contexto atual do socket (sala + jogador), ou null. */
    const current = (): { room: Room; player: Player } | null => {
      const room = socket.data.roomCode ? manager.get(socket.data.roomCode) : undefined;
      const player = room?.players.get(socket.data.playerId);
      if (!room || !player || player.socketId !== socket.id) return null;
      return { room, player };
    };

    /** Sai de qualquer sala em que este token esteja antes de criar/entrar em outra. */
    const leaveExisting = () => {
      const found = manager.findByToken(token);
      if (found) {
        socket.leave(found.room.code);
        found.room.removePlayer(found.player.id);
      }
      socket.data.roomCode = undefined;
      socket.data.playerId = undefined;
    };

    socket.on('room:create', (payload, cb) => {
      const reply = ackOf<{ code: string }>(cb);
      const profile = cleanProfile(payload?.profile);
      if (!profile) return reply(fail('Perfil inválido.'));
      if (!isMode(payload?.mode)) return reply(fail('Escolha o modo de jogo (local ou online).'));
      leaveExisting();
      const room = manager.create(payload.mode);
      const player = room.addPlayer(token, profile);
      if (typeof player === 'string') return reply(fail(player));
      bind(room, player);
      reply({ ok: true, code: room.code });
    });

    socket.on('room:join', (payload, cb) => {
      const reply = ackOf<{ code: string }>(cb);
      const code = RoomManager.normalizeCode(payload?.code);
      const profile = cleanProfile(payload?.profile);
      if (!code) return reply(fail('Código inválido. Ele tem 5 caracteres.'));
      if (!profile) return reply(fail('Perfil inválido.'));
      const room = manager.get(code);
      if (!room) return reply(fail('Sala não encontrada. Confira o código.'));
      const existing = room.playerByToken(token);
      if (existing) {
        bind(room, existing);
        return reply({ ok: true, code });
      }
      // Valida antes de sair da sala atual, para não perder o lugar à toa.
      const blocker = room.joinBlocker(token);
      if (blocker) return reply(fail(blocker));
      leaveExisting();
      const player = room.addPlayer(token, profile);
      if (typeof player === 'string') return reply(fail(player));
      bind(room, player);
      reply({ ok: true, code });
    });

    /** Verifica a sala ANTES de entrar (existe, tem vaga, aceita entradas) para a etapa de personalização. */
    socket.on('room:check', (payload, cb) => {
      const reply = ackOf<{ room: RoomPreview }>(cb);
      const code = RoomManager.normalizeCode(payload?.code);
      if (!code) return reply(fail('Código inválido. Ele tem 5 caracteres.'));
      const room = manager.get(code);
      if (!room) return reply(fail('Sala não encontrada. Confira o código.'));
      const blocker = room.joinBlocker(token);
      if (blocker) return reply(fail(blocker));
      reply({ ok: true, room: room.preview() });
    });

    /** Reconexão após queda de internet / recarregar a página. */
    socket.on('session:resume', (payload, cb) => {
      const reply = ackOf<{ code: string }>(cb);
      const code = RoomManager.normalizeCode(payload?.code);
      const room = code ? manager.get(code) : undefined;
      const player = room?.playerByToken(token);
      if (!room || !player) return reply(fail('Sessão expirada.'));
      bind(room, player);
      reply({ ok: true, code: room.code });
    });

    socket.on('room:leave', (_payload, cb) => {
      const reply = ackOf(cb);
      const ctx = current();
      if (ctx) {
        socket.leave(ctx.room.code);
        ctx.room.removePlayer(ctx.player.id);
      }
      socket.data.roomCode = undefined;
      socket.data.playerId = undefined;
      reply({ ok: true });
    });

    socket.on('profile:update', (payload, cb) => {
      const reply = ackOf(cb);
      const profile = cleanProfile(payload);
      if (!profile) return reply(fail('Perfil inválido.'));
      const ctx = current();
      ctx?.room.updateProfile(ctx.player.id, profile);
      reply({ ok: true });
    });

    /** Ações de jogo: todas validadas pela sala (host, fase, papel…). */
    const action = (event: string, run: (room: Room, player: Player, payload: unknown) => string | null) => {
      socket.on(event, (payload, cb) => {
        const reply = ackOf(cb);
        const ctx = current();
        if (!ctx) return reply(fail('Você não está em uma sala.'));
        const error = run(ctx.room, ctx.player, payload);
        reply(error ? fail(error) : { ok: true });
      });
    };

    action('room:settings', (room, player, payload) => {
      const patch = cleanSettingsPatch(payload);
      return typeof patch === 'string' ? patch : room.updateSettings(player.id, patch);
    });
    action('room:kick', (room, player, payload) =>
      typeof payload === 'string' ? room.kick(player.id, payload) : 'Jogador inválido.',
    );
    action('game:start', (room, player) => room.start(player.id));
    action('game:lobby', (room, player) => room.backToLobby(player.id));
    action('game:ready', (room, player) => room.markReady(player.id));
    action('vote:request', (room, player) => room.requestVote(player.id));
    action('turn:submit', (room, player, payload) => room.submitWord(player.id, payload));
    action('chat:send', (room, player, payload) => room.sendChat(player.id, payload));
    action('reaction:send', (room, player, payload) => room.sendReaction(player.id, payload));
    action('vote:cast', (room, player, payload) =>
      typeof payload === 'string' ? room.castVote(player.id, payload) : 'Voto inválido.',
    );

    socket.on('disconnect', () => {
      const ctx = current();
      if (ctx) ctx.room.detach(ctx.player.id);
    });
  });
}
