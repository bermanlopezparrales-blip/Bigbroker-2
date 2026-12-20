import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  KeyRound,
  UserPlus,
  Eye,
  EyeOff,
  Crown,
  Lock,
  Trash2,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Power,
  Building2,
  Users,
  Sparkles,
  Phone,
  Mail,
} from 'lucide-react';
import type { CrmAdvisorAccount, AgencyAgent } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { BackupResilienceCard } from './BackupResilienceCard';

interface AccountStats {
  id: string;
  properties: number;
  clients: number;
}

function generateStrongPassword(baseName?: string): string {
  const clean = String(baseName || 'Broker')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z]/g, '')
    .slice(0, 6);
  const prefix = clean.length >= 3 ? clean[0].toUpperCase() + clean.slice(1).toLowerCase() : 'Broker';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}${rand}*`;
}

export const AdvisorAccessSecurityManager: React.FC = () => {
  const { refreshSettings } = useAgencySettings();

  const [loading, setLoading] = useState(true);
  const [accounts, setAccounts] = useState<CrmAdvisorAccount[]>([]);
  const [stats, setStats] = useState<Record<string, AccountStats>>({});
  const [agents, setAgents] = useState<AgencyAgent[]>([]);
  const [emergencyPin, setEmergencyPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [showPin, setShowPin] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Formulario nuevo asesor / otorgar acceso CRM
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [selectedExistingAgentId, setSelectedExistingAgentId] = useState('');
  const [showInPublicWeb, setShowInPublicWeb] = useState(true);

  // Edición de contraseña inline por cuenta
  const [editingPasswordId, setEditingPasswordId] = useState<string | null>(null);
  const [inlinePasswordValue, setInlinePasswordValue] = useState('');
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});

  const flash = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback((prev) => (prev?.text === text ? null : prev)), 6000);
  };

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/admin/security-config');
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'Solo el Asesor Titular puede administrar usuarios y seguridad.');
        return;
      }
      setAccounts(Array.isArray(data.advisorAccounts) ? data.advisorAccounts : []);
      const statsMap: Record<string, AccountStats> = {};
      (data.stats || []).forEach((s: AccountStats) => {
        statsMap[s.id] = s;
      });
      setStats(statsMap);
      setAgents(Array.isArray(data.agents) ? data.agents : []);
      setEmergencyPin(String(data.emergencyPin || '0000'));
    } catch (err: any) {
      flash('error', err?.message || 'Error consultando configuración de seguridad.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConfig();
  }, []);

  const handleLinkAgentSelect = (agentId: string) => {
    setSelectedExistingAgentId(agentId);
    const ag = agents.find((a) => a.id === agentId);
    if (ag) {
      setNewName(ag.name || '');
      setNewEmail(ag.email || '');
      setNewPhone(ag.phoneWhatsapp || ag.phone || '');
      setShowInPublicWeb(ag.showInPublicWeb !== false);
    }
  };

  const handleCreateOrGrantAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) {
      flash('error', 'Ingrese el nombre completo y el correo electrónico del asesor.');
      return;
    }
    if (newPassword.trim().length < 6) {
      flash('error', 'Defina una contraseña personalizada de al menos 6 caracteres.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/admin/upsert-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          email: newEmail.trim().toLowerCase(),
          phoneWhatsapp: newPhone.replace(/\D/g, ''),
          password: newPassword.trim(),
          agentId: selectedExistingAgentId || undefined,
          showInPublicWeb,
          active: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'No se pudo guardar el usuario asesor.');
        return;
      }
      flash('success', `Acceso CRM concedido a ${newName.trim()} (${newEmail.trim().toLowerCase()}).`);
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      setSelectedExistingAgentId('');
      await loadConfig();
      refreshSettings().catch(() => {});
    } catch (err: any) {
      flash('error', err?.message || 'Error de conexión al crear asesor.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async (acc: CrmAdvisorAccount) => {
    const clean = inlinePasswordValue.trim();
    if (clean.length < 6) {
      flash('error', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/admin/upsert-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: acc.id,
          name: acc.name,
          email: acc.email,
          phoneWhatsapp: acc.phoneWhatsapp || '',
          agentId: acc.agentId,
          password: clean,
          active: acc.active !== false,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'No se pudo actualizar la contraseña.');
        return;
      }
      setEditingPasswordId(null);
      setInlinePasswordValue('');
      flash('success', `Contraseña personalizada actualizada para ${acc.name}.`);
      await loadConfig();
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (acc: CrmAdvisorAccount) => {
    setSaving(true);
    try {
      const res = await fetch('/api/auth/admin/upsert-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: acc.id,
          name: acc.name,
          email: acc.email,
          phoneWhatsapp: acc.phoneWhatsapp || '',
          agentId: acc.agentId,
          active: acc.active === false,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'No se pudo cambiar el estado de la cuenta.');
        return;
      }
      flash('success', `${acc.name} ${acc.active === false ? 'reactivado' : 'suspendido'} correctamente.`);
      await loadConfig();
      refreshSettings().catch(() => {});
    } finally {
      setSaving(false);
    }
  };

  const handleToggleTitular = async (acc: CrmAdvisorAccount) => {
    const makeTitular = acc.crmRole !== 'TITULAR';
    const confirmText = makeTitular
      ? `¿Otorgar privilegios completos de ASESOR TITULAR a ${acc.name} (${acc.email})?\n\nPodrá ver TODOS los propietarios, clientes, reasignar propiedades, editar marca/SEO y delegar accesos (ideal si usted se ausenta).`
      : `¿Retirar el rol de ASESOR TITULAR a ${acc.name} (${acc.email}) y regresarlo a rol ASESOR estándar?`;
    if (!window.confirm(confirmText)) return;

    setSaving(true);
    try {
      const res = await fetch('/api/auth/admin/set-titular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: acc.id, titular: makeTitular }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'No se pudo modificar el rol Titular.');
        return;
      }
      flash(
        'success',
        makeTitular
          ? `👑 ${acc.name} ahora cuenta con privilegios de Asesor Titular.`
          : `${acc.name} ahora opera con rol estándar de Asesor.`
      );
      await loadConfig();
      refreshSettings().catch(() => {});
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async (acc: CrmAdvisorAccount) => {
    if (!window.confirm(`¿Eliminar permanentemente el acceso CRM de ${acc.name} (${acc.email})?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/auth/admin/advisor/${encodeURIComponent(acc.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'No se pudo eliminar la cuenta.');
        return;
      }
      flash('success', `Acceso CRM revocado para ${acc.email}.`);
      await loadConfig();
      refreshSettings().catch(() => {});
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateEmergencyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPin.trim();
    if (clean.length < 4 || clean.length > 8) {
      flash('error', 'El PIN de emergencia debe tener entre 4 y 8 caracteres numéricos.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/auth/update-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: clean }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        flash('error', data?.error || 'No se pudo actualizar el PIN de emergencia.');
        return;
      }
      setEmergencyPin(clean);
      setNewPin('');
      flash('success', '🔐 Código PIN de emergencia actualizado (exclusivo Asesor Titular).');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Banner Exclusivo Asesor Titular */}
      <div
        className="rounded-2xl p-5 border shadow-sm"
        style={{
          background: 'linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(15,23,42,0.06) 100%)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                  Usuarios, Accesos &amp; Código de Emergencia
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  <Crown className="w-3.5 h-3.5" /> Exclusivo Asesor Titular
                </span>
              </div>
              <p className="text-xs mt-1 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                Cree usuarios, otorgue privilegios CRM a correos Gmail con contraseñas personalizadas por asesor, delegue temporalmente el rol de <strong>Asesor Titular</strong> en caso de ausencia y administre el código PIN de emergencia. Los asesores estándar no tienen visibilidad sobre propietarios ajenos, clientes ajenos ni este módulo.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadConfig}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer hover:opacity-85 transition"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>

        {feedback && (
          <div
            className={`mt-4 px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Columna Izquierda (2/3): Directorio de Cuentas y Delegación Titular */}
        <div className="xl:col-span-2 space-y-5">
          {/* Formulario Crear / Otorgar Acceso a Asesor */}
          <form
            onSubmit={handleCreateOrGrantAdvisor}
            className="rounded-2xl p-5 border shadow-sm space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                  Crear Usuario / Otorgar Acceso CRM a Asesor
                </h3>
              </div>
              {agents.length > 0 && (
                <select
                  value={selectedExistingAgentId}
                  onChange={(e) => handleLinkAgentSelect(e.target.value)}
                  className="text-xs rounded-lg px-2.5 py-1.5 border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <option value="">-- Vincular perfil existente (opcional) --</option>
                  {agents.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name} {ag.email ? `(${ag.email})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Nombre del Asesor *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej: María Fernanda Solís"
                  className="w-full px-3 py-2 rounded-xl text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Correo Gmail / Acceso CRM *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="asesor@gmail.com"
                  className="w-full px-3 py-2 rounded-xl text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  WhatsApp Directo (con código país)
                </label>
                <input
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="50688887777"
                  className="w-full px-3 py-2 rounded-xl text-sm border"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Contraseña Personalizada *
                </label>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="w-full px-3 py-2 pr-9 rounded-xl text-sm border"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 opacity-70 hover:opacity-100 cursor-pointer"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPassword(generateStrongPassword(newName));
                      setShowNewPassword(true);
                    }}
                    title="Generar contraseña sugerida"
                    className="px-2.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1 cursor-pointer hover:opacity-85"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Generar
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={showInPublicWeb}
                  onChange={(e) => setShowInPublicWeb(e.target.checked)}
                  className="rounded"
                />
                Mostrar asesor en la sección pública del equipo web
              </label>

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer disabled:opacity-50 transition flex items-center gap-1.5"
              >
                <UserPlus className="w-4 h-4" />
                {saving ? 'Guardando...' : 'Autorizar y Guardar Asesor'}
              </button>
            </div>
          </form>

          {/* Lista de Cuentas Activas */}
          <div
            className="rounded-2xl p-5 border shadow-sm space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Nómina de Usuarios CRM y Delegación Titular ({accounts.length})
              </h3>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                Cargando cuentas de seguridad...
              </div>
            ) : accounts.length === 0 ? (
              <div className="py-8 text-center text-xs" style={{ color: 'var(--text-secondary)' }}>
                No hay cuentas registradas.
              </div>
            ) : (
              <div className="space-y-3">
                {accounts.map((acc) => {
                  const st = stats[acc.id] || { properties: 0, clients: 0 };
                  const isTit = acc.crmRole === 'TITULAR';
                  const isActive = acc.active !== false;
                  const pwdVisible = Boolean(visiblePasswords[acc.id]);
                  const isEditingPwd = editingPasswordId === acc.id;

                  return (
                    <div
                      key={acc.id}
                      className="rounded-xl p-4 border transition"
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        borderColor: isTit ? 'rgba(245,158,11,0.45)' : 'var(--border-subtle)',
                        opacity: isActive ? 1 : 0.65,
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                              {acc.name}
                            </span>
                            {isTit ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                <Crown className="w-3 h-3" /> ASESOR TITULAR
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                                ASESOR
                              </span>
                            )}
                            {!isActive && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-600 border border-rose-500/30">
                                SUSPENDIDO
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3.5 h-3.5 opacity-70" /> {acc.email}
                            </span>
                            {acc.phoneWhatsapp && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3.5 h-3.5 opacity-70" /> +{acc.phoneWhatsapp}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1">
                              <Building2 className="w-3.5 h-3.5 opacity-70" /> {st.properties} prop.
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 opacity-70" /> {st.clients} clientes
                            </span>
                          </div>

                          {/* Contraseña personalizada */}
                          <div className="pt-1.5 flex flex-wrap items-center gap-2">
                            {isEditingPwd ? (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <input
                                  type="text"
                                  value={inlinePasswordValue}
                                  onChange={(e) => setInlinePasswordValue(e.target.value)}
                                  placeholder="Nueva contraseña (mín. 6)"
                                  className="px-2.5 py-1 rounded-lg text-xs border"
                                  style={{
                                    backgroundColor: 'var(--bg-surface)',
                                    borderColor: 'var(--border-subtle)',
                                    color: 'var(--text-primary)',
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleUpdatePassword(acc)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 text-white cursor-pointer hover:bg-emerald-700"
                                >
                                  Guardar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPasswordId(null);
                                    setInlinePasswordValue('');
                                  }}
                                  className="px-2 py-1 rounded-lg text-xs border cursor-pointer"
                                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                                >
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <>
                                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-black/5 dark:bg-white/5" style={{ color: 'var(--text-secondary)' }}>
                                  Clave: {acc.password ? (pwdVisible ? acc.password : '••••••••') : '(Usa clave Titular)'}
                                </span>
                                {acc.password && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVisiblePasswords((prev) => ({ ...prev, [acc.id]: !prev[acc.id] }))
                                    }
                                    className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                                    title="Mostrar / Ocultar contraseña"
                                  >
                                    {pwdVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPasswordId(acc.id);
                                    setInlinePasswordValue(acc.password || '');
                                  }}
                                  className="text-[11px] font-semibold text-emerald-600 hover:underline cursor-pointer"
                                >
                                  Cambiar contraseña
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Acciones de Delegación Titular, Suspensión y Eliminación */}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleToggleTitular(acc)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                              isTit
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
                                : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                            }`}
                            title="Solo el Asesor Titular de turno puede otorgar o retirar privilegios de Titular"
                          >
                            <Crown className="w-3.5 h-3.5" />
                            {isTit ? 'Retirar Rol Titular' : 'Otorgar Rol Titular'}
                          </button>

                          {!acc.isOwnerAccount && (
                            <>
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => handleToggleActive(acc)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer hover:opacity-80"
                                style={{
                                  backgroundColor: 'var(--bg-surface)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-primary)',
                                }}
                                title={isActive ? 'Suspender acceso CRM' : 'Reactivar acceso CRM'}
                              >
                                <Power className="w-3.5 h-3.5" />
                                {isActive ? 'Suspender' : 'Activar'}
                              </button>

                              {!isTit && (
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => handleDeleteAccount(acc)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-rose-500/30 text-rose-600 bg-rose-500/10 hover:bg-rose-500/20 cursor-pointer"
                                  title="Eliminar cuenta CRM"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Columna Derecha (1/3): Código PIN de Emergencia + Reglas Activas */}
        <div className="space-y-5">
          <form
            onSubmit={handleUpdateEmergencyPin}
            className="rounded-2xl p-5 border shadow-sm space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Código PIN de Emergencia
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  Exclusivo para el Asesor Titular
                </p>
              </div>
            </div>

            <div
              className="rounded-xl p-3 border flex items-center justify-between"
              style={{
                backgroundColor: 'var(--bg-main)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div>
                <div className="text-[10px] uppercase font-bold tracking-wider" style={{ color: 'var(--text-secondary)' }}>
                  PIN Activo
                </div>
                <div className="text-lg font-mono font-bold tracking-widest mt-0.5" style={{ color: 'var(--text-primary)' }}>
                  {showPin ? emergencyPin : '••••'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPin((v) => !v)}
                className="p-2 rounded-lg border cursor-pointer hover:opacity-80"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-secondary)' }}>
                Nuevo Código PIN (4 a 8 dígitos)
              </label>
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="Ej: 4829"
                className="w-full px-3 py-2 rounded-xl text-sm border font-mono tracking-widest"
                style={{
                  backgroundColor: 'var(--bg-main)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>

            <button
              type="submit"
              disabled={saving || newPin.trim().length < 4}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer disabled:opacity-50 transition flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              Actualizar PIN de Emergencia
            </button>
          </form>

          {/* Resumen de Reglas de Aislamiento */}
          <div
            className="rounded-2xl p-5 border shadow-sm space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <h4 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
              Reglas de Seguridad Activas
            </h4>
            <ul className="space-y-2 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              <li>
                <strong>Propietarios Ocultos:</strong> Los asesores no ven datos de propietarios ni contactos de propiedades que no les pertenecen; deben coordinar con el Asesor Titular.
              </li>
              <li>
                <strong>Clientes Privados + Alerta de Duplicados:</strong> Cada asesor ve únicamente sus propios clientes. Si intenta ingresar un cliente ya registrado por otro asesor, el sistema lo bloquea e indica a quién está asignado.
              </li>
              <li>
                <strong>Compartir con Contacto Propio:</strong> Cuando un asesor comparte cualquier propiedad oficial, el WhatsApp, enlace web y ficha HTML muestran automáticamente el nombre y teléfono del asesor que comparte.
              </li>
              <li>
                <strong>Delegación Titular por Ausencia:</strong> Solo el Asesor Titular de turno puede otorgar o retirar el rol Titular a otro asesor.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Blindaje de Datos, 0% Firebase, Respaldos Automáticos y Migración 1-Clic */}
      <BackupResilienceCard />
    </div>
  );
};
