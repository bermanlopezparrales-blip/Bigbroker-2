import React, { useState, useEffect, useRef } from 'react';
import {
  ShieldCheck,
  Download,
  Upload,
  RefreshCw,
  HardDrive,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Server,
} from 'lucide-react';

interface BackupStatus {
  instanceKey: string;
  firebaseDependency: boolean;
  storageMode: string;
  autoBackupIntervalHours: number;
  protectedFilesCount: number;
  protectedFiles: string[];
  snapshots: Array<{ fileName: string; sizeKb: number; createdAt: string }>;
}

export const BackupResilienceCard: React.FC = () => {
  const [status, setStatus] = useState<BackupStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/backup/status', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) setStatus(data);
    } catch (_) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const handleCreateNow = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/backup/create', { method: 'POST' });
      const data = await res.json();
      if (data?.success) {
        setMsg({ type: 'ok', text: `Respaldo local creado: ${data.backup.fileName} (${data.backup.sizeKb} KB)` });
        await loadStatus();
      } else {
        setMsg({ type: 'err', text: data?.error || 'No se pudo crear respaldo.' });
      }
    } catch (e: any) {
      setMsg({ type: 'err', text: e?.message || 'Error de conexión.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = () => {
    window.location.href = '/api/admin/backup/download';
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm(`¿Restaurar los datos de esta instancia desde "${file.name}"? Se guardará una copia de seguridad previa automáticamente.`)) {
      e.target.value = '';
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await fetch('/api/admin/backup/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot: parsed }),
      });
      const data = await res.json();
      if (data?.success) {
        setMsg({ type: 'ok', text: `Restaurados ${data.restoredFilesCount} archivos correctamente. Recarga o reinicia el servicio para aplicar.` });
        await loadStatus();
      } else {
        setMsg({ type: 'err', text: data?.error || 'Archivo inválido.' });
      }
    } catch (err: any) {
      setMsg({ type: 'err', text: err?.message || 'Error leyendo archivo JSON.' });
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  if (loading || !status) return null;

  return (
    <div className="bg-[#0B101B] border border-emerald-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            Blindaje de Datos & Independencia 100% (0% Firebase)
          </div>
          <h3 className="text-base font-bold text-white mt-0.5">
            Respaldos Automáticos y Migración en 1 Clic (Oracle Cloud / Cualquier VPS)
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Todos tus clientes, propiedades, chats de WhatsApp, blog, analítica y citas se respaldan automáticamente cada {status.autoBackupIntervalHours} horas en disco local y puedes descargarlos o restaurarlos en otro servidor en segundos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={handleCreateNow}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-200 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            Respaldar Ahora
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar Backup (.json)
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Restaurar
          </button>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleRestoreFile} className="hidden" />
        </div>
      </div>

      {msg && (
        <div
          className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
            msg.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}
        >
          {msg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-400" /> Dependencia Firebase
          </div>
          <div className="text-sm font-bold text-emerald-400 mt-1">0% — Desactivado</div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <Server className="w-3 h-3 text-sky-400" /> Almacenamiento
          </div>
          <div className="text-sm font-bold text-white mt-1">
            {status.storageMode === 'local_independent' ? '100% Local Independiente' : 'Híbrido Portable (Local + R2)'}
          </div>
        </div>
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3">
          <div className="text-[10px] uppercase text-slate-400 flex items-center gap-1">
            <HardDrive className="w-3 h-3 text-[#D4AF37]" /> Archivos Protegidos
          </div>
          <div className="text-sm font-bold text-white mt-1">
            {status.protectedFilesCount} bases JSON ({status.snapshots.length} copias)
          </div>
        </div>
      </div>

      {status.snapshots.length > 0 && (
        <div className="bg-[#111827] border border-white/10 rounded-xl p-3 space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Últimos Respaldos Automáticos en Disco
          </div>
          <div className="divide-y divide-white/5 text-xs">
            {status.snapshots.slice(0, 4).map((s) => (
              <div key={s.fileName} className="py-1.5 flex items-center justify-between gap-2">
                <code className="text-slate-200 truncate">{s.fileName}</code>
                <span className="text-slate-400 shrink-0">{s.sizeKb} KB</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
