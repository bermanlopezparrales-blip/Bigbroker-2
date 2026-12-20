import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Link2,
  Copy,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  MessageCircle,
  Mail,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Terminal,
  Wrench,
  Clock,
} from 'lucide-react';

interface ConnectorConfigState {
  mcpUrl: string;
  oauthMetadataUrl: string;
  enabled: boolean;
  connectorToken: string;
  allowDirectWhatsAppSend: boolean;
  allowDirectEmailSend: boolean;
  connectedOAuthSessions: number;
  whatsappConnected: boolean;
  whatsappPhone: string;
  emailConfigured: boolean;
  toolsCount: number;
  tools: Array<{ name: string; description: string }>;
  auditLog: Array<{
    id: string;
    ts: string;
    source: string;
    tool: string;
    summary: string;
    success: boolean;
  }>;
}

export const GeminiConnectorSettingsCard: React.FC = () => {
  const [cfg, setCfg] = useState<ConnectorConfigState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Consola de Control Total Agéntico (Function Calling real en servidor)
  const [commandInput, setCommandInput] = useState('');
  const [executing, setExecuting] = useState(false);
  const [execResult, setExecResult] = useState<{
    reply: string;
    actionsExecuted: Array<{ tool: string; args: any; result: any }>;
  } | null>(null);
  const [execError, setExecError] = useState<string | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/gemini-connector/config', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) setCfg(data);
    } catch (_) {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const updateConfig = async (patch: Record<string, any>) => {
    setSaving(true);
    try {
      const res = await fetch('/api/gemini-connector/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (data?.success) {
        await loadConfig();
      }
    } catch (_) {} finally {
      setSaving(false);
    }
  };

  const handleRunCommand = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!commandInput.trim() || executing) return;
    setExecuting(true);
    setExecError(null);
    try {
      const res = await fetch('/api/gemini-connector/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: commandInput.trim() }),
      });
      const data = await res.json();
      if (data?.success) {
        setExecResult({
          reply: data.reply,
          actionsExecuted: data.actionsExecuted || [],
        });
        setCommandInput('');
        loadConfig();
      } else {
        setExecError(data?.error || 'No se pudo ejecutar la orden.');
      }
    } catch (err: any) {
      setExecError(err?.message || 'Error de red.');
    } finally {
      setExecuting(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 rounded-2xl bg-[#0B101B] border border-white/10 text-center text-xs text-slate-400">
        Cargando Conector Permanente Google Gemini (MCP)...
      </div>
    );
  }

  if (!cfg) {
    return (
      <div className="p-6 rounded-2xl bg-[#0B101B] border border-rose-500/30 text-xs text-rose-300">
        Solo el Asesor Titular autenticado puede visualizar y administrar las credenciales del Conector Google Gemini.
      </div>
    );
  }

  const cliConfigJson = JSON.stringify(
    {
      mcpServers: {
        crm_inmobiliario: {
          httpUrl: cfg.mcpUrl,
          headers: {
            Authorization: `Bearer ${cfg.connectorToken}`,
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="space-y-5">
      {/* Encabezado y Estado de Conexión */}
      <div className="bg-[#0B101B] border border-[#D4AF37]/30 rounded-2xl p-5 space-y-4 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
              <Sparkles className="w-3.5 h-3.5" />
              Conector Permanente MCP (StreamableHTTP + OAuth 2.0)
            </div>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Google Gemini — Asistente Personal con Control Total del CRM
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Enlaza tu aplicación de Google Gemini (web y móvil) para gestionar contactos, propiedades, embudos, citas, correos y mensajes de WhatsApp al instante.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => updateConfig({ enabled: !cfg.enabled })}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                cfg.enabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
              }`}
            >
              {cfg.enabled ? '● Conector Activo' : '○ Conector Pausado'}
            </button>
            <button
              type="button"
              onClick={loadConfig}
              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
              title="Actualizar estado"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Estado de canales enlazados */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-[#111827] border border-white/10 rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircle className={`w-4 h-4 ${cfg.whatsappConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
              <div>
                <div className="text-xs font-bold text-white">WhatsApp Directo</div>
                <div className="text-[10px] text-slate-400">
                  {cfg.whatsappConnected ? `Conectado (${cfg.whatsappPhone || 'Baileys'})` : 'Escanea QR para enviar'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => updateConfig({ allowDirectWhatsAppSend: !cfg.allowDirectWhatsAppSend })}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                cfg.allowDirectWhatsAppSend ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-700 text-slate-400'
              }`}
            >
              {cfg.allowDirectWhatsAppSend ? 'Envío ON' : 'OFF'}
            </button>
          </div>

          <div className="bg-[#111827] border border-white/10 rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Mail className={`w-4 h-4 ${cfg.emailConfigured ? 'text-sky-400' : 'text-amber-400'}`} />
              <div>
                <div className="text-xs font-bold text-white">Correos Directos</div>
                <div className="text-[10px] text-slate-400">
                  {cfg.emailConfigured ? 'Cuenta Gmail SMTP lista' : 'Configura Gmail en módulo Correo'}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => updateConfig({ allowDirectEmailSend: !cfg.allowDirectEmailSend })}
              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                cfg.allowDirectEmailSend ? 'bg-sky-500/20 text-sky-300' : 'bg-slate-700 text-slate-400'
              }`}
            >
              {cfg.allowDirectEmailSend ? 'Envío ON' : 'OFF'}
            </button>
          </div>

          <div className="bg-[#111827] border border-white/10 rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-[#D4AF37]" />
              <div>
                <div className="text-xs font-bold text-white">{cfg.toolsCount} Herramientas CRM</div>
                <div className="text-[10px] text-slate-400">
                  {cfg.connectedOAuthSessions} sesión(es) OAuth vinculadas
                </div>
              </div>
            </div>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
        </div>

        {/* Credenciales aisladas de esta instancia */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
          <div className="bg-[#111827] border border-white/10 rounded-xl p-3.5 space-y-2">
            <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-[#D4AF37]" />
              URL del Conector MCP (pegar en Google Gemini)
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-emerald-300 truncate">
                {cfg.mcpUrl}
              </code>
              <button
                type="button"
                onClick={() => copyText('url', cfg.mcpUrl)}
                className="px-3 py-2 rounded-lg bg-[#D4AF37] text-black text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
              >
                {copiedKey === 'url' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedKey === 'url' ? 'Copiada' : 'Copiar'}
              </button>
            </div>
          </div>

          <div className="bg-[#111827] border border-white/10 rounded-xl p-3.5 space-y-2">
            <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Token Secreto Exclusivo de esta Instancia
            </label>
            <div className="flex items-center gap-1.5">
              <code className="flex-1 bg-black/50 border border-white/10 rounded-lg px-3 py-2 text-xs text-amber-300 truncate">
                {showToken ? cfg.connectorToken : '••••••••••••••••••••••••••••••••'}
              </code>
              <button
                type="button"
                onClick={() => setShowToken(!showToken)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 cursor-pointer"
                title={showToken ? 'Ocultar' : 'Mostrar'}
              >
                {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => copyText('token', cfg.connectorToken)}
                className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                {copiedKey === 'token' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  if (window.confirm('¿Rotar el token secreto? Tendrás que volver a autorizar Google Gemini con el nuevo token.')) {
                    updateConfig({ rotateToken: true });
                  }
                }}
                className="px-2.5 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-[11px] font-bold cursor-pointer"
                title="Rotar credencial"
              >
                Rotar
              </button>
            </div>
          </div>
        </div>

        {/* Guía rápida de conexión */}
        <div className="bg-[#0F172A]/80 border border-white/10 rounded-xl p-4 space-y-2.5 text-xs text-slate-300">
          <div className="font-bold text-white flex items-center justify-between">
            <span>Cómo conectarlo en tu app de Google Gemini (1 sola vez):</span>
            <button
              type="button"
              onClick={() => copyText('json', cliConfigJson)}
              className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
            >
              {copiedKey === 'json' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedKey === 'json' ? 'JSON copiado' : 'Copiar JSON (Gemini CLI / Antigravity)'}
            </button>
          </div>
          <ol className="list-decimal pl-5 space-y-1 text-[11px] text-slate-300">
            <li>Abre <strong>gemini.google.com</strong> (los conectores agregados ahí se sincronizan automáticamente con tu <strong>app móvil de Google Gemini</strong>).</li>
            <li>Ve a <strong>Configuración → Aplicaciones conectadas / Conectores MCP personalizados → Agregar servidor MCP</strong>.</li>
            <li>Pega la <strong>URL del Conector MCP</strong> de arriba (<code className="text-emerald-300">{cfg.mcpUrl}</code>).</li>
            <li>Cuando Gemini abra la pantalla de autorización OAuth (o pida el Bearer Token), pega tu <strong>Token Secreto</strong> de esta instancia. ¡Listo, queda conectado permanentemente!</li>
          </ol>
        </div>
      </div>

      {/* Consola de Control Total Directo dentro del CRM */}
      <div className="bg-[#0B101B] border border-emerald-500/30 rounded-2xl p-5 space-y-4 shadow-xl">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400">
            <Terminal className="w-3.5 h-3.5" />
            Modo Control Total en Vivo (Mismo Motor Gemini Function Calling)
          </div>
          <h4 className="text-base font-bold text-white mt-0.5">
            Pídele a Gemini que ejecute acciones reales ahora mismo
          </h4>
          <p className="text-xs text-slate-400">
            Ejemplos: <em>"Dame un resumen de la agencia"</em> · <em>"Busca propiedades en Escazú menores a $400,000"</em> · <em>"Mueve a Juan Pérez a Negociación"</em> · <em>"Envía un WhatsApp a 70255586 confirmando la visita de mañana a las 10am"</em>
          </p>
        </div>

        <form onSubmit={handleRunCommand} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={commandInput}
            onChange={(e) => setCommandInput(e.target.value)}
            placeholder="Escribe una orden para tu Asistente Gemini (contactos, propiedades, embudos, WhatsApp o correo)..."
            className="flex-1 bg-[#111827] border border-white/15 rounded-xl px-4 py-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="submit"
            disabled={executing || !commandInput.trim()}
            className="px-5 py-3 rounded-xl bg-[#D4AF37] hover:bg-[#e5c158] disabled:opacity-50 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            {executing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {executing ? 'Ejecutando...' : 'Ejecutar con Gemini'}
          </button>
        </form>

        {execError && (
          <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{execError}</span>
          </div>
        )}

        {execResult && (
          <div className="bg-[#111827] border border-emerald-500/30 rounded-xl p-4 space-y-3">
            <div className="text-xs text-white whitespace-pre-line leading-relaxed">{execResult.reply}</div>
            {execResult.actionsExecuted.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                  Herramientas ejecutadas ({execResult.actionsExecuted.length}):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {execResult.actionsExecuted.map((a, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-mono text-emerald-200"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {a.tool}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bitácora de Auditoría */}
      {cfg.auditLog.length > 0 && (
        <div className="bg-[#0B101B] border border-white/10 rounded-2xl p-4 space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#D4AF37]" />
            Últimas Acciones Ejecutadas por Google Gemini
          </h4>
          <div className="divide-y divide-white/5 max-h-56 overflow-y-auto">
            {cfg.auditLog.slice(0, 15).map((item) => (
              <div key={item.id} className="py-2 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-[#D4AF37] mr-2">
                    {item.tool}
                  </span>
                  <span className="text-slate-200">{item.summary}</span>
                </div>
                <span className="text-[10px] text-slate-500 shrink-0">
                  {new Date(item.ts).toLocaleString('es-CR', { dateStyle: 'short', timeStyle: 'short' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
