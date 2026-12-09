import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { logOut as firebaseLogOut } from '../services/firebase';
import { BRAND_ASSETS } from '../data/initialData';
import {
  isEmailAuthorizedForCrm,
  verifyCrmPin,
  verifyCrmPinWithSessionAsync,
  DEFAULT_AUTHORIZED_CRM_EMAILS,
  loginWithGmailApi,
  loginWithPasswordApi,
} from '../services/crmAuthAccessService';
import type { CrmUserRole } from '../types';
import { installCrmFetchAuthInterceptor } from '../utils/crmPermissions';

installCrmFetchAuthInterceptor();

function notifyCrmAuthChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('crm_auth_changed'));
  }
}

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  role?: string;
  crmRole?: CrmUserRole;
  agentId?: string;
  phoneWhatsapp?: string;
  sessionToken?: string;
  emailVerified?: boolean;
}

interface AuthContextType {
  user: (User | AuthUser) | null;
  loading: boolean;
  isAuthenticated: boolean;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  loginAsAdmin: () => void;
  loginWithCustomUser: (customUser?: Partial<AuthUser>) => void;
  loginWithDirectSession: (emailOverride?: string) => void;
  loginWithGmail: (email: string, pin?: string) => Promise<{ success: boolean; error?: string }>;
  loginWithAdvisorPassword: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithEmergencyPin: (pin: string) => Promise<{ success: boolean; error?: string }>;
  verifyWithMasterPin: (pin: string, configuredPin?: string) => boolean;
  logOut: () => Promise<void>;
  isAuthorizedEmail: (email: string | null | undefined) => boolean;
}

