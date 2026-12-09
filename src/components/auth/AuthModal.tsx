import React, { useState } from 'react';
import {
  X,
  Lock,
  KeyRound,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldAlert,
  UserCheck,
  Mail,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import {
  isEmailAuthorizedForCrm,
  verifyCrmPinAsync,
  getAuthorizedCrmEmails,
  SUPER_ADMIN_EMAIL,
} from '../../services/crmAuthAccessService';
import { BRAND_ASSETS } from '../../data/initialData';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { loginWithEmergencyPin, loginWithGmail, loginWithAdvisorPassword } = useAuth();
  const { settings } = useAgencySettings();

  // Pestañas activas: Acceso de Asesor (Email + Contraseña / Google) y PIN Maestro
  const [tab, setTab] = useState<'advisor' | 'pin'>('advisor');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Formulario para ingresar otro correo personalizado
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customEmail, setCustomEmail] = useState('');

  // Lista de correos autorizados visibles para esta instancia
  const authorizedEmails = getAuthorizedCrmEmails();

  // Cuenta seleccionada por defecto
  const [selectedEmail, setSelectedEmail] = useState<string>(() => {
    return authorizedEmails[0] || '';
  });

  // Contraseña de asesor
  const [advisorPasswordInput, setAdvisorPasswordInput] = useState<string>('');
  const [showAdvisorPassword, setShowAdvisorPassword] = useState<boolean>(false);

  if (!isOpen) return null;

  const currentEmailToUse = showCustomInput || authorizedEmails.length === 0
    ? customEmail.trim().toLowerCase()
    : (selectedEmail || '').trim().toLowerCase();

  // Iniciar sesión con Correo + Contraseña de Asesor
  const handlePasswordLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const email = currentEmailToUse;
    const password = advisorPasswordInput.trim();

    if (!email) {
      setError('Por favor ingrese o seleccione su correo electrónico.');
      return;
    }

    if (!email.includes('@') || !email.includes('.')) {
      setError('Por favor ingrese un formato de correo electrónico válido.');
      return;
    }

    if (!password) {
      setError('Por favor ingrese su contraseña de acceso.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithAdvisorPassword(email, password);
      if (res.success) {
        setSuccessMessage(`✓ Acceso concedido. Iniciando sesión como ${email}...`);
        setTimeout(() => {
          if (onSuccess) onSuccess();
          onClose();
        }, 350);
      } else {
        setError(res.error || 'Contraseña incorrecta o no autorizada.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error al iniciar sesión con contraseña.');
    } finally {
      setLoading(false);
    }
  };

  // Acceso mediante Google / Gmail con verificación de contraseña personal
  const handleGoogleLogin = async () => {
    setError(null);
    setSuccessMessage(null);

    const email = currentEmailToUse;
    const passwordOrPin = advisorPasswordInput.trim();

    if (!email) {
      setError('Por favor seleccione o ingrese su cuenta de Gmail.');
      return;
    }

    if (!passwordOrPin) {
      setError('Verificación requerida: Por favor ingrese su contraseña personal para validar su identidad.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithGmail(email, passwordOrPin);
      if (res.success) {
        setSuccessMessage(`✓ Cuenta verificada con éxito. Accediendo como ${email}...`);
        setTimeout(() => {
          if (onSuccess) onSuccess();
          onClose();
        }, 350);
      } else {
        setError(res.error || 'Credenciales incorrectas para esta cuenta.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error al validar cuenta de Google.');
    } finally {
      setLoading(false);
    }
  };

  // Acceso mediante PIN de Emergencia (Exclusivo Asesor Titular)
  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    const cleanPin = pin.trim();
    if (!cleanPin) {
      setError('Por favor ingrese el código PIN maestro de seguridad.');
      return;
    }

    setLoading(true);
    try {
      const res = await loginWithEmergencyPin(cleanPin);
      if (res.success) {
        setSuccessMessage('✓ Validación de Asesor Titular exitosa. Accediendo al CRM...');
        setTimeout(() => {
          if (onSuccess) onSuccess();
          onClose();
        }, 300);
      } else {
        setError(res.error || 'Código PIN maestro incorrecto o no autorizado.');
      }
    } finally {
      setLoading(false);
    }
  };

  const agencyName = settings?.agencyName || 'BrokerFlow';
  const isGmailAccount = currentEmailToUse.includes('@gmail.com');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border transition-colors duration-200"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Header con Acento Ejecutivo */}
        <div
          className="p-5 border-b relative"
          style={{
            backgroundColor: 'var(--bg-surface-raised)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 rounded-full border flex items-center justify-center transition cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: 'var(--bg-main)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
            aria-label="Cerrar ventana de autenticación"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center"
              style={{
                backgroundColor: 'var(--badge-tag-bg)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--accent-primary)',
              }}
            >
              <Lock className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase tracking-[0.2em] font-bold" style={{ color: 'var(--accent-primary)' }}>
                  Acceso Restringido CRM
                </span>
                <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ backgroundColor: 'var(--accent-primary)' }}></span>
              </div>
              <h3 className="text-xl font-bold tracking-tight mt-0.5 font-serif-luxury" style={{ color: 'var(--text-primary)' }}>
                Verificación de Asesor
              </h3>
            </div>
          </div>
          <p className="text-[11px] font-normal mt-2.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Módulo privado de gestión comercial reservado para cuentas autorizadas de {agencyName}.
          </p>
        </div>

        {/* Tab Switcher: Acceso de Asesor vs PIN Maestro */}
        <div
          className="p-2 border-b flex gap-2 text-xs"
          style={{
            backgroundColor: 'var(--bg-main)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setTab('advisor');
              setError(null);
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-center font-bold transition cursor-pointer flex items-center justify-center gap-2 border shadow-xs ${
              tab === 'advisor'
                ? 'auth-tab-active font-bold shadow-md'
                : 'auth-tab-inactive hover:opacity-85'
            }`}
            style={{
              backgroundColor: tab === 'advisor' ? 'var(--accent-primary)' : 'var(--bg-surface-raised)',
              borderColor: tab === 'advisor' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: tab === 'advisor' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
            }}
          >
            <UserCheck className="w-4 h-4" style={{ color: tab === 'advisor' ? 'var(--accent-contrast)' : 'var(--text-secondary)' }} />
            <span style={{ color: tab === 'advisor' ? 'var(--accent-contrast)' : 'var(--text-secondary)' }}>
              Acceso Asesor
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTab('pin');
              setError(null);
            }}
            className={`flex-1 py-2.5 px-3 rounded-xl text-center font-bold transition cursor-pointer flex items-center justify-center gap-1.5 border shadow-xs ${
              tab === 'pin'
                ? 'auth-tab-active font-bold shadow-md'
                : 'auth-tab-inactive hover:opacity-85'
            }`}
            style={{
              backgroundColor: tab === 'pin' ? 'var(--accent-primary)' : 'var(--bg-surface-raised)',
              borderColor: tab === 'pin' ? 'var(--accent-primary)' : 'var(--border-subtle)',
              color: tab === 'pin' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
            }}
          >
            <KeyRound className="w-4 h-4" style={{ color: tab === 'pin' ? 'var(--accent-contrast)' : 'var(--text-secondary)' }} />
            <span style={{ color: tab === 'pin' ? 'var(--accent-contrast)' : 'var(--text-secondary)' }}>
              PIN Maestro
            </span>
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Status Alert Banner */}
          {error && (
            <div className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-3 rounded-xl flex items-start gap-2.5 animate-in fade-in">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold block text-rose-300">Restricción de Acceso:</span>
                <span className="text-[11px] leading-relaxed block text-rose-300 font-medium">{error}</span>
              </div>
            </div>
          )}

          {successMessage && (
            <div className="bg-[#00FF88]/10 border border-[#00FF88]/30 text-[#00FF88] p-3 rounded-xl flex items-start gap-2.5 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#00FF88] mt-0.5" />
              <span className="text-[11px] leading-relaxed font-semibold">{successMessage}</span>
            </div>
          )}

          {/* SECCIÓN 1: ACCESO DEL ASESOR (EMAIL + CONTRASEÑA O GOOGLE) */}
          {tab === 'advisor' && (
            <form onSubmit={handlePasswordLogin} className="space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                  Cuenta del Asesor
                </span>
                <span className="text-[10px] flex items-center gap-1 font-mono font-bold" style={{ color: 'var(--accent-primary)' }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-primary)' }}></span>
                  Credencial Asignada
                </span>
              </div>

              {/* Si hay cuentas autorizadas en la lista pública de esta instancia */}
              {authorizedEmails.length > 0 && !showCustomInput ? (
                <div className="space-y-2">
                  {authorizedEmails.map((email) => {
                    const isSelected = selectedEmail.toLowerCase() === email.toLowerCase();
                    const isBerman = email.toLowerCase().includes('berman');
                    const displayName = isBerman
                      ? 'Berman López (Titular)'
                      : email.toLowerCase().includes('terravia')
                      ? 'Dirección Terravía'
                      : `Asesor Autorizado (${agencyName})`;

                    return (
                      <div
                        key={email}
                        onClick={() => setSelectedEmail(email)}
                        className={`p-3 rounded-xl border transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected ? 'ring-2 shadow-sm' : 'hover:opacity-90'
                        }`}
                        style={{
                          backgroundColor: isSelected ? 'var(--bg-surface)' : 'var(--bg-surface-raised)',
                          borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {isBerman ? (
                            <img
                              src={BRAND_ASSETS.avatarMainCrm}
                              alt=""
                              className="w-9 h-9 rounded-full object-cover border-2 shrink-0"
                              style={{ borderColor: 'var(--border-subtle)' }}
                              onError={(e) => {
                                (e.target as HTMLImageElement).src =
                                  'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=128&q=80';
                              }}
                            />
                          ) : (
                            <div
                              className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: 'var(--badge-tag-bg)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              <UserCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold truncate text-xs" style={{ color: 'var(--text-primary)' }}>
                                {displayName}
                              </span>
                              {isBerman && (
                                <span
                                  className="text-[9px] uppercase tracking-wider px-1.5 py-0.2 rounded font-bold shrink-0 border"
                                  style={{
                                    backgroundColor: 'var(--badge-tag-bg)',
                                    color: 'var(--accent-primary)',
                                    borderColor: 'var(--border-subtle)',
                                  }}
                                >
                                  Master
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] truncate font-mono" style={{ color: 'var(--text-secondary)' }}>
                              {email}
                            </p>
                          </div>
                        </div>

                        <div className="shrink-0 flex items-center">
                          <span
                            className={`w-4 h-4 rounded-full border flex items-center justify-center transition-all ${
                              isSelected ? 'border-2' : ''
                            }`}
                            style={{
                              borderColor: isSelected ? 'var(--accent-primary)' : 'var(--border-subtle)',
                              backgroundColor: isSelected ? 'var(--accent-primary)' : 'transparent',
                            }}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-white"></span>}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Campo de ingreso manual de correo (cuando no hay cuentas por defecto o se pulsa ingresar con otra) */
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold block" style={{ color: 'var(--text-primary)' }}>
                    Correo electrónico autorizado:
                  </label>
                  <input
                    type="email"
                    placeholder="ejemplo@correo.com"
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none transition font-mono font-medium"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    autoFocus={showCustomInput || authorizedEmails.length === 0}
                  />
                  {authorizedEmails.length === 0 && (
                    <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                      Instancia libre SaaS. Ingrese el correo autorizado asignado por su administrador.
                    </p>
                  )}
                </div>
              )}

              {/* Botón toggle para alternar entre lista y correo manual */}
              {authorizedEmails.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomInput(!showCustomInput);
                    setError(null);
                  }}
                  className="w-full text-left text-[11px] py-1 flex items-center justify-between transition cursor-pointer font-medium hover:opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <span className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    {showCustomInput
                      ? 'Volver a lista de cuentas autorizadas'
                      : '¿Ingresar con otro correo o cuenta administradora?'}
                  </span>
                  {showCustomInput ? (
                    <ChevronUp className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" style={{ color: 'var(--text-secondary)' }} />
                  )}
                </button>
              )}

              {/* Campo de Contraseña de Asesor */}
              <div
                className="p-3.5 rounded-xl border space-y-2.5"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold flex items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                    <KeyRound className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
                    <span>Contraseña de Acceso</span>
                  </label>
                  <span className="text-[10px] font-mono" style={{ color: 'var(--text-secondary)' }}>
                    Obligatoria
                  </span>
                </div>

                <div className="relative">
                  <input
                    type={showAdvisorPassword ? 'text' : 'password'}
                    placeholder="Ingrese su contraseña de asesor..."
                    value={advisorPasswordInput}
                    onChange={(e) => setAdvisorPasswordInput(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2.5 text-xs outline-none transition font-mono tracking-wider"
                    style={{
                      backgroundColor: 'var(--bg-main)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdvisorPassword(!showAdvisorPassword)}
                    className="absolute right-3 top-2.5 cursor-pointer hover:opacity-80"
                    style={{ color: 'var(--text-secondary)' }}
                    title={showAdvisorPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                  >
                    {showAdvisorPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Botón principal: Iniciar sesión con contraseña */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition shadow-md active:scale-98 disabled:opacity-50 cursor-pointer border"
                  style={{
                    backgroundColor: 'var(--accent-primary)',
                    color: 'var(--accent-contrast)',
                    borderColor: 'var(--accent-primary)',
                  }}
                >
                  {loading ? (
                    <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-contrast)' }} />
                      <span style={{ color: 'var(--accent-contrast)' }}>
                        Ingresar al CRM con Contraseña
                      </span>
                    </>
                  )}
                </button>

                {/* Botón secundario: Continuar con Google si es Gmail */}
                {isGmailAccount && (
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="w-full py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer border shadow-xs hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Verificar con Cuenta Google</span>
                  </button>
                )}
              </div>

              {/* Protocolo de seguridad */}
              <div
                className="border rounded-xl p-3 text-[11px] leading-relaxed space-y-1"
                style={{
                  backgroundColor: 'var(--bg-surface-raised)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--accent-primary)' }}>
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Seguridad Perimetral Soberana:</span>
                </div>
                <p className="text-[10px] font-normal" style={{ color: 'var(--text-secondary)' }}>
                  Cada instancia valida las credenciales directamente en su servidor local sin depender de servicios de terceros.
                </p>
              </div>
            </form>
          )}

          {/* SECCIÓN 2: PIN MAESTRO DE SOPORTE */}
          {tab === 'pin' && (
            <form onSubmit={handlePinSubmit} className="space-y-4">
              <div className="text-center space-y-1">
                <div
                  className="w-10 h-10 rounded-full border flex items-center justify-center mx-auto"
                  style={{
                    backgroundColor: 'var(--badge-tag-bg)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <KeyRound className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                </div>
                <h4 className="text-sm font-bold font-serif-luxury" style={{ color: 'var(--text-primary)' }}>
                  Validación con PIN Maestro
                </h4>
                <p className="text-[11px] leading-relaxed max-w-xs mx-auto" style={{ color: 'var(--text-secondary)' }}>
                  Acceso exclusivo para el administrador maestro y contingencias técnicas.
                </p>
              </div>

              <div className="relative">
                <input
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={8}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full text-center text-2xl tracking-[0.4em] font-mono border rounded-xl py-3 outline-none transition font-bold"
                  style={{
                    backgroundColor: 'var(--bg-main)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  autoFocus
                  autoComplete="off"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3.5 top-3.5 cursor-pointer hover:opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                  tabIndex={-1}
                  aria-label={showPin ? 'Ocultar PIN' : 'Mostrar PIN'}
                >
                  {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-lg cursor-pointer disabled:opacity-50 active:scale-98 border"
                style={{
                  backgroundColor: 'var(--accent-primary)',
                  color: 'var(--accent-contrast)',
                  borderColor: 'var(--accent-primary)',
                }}
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" style={{ color: 'var(--accent-contrast)' }} />
                    <span className="font-bold" style={{ color: 'var(--accent-contrast)' }}>Validar PIN</span>
                    <ArrowRight className="w-3.5 h-3.5" style={{ color: 'var(--accent-contrast)' }} />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Security & Audit Protocol Note */}
          <div className="pt-2 border-t flex items-center gap-2 text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent-primary)' }} />
            <span>
              Acceso restringido y auditado para la administración y asesores autorizados.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
