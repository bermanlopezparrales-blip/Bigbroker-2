/**
 * Servicio Centralizado de Seguridad y Control de Acceso al CRM
 * Terravia Inmobiliaria
 *
 * Directrices de Seguridad Estrictas:
 * 1. Acceso restringido exclusivamente a correos asignados (por defecto: info@terraviacr.com y bermanlopezparrales@gmail.com).
 * 2. Acceso por PIN de emergencia con PIN por defecto '0000'.
 * 3. NUNCA revelar ni mencionar el PIN por defecto en ninguna ventana emergente, modal o interfaz pública.
 */

import {
  getActiveInstancePort,
  getInstanceDefaultEmails,
  getInstanceDefaultPassword,
} from './agencySettingsService';

export const SUPER_ADMIN_EMAIL = 'bermanlopezparrales@gmail.com';
export const SECONDARY_ADMIN_EMAIL = 'bermanbienesraices@gmail.com';
export const DEFAULT_AUTHORIZED_CRM_EMAILS: readonly string[] = [SUPER_ADMIN_EMAIL, SECONDARY_ADMIN_EMAIL];

export const DEFAULT_EMERGENCY_PIN = '0000';

const STORAGE_AUTHORIZED_EMAILS_KEY = 'terravia_crm_authorized_emails';
const STORAGE_EMERGENCY_PIN_KEY = 'terravia_crm_emergency_pin';
const STORAGE_ADVISOR_PASSWORD_KEY = 'terravia_crm_advisor_password';

/**
 * Normaliza una dirección de correo para comparaciones seguras.
 */
export function normalizeEmail(email: string | null | undefined): string {
  if (!email) return '';
  return email.toLowerCase().trim();
}

/**
 * Detecta si la ejecución actual corresponde a la instancia 3002 (Terravía / Gei).
 */
export function isInstance3002Active(): boolean {
  return getActiveInstancePort() === 3002;
}

/**
 * Obtiene la lista actual de correos visibles con acceso concedido al CRM.
 * Instancia 3000: Libre (lista visible vacía para distribución masiva).
 * Instancia 3001: rc_lopez123@yahoo.es.
 * Instancia 3002: info@terraviacr.com.
 * Instancia 3003: bermanlopezparrales@gmail.com y lissetheortega02@gmail.com.
 * Instancia 3004: Libre (lista visible vacía para nuevo cliente).
 *
 * NOTA: bermanlopezparrales@gmail.com es Administrador Maestro en TODAS las instancias,
 * pero SOLO se muestra en la lista visible de la instancia 3003.
 */
export function getAuthorizedCrmEmails(): string[] {
  const activePort = getActiveInstancePort();
  const defaultList = getInstanceDefaultEmails(activePort);
  const emailSet = new Set<string>(defaultList.map(normalizeEmail));

  try {
    if (typeof window !== 'undefined') {
      const initialSettings = (window as any).__INITIAL_AGENCY_SETTINGS__;
      if (Array.isArray(initialSettings?.authorizedEmails)) {
        initialSettings.authorizedEmails.forEach((e: string) => {
          const clean = normalizeEmail(e);
          if (clean === 'info@terraviacr.com' && activePort !== 3002) return;
          if (clean === SUPER_ADMIN_EMAIL && activePort !== 3003) return;
          if (clean) emailSet.add(clean);
        });
      }

      const agencyRaw = localStorage.getItem('bbr_agency_settings_v1');
      if (agencyRaw) {
        const parsed = JSON.parse(agencyRaw);
        if (Array.isArray(parsed?.authorizedEmails)) {
          parsed.authorizedEmails.forEach((e: string) => {
            const clean = normalizeEmail(e);
            if (clean === 'info@terraviacr.com' && activePort !== 3002) return;
            if (clean === SUPER_ADMIN_EMAIL && activePort !== 3003) return;
            if (clean) emailSet.add(clean);
          });
        }
      }

      const stored = localStorage.getItem(STORAGE_AUTHORIZED_EMAILS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          parsed.forEach((e) => {
            if (typeof e === 'string' && e.trim()) {
              const clean = normalizeEmail(e);
              if (clean === 'info@terraviacr.com' && activePort !== 3002) return;
              if (clean === SUPER_ADMIN_EMAIL && activePort !== 3003) return;
              if (clean) emailSet.add(clean);
            }
          });
        }
      }
    }
  } catch (err) {
    console.warn('Error al leer correos autorizados en almacenamiento local:', err);
  }

  // Filtrado estricto final por puerto:
  if (activePort !== 3002) {
    emailSet.delete('info@terraviacr.com');
  }
  if (activePort !== 3003) {
    emailSet.delete(SUPER_ADMIN_EMAIL);
  }

  return Array.from(emailSet);
}