const DEFAULT_ADMIN_USER: AuthUser = {
  uid: 'agency-admin-berman',
  email: 'bermanlopezparrales@gmail.com',
  displayName: 'Berman López (Titular)',
  photoURL: BRAND_ASSETS.avatarMainCrm,
  role: 'admin',
  emailVerified: true,
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isAuthenticated: false,
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  loginAsAdmin: () => {},
  loginWithCustomUser: () => {},
  loginWithDirectSession: () => {},
  loginWithGmail: async () => ({ success: false }),
  loginWithAdvisorPassword: async () => ({ success: false }),
  loginWithEmergencyPin: async () => ({ success: false }),
  verifyWithMasterPin: () => false,
  logOut: async () => {},
  isAuthorizedEmail: () => false,
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<(User | AuthUser) | null>(() => {
    try {
      if (typeof window !== 'undefined') {
        const savedSession = localStorage.getItem('crm_advisor_session');
        if (savedSession) {
          const parsed = JSON.parse(savedSession);
          if (parsed?.uid && parsed?.email && (parsed?.sessionToken || isEmailAuthorizedForCrm(parsed.email))) {
            return parsed;
          } else {
            localStorage.removeItem('crm_advisor_session');
          }
        }
      }
    } catch (e) {
      console.warn('Error reading crm_advisor_session during initial state:', e);
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);

  useEffect(() => {
    // Verificación secundaria en segundo plano
    try {
      const savedSession = localStorage.getItem('crm_advisor_session');
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        if (parsed?.uid && parsed?.email && (parsed?.sessionToken || isEmailAuthorizedForCrm(parsed.email))) {
          setUser(parsed);
        } else {
          localStorage.removeItem('crm_advisor_session');
          setUser(null);
        }
      }
    } catch (e) {
      console.warn('Error verifying crm_advisor_session in background:', e);
    }
  }, []);

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  const loginAsAdmin = () => {
    setUser(DEFAULT_ADMIN_USER);
    try {
      localStorage.setItem('crm_advisor_session', JSON.stringify(DEFAULT_ADMIN_USER));
    } catch (e) {
      console.warn('Could not persist advisor session:', e);
    }
    setIsAuthModalOpen(false);
  };

  const loginWithCustomUser = (customUser?: Partial<AuthUser>) => {
    const candidateEmail = (customUser?.email || DEFAULT_AUTHORIZED_CRM_EMAILS[0]).toLowerCase().trim();

    // Comprobación de seguridad
    if (!isEmailAuthorizedForCrm(candidateEmail)) {
      console.error('Acceso bloqueado: intento de inicio de sesión con correo no asignado:', candidateEmail);
      return;
    }

    const updatedUser: AuthUser = {
      uid: customUser?.uid || `agency-admin-${Date.now()}`,
      email: candidateEmail,
      displayName: customUser?.displayName || (candidateEmail.includes('berman') ? 'Berman López (Titular)' : 'Director Inmobiliario'),
      photoURL: customUser?.photoURL || BRAND_ASSETS.avatarMainCrm,
      role: customUser?.role || 'admin',
      emailVerified: true,
    };
    setUser(updatedUser);
    try {
      localStorage.setItem('crm_advisor_session', JSON.stringify(updatedUser));
    } catch (e) {
      console.warn('Could not persist advisor session:', e);
    }
    setIsAuthModalOpen(false);
  };

  const loginWithDirectSession = (emailOverride?: string) => {
    const is3002 = typeof window !== 'undefined' && (window.location.port === '3002' || window.location.hostname.includes('gei'));
    const defaultEmail = is3002 ? 'info@terraviacr.com' : 'bermanlopezparrales@gmail.com';
    const chosenEmail = (emailOverride || defaultEmail).toLowerCase().trim();
    const isBerman = chosenEmail.includes('berman');
    const directUser: AuthUser = {
      uid: `direct-auth-${Date.now()}`,
      email: chosenEmail,
      displayName: isBerman ? 'Berman López (Titular)' : 'Asesor Titular Autorizado',
      photoURL: BRAND_ASSETS.avatarMainCrm,
      role: 'admin',
      emailVerified: true,
    };
    setUser(directUser);
    try {
      localStorage.setItem('crm_advisor_session', JSON.stringify(directUser));
    } catch (e) {
      console.warn('Could not persist direct advisor session:', e);
    }
    setIsAuthModalOpen(false);
  };

  const verifyWithMasterPin = (pin: string, configuredPin?: string): boolean => {
    const isValid = verifyCrmPin(pin, configuredPin);
    if (isValid) {
      const is3002 = typeof window !== 'undefined' && (window.location.port === '3002' || window.location.hostname.includes('gei'));
      const defaultEmail = is3002 ? 'info@terraviacr.com' : 'bermanlopezparrales@gmail.com';
      const isBerman = defaultEmail.includes('berman');

      // Iniciar sesión autorizada por PIN de emergencia con la identidad asignada
      const emergencySessionUser: AuthUser = {
        uid: 'emergency-pin-session',
        email: defaultEmail,
        displayName: isBerman ? 'Berman López (Titular)' : 'Titular Asesor Autorizado',
        photoURL: BRAND_ASSETS.avatarMainCrm,
        role: 'admin',
        emailVerified: true,
      };
      setUser(emergencySessionUser);
      try {
        localStorage.setItem('crm_advisor_session', JSON.stringify(emergencySessionUser));
      } catch (e) {
        console.warn('Could not persist advisor session:', e);
      }
      setIsAuthModalOpen(false);
      return true;
    }
    return false;
  };

  const loginWithEmergencyPin = async (pin: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await verifyCrmPinWithSessionAsync(pin);
      if (!res.valid || !res.user) {
        return { success: false, error: 'Código PIN maestro incorrecto o no autorizado.' };
      }
      const authUser: AuthUser = {
        uid: res.user.uid || 'emergency-pin-session',
        email: res.user.email,
        displayName: res.user.displayName || 'Asesor Titular',
        photoURL: res.user.photoURL || BRAND_ASSETS.avatarMainCrm,
        role: res.user.role || 'admin',
        crmRole: res.user.crmRole || 'TITULAR',
        agentId: res.user.agentId || '',
        phoneWhatsapp: res.user.phoneWhatsapp || '',
        sessionToken: res.sessionToken || res.user.sessionToken || '',
        emailVerified: true,
      };
      setUser(authUser);
      try {
        localStorage.setItem('crm_advisor_session', JSON.stringify(authUser));
      } catch (e) {
        console.warn('Could not persist advisor session:', e);
      }
      notifyCrmAuthChanged();
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error al validar PIN de emergencia.' };
    }
  };

  const loginWithGmail = async (email: string, pin?: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await loginWithGmailApi(email, pin);
      if (!res.success || !res.user) {
        return { success: false, error: res.error || 'No se pudo verificar el acceso con esta cuenta Gmail.' };
      }

      const authUser: AuthUser = {
        uid: res.user.uid || `gmail-${Date.now()}`,
        email: res.user.email,
        displayName: res.user.displayName || (email.includes('berman') ? 'Berman López (Titular)' : 'Asesor Autorizado'),
        photoURL: res.user.photoURL || BRAND_ASSETS.avatarMainCrm,
        role: res.user.role || (res.user.crmRole === 'ASESOR' ? 'advisor' : 'admin'),
        crmRole: res.user.crmRole || 'ASESOR',
        agentId: res.user.agentId || '',
        phoneWhatsapp: res.user.phoneWhatsapp || '',
        sessionToken: res.user.sessionToken || '',
        emailVerified: true,
      };

      setUser(authUser);
      try {
        localStorage.setItem('crm_advisor_session', JSON.stringify(authUser));
      } catch (e) {
        console.warn('Could not persist advisor session:', e);
      }
      notifyCrmAuthChanged();
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error en la verificación de la cuenta Gmail.' };
    }
  };

  const loginWithAdvisorPassword = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await loginWithPasswordApi(email, password);
      if (!res.success || !res.user) {
        return { success: false, error: res.error || 'Contraseña de asesor incorrecta o cuenta no autorizada.' };
      }

      const isBerman = (res.user.email || '').includes('berman');
      const authUser: AuthUser = {
        uid: res.user.uid || `pwd-${Date.now()}`,
        email: res.user.email,
        displayName: res.user.displayName || (isBerman ? 'Berman López (Titular)' : 'Asesor Autorizado'),
        photoURL: res.user.photoURL || BRAND_ASSETS.avatarMainCrm,
        role: res.user.role || (res.user.crmRole === 'ASESOR' ? 'advisor' : 'admin'),
        crmRole: res.user.crmRole || 'ASESOR',
        agentId: res.user.agentId || '',
        phoneWhatsapp: res.user.phoneWhatsapp || '',
        sessionToken: res.user.sessionToken || '',
        emailVerified: true,
      };

      setUser(authUser);
      try {
        localStorage.setItem('crm_advisor_session', JSON.stringify(authUser));
      } catch (e) {
        console.warn('Could not persist advisor session:', e);
      }
      notifyCrmAuthChanged();
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Error verificando contraseña de asesor.' };
    }
  };

  const handleLogOut = async () => {
    try {
      localStorage.removeItem('crm_advisor_session');
    } catch (e) {
      // ignore
    }
    setUser(null);
    notifyCrmAuthChanged();
    try {
      await firebaseLogOut();
    } catch (e) {}
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        loginAsAdmin,
        loginWithCustomUser,
        loginWithDirectSession,
        loginWithGmail,
        loginWithAdvisorPassword,
        loginWithEmergencyPin,
        verifyWithMasterPin,
        logOut: handleLogOut,
        isAuthorizedEmail: isEmailAuthorizedForCrm,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

