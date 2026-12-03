import { randomInt } from 'node:crypto';
import type { Server } from 'socket.io';
import type { GameMode } from '../../shared/rules.js';
import { Room, type Player } from './Room.js';

/** Sem caracteres ambíguos (0/O, 1/I/L). */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 5;
/** Salas sem ninguém conectado são descartadas após este tempo. */
const IDLE_ROOM_MS = 10 * 60 * 1000;

export class RoomManager {
  readonly rooms = new Map<string, Room>();
  private readonly pending = new Set<Room>();
  private readonly gc: NodeJS.Timeout;

  constructor(private readonly io: Server) {
    this.gc = setInterval(() => this.collectGarbage(), 60_000);
    this.gc.unref();
  }

  private newCode(): string {
    for (;;) {
      let code = '';
      for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
      if (!this.rooms.has(code)) return code;
    }
  }

  static normalizeCode(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const code = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    return code.length === CODE_LENGTH ? code : null;
  }

  create(mode: GameMode = 'local'): Room {
    const room = new Room(
      this.newCode(),
      {
        changed: (r) => this.scheduleBroadcast(r),
        kicked: (r, p, reason) => this.notifyKicked(r, p, reason),
        // Reações são eventos efêmeros: vão para todos os sockets da sala, fora do estado.
        reaction: (r, event) => this.io.to(r.code).emit('room:reaction', event),
      },
      mode,
    );
    this.rooms.set(room.code, room);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  /** Encontra a sala e o jogador associados a um token de sessão. */
  findByToken(token: string): { room: Room; player: Player } | null {
    for (const room of this.rooms.values()) {
      const player = room.playerByToken(token);
      if (player) return { room, player };
    }
    return null;
  }

  /** Agrupa várias mudanças no mesmo tick em uma única transmissão. */
  private scheduleBroadcast(room: Room) {
    if (this.pending.has(room)) return;
    this.pending.add(room);
    queueMicrotask(() => {
      this.pending.delete(room);
      this.broadcast(room);
    });
  }

  /** Cada jogador recebe SOMENTE a sua visão do estado (nada é enviado em broadcast coletivo). */
  broadcast(room: Room) {
    if (room.players.size === 0) {
      this.destroy(room);
      return;
    }
    for (const p of room.players.values()) {
      if (p.socketId) this.io.to(p.socketId).emit('room:state', room.viewFor(p.id));
    }
  }

  private notifyKicked(room: Room, player: Player, reason: string) {
    if (!player.socketId) return;
    const socket = this.io.sockets.sockets.get(player.socketId);
    socket?.emit('room:left', { reason });
    socket?.leave(room.code);
  }

  destroy(room: Room) {
    room.destroy();
    this.rooms.delete(room.code);
  }

  private collectGarbage() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.connectedCount === 0 && now - room.lastActivity > IDLE_ROOM_MS) this.destroy(room);
    }
  }
}