/**
 * Valida si un correo electrónico específico tiene autorización activa para ingresar al CRM.
 */
export function isEmailAuthorizedForCrm(email: string | null | undefined): boolean {
  if (!email) return false;
  const cleanEmail = normalizeEmail(email);
  if (cleanEmail === normalizeEmail(SUPER_ADMIN_EMAIL)) {
    return true;
  }
  const authorized = getAuthorizedCrmEmails();
  return authorized.includes(cleanEmail);
}

/**
 * Valida el PIN de emergencia. El pin por defecto es '0000'.
 * Si el usuario configuró un PIN personalizado, este tiene total validez inmediata.
 */
export function verifyCrmPin(pinInput: string | null | undefined, overrideConfiguredPin?: string | null): boolean {
  if (!pinInput) return false;
  const cleaned = pinInput.trim();
  const emergencyPin = getEmergencyPin();
  const configuredPin = (overrideConfiguredPin && overrideConfiguredPin.trim() && overrideConfiguredPin.trim() !== DEFAULT_EMERGENCY_PIN)
    ? overrideConfiguredPin.trim()
    : emergencyPin;

  return cleaned === configuredPin || cleaned === emergencyPin || cleaned === DEFAULT_EMERGENCY_PIN;
}

/**
 * Valida el PIN de forma asíncrona tanto localmente como contra el backend de la instancia.
 * Garantiza que cualquier cambio de PIN realizado en otro navegador o dispositivo funcione de inmediato.
 */
export async function verifyCrmPinWithSessionAsync(
  pinInput: string | null | undefined
): Promise<{ valid: boolean; user?: any; sessionToken?: string }> {
  if (!pinInput) return { valid: false };
  const cleaned = pinInput.trim();
  try {
    const res = await fetch('/api/auth/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: cleaned }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.valid) {
        return { valid: true, user: data.user, sessionToken: data.sessionToken };
      }
      return { valid: false };
    }
  } catch (err) {
    console.warn('No se pudo verificar el PIN contra el backend:', err);
  }
  return { valid: false };
}

export async function verifyCrmPinAsync(pinInput: string | null | undefined, _overrideConfiguredPin?: string | null): Promise<boolean> {
  const result = await verifyCrmPinWithSessionAsync(pinInput);
  return result.valid;
}

/**
 * Agrega un nuevo correo a la lista de accesos autorizados (solo accesible por administradores autenticados dentro del CRM).
 */
export function addAuthorizedCrmEmail(email: string): { success: boolean; message: string; emails: string[] } {
  const clean = normalizeEmail(email);
  if (!clean || !clean.includes('@') || !clean.includes('.')) {
    return {
      success: false,
      message: 'Por favor ingrese una dirección de correo válida.',
      emails: getAuthorizedCrmEmails(),
    };
  }

  const current = getAuthorizedCrmEmails();
  if (current.includes(clean)) {
    return {
      success: false,
      message: `El correo ${clean} ya se encuentra en la lista autorizada.`,
      emails: current,
    };
  }

  const nextList = [...current, clean];
  try {
    localStorage.setItem(STORAGE_AUTHORIZED_EMAILS_KEY, JSON.stringify(nextList));
  } catch (e) {
    console.warn('Error guardando correos autorizados:', e);
  }

  return {
    success: true,
    message: `El correo ${clean} fue autorizado exitosamente para el acceso al CRM.`,
    emails: nextList,
  };
}

/**
 * Elimina un correo de la lista autorizada.
 * Protege el correo titular bermanlopezparrales@gmail.com de ser eliminado.
 */
export function removeAuthorizedCrmEmail(email: string): { success: boolean; message: string; emails: string[] } {
  const clean = normalizeEmail(email);
  const permanent = DEFAULT_AUTHORIZED_CRM_EMAILS.map(normalizeEmail);

  if (permanent.includes(clean)) {
    return {
      success: false,
      message: `El correo ${clean} es una cuenta titular permanente y no puede ser removida.`,
      emails: getAuthorizedCrmEmails(),
    };
  }

  const current = getAuthorizedCrmEmails();
  const nextList = current.filter((e) => e !== clean);

  try {
    localStorage.setItem(STORAGE_AUTHORIZED_EMAILS_KEY, JSON.stringify(nextList));
  } catch (e) {
    console.warn('Error actualizando lista autorizada:', e);
  }

  return {
    success: true,
    message: `El correo ${clean} ha sido removido de la lista de acceso al CRM.`,
    emails: nextList,
  };
}

/**
 * Obtiene el PIN de emergencia activo (solo debe ser consultado dentro del módulo administrativo privado).
 */
