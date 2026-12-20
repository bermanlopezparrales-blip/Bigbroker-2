import type express from "express";
import fs from "fs";
import path from "path";

export interface BackupResilienceDeps {
  instanceKey: string;
  getSettings: () => any;
  resolveActor: (req: express.Request, settings: any) => any;
  isPinAuthorized: (req: express.Request) => boolean;
  onRestored?: () => void;
}

const PROTECTED_DATA_FILES = [
  "cached_properties.json",
  "cached_clients.json",
  "cached_agency_settings.json",
  "captured_whatsapp_conversations.json",
  "cached_calendar_events.json",
  "cached_blog_posts.json",
  "cached_site_analytics.json",
  "gemini_mcp_connector_config.json",
  "crm_wall_messages.json",
  "deleted_whatsapp_conversations.json",
  "advisor_emails_config.json",
];

export function registerBackupResilienceRoutes(app: express.Express, deps: BackupResilienceDeps) {
  const workDir = process.cwd();
  const backupsDir = path.join(workDir, "backups");
  if (!fs.existsSync(backupsDir)) {
    fs.mkdirSync(backupsDir, { recursive: true });
  }

  const buildSnapshotObject = () => {
    const files: Record<string, any> = {};
    const includedFiles: string[] = [];
    for (const fileName of PROTECTED_DATA_FILES) {
      const fullPath = path.join(workDir, fileName);
      if (fs.existsSync(fullPath)) {
        try {
          const raw = fs.readFileSync(fullPath, "utf-8");
          files[fileName] = JSON.parse(raw);
          includedFiles.push(fileName);
        } catch (_) {}
      }
    }
    return {
      schemaVersion: 1,
      instanceKey: deps.instanceKey,
      agencyName: deps.getSettings()?.agencyName || deps.instanceKey,
      createdAt: new Date().toISOString(),
      storageMode: process.env.STORAGE_MODE || (process.env.R2_BUCKET_NAME ? "r2_with_local_fallback" : "local_independent"),
      firebaseEnabled: false,
      includedFiles,
      files,
    };
  };

  const writeLocalBackupSnapshot = (): { fileName: string; sizeKb: number; createdAt: string; filesCount: number } => {
    const snap = buildSnapshotObject();
    const safeStamp = snap.createdAt.replace(/[:.]/g, "-").slice(0, 19);
    const fileName = `backup_${deps.instanceKey}_${safeStamp}.json`;
    const fullPath = path.join(backupsDir, fileName);
    const serialized = JSON.stringify(snap);
    fs.writeFileSync(fullPath, serialized, "utf-8");

    // Retener solo los últimos 7 respaldos rotativos para cuidar el disco
    try {
      const existing = fs
        .readdirSync(backupsDir)
        .filter((f) => f.startsWith(`backup_${deps.instanceKey}_`) && f.endsWith(".json"))
        .sort()
        .reverse();
      for (const oldFile of existing.slice(7)) {
        fs.unlinkSync(path.join(backupsDir, oldFile));
      }
    } catch (_) {}

    return {
      fileName,
      sizeKb: Math.max(1, Math.round(Buffer.byteLength(serialized, "utf-8") / 1024)),
      createdAt: snap.createdAt,
      filesCount: snap.includedFiles.length,
    };
  };

  // Respaldo automático cada 12 horas en disco local (0% dependencia de Google Cloud ni Cloudflare)
  setTimeout(() => {
    try {
      const existing = fs
        .readdirSync(backupsDir)
        .filter((f) => f.startsWith(`backup_${deps.instanceKey}_`) && f.endsWith(".json"));
      if (existing.length === 0) {
        const res = writeLocalBackupSnapshot();
        console.log(`[BackupResilience] 🛡️ Respaldo inicial local creado: ${res.fileName} (${res.sizeKb} KB, ${res.filesCount} archivos).`);
      }
    } catch (_) {}
  }, 15_000);

  setInterval(() => {
    try {
      const res = writeLocalBackupSnapshot();
      console.log(`[BackupResilience] 🛡️ Respaldo automático 12h completado: ${res.fileName} (${res.sizeKb} KB).`);
    } catch (err: any) {
      console.warn("[BackupResilience] Aviso en respaldo automático:", err?.message);
    }
  }, 12 * 60 * 60 * 1000);

  const requireTitular = (req: express.Request, res: express.Response): boolean => {
    const actor = deps.resolveActor(req, deps.getSettings());
    if (!actor && !deps.isPinAuthorized(req)) {
      res.status(401).json({ success: false, error: "Sesión CRM requerida" });
      return false;
    }
    if (actor && actor.crmRole === "ASESOR") {
      res.status(403).json({ success: false, error: "Solo el Asesor Titular puede administrar respaldos y migración." });
      return false;
    }
    return true;
  };

  // Estado de blindaje y lista de respaldos locales
  app.get("/api/admin/backup/status", (req, res) => {
    if (!requireTitular(req, res)) return;
    try {
      const snapshots = fs
        .readdirSync(backupsDir)
        .filter((f) => f.startsWith(`backup_${deps.instanceKey}_`) && f.endsWith(".json"))
        .sort()
        .reverse()
        .map((f) => {
          const st = fs.statSync(path.join(backupsDir, f));
          return {
            fileName: f,
            sizeKb: Math.max(1, Math.round(st.size / 1024)),
            createdAt: st.mtime.toISOString(),
          };
        });

      const activeFiles = PROTECTED_DATA_FILES.filter((f) => fs.existsSync(path.join(workDir, f)));
      res.json({
        success: true,
        instanceKey: deps.instanceKey,
        firebaseDependency: false,
        storageMode: process.env.STORAGE_MODE === "local" || !process.env.R2_BUCKET_NAME ? "local_independent" : "r2_with_local_fallback",
        autoBackupIntervalHours: 12,
        protectedFilesCount: activeFiles.length,
        protectedFiles: activeFiles,
        snapshots,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error consultando respaldos" });
    }
  });

  // Crear respaldo inmediato en disco
  app.post("/api/admin/backup/create", (req, res) => {
    if (!requireTitular(req, res)) return;
    try {
      const created = writeLocalBackupSnapshot();
      res.json({ success: true, backup: created });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error creando respaldo" });
    }
  });

  // Descargar respaldo completo .json directo a la computadora del usuario (listo para migrar a Oracle Cloud)
  app.get("/api/admin/backup/download", (req, res) => {
    if (!requireTitular(req, res)) return;
    try {
      const snap = buildSnapshotObject();
      const dateStr = new Date().toISOString().slice(0, 10);
      const downloadName = `backup_${deps.instanceKey}_${dateStr}.json`;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${downloadName}"`);
      res.send(JSON.stringify(snap, null, 2));
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error descargando respaldo" });
    }
  });

  // Restaurar respaldo completo .json en 1 clic (ideal al migrar a Oracle Cloud Always Free u otro VPS)
  app.post("/api/admin/backup/restore", (req, res) => {
    if (!requireTitular(req, res)) return;
    try {
      const snapshot = req.body?.snapshot || req.body;
      if (!snapshot || typeof snapshot !== "object" || !snapshot.files || typeof snapshot.files !== "object") {
        return res.status(400).json({ success: false, error: "Archivo de respaldo inválido (se esperaba objeto snapshot.files)." });
      }

      // Guardar copia de seguridad previa antes de restaurar
      writeLocalBackupSnapshot();

      const restoredFiles: string[] = [];
      for (const fileName of PROTECTED_DATA_FILES) {
        if (snapshot.files[fileName] !== undefined) {
          const targetPath = path.join(workDir, fileName);
          const tmpPath = `${targetPath}.tmp`;
          fs.writeFileSync(tmpPath, JSON.stringify(snapshot.files[fileName], null, 2), "utf-8");
          fs.renameSync(tmpPath, targetPath);
          restoredFiles.push(fileName);
        }
      }

      if (deps.onRestored) deps.onRestored();

      res.json({
        success: true,
        restoredFilesCount: restoredFiles.length,
        restoredFiles,
        message: "Respaldo restaurado en disco correctamente. Reinicia el proceso PM2 (o recarga en unos segundos) para cargar 100% en memoria.",
      });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || "Error restaurando respaldo" });
    }
  });
}
