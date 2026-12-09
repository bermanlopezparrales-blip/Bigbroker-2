import React, { createContext, useContext, useState, useEffect } from 'react';
import { AgencySettings, AgentProfile } from '../types';
import {
  DEFAULT_AGENCY_SETTINGS,
  DEFAULT_AGENTS,
  getLocalAgencySettings,
  saveAgencySettings,
  subscribeAgencySettings,
  normalizeAgencySettings,
} from '../services/agencySettingsService';
import { applyTheme } from '../services/themeService';

interface AgencySettingsContextType {
  settings: AgencySettings;
  updateSettings: (newSettings: Partial<AgencySettings>) => Promise<void>;
  updateAgent: (agentId: string, updatedFields: Partial<AgentProfile>) => Promise<void>;
  addAgent: (newAgent: Omit<AgentProfile, 'id'>) => Promise<void>;
  deleteAgent: (agentId: string) => Promise<void>;
  resetToDefault: () => Promise<void>;
}

const AgencySettingsContext = createContext<AgencySettingsContextType>({
  settings: DEFAULT_AGENCY_SETTINGS,
  updateSettings: async () => {},
  updateAgent: async () => {},
  addAgent: async () => {},
  deleteAgent: async () => {},
  resetToDefault: async () => {},
});

export const AgencySettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [settings, setSettings] = useState<AgencySettings>(() => normalizeAgencySettings(getLocalAgencySettings()));

  useEffect(() => {
    const unsubscribe = subscribeAgencySettings((newSettings) => {
      const normalized = normalizeAgencySettings(newSettings);
      setSettings(normalized);
      if (normalized?.themeId) {
        applyTheme(normalized.themeId);
      }
    });
    return () => unsubscribe();
  }, []);

  // Ensure current local/initial theme is also applied immediately
  useEffect(() => {
    if (settings?.themeId) {
      applyTheme(settings.themeId);
    }
  }, [settings?.themeId]);

  // Actualizar dinámicamente el título en la pestaña del navegador según la identidad de marca o BrokerFlow
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const rawName = settings?.agencyName?.trim();
      const isTerravia = !rawName || /terra(v|b)ia/i.test(rawName);

      let brandTitle = 'BrokerFlow';
      if (!isTerravia && rawName && rawName.toLowerCase() !== 'brokerflow' && rawName.toLowerCase() !== 'bigbroker') {
        // La marca personalizada que el usuario colocó en el módulo de identidad (ej: "Berman Bienes Raíces", "Prosperidad Inmobiliaria")
        brandTitle = rawName;
      } else if (typeof window !== 'undefined' && window.location && window.location.hostname) {
        // Si no hay marca modificada pero estamos en un dominio personalizado (ej: prosperidadinmobiliaria.com)
        const host = window.location.hostname.toLowerCase();
        if (host.includes('prosperidadinmobiliaria')) {
          brandTitle = 'Prosperidad Inmobiliaria';
        } else if (host !== 'localhost' && host !== '127.0.0.1' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
          const parts = host.replace(/^www\./, '').split('.');
          if (parts[0]) {
            brandTitle = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
          }
        }
      }

      document.title = brandTitle;
    }
  }, [settings?.agencyName]);

  // Actualizar dinámicamente el favicon y el icono móvil de la pestaña con el logotipo de la marca
  useEffect(() => {
    if (typeof document !== 'undefined' && settings?.logoUrl) {
      const logo = settings.logoUrl.trim();
      if (logo) {
        // Actualizar o crear todos los links con rel='icon' o rel='shortcut icon'
        let iconLinks = document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']");
        if (iconLinks.length === 0) {
          const newLink = document.createElement('link');
          newLink.rel = 'icon';
          document.head.appendChild(newLink);
          iconLinks = document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']");
        }
        iconLinks.forEach((link) => {
          link.href = logo;
        });

        // Actualizar o crear apple-touch-icon para dispositivos iOS Safari / iPhone
        let appleIcon = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
        if (!appleIcon) {
          appleIcon = document.createElement('link');
          appleIcon.rel = 'apple-touch-icon';
          document.head.appendChild(appleIcon);
        }
        appleIcon.href = logo;
      }
    }
  }, [settings?.logoUrl]);

  const updateSettings = async (newSettings: Partial<AgencySettings>) => {
    if (newSettings.themeId) {
      applyTheme(newSettings.themeId);
    }
    const updated: AgencySettings = normalizeAgencySettings({
      ...settings,
      ...newSettings,
    });
    setSettings(updated);
    await saveAgencySettings(updated);
  };

  const updateAgent = async (agentId: string, updatedFields: Partial<AgentProfile>) => {
    const currentAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS;
    const updatedAgents = currentAgents.map((agent) =>
      agent.id === agentId ? { ...agent, ...updatedFields } : agent
    );
    await updateSettings({ agents: updatedAgents });
  };

  const addAgent = async (newAgentData: Omit<AgentProfile, 'id'>) => {
    const currentAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS;
    const id = `agent-${Date.now()}`;
    const newAgent: AgentProfile = {
      ...newAgentData,
      id,
      displayOrder: currentAgents.length + 1,
    };
    const updatedAgents = [...currentAgents, newAgent];
    await updateSettings({ agents: updatedAgents });
  };

  const deleteAgent = async (agentId: string) => {
    const currentAgents = Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS;
    const updatedAgents = currentAgents.filter((a) => a.id !== agentId);
    await updateSettings({ agents: updatedAgents });
  };

  const resetToDefault = async () => {
    setSettings(DEFAULT_AGENCY_SETTINGS);
    await saveAgencySettings(DEFAULT_AGENCY_SETTINGS);
  };

  return (
    <AgencySettingsContext.Provider
      value={{
        settings,
        updateSettings,
        updateAgent,
        addAgent,
        deleteAgent,
        resetToDefault,
      }}
    >
      {children}
    </AgencySettingsContext.Provider>
  );
};

export const useAgencySettings = () => useContext(AgencySettingsContext);