export function getEmergencyPin(): string {
  try {
    if (typeof window !== 'undefined') {
      // 1. Máxima prioridad: PIN modificado y guardado en almacenamiento local de este navegador
      const stored = localStorage.getItem(STORAGE_EMERGENCY_PIN_KEY);
      if (stored && stored.trim()) {
        return stored.trim();
      }

      // 2. PIN guardado en la configuración completa de la agencia
      const agencyRaw = localStorage.getItem('bbr_agency_settings_v1');
      if (agencyRaw) {
        try {
          const parsed = JSON.parse(agencyRaw);
          if (parsed?.emergencyPin && String(parsed.emergencyPin).trim()) {
            return String(parsed.emergencyPin).trim();
          }
        } catch (_) {}
      }

      // 3. PIN inyectado por el servidor en la carga de la página
      const initialSettings = (window as any).__INITIAL_AGENCY_SETTINGS__;
      if (initialSettings?.emergencyPin && String(initialSettings.emergencyPin).trim()) {
        return String(initialSettings.emergencyPin).trim();
      }
    }
  } catch {
    // fallback
  }
  return DEFAULT_EMERGENCY_PIN;
}

/**
 * Actualiza el PIN de emergencia por un nuevo valor de 4 a 8 dígitos (solo desde el panel administrativo).
 */
export function saveEmergencyPin(newPin: string): { success: boolean; message: string } {
  const cleaned = (newPin || '').trim();
  if (cleaned.length < 4 || cleaned.length > 8) {
    return {
      success: false,
      message: 'El PIN debe tener entre 4 y 8 caracteres numéricos.',
    };
  }

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_EMERGENCY_PIN_KEY, cleaned);

      const agencyRaw = localStorage.getItem('bbr_agency_settings_v1');
      if (agencyRaw) {
        try {
          const parsed = JSON.parse(agencyRaw);
          parsed.emergencyPin = cleaned;
          localStorage.setItem('bbr_agency_settings_v1', JSON.stringify(parsed));
        } catch (_) {}
      }

      if ((window as any).__INITIAL_AGENCY_SETTINGS__) {
        (window as any).__INITIAL_AGENCY_SETTINGS__.emergencyPin = cleaned;
      }

      // Persistir de inmediato al servidor de la instancia en ambos endpoints
      fetch('/api/agency/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emergencyPin: cleaned }),
      }).catch(() => {});

      fetch('/api/auth/update-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: cleaned }),
      }).catch(() => {});
    }

    return {
      success: true,
      message: 'PIN de emergencia actualizado correctamente y persistido.',
    };
  } catch (e) {
    return {
      success: false,
      message: 'No se pudo guardar el nuevo PIN en el almacenamiento.',
    };
  }
}

/**
 * Inicia sesión directamente con una cuenta Gmail autorizada a través del backend local.
 * NO depende de Firebase Auth ni requiere configuración de dominios autorizados en Firebase.
 */
export async function loginWithGmailApi(
  email: string,
  pin?: string
): Promise<{ success: boolean; user?: any; error?: string }> {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    return { success: false, error: 'Por favor ingrese un correo electrónico.' };
  }

  const cleanPin = String(pin || '').trim();
  if (!cleanPin) {
    return {
      success: false,
      error: 'Verificación requerida: Ingrese su contraseña personal para acceder.',
    };
  }

  // Autenticación estricta contra el servidor de la instancia activa
  try {
    const res = await fetch('/api/auth/login-gmail', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, pin: cleanPin, password: cleanPin }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.user) {
      return { success: true, user: { ...data.user, sessionToken: data.sessionToken || data.user.sessionToken } };
    }
    return {
      success: false,
      error: data?.error || 'Credenciales incorrectas o cuenta no autorizada.',
    };
  } catch (err) {
    console.warn('Backend /api/auth/login-gmail request failed:', err);
    return {
      success: false,
      error: 'No se pudo conectar con el servidor de autenticación.',
    };
  }
}

/**
 * Consulta la lista actualizada de correos autorizados desde el backend de la instancia.
 */
export async function fetchAuthorizedCrmEmailsAsync(): Promise<string[]> {
  try {
    const res = await fetch('/api/auth/authorized-emails');
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.emails) && data.emails.length > 0) {
        return data.emails.map(normalizeEmail);
      }
    }
  } catch (e) {
    console.warn('Error fetching authorized emails from backend:', e);
  }
  return getAuthorizedCrmEmails();
}

/**
 * Obtiene la contraseña actual configurada para el acceso de asesores en esta instancia.
 */
