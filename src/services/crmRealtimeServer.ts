import type { Express, Request, Response } from "express";

export type RealtimeTopic = "properties" | "clients" | "settings" | "wall";

interface SseClient {
  id: string;
  res: Response;
}

const sseClients = new Map<string, SseClient>();
let versionCounters: Record<RealtimeTopic, number> = {
  properties: 1,
  clients: 1,
  settings: 1,
  wall: 1,
};

/**
 * Emite una notificación instantánea (SSE) a todos los dispositivos conectados
 * (PC, PWA de escritorio y PWA de teléfono) para que refresquen de inmediato.
 */
export function broadcastRealtimeEvent(topic: RealtimeTopic, meta?: Record<string, any>) {
  versionCounters[topic] = (versionCounters[topic] || 0) + 1;
  const payload = JSON.stringify({
    topic,
    version: versionCounters[topic],
    ts: Date.now(),
    ...(meta || {}),
  });
  const frame = `event: ${topic}\ndata: ${payload}\n\n`;

  for (const [id, client] of sseClients.entries()) {
    try {
      client.res.write(frame);
    } catch {
      sseClients.delete(id);
    }
  }
}

export function registerRealtimeSyncRoutes(app: Express) {
  // 1. Middleware global anti-caché para TODAS las rutas /api (crítico para PWAs en iOS/Android/Desktop)
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    next();
  });

  // 2. Endpoint Server-Sent Events (SSE) para sincronización instantánea entre dispositivos
  app.get("/api/realtime/events", (req: Request, res: Response) => {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Connection", "keep-alive");
    // Evitar que Nginx haga buffering de los eventos SSE
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const id = `sse-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    sseClients.set(id, { id, res });

    // Saludo inicial con versiones actuales para reconciliación inmediata
    try {
      res.write(
        `event: connected\ndata: ${JSON.stringify({
          id,
          versions: versionCounters,
          ts: Date.now(),
        })}\n\n`
      );
    } catch {
      sseClients.delete(id);
      return;
    }

    // Heartbeat cada 25s para mantener viva la conexión en redes móviles / Nginx
    const heartbeat = setInterval(() => {
      try {
        res.write(`: ping ${Date.now()}\n\n`);
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(id);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      sseClients.delete(id);
    });
  });

  // 3. Endpoint ligero de versiones (fallback rápido si algún proxy bloquea SSE)
  app.get("/api/realtime/versions", (_req: Request, res: Response) => {
    res.json({ success: true, versions: versionCounters, connectedClients: sseClients.size, ts: Date.now() });
  });
}
