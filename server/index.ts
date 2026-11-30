import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { RoomManager } from './rooms/RoomManager.js';
import { registerSocketHandlers } from './socket.js';

export function createGameServer() {
  const app = express();
  const http = createServer(app);
  const io = new Server(http, {
    cors: { origin: process.env.CORS_ORIGIN?.split(',') ?? true },
    // Detecta quedas rapidamente e permite reconexão transparente.
    pingInterval: 10_000,
    pingTimeout: 8_000,
    maxHttpBufferSize: 16_000,
  });
  const manager = new RoomManager(io);
  registerSocketHandlers(io, manager);

  app.disable('x-powered-by');
  app.get('/health', (_req, res) => res.json({ ok: true, rooms: manager.rooms.size }));

  // Em produção o mesmo servidor entrega o front-end compilado.
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
  if (existsSync(dist)) {
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  return { app, http, io, manager };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT ?? 3001);
  const { http } = createGameServer();
  http.listen(port, () => console.log(`INFILTRA ouvindo em http://localhost:${port}`));
}