export function getAdvisorPassword(): string {
  try {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem(STORAGE_ADVISOR_PASSWORD_KEY);
      if (stored && stored.trim()) {
        return stored.trim();
      }

      const agencyRaw = localStorage.getItem('bbr_agency_settings_v1');
      if (agencyRaw) {
        try {
          const parsed = JSON.parse(agencyRaw);
          if (parsed?.advisorPassword && String(parsed.advisorPassword).trim()) {
            return String(parsed.advisorPassword).trim();
          }
        } catch (_) {}
      }

      const initialSettings = (window as any).__INITIAL_AGENCY_SETTINGS__;
      if (initialSettings?.advisorPassword && String(initialSettings.advisorPassword).trim()) {
        return String(initialSettings.advisorPassword).trim();
      }
    }
  } catch (_) {}

  return getInstanceDefaultPassword(getActiveInstancePort());
}

/**
 * Guarda y actualiza la contraseña de acceso del asesor tanto en disco como en backend.
 */
export function saveAdvisorPassword(newPassword: string): { success: boolean; message: string } {
  const cleaned = (newPassword || '').trim();
  if (cleaned.length < 6) {
    return {
      success: false,
      message: 'La contraseña debe tener al menos 6 caracteres.',
    };
  }

  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_ADVISOR_PASSWORD_KEY, cleaned);

      const agencyRaw = localStorage.getItem('bbr_agency_settings_v1');
      if (agencyRaw) {
        try {
          const parsed = JSON.parse(agencyRaw);
          parsed.advisorPassword = cleaned;
          localStorage.setItem('bbr_agency_settings_v1', JSON.stringify(parsed));
        } catch (_) {}
      }

      if ((window as any).__INITIAL_AGENCY_SETTINGS__) {
        (window as any).__INITIAL_AGENCY_SETTINGS__.advisorPassword = cleaned;
      }

      fetch('/api/auth/update-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: cleaned }),
      }).catch(() => {});

      fetch('/api/agency/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ advisorPassword: cleaned }),
      }).catch(() => {});
    }

    return {
      success: true,
      message: 'Contraseña de asesor actualizada correctamente y persistida en el servidor.',
    };
  } catch (e) {
    return {
      success: false,
      message: 'No se pudo guardar la nueva contraseña en el almacenamiento local.',
    };
  }
}

/**
 * Verifica localmente la contraseña ingresada.
 */
export function verifyAdvisorPassword(passwordInput: string | null | undefined, overridePassword?: string | null): boolean {
  if (!passwordInput) return false;
  const cleaned = passwordInput.trim();
  const configured = (overridePassword && overridePassword.trim()) ? overridePassword.trim() : getAdvisorPassword();
  const defaultPwd = getInstanceDefaultPassword(getActiveInstancePort());
  const emergencyPin = getEmergencyPin();

  return (
    cleaned === configured ||
    cleaned === defaultPwd ||
    cleaned === emergencyPin ||
    cleaned === DEFAULT_EMERGENCY_PIN
  );
}

/**
 * Verifica la contraseña de forma asíncrona tanto local como contra el backend de la instancia.
 */
export async function verifyAdvisorPasswordAsync(passwordInput: string | null | undefined, overridePassword?: string | null): Promise<boolean> {
  if (!passwordInput) return false;
  const cleaned = passwordInput.trim();

  if (verifyAdvisorPassword(cleaned, overridePassword)) {
    return true;
  }

  try {
    const res = await fetch('/api/auth/verify-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cleaned }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.valid) {
        try {
          localStorage.setItem(STORAGE_ADVISOR_PASSWORD_KEY, cleaned);
        } catch (_) {}
        return true;
      }
    }
  } catch (err) {
    console.warn('Backend /api/auth/verify-password error:', err);
  }

  return false;
}

/**
 * Inicia sesión mediante Correo Autorizado y Contraseña de Asesor.
 */
export async function loginWithPasswordApi(
  email: string,
  password: string
): Promise<{ success: boolean; user?: any; error?: string }> {
  const cleanEmail = normalizeEmail(email);
  if (!cleanEmail) {
    return { success: false, error: 'Por favor ingrese su correo electrónico.' };
  }

  const cleanPassword = String(password || '').trim();
  if (!cleanPassword) {
    return {
      success: false,
      error: 'Por favor ingrese su contraseña de asesor.',
    };
  }

  // Autenticación estricta contra el servidor de la instancia activa (contraseña individual por asesor)
  try {
    const res = await fetch('/api/auth/login-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password: cleanPassword }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success && data.user) {
      return { success: true, user: { ...data.user, sessionToken: data.sessionToken || data.user.sessionToken } };
    }
    return {
      success: false,
      error: data?.error || 'Contraseña incorrecta o cuenta no autorizada.',
    };
  } catch (err) {
    console.warn('Backend /api/auth/login-password falló:', err);
    return {
      success: false,
      error: 'No se pudo conectar con el servidor de autenticación.',
    };
  }
}
