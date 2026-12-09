import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Edit2,
  Phone,
  Mail,
  Check,
  Globe,
  ExternalLink,
  ShieldCheck,
  ShieldAlert,
  Crown,
  Award,
  User,
  Sparkles,
  MessageSquare,
  FileText,
  Layers,
  Eye,
  EyeOff,
  Handshake,
  Building2,
  KeyRound,
  Lock,
  QrCode,
  Palette,
  Share2,
  Instagram,
  Facebook,
  Linkedin,
  Youtube,
  Twitter,
  RefreshCw,
  DollarSign,
} from 'lucide-react';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useLanguage } from '../../context/LanguageContext';
import { AgentProfile, AgencyServiceItem, AgencyPartner, SubscriptionTier, SUBSCRIPTION_PLANS } from '../../types';
import { ImagePickerModal } from '../common/ImagePickerModal';
import { ThemeSelector } from '../theme/ThemeSelector';
import { reassignPropertiesFromDeletedAgent } from '../../services/propertiesService';
import { reassignClientsFromDeletedAgent } from '../../services/clientDirectory';
import { DEFAULT_AGENCY_SERVICES, DEFAULT_AGENCY_PARTNERS, DEFAULT_AGENTS, DEFAULT_AGENCY_SOCIAL_LINKS } from '../../services/agencySettingsService';
import { useExchangeRate, invalidateAndRefreshExchangeRate } from '../../services/currency';
import { WhatsAppAdvisorQrModal } from './whatsapp/WhatsAppAdvisorQrModal';
import {
  getAuthorizedCrmEmails,
  addAuthorizedCrmEmail,
  removeAuthorizedCrmEmail,
  getEmergencyPin,
  saveEmergencyPin,
  getAdvisorPassword,
  saveAdvisorPassword,
  DEFAULT_AUTHORIZED_CRM_EMAILS,
  DEFAULT_EMERGENCY_PIN,
} from '../../services/crmAuthAccessService';
import {
  translateTextToEnglish,
  autoTranslateToEnglishSync,
  syncTranslateBrandSettings,
} from '../../services/brandAutoTranslationService';

export const BrandIdentityManager: React.FC = () => {
  const { settings, updateSettings, resetToDefault } = useAgencySettings();
  const { language } = useLanguage();
  const isEn = language === 'en';

  // Local draft state for smooth editing before saving
  const [formData, setFormData] = useState(settings);
  const [isSavedToast, setIsSavedToast] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const isFormDirty = React.useRef(false);

  // Estados de Control de Acceso y Correos Asignados
  const [authorizedEmails, setAuthorizedEmails] = useState<string[]>(() => getAuthorizedCrmEmails());
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailActionMsg, setEmailActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [emergencyPinVal, setEmergencyPinVal] = useState<string>(() => getEmergencyPin());
  const [showPinInSettings, setShowPinInSettings] = useState(false);
  const [pinStatusMsg, setPinStatusMsg] = useState<string | null>(null);
  const [advisorPasswordVal, setAdvisorPasswordVal] = useState<string>(() => getAdvisorPassword());
  const [showAdvisorPassword, setShowAdvisorPassword] = useState(false);
  const [advisorPasswordStatusMsg, setAdvisorPasswordStatusMsg] = useState<string | null>(null);
  const [isSavingAgencySocials, setIsSavingAgencySocials] = useState(false);

  // Estado del Tipo de Cambio BAC San José (Paso 3: vista en vivo + ajuste opcional)
  const liveExchange = useExchangeRate();
  const [exMode, setExMode] = useState<'auto' | 'manual'>(() =>
    settings?.exchangeRateMode === 'manual' ? 'manual' : 'auto'
  );
  const [exManualRate, setExManualRate] = useState<string>(() =>
    settings?.manualExchangeRate ? String(settings.manualExchangeRate) : String(liveExchange.bacVentaRate || liveExchange.rate || 455)
  );
  const [exMargin, setExMargin] = useState<string>(() =>
    typeof settings?.exchangeRateMargin === 'number' ? String(settings.exchangeRateMargin) : '0'
  );
  const [isSyncingExchange, setIsSyncingExchange] = useState(false);
  const [exchangeSavedMsg, setExchangeSavedMsg] = useState<string | null>(null);

  // Estado para Modal de Código QR WhatsApp por Asesor
  const [isAdvisorQrModalOpen, setIsAdvisorQrModalOpen] = useState(false);
  const [selectedAgentForQr, setSelectedAgentForQr] = useState<string | undefined>();

  // Modal for image picking
  const [imagePickerTarget, setImagePickerTarget] = useState<'logo' | 'logoFooter' | 'agent' | 'partner' | null>(null);
  const [activeAgentEditingId, setActiveAgentEditingId] = useState<string | null>(null);

  // Partner modal / editor state
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [currentPartnerForm, setCurrentPartnerForm] = useState<Partial<AgencyPartner>>({
    name: '',
    logoUrl: '',
    description: '',
    websiteUrl: '',
    category: 'Financiamiento Hipotecario',
    active: true,
  });

  // Agent modal / editor state
  const [isAgentModalOpen, setIsAgentModalOpen] = useState(false);
  const [currentAgentForm, setCurrentAgentForm] = useState<Partial<AgentProfile>>({
    name: '',
    role: '',
    roleEn: '',
    description: '',
    descriptionEn: '',
    phoneWhatsapp: '',
    email: '',
    photoUrl: '',
    techBadge: 'Asesor Certificado',
    active: true,
  });

  // Sync formData when settings change externally (only if user hasn't made uncommitted edits)
  React.useEffect(() => {
    if (settings && !isFormDirty.current) {
      setFormData(settings);
    }
  }, [settings]);

  // Fallback seguro de asesores para evitar excepciones runtime si formData.agents viene nulo o indefinido
  const safeAgentsList = Array.isArray(formData?.agents) && formData.agents.length > 0
    ? formData.agents
    : (Array.isArray(settings?.agents) && settings.agents.length > 0 ? settings.agents : DEFAULT_AGENTS);

  const handleSyncTranslateAll = async () => {
    setIsTranslating(true);
    try {
      const fullyTranslated = await syncTranslateBrandSettings(formData);
      setFormData(fullyTranslated);
      isFormDirty.current = true;
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    } finally {
      setIsTranslating(false);
    }
  };

  const sloganTranslateTimer = React.useRef<any>(null);
  const taglineTranslateTimer = React.useRef<any>(null);

  const handleSloganEsChange = (val: string) => {
    isFormDirty.current = true;
    const fastEn = autoTranslateToEnglishSync(val);
    setFormData((prev) => ({
      ...prev,
      mainSloganEs: val,
      mainSloganEn: fastEn || prev.mainSloganEn,
    }));

    if (sloganTranslateTimer.current) clearTimeout(sloganTranslateTimer.current);
    if (val.trim().length > 2) {
      sloganTranslateTimer.current = setTimeout(async () => {
        try {
          const neuralEn = await translateTextToEnglish(val);
          if (neuralEn) {
            setFormData((prev) => ({
              ...prev,
              mainSloganEn: neuralEn,
            }));
          }
        } catch (_) {}
      }, 200);
    }
  };

  const handleTaglineEsChange = (val: string) => {
    isFormDirty.current = true;
    const fastEn = autoTranslateToEnglishSync(val);
    setFormData((prev) => ({
      ...prev,
      taglineEs: val,
      taglineEn: fastEn || prev.taglineEn,
    }));

    if (taglineTranslateTimer.current) clearTimeout(taglineTranslateTimer.current);
    if (val.trim().length > 2) {
      taglineTranslateTimer.current = setTimeout(async () => {
        try {
          const neuralEn = await translateTextToEnglish(val);
          if (neuralEn) {
            setFormData((prev) => ({
              ...prev,
              taglineEn: neuralEn,
            }));
          }
        } catch (_) {}
      }, 200);
    }
  };

  const handleFooterDescriptionEsChange = (val: string) => {
    isFormDirty.current = true;
    const autoEn = autoTranslateToEnglishSync(val);
    setFormData((prev) => ({
      ...prev,
      footerDescriptionEs: val,
      footerDescriptionEn: autoEn,
    }));
  };

  const handleFooterCoverageEsChange = (val: string) => {
    isFormDirty.current = true;
    const autoEn = autoTranslateToEnglishSync(val);
    setFormData((prev) => ({
      ...prev,
      footerCoverageEs: val,
      footerCoverageEn: autoEn,
    }));
  };

  const handleFooterDisclaimerEsChange = (val: string) => {
    isFormDirty.current = true;
    const autoEn = autoTranslateToEnglishSync(val);
    setFormData((prev) => ({
      ...prev,
      footerDisclaimerEs: val,
      footerDisclaimerEn: autoEn,
    }));
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    // Auto-translate any missing or un-updated English fields automatically
    const fullyTranslated = await syncTranslateBrandSettings(formData);
    setFormData(fullyTranslated);
    await updateSettings(fullyTranslated);
    isFormDirty.current = false;
    setIsSaving(false);
    setIsSavedToast(true);
    setTimeout(() => setIsSavedToast(false), 3000);
  };

  const handleResetDefaults = async () => {
    if (window.confirm('¿Está seguro de restablecer los nombres, logo, eslogan y agentes oficiales a los valores predeterminados?')) {
      await resetToDefault();
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
    }
  };

  const openImagePickerForLogo = () => {
    setImagePickerTarget('logo');
  };

  const openImagePickerForAgent = (agentId: string) => {
    setActiveAgentEditingId(agentId);
    setImagePickerTarget('agent');
  };

  // Manejo de Control de Acceso y Correos Asignados
  const handleAddEmail = (e: React.FormEvent) => {
    e.preventDefault();
    setEmailActionMsg(null);
    if (!newEmailInput.trim()) return;
    const res = addAuthorizedCrmEmail(newEmailInput);
    if (res.success) {
      setAuthorizedEmails(res.emails);
      setNewEmailInput('');
      setEmailActionMsg({ type: 'success', text: res.message });
      setTimeout(() => setEmailActionMsg(null), 4000);
    } else {
      setEmailActionMsg({ type: 'error', text: res.message });
    }
  };

  const handleRemoveEmail = (targetEmail: string) => {
    setEmailActionMsg(null);
    if (window.confirm(`¿Desea revocar el acceso al CRM para el correo ${targetEmail}?`)) {
      const res = removeAuthorizedCrmEmail(targetEmail);
      if (res.success) {
        setAuthorizedEmails(res.emails);
        setEmailActionMsg({ type: 'success', text: res.message });
        setTimeout(() => setEmailActionMsg(null), 4000);
      } else {
        setEmailActionMsg({ type: 'error', text: res.message });
      }
    }
  };

  const handleSavePin = () => {
    setPinStatusMsg(null);
    const res = saveEmergencyPin(emergencyPinVal);
    if (res.success) {
      setFormData((prev) => ({ ...prev, emergencyPin: emergencyPinVal }));
      updateSettings({ emergencyPin: emergencyPinVal }).catch(() => {});
      setPinStatusMsg('✓ PIN de emergencia actualizado exitosamente.');
      setTimeout(() => setPinStatusMsg(null), 3000);
    } else {
      setPinStatusMsg(`⚠️ ${res.message}`);
    }
  };

  const handleSaveAdvisorPassword = () => {
    setAdvisorPasswordStatusMsg(null);
    const res = saveAdvisorPassword(advisorPasswordVal);
    if (res.success) {
      setFormData((prev) => ({ ...prev, advisorPassword: advisorPasswordVal }));
      updateSettings({ advisorPassword: advisorPasswordVal }).catch(() => {});
      setAdvisorPasswordStatusMsg('✓ Contraseña de acceso del asesor actualizada exitosamente.');
      setTimeout(() => setAdvisorPasswordStatusMsg(null), 3000);
    } else {
      setAdvisorPasswordStatusMsg(`⚠️ ${res.message}`);
    }
  };

  const handleSaveAgencySocials = async () => {
    setIsSavingAgencySocials(true);
    try {
      await updateSettings({ socialLinks: formData.socialLinks });
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 2500);
    } catch (err) {
      console.error('Error guardando redes de la agencia:', err);
    } finally {
      setIsSavingAgencySocials(false);
    }
  };

  const handleImageSelected = async (url: string) => {
    const currentTarget = imagePickerTarget;
    setImagePickerTarget(null);

    if (currentTarget === 'logo') {
      const updated = { ...formData, logoUrl: url };
      setFormData(updated);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
      updateSettings({ logoUrl: url }).catch((err) => console.warn('Error auto-guardando logo:', err));
    } else if (currentTarget === 'logoFooter') {
      const updated = { ...formData, logoFooterUrl: url };
      setFormData(updated);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
      updateSettings({ logoFooterUrl: url }).catch((err) => console.warn('Error auto-guardando logo footer:', err));
    } else if (currentTarget === 'agent') {
      if (isAgentModalOpen) {
        setCurrentAgentForm((prev) => ({ ...prev, photoUrl: url }));
      } else if (activeAgentEditingId) {
        const updatedAgents = (Array.isArray(formData.agents) ? formData.agents : safeAgentsList).map((a) =>
          a.id === activeAgentEditingId ? { ...a, photoUrl: url, avatarUrl: url } : a
        );
        setFormData((prev) => ({
          ...prev,
          agents: updatedAgents,
        }));
        setIsSavedToast(true);
        setTimeout(() => setIsSavedToast(false), 3000);
        updateSettings({ agents: updatedAgents }).catch((err) => console.warn('Error auto-guardando foto asesor:', err));
      }
    } else if (currentTarget === 'partner') {
      setCurrentPartnerForm((prev) => ({ ...prev, logoUrl: url }));
    }
  };

  const handleOpenAddAgent = () => {
    const hasAnyMaster = safeAgentsList.some((a) => a.isMaster);
    setCurrentAgentForm({
      id: `agent-${Date.now()}`,
      name: '',
      role: 'Asesor Inmobiliario',
      roleEn: 'Real Estate Advisor',
      description: 'Asesor profesional especializado en la cartera inmobiliaria y atención a clientes.',
      descriptionEn: 'Professional real estate advisor specialized in portfolio management and bespoke client service.',
      phoneWhatsapp: formData.generalWhatsapp || '50670255586',
      email: '',
      photoUrl: '',
      techBadge: !hasAnyMaster ? 'Asesor Maestro' : 'Asesor Certificado',
      isPrimary: !hasAnyMaster,
      isMaster: !hasAnyMaster,
      active: true,
      displayOrder: safeAgentsList.length + 1,
      showInPublicWeb: true,
      socialLinks: {
        instagram: '',
        instagramVisible: true,
        facebook: '',
        facebookVisible: true,
        linkedin: '',
        linkedinVisible: true,
        tiktok: '',
        tiktokVisible: true,
        youtube: '',
        youtubeVisible: true,
        twitter: '',
        twitterVisible: true,
        website: '',
        websiteVisible: true,
        customList: [],
      },
    });
    setIsAgentModalOpen(true);
  };

  const handleOpenEditAgent = (agent: AgentProfile) => {
    const raw = agent.socialLinks;
    setCurrentAgentForm({
      ...agent,
      isMaster: Boolean(agent.isMaster),
      isPrimary: Boolean(agent.isMaster || agent.isPrimary),
      showInPublicWeb: agent.showInPublicWeb !== false,
      socialLinks: {
        instagram: raw?.instagram || '',
        instagramVisible: raw?.instagramVisible !== false,
        facebook: raw?.facebook || '',
        facebookVisible: raw?.facebookVisible !== false,
        linkedin: raw?.linkedin || '',
        linkedinVisible: raw?.linkedinVisible !== false,
        tiktok: raw?.tiktok || '',
        tiktokVisible: raw?.tiktokVisible !== false,
        youtube: raw?.youtube || '',
        youtubeVisible: raw?.youtubeVisible !== false,
        twitter: raw?.twitter || '',
        twitterVisible: Boolean(raw?.twitterVisible),
        website: raw?.website || '',
        websiteVisible: Boolean(raw?.websiteVisible),
        customList: Array.isArray(raw?.customList) ? [...raw.customList] : [],
      },
    });
    setIsAgentModalOpen(true);
  };

  const handleTogglePublicWebVisibility = async (agentId: string) => {
    const updatedAgents = safeAgentsList.map((a) =>
      a.id === agentId ? { ...a, showInPublicWeb: a.showInPublicWeb === false ? true : false } : a
    );
    setFormData((prev) => ({ ...prev, agents: updatedAgents }));
    try {
      await updateSettings({ agents: updatedAgents });
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 2000);
    } catch (err) {
      console.error('Error actualizando visibilidad del asesor:', err);
    }
  };

  const handleSetAllAgentsPublicWebVisibility = async (showAll: boolean) => {
    const updatedAgents = safeAgentsList.map((a) => ({
      ...a,
      showInPublicWeb: showAll,
    }));
    setFormData((prev) => ({ ...prev, agents: updatedAgents }));
    try {
      await updateSettings({ agents: updatedAgents });
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 2000);
    } catch (err) {
      console.error('Error actualizando visibilidad de asesores:', err);
    }
  };

  const handleSetMasterAgent = async (agentId: string) => {
    const targetAgent = safeAgentsList.find((a) => a.id === agentId);
    if (!targetAgent) return;
    if (targetAgent.isMaster) {
      alert(`"${targetAgent.name}" ya es el Asesor Maestro de la agencia.`);
      return;
    }

    const confirmChange = window.confirm(
      `¿Desea designar a "${targetAgent.name}" como el nuevo Asesor Maestro de la agencia?\n\n` +
      `👑 Este asesor pasará a ser el usuario titular obligatorio del CRM. Si otros asesores son eliminados, sus propiedades y captaciones se reasignarán automáticamente a él.`
    );
    if (!confirmChange) return;

    const updatedAgents = safeAgentsList.map((a) => {
      const isTarget = a.id === agentId;
      return {
        ...a,
        isMaster: isTarget,
        isPrimary: isTarget,
        techBadge: isTarget
          ? (a.techBadge?.includes('Maestro') ? a.techBadge : 'Asesor Maestro')
          : (a.techBadge?.includes('Maestro') ? 'Asesor Certificado' : a.techBadge),
      };
    });

    const updatedSettings = {
      ...formData,
      agents: updatedAgents,
    };
    setFormData(updatedSettings);

    try {
      await updateSettings(updatedSettings);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3000);
      alert(`✓ "${targetAgent.name}" ha sido designado como Asesor Maestro de la agencia.`);
    } catch (err) {
      console.error('Error designando asesor maestro:', err);
    }
  };

  const handleSaveAgentModal = async () => {
    if (!currentAgentForm.name?.trim()) {
      alert('Por favor ingrese el nombre del agente.');
      return;
    }

    const cleanWhatsapp = (currentAgentForm.phoneWhatsapp || '').replace(/\D/g, '');
    const isNew = !formData.agents.some((a) => a.id === currentAgentForm.id);
    const willBeMaster = Boolean(currentAgentForm.isMaster);

    // Validación de Límites por Nivel de Suscripción SaaS (BigBroker)
    const currentPlan: SubscriptionTier = (formData.subscriptionPlan as SubscriptionTier) || 'master';
    const planConfig = SUBSCRIPTION_PLANS[currentPlan] || SUBSCRIPTION_PLANS.master;
    const maxUsers = formData.maxAllowedUsers || planConfig.maxUsers;

    if (isNew && formData.agents.length >= maxUsers) {
      alert(
        `⚠️ LÍMITE DE USUARIOS POR SUSCRIPCIÓN ALCANZADO:\n\n` +
        `Tu cuenta actual está asignada al plan "${planConfig.name}" (${planConfig.badge}), el cual autoriza un máximo de ${maxUsers} asesor(es) en el sistema.\n\n` +
        `Para registrar más asesores sin sobrecargar la capacidad del servidor, actualice el nivel de suscripción:\n` +
        `• Nivel Senior: 1 usuario por suscripción\n` +
        `• Nivel Master: 3 usuarios por suscripción\n` +
        `• Nivel Pro: 6 usuarios por suscripción\n` +
        `• Nivel ProMaster: 10 usuarios por suscripción`
      );
      return;
    }

    const newAgent: AgentProfile = {
      id: currentAgentForm.id || `agent-${Date.now()}`,
      name: currentAgentForm.name.trim(),
      role: currentAgentForm.role?.trim() || 'Asesor Inmobiliario',
      roleEn: currentAgentForm.roleEn?.trim() || 'Real Estate Advisor',
      description: currentAgentForm.description?.trim() || '',
      descriptionEn: currentAgentForm.descriptionEn?.trim() || '',
      phoneWhatsapp: cleanWhatsapp || '50670255586',
      phone: `+${cleanWhatsapp || '50670255586'}`,
      email: currentAgentForm.email?.trim() || '',
      photoUrl: currentAgentForm.photoUrl || '',
      avatarUrl: currentAgentForm.photoUrl || '',
      techBadge: currentAgentForm.techBadge || (willBeMaster ? 'Asesor Maestro' : 'Asesor Certificado'),
      isPrimary: willBeMaster || Boolean(currentAgentForm.isPrimary),
      isMaster: willBeMaster,
      active: currentAgentForm.active !== false,
      displayOrder: currentAgentForm.displayOrder || safeAgentsList.length + 1,
      showInPublicWeb: currentAgentForm.showInPublicWeb !== false,
      slug: currentAgentForm.slug?.trim() || undefined,
      department: currentAgentForm.department?.trim() || undefined,
      officeAddress: currentAgentForm.officeAddress?.trim() || undefined,
      coverUrl: currentAgentForm.coverUrl?.trim() || undefined,
      socialLinks: {
        instagram: (currentAgentForm.socialLinks?.instagram || '').trim(),
        instagramVisible: currentAgentForm.socialLinks?.instagramVisible !== false,
        facebook: (currentAgentForm.socialLinks?.facebook || '').trim(),
        facebookVisible: currentAgentForm.socialLinks?.facebookVisible !== false,
        linkedin: (currentAgentForm.socialLinks?.linkedin || '').trim(),
        linkedinVisible: currentAgentForm.socialLinks?.linkedinVisible !== false,
        tiktok: (currentAgentForm.socialLinks?.tiktok || '').trim(),
        tiktokVisible: currentAgentForm.socialLinks?.tiktokVisible !== false,
        youtube: (currentAgentForm.socialLinks?.youtube || '').trim(),
        youtubeVisible: currentAgentForm.socialLinks?.youtubeVisible !== false,
        twitter: (currentAgentForm.socialLinks?.twitter || '').trim(),
        twitterVisible: Boolean(currentAgentForm.socialLinks?.twitterVisible),
        website: (currentAgentForm.socialLinks?.website || '').trim(),
        websiteVisible: Boolean(currentAgentForm.socialLinks?.websiteVisible),
        customList: Array.isArray(currentAgentForm.socialLinks?.customList) ? currentAgentForm.socialLinks.customList : [],
      },
    };

    let updatedAgents: AgentProfile[];
    if (willBeMaster) {
      // Reassign master to this agent and remove master from all others
      updatedAgents = safeAgentsList.map((a) => {
        if (a.id === newAgent.id) return newAgent;
        return {
          ...a,
          isMaster: false,
          isPrimary: false,
          techBadge: a.techBadge === 'Asesor Maestro' ? 'Asesor Certificado' : a.techBadge,
        };
      });
      if (isNew) {
        updatedAgents.push(newAgent);
      }
    } else {
      // If editing an existing agent that was master, check that another master exists
      const wasMaster = safeAgentsList.find((a) => a.id === newAgent.id)?.isMaster;
      const otherMasterExists = safeAgentsList.some((a) => a.id !== newAgent.id && a.isMaster);
      if (wasMaster && !otherMasterExists) {
        alert('⚠️ La agencia requiere obligatoriamente al menos un Asesor Maestro. Debe asignar a otro asesor como Maestro antes de retirar este rango.');
        return;
      }
      updatedAgents = safeAgentsList.some((a) => a.id === newAgent.id)
        ? safeAgentsList.map((a) => (a.id === newAgent.id ? newAgent : a))
        : [...safeAgentsList, newAgent];
    }

    // Ensure at least one agent is designated as master
    if (!updatedAgents.some((a) => a.isMaster) && updatedAgents.length > 0) {
      updatedAgents[0].isMaster = true;
      updatedAgents[0].isPrimary = true;
    }

    const updatedSettings = {
      ...formData,
      agents: updatedAgents,
    };
    setFormData(updatedSettings);
    setIsAgentModalOpen(false);

    try {
      await updateSettings(updatedSettings);
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 2500);
    } catch (err) {
      console.error('Error guardando asesor:', err);
    }
  };

  const handleDeleteAgent = async (agentId: string) => {
    const agentToDelete = formData.agents.find((a) => a.id === agentId);
    if (!agentToDelete) return;

    // Restricción 1: Un Asesor Maestro NO puede ser eliminado
    if (agentToDelete.isMaster) {
      alert(
        '⚠️ NO ES POSIBLE ELIMINAR AL ASESOR MAESTRO:\n\n' +
        'La agencia requiere obligatoriamente un Asesor Maestro como usuario titular y receptor de inventario.\n\n' +
        'Para eliminar este asesor, primero designe a otro asesor como Asesor Maestro haciendo clic en el botón de la corona (👑).'
      );
      return;
    }

    // Restricción 2: Debe haber al menos un asesor registrado
    if (formData.agents.length <= 1) {
      alert('⚠️ No es posible eliminar al único asesor registrado. La agencia requiere al menos un Asesor Maestro.');
      return;
    }

    // Identificar al asesor maestro que heredará las propiedades
    const masterAgent = formData.agents.find((a) => a.isMaster) || formData.agents[0];

    const confirmMsg =
      `¿Está seguro de eliminar al asesor "${agentToDelete.name}"?\n\n` +
      `⚠️ REASIGNACIÓN AUTOMÁTICA EN EL CRM:\n` +
      `Todas las propiedades asignadas a este asesor en el catálogo del CRM serán reasignadas automáticamente al Asesor Maestro:\n` +
      `👉 "${masterAgent.name}" (${masterAgent.role}).\n\n` +
      `¿Desea proceder con la eliminación?`;

    if (!window.confirm(confirmMsg)) {
      return;
    }

    try {
      // 1. Reasignar todas las propiedades del asesor eliminado al Asesor Maestro en el CRM
      const reassignResult = reassignPropertiesFromDeletedAgent(
        agentId,
        agentToDelete.name,
        masterAgent
      );

      // 2. Reasignar clientes en el directorio hacia el Asesor Maestro
      await reassignClientsFromDeletedAgent(
        agentToDelete.name,
        masterAgent.name
      );

      // 3. Remover el asesor de la lista de la agencia
      const remainingAgents = formData.agents.filter((a) => a.id !== agentId);

      // Garantizar que la lista resultante mantenga un asesor maestro
      if (!remainingAgents.some((a) => a.isMaster) && remainingAgents.length > 0) {
        remainingAgents[0].isMaster = true;
        remainingAgents[0].isPrimary = true;
      }

      const updatedSettings = {
        ...formData,
        agents: remainingAgents,
      };

      setFormData(updatedSettings);
      await updateSettings(updatedSettings);

      // 4. Feedback visual y notificación
      setIsSavedToast(true);
      setTimeout(() => setIsSavedToast(false), 3500);

      const noticeExtra = reassignResult.reallocatedCount > 0
        ? ` Se reasignaron ${reassignResult.reallocatedCount} propiedad(es) al Asesor Maestro "${masterAgent.name}".`
        : ' No tenía propiedades asignadas.';

      alert(`✓ Asesor "${agentToDelete.name}" eliminado con éxito.${noticeExtra}`);
    } catch (error) {
      console.error('Error eliminando asesor y reasignando propiedades:', error);
      alert('Ocurrió un problema al procesar la eliminación del asesor.');
    }
  };

  const handleToggleService = (serviceId: string) => {
    const list = formData.customServices || DEFAULT_AGENCY_SERVICES;
    const updated = list.map((s) => (s.id === serviceId ? { ...s, enabled: !s.enabled } : s));
    setFormData({ ...formData, customServices: updated });
  };

    const handleUpdateServiceField = (
    serviceId: string,
    field: 'name' | 'nameEn' | 'description' | 'descriptionEn',
    val: string
  ) => {
    isFormDirty.current = true;
    const list = formData.customServices || DEFAULT_AGENCY_SERVICES;
    const updated = list.map((s) => (s.id === serviceId ? { ...s, [field]: val } : s));
    setFormData({ ...formData, customServices: updated });
  };

  const handleAutoTranslateService = (serviceId: string) => {
    isFormDirty.current = true;
    const list = formData.customServices || DEFAULT_AGENCY_SERVICES;
    const target = list.find((s) => s.id === serviceId);
    if (!target) return;
    const nameEn = autoTranslateToEnglishSync(target.name);
    const descriptionEn = autoTranslateToEnglishSync(target.description);
    const updated = list.map((s) => (s.id === serviceId ? { ...s, nameEn, descriptionEn } : s));
    setFormData({ ...formData, customServices: updated });
  };

  const handleAddCustomService = () => {
    const list = formData.customServices || DEFAULT_AGENCY_SERVICES;
    const newService: AgencyServiceItem = {
      id: `srv-${Date.now()}`,
      name: 'Nuevo Servicio Inmobiliario',
      description: 'Descripción breve del servicio para el cliente propietario o comprador...',
      enabled: true,
    };
    setFormData({ ...formData, customServices: [...list, newService] });
  };

  const handleDeleteCustomService = (serviceId: string) => {
    const list = formData.customServices || DEFAULT_AGENCY_SERVICES;
    setFormData({ ...formData, customServices: list.filter((s) => s.id !== serviceId) });
  };

  // Partners & Aliados Handlers
  const handleOpenAddPartner = () => {
    setCurrentPartnerForm({
      id: `partner-${Date.now()}`,
      name: '',
      logoUrl: '',
      description: '',
      websiteUrl: '',
      category: 'Financiamiento Hipotecario',
      active: true,
      displayOrder: (formData.partners?.length || 0) + 1,
    });
    setIsPartnerModalOpen(true);
  };

  const handleOpenEditPartner = (partner: AgencyPartner) => {
    setCurrentPartnerForm({ ...partner });
    setIsPartnerModalOpen(true);
  };

  const handleSavePartnerModal = () => {
    if (!currentPartnerForm.name?.trim()) {
      alert('Por favor ingrese el nombre del Partner o Aliado.');
      return;
    }

    const existingPartners = formData.partners || [];
    const exists = existingPartners.some((p) => p.id === currentPartnerForm.id);

    const updatedPartner: AgencyPartner = {
      id: currentPartnerForm.id || `partner-${Date.now()}`,
      name: currentPartnerForm.name.trim(),
      logoUrl: currentPartnerForm.logoUrl?.trim() || '',
      description: currentPartnerForm.description?.trim() || '',
      descriptionEn: (currentPartnerForm as any).descriptionEn?.trim() || autoTranslateToEnglishSync(currentPartnerForm.description?.trim() || ''),
      websiteUrl: currentPartnerForm.websiteUrl?.trim() || '',
      category: currentPartnerForm.category?.trim() || 'Socio Estratégico',
      categoryEn: autoTranslateToEnglishSync(currentPartnerForm.category?.trim() || 'Socio Estratégico'),
      active: currentPartnerForm.active !== false,
      displayOrder: currentPartnerForm.displayOrder ?? (existingPartners.length + 1),
    };

    let newPartnersList: AgencyPartner[];
    if (exists) {
      newPartnersList = existingPartners.map((p) => (p.id === updatedPartner.id ? updatedPartner : p));
    } else {
      newPartnersList = [...existingPartners, updatedPartner];
    }

    setFormData((prev) => ({
      ...prev,
      partners: newPartnersList,
    }));
    setIsPartnerModalOpen(false);
  };

  const handleDeletePartner = (id: string, name: string) => {
    if (window.confirm(`¿Desea eliminar a "${name}" de los partners del portal web público?`)) {
      setFormData((prev) => ({
        ...prev,
        partners: (prev.partners || []).filter((p) => p.id !== id),
      }));
    }
  };

  const handleTogglePartner = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      partners: (prev.partners || []).map((p) =>
        p.id === id ? { ...p, active: !p.active } : p
      ),
    }));
  };

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {isSavedToast && (
        <div className="fixed top-20 right-4 z-50 bg-[var(--bg-surface-raised)] border border-[#00FF88]/40 text-[var(--text-primary)] px-4 py-3 rounded-xl shadow-[0_10px_30px_rgba(0,0,0,0.4)] flex items-center gap-2 text-xs animate-in fade-in slide-in-from-top-2 duration-200">
          <Check className="w-4 h-4 text-[#00FF88]" />
          <span>¡Personalización de marca, logotipo y agentes guardada con éxito!</span>
        </div>
      )}

      {/* Submodule Header & Quick Save Bar */}
      <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0 shadow-sm">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif-luxury text-lg sm:text-xl font-normal text-[var(--text-primary)]">
                Personalización de Marca & Agentes
              </h2>
              <span className="text-[9px] bg-[#D4AF37]/20 text-[#D4AF37] font-mono px-2 py-0.5 rounded-full font-bold">
                EN VIVO
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] font-light mt-0.5">
              Modifique el logotipo superior izquierdo, nombre comercial, eslogan del portal para visitantes y ficha de cada agente inmobiliario.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full md:w-auto shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleSyncTranslateAll}
            disabled={isTranslating}
            className="flex-1 md:flex-none py-2 px-3.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
            title="Traduce y sincroniza automáticamente toda la información de la marca al inglés"
          >
            <Globe className="w-3.5 h-3.5 text-blue-400" />
            <span>{isTranslating ? 'Traduciendo Marca...' : '⚡ Auto-Traducir Todo al Inglés'}</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefaults}
            className="flex-1 md:flex-none py-2 px-3 rounded-xl bg-[var(--bg-surface-raised)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-medium transition cursor-pointer flex items-center justify-center gap-1.5"
            title="Restablecer valores predeterminados de fábrica"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restablecer</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSaving}
            className="flex-1 md:flex-none py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] active:scale-95 text-black font-bold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Guardando...' : 'Guardar y Publicar'}</span>
          </button>
        </div>
      </section>

      {/* Control de Acceso movido al módulo independiente exclusivo del Asesor Titular */}
      <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-500 shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                Usuarios, Contraseñas por Asesor &amp; Código de Emergencia
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                La creación de asesores, contraseñas individuales, delegación de Asesor Titular y código PIN de emergencia ahora se administran en su propio módulo independiente: <strong>Agencia &amp; Herramientas → Usuarios, Accesos &amp; Emergencia</strong>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('crm_navigate_tab', { detail: 'usuarios_seguridad' }))}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shrink-0"
          >
            Abrir Módulo de Seguridad
          </button>
        </div>
      </section>

      {/* SECCIÓN TIPO DE CAMBIO OFICIAL BAC SAN JOSÉ (VENTA DIARIA AUTOMÁTICA) */}
      <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <DollarSign className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                Tipo de Cambio Diario — BAC San José (Venta)
              </h3>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Sincronización automática diaria para catálogo, ficha, calculadora hipotecaria, CMA y chatbot WhatsApp.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSyncingExchange}
            onClick={async () => {
              setIsSyncingExchange(true);
              setExchangeSavedMsg(null);
              try {
                const fresh = await invalidateAndRefreshExchangeRate();
                setExchangeSavedMsg(`Sincronizado: ₡${fresh.rate.toFixed(2)} (${fresh.source})`);
                setTimeout(() => setExchangeSavedMsg(null), 3500);
              } finally {
                setIsSyncingExchange(false);
              }
            }}
            className="px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-400 font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingExchange ? 'animate-spin' : ''}`} />
            <span>{isSyncingExchange ? 'Sincronizando...' : 'Sincronizar BAC Hoy'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[var(--bg-surface-raised)] rounded-xl p-4 border border-[var(--border-subtle)] space-y-1.5">
            <span className="text-[10px] uppercase tracking-wider font-mono text-[var(--text-secondary)] block">
              Tasa Aplicada Activa (1 USD)
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold text-[#00FF88]">
                ₡{(liveExchange.rate || 455).toFixed(2)}
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold">
                {liveExchange.isLive ? 'En vivo' : 'Caché'}
              </span>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              Fuente: <strong className="text-[var(--text-primary)]">{liveExchange.source}</strong> · {liveExchange.date}
            </p>
            <p className="text-[10px] font-mono text-[var(--text-secondary)]">
              BAC Ventanilla: Compra ₡{(liveExchange.bacCompraRate || liveExchange.compraRate || 441).toFixed(2)} / Venta ₡{(liveExchange.bacVentaRate || liveExchange.ventaRate || 455).toFixed(2)}
            </p>
          </div>

          <div className="md:col-span-2 bg-[var(--bg-surface-raised)] rounded-xl p-4 border border-[var(--border-subtle)] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-[var(--text-primary)] block mb-1">
                  Modo de Tasa
                </label>
                <select
                  value={exMode}
                  onChange={(e) => setExMode(e.target.value as 'auto' | 'manual')}
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="auto">Automático (BAC San José diario)</option>
                  <option value="manual">Tasa Manual Fija</option>
                </select>
              </div>

              {exMode === 'auto' ? (
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-primary)] block mb-1">
                    Margen Opcional (±₡ sobre BAC)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={exMargin}
                    onChange={(e) => setExMargin(e.target.value)}
                    placeholder="0"
                    className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              ) : (
                <div>
                  <label className="text-[11px] font-semibold text-[var(--text-primary)] block mb-1">
                    Tasa Manual Fija (₡ / USD)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="200"
                    value={exManualRate}
                    onChange={(e) => setExManualRate(e.target.value)}
                    placeholder="455"
                    className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-2 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              )}

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={async () => {
                    const parsedManual = Number(exManualRate) || 455;
                    const parsedMargin = Number(exMargin) || 0;
                    await updateSettings({
                      exchangeRateMode: exMode,
                      manualExchangeRate: parsedManual,
                      exchangeRateMargin: parsedMargin,
                    });
                    const fresh = await invalidateAndRefreshExchangeRate();
                    setExchangeSavedMsg(`Regla guardada · Tasa aplicada: ₡${fresh.rate.toFixed(2)}`);
                    setTimeout(() => setExchangeSavedMsg(null), 3500);
                  }}
                  className="w-full py-2 px-3 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-[#050505] font-bold text-xs transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar Regla TC</span>
                </button>
              </div>
            </div>

            {exchangeSavedMsg && (
              <p className="text-[11px] text-[#00FF88] font-medium animate-in fade-in">
                ✅ {exchangeSavedMsg}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Grid: Left Column (Brand, Logo, Slogan) & Right Column (Preview & Contact) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Brand Identity, Logo & Slogan Settings */}
        <div className="lg:col-span-7 space-y-6">
          {/* Card 1: Logo & Nombre Superior Izquierdo */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Logotipo & Nombre Superior Izquierdo
                </h3>
              </div>
              <span className="text-[10px] text-[var(--text-secondary)]">Encabezado Público</span>
            </div>

            {/* Logo Image Changer with Live Badge */}
            <div className="bg-[var(--bg-surface-raised)] p-4 rounded-xl border border-[var(--border-subtle)] flex flex-col sm:flex-row items-center gap-4">
              <div className="relative group shrink-0">
                <div className="w-16 h-16 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-1.5 flex items-center justify-center overflow-hidden shadow-inner">
                  <img
                    src={formData.logoUrl}
                    alt={formData.agencyName}
                    className="max-h-full max-w-full object-contain brightness-110"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>

              <div className="flex-1 text-center sm:text-left space-y-1">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Logotipo de la Inmobiliaria</p>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-light">
                  Aparece en el extremo superior izquierdo de la página pública y en el pie de página.
                </p>
                <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={openImagePickerForLogo}
                    className="py-1.5 px-3 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-[#D4AF37] font-semibold text-xs transition cursor-pointer flex items-center gap-1.5"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Cambiar Logo (Drive / Fotos / Archivos)</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Form Fields: Agency Names */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                  Nombre Principal de la Inmobiliaria
                </label>
                <input
                  type="text"
                  value={formData.agencyName}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData({ ...formData, agencyName: e.target.value });
                  }}
                  placeholder="Ej. Inmobiliaria Premier"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                  Nombre Corto / Monograma
                </label>
                <input
                  type="text"
                  value={formData.shortName}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData({ ...formData, shortName: e.target.value });
                  }}
                  placeholder="Ej. Premier"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                  Subtítulo / Razón Social
                </label>
                <input
                  type="text"
                  value={formData.subtitle}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData({ ...formData, subtitle: e.target.value });
                  }}
                  placeholder="Bienes Raíces & Inmobiliaria Exclusiva"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Botón de Guardado Directo para Nombre y Razón Social */}
              <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#00FF88]">
                  <Sparkles className="w-3.5 h-3.5 text-[#00FF88] shrink-0" />
                  <span>Edición 100% libre y personalizada para esta instancia</span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setIsSaving(true);
                    const nextEnSlogan = (await translateTextToEnglish(formData.mainSloganEs)) || autoTranslateToEnglishSync(formData.mainSloganEs) || formData.mainSloganEs;
                    const nextEnTagline = (await translateTextToEnglish(formData.taglineEs)) || autoTranslateToEnglishSync(formData.taglineEs) || formData.taglineEs;
                    await updateSettings({
                      agencyName: formData.agencyName,
                      shortName: formData.shortName,
                      subtitle: formData.subtitle,
                      mainSloganEs: formData.mainSloganEs,
                      mainSloganEn: nextEnSlogan,
                      taglineEs: formData.taglineEs,
                      taglineEn: nextEnTagline,
                    });
                    isFormDirty.current = false;
                    setIsSaving(false);
                    setIsSavedToast(true);
                    setTimeout(() => setIsSavedToast(false), 3000);
                  }}
                  disabled={isSaving}
                  className="py-2 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0 active:scale-95 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSaving ? 'Guardando...' : 'Guardar Nombre y Razón Social'}</span>
                </button>
              </div>

              {/* Dynamic Brand Adoption Notice */}
              <div className="sm:col-span-2 p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-light">
                  Al guardar aquí, el encabezado público, los títulos de la web, el Asistente AI Copilot, los borradores de WhatsApp y las fichas técnicas adoptan inmediatamente la identidad de <strong>{formData.agencyName || 'su inmobiliaria'}</strong> para asistir al asesor titular.
                </p>
              </div>
            </div>
          </section>

          {/* Card: Aspecto Visual & Paleta de Colores (Portal Público y CRM) */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-[var(--accent-primary)]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Aspecto Visual & Paleta de Colores
                </h3>
              </div>
              <span className="text-[10px] bg-[var(--accent-primary)]/15 text-[var(--accent-primary)] font-mono px-2 py-0.5 rounded-full font-bold border border-[var(--border-subtle)]">
                PORTAL & CRM
              </span>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-light">
              Seleccione la paleta de diseño para la identidad de su inmobiliaria. El cambio se aplica tanto en el portal público de captaciones como en el entorno privado del CRM, garantizando legibilidad y contraste óptimo (WCAG AAA).
            </p>

            <ThemeSelector
              variant="grid-cards"
              currentThemeId={(formData.themeId as any) || 'obsidian-navy'}
              onThemeChanged={(newThemeId) => {
                isFormDirty.current = true;
                setFormData((prev) => ({ ...prev, themeId: newThemeId as any }));
                updateSettings({ themeId: newThemeId as any });
              }}
            />
          </section>

          {/* Card 2: Eslogan Principal del Módulo para Visitantes */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#00FF88]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Eslogan Principal para Visitantes (Hero Section)
                </h3>
              </div>
              <span className="text-[10px] text-[#00FF88] font-mono flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#00FF88] animate-pulse"></span>
                Traducción Automática Inteligente
              </span>
            </div>

            {/* Slogan y Tagline con Traducción Automática Total */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-primary)] font-bold flex items-center justify-between">
                  <span>Eslogan Principal de la Marca</span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded-full font-bold flex items-center gap-1 font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                    Traducción Automática Inteligente
                  </span>
                </label>
                <textarea
                  rows={2}
                  value={formData.mainSloganEs}
                  onChange={(e) => handleSloganEsChange(e.target.value)}
                  placeholder="Encuentre su propiedad ideal con asesoría arquitectónica y criterio experto."
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-none"
                />
                <div className="p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-secondary)] block font-mono uppercase font-bold tracking-wider">
                      🌐 Traducción en Inglés (Generada para visitantes internacionales):
                    </span>
                    <p className="text-xs text-[var(--text-primary)]/80 italic mt-0.5 leading-snug">
                      "{formData.mainSloganEn || 'Generando traducción automática...'}"
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(formData.mainSloganEs);
                      setFormData({ ...formData, mainSloganEn: auto });
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                    title="Actualizar traducción con IA"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="text-xs text-[var(--text-primary)] font-bold block">
                  Subtítulo / Tagline Complementario
                </label>
                <textarea
                  rows={2}
                  value={formData.taglineEs}
                  onChange={(e) => handleTaglineEsChange(e.target.value)}
                  placeholder="Transformamos su inversión en Costa Rica con rigor técnico, análisis de plusvalía..."
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-none"
                />
                <div className="p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-secondary)] block font-mono uppercase font-bold tracking-wider">
                      🌐 Traducción en Inglés (Generada para visitantes internacionales):
                    </span>
                    <p className="text-xs text-[var(--text-primary)]/80 italic mt-0.5 leading-snug">
                      "{formData.taglineEn || 'Generando traducción automática...'}"
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(formData.taglineEs);
                      setFormData((prev) => ({ ...prev, taglineEn: auto }));
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                    title="Actualizar traducción con IA"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Botón de Guardado Directo del Eslogan y Subtítulo */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3">
              <span className="text-[11px] text-[var(--text-secondary)]">
                El eslogan y subtítulo se actualizan en el portal público y se traducen al inglés automáticamente para visitantes extranjeros.
              </span>
              <button
                type="button"
                onClick={async () => {
                  setIsSaving(true);
                  // Garantizar traducción actualizada siempre al guardar
                  const nextEnSlogan = (await translateTextToEnglish(formData.mainSloganEs)) || autoTranslateToEnglishSync(formData.mainSloganEs) || formData.mainSloganEs;
                  const nextEnTagline = (await translateTextToEnglish(formData.taglineEs)) || autoTranslateToEnglishSync(formData.taglineEs) || formData.taglineEs;
                  const updatedData = {
                    ...formData,
                    mainSloganEs: formData.mainSloganEs,
                    mainSloganEn: nextEnSlogan,
                    taglineEs: formData.taglineEs,
                    taglineEn: nextEnTagline,
                  };
                  setFormData(updatedData);
                  await updateSettings({
                    mainSloganEs: updatedData.mainSloganEs,
                    mainSloganEn: updatedData.mainSloganEn,
                    taglineEs: updatedData.taglineEs,
                    taglineEn: updatedData.taglineEn,
                  });
                  isFormDirty.current = false;
                  setIsSaving(false);
                  setIsSavedToast(true);
                  setTimeout(() => setIsSavedToast(false), 3000);
                }}
                disabled={isSaving}
                className="w-full sm:w-auto py-2 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 shrink-0 active:scale-95 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Guardando...' : 'Guardar Eslogan y Subtítulo'}</span>
              </button>
            </div>
          </section>

          {/* Card 3: Canales de Contacto General */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#00FF88]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  WhatsApp General de Contacto
                </h3>
              </div>
              <span className="text-[10px] text-[var(--text-secondary)]">Atención Directa</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                  Número de WhatsApp (con código de país, ej. 50670255586)
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-[var(--text-secondary)]/50 text-xs font-mono">
                    +
                  </span>
                  <input
                    type="tel"
                    value={formData.generalWhatsapp}
                    onChange={(e) => setFormData({ ...formData, generalWhatsapp: e.target.value.replace(/\D/g, '') })}
                    placeholder="50670255586"
                    className="w-full pl-7 pr-3 py-2 bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                  Correo Electrónico de Contacto
                </label>
                <input
                  type="email"
                  value={formData.contactEmail || ''}
                  onChange={(e) => setFormData({ ...formData, contactEmail: e.target.value })}
                  placeholder="contacto@suinmobiliaria.com"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] mt-2">
              {formData.generalWhatsapp && (
                <a
                  href={`https://wa.me/${formData.generalWhatsapp}?text=Hola%2C%20quisiera%20informaci%C3%B3n`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#00FF88] hover:underline font-mono"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Probar enlace de WhatsApp (+{formData.generalWhatsapp})</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  const master = formData.agents.find((a) => a.isMaster) || formData.agents[0];
                  setSelectedAgentForQr(master?.id || 'agent-director');
                  setIsAdvisorQrModalOpen(true);
                }}
                className="inline-flex items-center gap-2 py-2 px-3.5 rounded-xl bg-[#25D366] hover:bg-[#20ba5a] text-black font-bold text-xs shadow-[0_0_15px_rgba(37,211,102,0.3)] transition cursor-pointer"
                title="Abrir panel oficial para vincular WhatsApp por QR o Código y activar el robot conversacional IA"
              >
                <QrCode className="w-3.5 h-3.5" />
                <KeyRound className="w-3.5 h-3.5" />
                <span>Conectar WhatsApp & Activar Robot IA (QR o Código)</span>
              </button>
            </div>
          </section>

          {/* Card 3.5: Redes Sociales Oficiales del Portal Web Inmobiliario (Públicas, independientes de los asesores) */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Redes Sociales Oficiales del Portal Web Inmobiliario
                </h3>
              </div>
              <span className="text-[10px] text-[var(--text-secondary)] font-mono bg-[var(--bg-surface-raised)] px-2 py-0.5 rounded border border-[var(--border-subtle)]">
                Web Pública (Header & Footer)
              </span>
            </div>

            <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-light">
              Configure los enlaces y la visibilidad de las redes sociales oficiales de su portal web. Estos enlaces se muestran en la <strong>cinta superior (Header)</strong> y en el <strong>pie de página (Footer)</strong> del sitio público para que sus clientes potenciales le sigan. Son <strong>100% independientes</strong> de las redes personales de las tarjetas digitales de cada asesor.
            </p>

            <div className="space-y-3">
              {/* Instagram Agencia */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center">
                      <Instagram className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">Instagram Oficial</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {formData.socialLinks?.instagramVisible !== false ? 'Mostrar' : 'Ocultar'}
                    </span>
                    <input
                      type="checkbox"
                      checked={formData.socialLinks?.instagramVisible !== false}
                      onChange={(e) => {
                        isFormDirty.current = true;
                        setFormData((prev) => ({
                          ...prev,
                          socialLinks: {
                            ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                            instagramVisible: e.target.checked,
                          },
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.socialLinks?.instagram || ''}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      socialLinks: {
                        ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                        instagram: e.target.value,
                      },
                    }));
                  }}
                  placeholder="https://instagram.com/su_inmobiliaria o @su_inmobiliaria"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Facebook Agencia */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
                      <Facebook className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">Facebook Oficial</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {formData.socialLinks?.facebookVisible !== false ? 'Mostrar' : 'Ocultar'}
                    </span>
                    <input
                      type="checkbox"
                      checked={formData.socialLinks?.facebookVisible !== false}
                      onChange={(e) => {
                        isFormDirty.current = true;
                        setFormData((prev) => ({
                          ...prev,
                          socialLinks: {
                            ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                            facebookVisible: e.target.checked,
                          },
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.socialLinks?.facebook || ''}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      socialLinks: {
                        ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                        facebook: e.target.value,
                      },
                    }));
                  }}
                  placeholder="https://facebook.com/su_inmobiliaria"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* TikTok Agencia */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center">
                      <span className="text-[10px] font-black font-mono">TK</span>
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">TikTok Oficial</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {formData.socialLinks?.tiktokVisible !== false ? 'Mostrar' : 'Ocultar'}
                    </span>
                    <input
                      type="checkbox"
                      checked={formData.socialLinks?.tiktokVisible !== false}
                      onChange={(e) => {
                        isFormDirty.current = true;
                        setFormData((prev) => ({
                          ...prev,
                          socialLinks: {
                            ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                            tiktokVisible: e.target.checked,
                          },
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.socialLinks?.tiktok || ''}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      socialLinks: {
                        ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                        tiktok: e.target.value,
                      },
                    }));
                  }}
                  placeholder="https://tiktok.com/@su_inmobiliaria o @su_inmobiliaria"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* YouTube Agencia */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-red-600/20 text-red-400 flex items-center justify-center">
                      <Youtube className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">Canal de YouTube Oficial</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {formData.socialLinks?.youtubeVisible !== false ? 'Mostrar' : 'Ocultar'}
                    </span>
                    <input
                      type="checkbox"
                      checked={formData.socialLinks?.youtubeVisible !== false}
                      onChange={(e) => {
                        isFormDirty.current = true;
                        setFormData((prev) => ({
                          ...prev,
                          socialLinks: {
                            ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                            youtubeVisible: e.target.checked,
                          },
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.socialLinks?.youtube || ''}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      socialLinks: {
                        ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                        youtube: e.target.value,
                      },
                    }));
                  }}
                  placeholder="https://youtube.com/@su_canal_inmobiliario"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* LinkedIn Agencia */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-sky-600/20 text-sky-400 flex items-center justify-center">
                      <Linkedin className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">LinkedIn Empresarial</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {formData.socialLinks?.linkedinVisible !== false ? 'Mostrar' : 'Ocultar'}
                    </span>
                    <input
                      type="checkbox"
                      checked={formData.socialLinks?.linkedinVisible !== false}
                      onChange={(e) => {
                        isFormDirty.current = true;
                        setFormData((prev) => ({
                          ...prev,
                          socialLinks: {
                            ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                            linkedinVisible: e.target.checked,
                          },
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.socialLinks?.linkedin || ''}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      socialLinks: {
                        ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                        linkedin: e.target.value,
                      },
                    }));
                  }}
                  placeholder="https://linkedin.com/company/su_inmobiliaria"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* X / Twitter Agencia */}
              <div className="p-3 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-white/10 text-[var(--text-primary)] flex items-center justify-center">
                      <Twitter className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-primary)]">X (Twitter) Oficial</span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {Boolean(formData.socialLinks?.twitterVisible) ? 'Mostrar' : 'Ocultar'}
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(formData.socialLinks?.twitterVisible)}
                      onChange={(e) => {
                        isFormDirty.current = true;
                        setFormData((prev) => ({
                          ...prev,
                          socialLinks: {
                            ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                            twitterVisible: e.target.checked,
                          },
                        }));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                  </label>
                </div>
                <input
                  type="text"
                  value={formData.socialLinks?.twitter || ''}
                  onChange={(e) => {
                    isFormDirty.current = true;
                    setFormData((prev) => ({
                      ...prev,
                      socialLinks: {
                        ...(prev.socialLinks || DEFAULT_AGENCY_SOCIAL_LINKS),
                        twitter: e.target.value,
                      },
                    }));
                  }}
                  placeholder="https://x.com/su_inmobiliaria o @su_inmobiliaria"
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {/* Botón de Guardado Directo para Redes Sociales de la Agencia */}
            <div className="pt-2 flex justify-end border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={handleSaveAgencySocials}
                disabled={isSavingAgencySocials}
                className="py-2 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingAgencySocials ? 'Guardando...' : 'Guardar Redes de la Web Pública'}</span>
              </button>
            </div>
          </section>

          {/* Card 4: Personalización del Pie de Página (Footer) */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Personalización del Pie de Página (Footer)
                </h3>
              </div>
              <span className="text-[10px] text-[var(--text-secondary)]">Bilingüe ES / EN</span>
            </div>

            {/* Footer Logo */}
            <div className="p-3.5 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-1.5 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={formData.logoFooterUrl || formData.logoUrl}
                    alt="Logo Footer"
                    className="max-h-full max-w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div>
                  <span className="text-xs text-[var(--text-primary)] font-medium block">
                    Logotipo del Pie de Página
                  </span>
                  <span className="text-[10px] text-[var(--text-secondary)] font-light block">
                    Cargue desde Google Drive, rollo fotográfico o PC
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setImagePickerTarget('logoFooter')}
                className="py-1.5 px-3 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#D4AF37] font-semibold text-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Cambiar Logo Footer</span>
              </button>
            </div>

            {/* Footer Descriptions con Traducción Automática */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-primary)] font-bold block">
                  Descripción del Pie de Página
                </label>
                <textarea
                  rows={2}
                  value={formData.footerDescriptionEs || ''}
                  onChange={(e) => handleFooterDescriptionEsChange(e.target.value)}
                  placeholder="Bienes Raíces & Inmobiliaria Exclusiva. Especialistas en propiedades de alta plusvalía..."
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37] resize-none leading-relaxed"
                />
                <div className="p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-secondary)] block font-mono uppercase font-bold tracking-wider">
                      🌐 Versión en Inglés (Generada para visitantes internacionales):
                    </span>
                    <p className="text-xs text-[var(--text-primary)]/80 italic mt-0.5 leading-snug">
                      "{formData.footerDescriptionEn || 'Generando traducción automática...'}"
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(formData.footerDescriptionEs || '');
                      setFormData({ ...formData, footerDescriptionEn: auto });
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                    title="Actualizar traducción con IA"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>

              {/* Coverage Zones */}
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-primary)] font-bold block">
                  Zonas de Cobertura
                </label>
                <input
                  type="text"
                  value={formData.footerCoverageEs || ''}
                  onChange={(e) => handleFooterCoverageEsChange(e.target.value)}
                  placeholder="GAM (San José, Escazú) • Pacífico Norte (Guanacaste)..."
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
                <div className="p-2 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono font-bold mr-1.5 uppercase">🌐 EN:</span>
                    <span className="text-xs text-[var(--text-primary)]/80 italic">
                      "{formData.footerCoverageEn || 'Generando...'}"
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(formData.footerCoverageEs || '');
                      setFormData({ ...formData, footerCoverageEn: auto });
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>

              {/* Legal Disclaimers */}
              <div className="space-y-1.5">
                <label className="text-xs text-[var(--text-primary)] font-bold block">
                  Descargo Legal / Normativa
                </label>
                <input
                  type="text"
                  value={formData.footerDisclaimerEs || ''}
                  onChange={(e) => handleFooterDisclaimerEsChange(e.target.value)}
                  placeholder="Cumplimiento SUGEF 12-10 • Ley 8204 y Protocolo Notarial..."
                  className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
                <div className="p-2 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-secondary)] font-mono font-bold mr-1.5 uppercase">🌐 EN:</span>
                    <span className="text-xs text-[var(--text-primary)]/80 italic">
                      "{formData.footerDisclaimerEn || 'Generando...'}"
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(formData.footerDisclaimerEs || '');
                      setFormData({ ...formData, footerDisclaimerEn: auto });
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Copyright Note */}
            <div className="space-y-1 pt-1">
              <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                Texto de Derechos de Autor / Copyright
              </label>
              <input
                type="text"
                value={formData.footerCopyright || ''}
                onChange={(e) => setFormData({ ...formData, footerCopyright: e.target.value })}
                placeholder="Nombre de la Agencia. San José, Costa Rica."
                className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </section>

          {/* Card 5: Servicios Anexos & Cotizaciones (Para Propietarios y Venta) */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  {isEn ? 'Additional Services & Quotes (Public Website)' : 'Servicios Anexos & Cotizaciones (Página Pública)'}
                </h3>
              </div>
              <span className="text-[10px] text-[var(--text-secondary)]">
                {isEn ? 'Offer Customization' : 'Personalización de Oferta'}
              </span>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-light">
              {isEn
                ? 'Enable, disable, or add services displayed as optional quotes in the public owner advisory module. This allows you to adapt the platform for any real estate agency or custom offering.'
                : 'Active, desactive o agregue los servicios que se muestran como opcionales a cotizar en el módulo público para propietarios. Esto le permite adaptar la plataforma para cualquier inmobiliaria o cliente con ofertas totalmente personalizadas.'}
            </p>

            <div className="space-y-3">
              {(formData.customServices || DEFAULT_AGENCY_SERVICES).map((srv) => (
                <div
                  key={srv.id}
                  className={`p-3 rounded-xl border transition ${
                    srv.enabled ? 'bg-[var(--bg-surface-raised)] border-[var(--border-subtle)]' : 'bg-[var(--bg-surface-raised)]/60 border-[var(--border-subtle)] opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleService(srv.id)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer ${
                          srv.enabled
                            ? 'bg-[#00FF88]/20 text-[#00FF88] border border-[#00FF88]/30'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${srv.enabled ? 'bg-[#00FF88]' : 'bg-[var(--text-secondary)]/50'}`} />
                        <span>{srv.enabled ? (isEn ? 'Visible on Portal' : 'Visible en Portal') : (isEn ? 'Hidden' : 'Oculto')}</span>
                      </button>
                      <span className="text-[10px] text-[var(--text-secondary)] font-mono">ID: {srv.id}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleAutoTranslateService(srv.id)}
                        className="py-1 px-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30 text-[10px] font-semibold transition cursor-pointer flex items-center gap-1"
                        title={isEn ? 'Auto-translate this service to English' : 'Auto-traducir este servicio al inglés'}
                      >
                        <Globe className="w-3 h-3 text-blue-400" />
                        <span>{isEn ? 'Auto-Translate' : '🪄 Traducir'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteCustomService(srv.id)}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                        title={isEn ? 'Delete this service' : 'Eliminar este servicio'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[var(--text-secondary)] mb-1 font-mono">
                          {isEn ? 'Title (Spanish)' : 'Título (Español)'}
                        </label>
                        <input
                          type="text"
                          value={srv.name}
                          onChange={(e) => handleUpdateServiceField(srv.id, 'name', e.target.value)}
                          placeholder="Título del Servicio (ES)"
                          className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[#D4AF37] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[var(--text-secondary)] mb-1 font-mono">
                          {isEn ? 'Title (English)' : 'Título (Inglés)'}
                        </label>
                        <input
                          type="text"
                          value={srv.nameEn || ''}
                          onChange={(e) => handleUpdateServiceField(srv.id, 'nameEn', e.target.value)}
                          placeholder="Service Title (EN)"
                          className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-primary)] focus:border-[#D4AF37] outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] text-[var(--text-secondary)] mb-1 font-mono">
                          {isEn ? 'Description (Spanish)' : 'Descripción (Español)'}
                        </label>
                        <textarea
                          rows={2}
                          value={srv.description}
                          onChange={(e) => handleUpdateServiceField(srv.id, 'description', e.target.value)}
                          placeholder="Descripción breve del servicio para el cliente (ES)..."
                          className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-secondary)] focus:border-[#D4AF37] outline-none resize-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-[var(--text-secondary)] mb-1 font-mono">
                          {isEn ? 'Description (English)' : 'Descripción (Inglés)'}
                        </label>
                        <textarea
                          rows={2}
                          value={srv.descriptionEn || ''}
                          onChange={(e) => handleUpdateServiceField(srv.id, 'descriptionEn', e.target.value)}
                          placeholder="Brief service description for client (EN)..."
                          className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-3 py-1.5 text-xs text-[var(--text-secondary)] focus:border-[#D4AF37] outline-none resize-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddCustomService}
              className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#D4AF37]/40 hover:border-[#D4AF37] bg-[#D4AF37]/5 hover:bg-[#D4AF37]/10 text-[#D4AF37] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isEn ? 'Add New Additional Service' : 'Agregar Nuevo Servicio Anexo'}</span>
            </button>
          </section>

          {/* Card 6: Gestión de Partners & Aliados Estratégicos del Portal Web Público */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4" id="crm-partners-manager">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <Handshake className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Partners & Aliados Estratégicos (Portal Web)
                </h3>
              </div>
              <span className="text-[10px] bg-[#00FF88]/15 text-[#00FF88] px-2 py-0.5 rounded-full font-mono border border-[#00FF88]/30">
                {(formData.partners || []).filter((p) => p.active !== false).length} de {(formData.partners || []).length} activos
              </span>
            </div>

            <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-light">
              Agregue y personalice los partners (bancos, bufetes legales, peritos o empresas aliadas) que se mostrarán en la sección de alianzas del portal web público. Podrá definir su logotipo, descripción y enlace web de referencia.
            </p>

            {/* List of Partners */}
            <div className="space-y-3">
              {(formData.partners || []).length === 0 ? (
                <div className="p-4 border border-dashed border-[var(--border-subtle)] rounded-xl text-center space-y-1">
                  <p className="text-[var(--text-muted)] text-xs">No hay partners configurados actualmente.</p>
                  <p className="text-[10px] text-[var(--text-muted)]/70">Haga clic en el botón inferior para agregar su primer aliado estratégico.</p>
                </div>
              ) : (
                (formData.partners || []).map((partner) => (
                  <div
                    key={partner.id}
                    className={`p-3.5 rounded-xl border transition space-y-2.5 ${
                      partner.active !== false ? 'bg-[var(--bg-surface-raised)] border-[var(--border-subtle)]' : 'bg-[var(--bg-surface-raised)]/60 border-[var(--border-subtle)]/50 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      {/* Logo and Info */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                          {partner.logoUrl ? (
                            <img
                              src={partner.logoUrl}
                              alt={partner.name}
                              className="max-h-full max-w-full object-contain rounded"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <Building2 className="w-5 h-5 text-[var(--text-muted)]" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-serif-luxury text-sm font-medium text-[var(--text-primary)] truncate">
                              {partner.name}
                            </h4>
                            {partner.category && (
                              <span className="text-[9px] uppercase tracking-wider px-2 py-0.2 rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 font-medium">
                                {partner.category}
                              </span>
                            )}
                          </div>
                          {partner.websiteUrl && (
                            <a
                              href={partner.websiteUrl.startsWith('http') ? partner.websiteUrl : `https://${partner.websiteUrl}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-1 mt-0.5 truncate"
                            >
                              <Globe className="w-3 h-3 shrink-0" />
                              <span className="truncate">{partner.websiteUrl}</span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-70" />
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Controls: Active toggle, Edit, Delete */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleTogglePartner(partner.id)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition cursor-pointer border ${
                            partner.active !== false
                              ? 'bg-[#00FF88]/15 text-[#00FF88] border-[#00FF88]/30 hover:bg-[#00FF88]/25'
                              : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:bg-[var(--border-subtle)]'
                          }`}
                          title={partner.active !== false ? 'Desactivar visibilidad en portal' : 'Activar visibilidad en portal'}
                        >
                          {partner.active !== false ? (
                            <>
                              <Eye className="w-3 h-3 text-[#00FF88]" />
                              <span>En Web</span>
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3 text-[var(--text-muted)]" />
                              <span>Oculto</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditPartner(partner)}
                          className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer border border-[var(--border-subtle)]"
                          title="Modificar partner (logo, descripción, enlace web)"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeletePartner(partner.id, partner.name)}
                          className="p-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 hover:text-red-300 transition cursor-pointer border border-red-500/20"
                          title="Eliminar partner"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Description preview */}
                    <p className="text-[11px] text-[var(--text-secondary)] font-light line-clamp-2 leading-relaxed bg-[var(--bg-surface)] p-2 rounded-lg border border-[var(--border-subtle)]">
                      {partner.description || '(Sin descripción añadida)'}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Add Partner Button */}
            <button
              type="button"
              onClick={handleOpenAddPartner}
              className="w-full py-2.5 px-3 rounded-xl border border-dashed border-[#D4AF37]/40 hover:border-[#D4AF37] bg-[#D4AF37]/5 hover:bg-[#D4AF37]/10 text-[#D4AF37] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Agregar Nuevo Partner al Portal Público</span>
            </button>
          </section>
        </div>

        {/* Right Column: Live Mock Preview & Agents Management */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Header & Hero Preview */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[#D4AF37]/30 shadow-md space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
              <span className="text-[10px] uppercase tracking-wider text-[#D4AF37] font-bold flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Vista Previa del Portal Público</span>
              </span>
              <span className="text-[9px] text-[var(--text-muted)]">Tiempo Real</span>
            </div>

            {/* Header Mockup */}
            <div className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-1 flex items-center justify-center overflow-hidden">
                  <img
                    src={formData.logoUrl}
                    alt={formData.agencyName}
                    className="max-h-full max-w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <div className="flex flex-col">
                  <span className="text-[#D4AF37] font-serif-luxury text-sm font-semibold italic">
                    {formData.shortName || formData.agencyName || 'Inmobiliaria'}
                  </span>
                  <span className="text-[8px] uppercase tracking-[0.18em] text-[var(--text-muted)] -mt-0.5">
                    {formData.subtitle || 'Bienes Raíces'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[9px] bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] px-2 py-0.5 rounded-full font-mono">
                  ES | EN
                </span>
                <span className="text-[10px] bg-[#25D366] text-black font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                  WhatsApp
                </span>
              </div>
            </div>

            {/* Hero Mockup */}
            <div className="bg-[var(--bg-surface-raised)] p-4 rounded-xl border border-[var(--border-subtle)] space-y-2">
              <span className="inline-block text-[9px] uppercase tracking-wider text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 rounded-full border border-[#D4AF37]/20 font-medium">
                Asesoría Exclusiva
              </span>
              <h4 className="font-serif-luxury text-sm font-normal text-[var(--text-primary)] leading-snug">
                {formData.mainSloganEs}
              </h4>
              <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed font-light">
                {formData.taglineEs}
              </p>
            </div>

            {/* Partners Mockup Preview */}
            <div className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] space-y-2 text-[10px]">
              <div className="flex items-center justify-between">
                <span className="text-[9px] uppercase tracking-wider text-[#D4AF37] font-semibold flex items-center gap-1">
                  <Handshake className="w-3 h-3" />
                  <span>Partners en Portal Web</span>
                </span>
                <span className="text-[9px] text-[#00FF88]">
                  {(formData.partners || []).filter((p) => p.active !== false).length} activos
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 pt-1">
                {(formData.partners || [])
                  .filter((p) => p.active !== false)
                  .slice(0, 3)
                  .map((p) => (
                    <div key={p.id} className="bg-[var(--bg-surface)] p-1.5 rounded-lg border border-[var(--border-subtle)] text-center">
                      <div className="h-6 flex items-center justify-center mb-1">
                        {p.logoUrl ? (
                          <img src={p.logoUrl} alt={p.name} className="max-h-full max-w-full object-contain" referrerPolicy="no-referrer" />
                        ) : (
                          <Building2 className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        )}
                      </div>
                      <span className="text-[8px] text-[var(--text-primary)] block truncate font-medium">{p.name}</span>
                    </div>
                  ))}
              </div>
            </div>

            {/* Footer Mockup */}
            <div className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] space-y-2 text-[10px]">
              <span className="text-[9px] uppercase tracking-wider text-[var(--text-muted)] block">
                Pie de Página (Footer) Público
              </span>
              <div className="flex items-center gap-2">
                <img
                  src={formData.logoFooterUrl || formData.logoUrl}
                  alt="Footer logo preview"
                  className="w-5 h-5 object-contain"
                  referrerPolicy="no-referrer"
                />
                <span className="text-[var(--text-primary)] font-medium">{formData.agencyName}</span>
              </div>
              <p className="text-[var(--text-muted)] font-light leading-relaxed line-clamp-2">
                {formData.footerDescriptionEs || 'Bienes Raíces & Inmobiliaria Exclusiva...'}
              </p>
              <div className="pt-1 border-t border-[var(--border-subtle)] flex items-center justify-between text-[9px] text-[var(--text-muted)]">
                <span>© {new Date().getFullYear()} {formData.footerCopyright || formData.agencyName}</span>
                <span className="text-[#D4AF37]">SUGEF 12-10</span>
              </div>
            </div>
          </section>

          {/* Card Especial: Nivel de Suscripción BigBroker SaaS & Control de Cuota de Usuarios */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-lg space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[var(--border-subtle)] gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/30 flex items-center justify-center text-[var(--accent-primary)] shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                      Nivel de Suscripción BigBroker SaaS
                    </h3>
                    <span className="text-[10px] bg-[var(--accent-primary)]/15 border border-[var(--accent-primary)]/30 text-[var(--accent-primary)] px-2.5 py-0.5 rounded-full font-mono font-bold">
                      {SUBSCRIPTION_PLANS[(formData.subscriptionPlan as SubscriptionTier) || 'master']?.name || 'Nivel Master'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Control de límites por cuenta comercializada para garantizar cero sobrecarga de memoria en el servidor.
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-xs text-[var(--text-secondary)]">Capacidad: </span>
                <span className="text-xs font-bold text-emerald-500">
                  {formData.agents.length} / {formData.maxAllowedUsers || SUBSCRIPTION_PLANS[(formData.subscriptionPlan as SubscriptionTier) || 'master']?.maxUsers} Asesores
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
              {(Object.keys(SUBSCRIPTION_PLANS) as SubscriptionTier[]).map((tierKey) => {
                const plan = SUBSCRIPTION_PLANS[tierKey];
                const isSelected = (formData.subscriptionPlan || 'master') === tierKey;
                return (
                  <button
                    key={tierKey}
                    type="button"
                    onClick={() => {
                      setFormData({
                        ...formData,
                        subscriptionPlan: tierKey,
                        maxAllowedUsers: plan.maxUsers,
                      });
                    }}
                    className={`p-3.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--accent-primary)]/10 border-[var(--accent-primary)] shadow-sm'
                        : 'bg-[var(--bg-surface-raised)] border-[var(--border-subtle)] hover:border-[var(--accent-primary)]/50 hover:bg-[var(--bg-surface)]'
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    )}
                    <div className="text-xs font-bold text-[var(--text-primary)] mb-1 flex items-center justify-between">
                      <span>{plan.name}</span>
                      <span className="text-[10px] font-mono text-[var(--accent-primary)] font-bold">
                        ${plan.priceMonthlyUsd}/mes
                      </span>
                    </div>
                    <div className="text-[11px] font-medium text-emerald-600 mb-1">
                      {plan.maxUsers} {plan.maxUsers === 1 ? 'Usuario permitido' : 'Usuarios permitidos'}
                    </div>
                    <p className="text-[10px] text-[var(--text-secondary)] leading-relaxed">
                      {plan.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Directory of Agents Section */}
          <section className="bg-[var(--bg-surface)] rounded-2xl p-5 border border-[var(--border-subtle)] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-[var(--border-subtle)] gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                <User className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)] font-medium">
                  Agentes Inmobiliarios ({formData.agents.length})
                </h3>
                <span className="text-[10px] bg-[#00FF88]/15 text-[#00FF88] px-2 py-0.5 rounded-full font-mono border border-[#00FF88]/30">
                  {formData.agents.filter((a) => a.showInPublicWeb !== false && a.active !== false).length} de {formData.agents.length} en web pública
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleSetAllAgentsPublicWebVisibility(true)}
                  className="py-1 px-2.5 rounded-lg bg-[var(--bg-surface-raised)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[11px] transition cursor-pointer flex items-center gap-1 border border-[var(--border-subtle)]"
                  title="Mostrar todos los asesores en el portal público"
                >
                  <Eye className="w-3 h-3 text-[#00FF88]" />
                  <span>Mostrar todos en web</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenAddAgent}
                  className="py-1 px-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1 shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar Agente</span>
                </button>
              </div>
            </div>

            {/* Master Advisor Policy & Public Web Visibility Banner */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="bg-[#D4AF37]/10 border border-[#D4AF37]/30 rounded-xl p-3 flex items-start gap-2.5">
                <Crown className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs text-[#D4AF37] font-semibold">
                      Política de Asesor Maestro Obligatorio
                    </p>
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] font-light leading-relaxed">
                    La agencia requiere obligatoriamente un <strong className="text-[var(--text-primary)]">Asesor Maestro</strong> como usuario titular. El Asesor Maestro está protegido contra borrado. Si elimina a cualquier otro asesor del equipo, sus propiedades y clientes en el CRM serán <strong>reasignados automáticamente al Asesor Maestro</strong>.
                  </p>
                </div>
              </div>

              <div className="bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3 flex items-start gap-2.5">
                <Globe className="w-4 h-4 text-[#00FF88] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs text-[var(--text-primary)] font-medium">
                    Visibilidad en la Web Pública
                  </p>
                  <p className="text-[11px] text-[var(--text-secondary)] font-light leading-relaxed">
                    Active o desactive cada asesor para definir quiénes aparecen en el módulo público (&quot;Nuestro Equipo&quot;). Los asesores ocultos siguen activos en el CRM para gestión comercial interna.
                  </p>
                </div>
              </div>
            </div>

            {/* Agents List Cards */}
            <div className="space-y-3">
              {safeAgentsList.map((agent) => {
                const isVisibleOnWeb = agent.showInPublicWeb !== false && agent.active !== false;
                const isMasterAgent = Boolean(agent.isMaster);

                return (
                  <div
                    key={agent.id}
                    className={`bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border transition ${
                      isMasterAgent
                        ? 'border-[#D4AF37]/60 shadow-sm shadow-[#D4AF37]/10 bg-gradient-to-r from-[var(--bg-surface-raised)] to-[var(--bg-surface)]'
                        : isVisibleOnWeb
                        ? 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                        : 'border-[var(--border-subtle)]/60 opacity-75 hover:opacity-100 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-start gap-3 relative group">
                      {/* Photo with quick picker button */}
                      <div className="relative shrink-0">
                        <div
                          className={`w-14 h-14 rounded-full overflow-hidden border-2 ${
                            isMasterAgent
                              ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30'
                              : isVisibleOnWeb
                              ? 'border-[#D4AF37]/60'
                              : 'border-[var(--border-subtle)]'
                          } bg-[var(--bg-surface)] shadow-inner flex items-center justify-center`}
                        >
                          {agent.photoUrl ? (
                            <img
                              src={agent.photoUrl}
                              alt={agent.name}
                              className="w-full h-full object-cover object-top"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <User className="w-6 h-6 text-[var(--text-muted)]" />
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openImagePickerForAgent(agent.id)}
                          className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#D4AF37] text-black flex items-center justify-center shadow-md hover:scale-105 transition cursor-pointer"
                          title="Cambiar foto de este asesor"
                        >
                          <ImageIcon className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Agent Details */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-1 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-semibold text-[var(--text-primary)] truncate">{agent.name}</h4>
                            
                            {/* Master Advisor Badge */}
                            {isMasterAgent && (
                              <span className="text-[9px] bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50 px-2 py-0.5 rounded-full font-bold flex items-center gap-1 shrink-0">
                                <Crown className="w-3 h-3 text-[#D4AF37]" />
                                Asesor Maestro (Titular)
                              </span>
                            )}

                            {isVisibleOnWeb ? (
                              <span className="text-[9px] bg-[#00FF88]/15 text-[#00FF88] px-1.5 py-0.2 rounded font-medium shrink-0 flex items-center gap-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#00FF88] inline-block animate-pulse"></span>
                                Web Pública
                              </span>
                            ) : (
                              <span className="text-[9px] bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)] px-1.5 py-0.2 rounded font-medium shrink-0">
                                Oculto en Web
                              </span>
                            )}
                          </div>
                          <span className="text-[9px] bg-[#D4AF37]/15 text-[#D4AF37] px-1.5 py-0.2 rounded font-mono font-bold shrink-0">
                            {agent.techBadge || (isMasterAgent ? 'Asesor Maestro' : 'Asesor')}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#D4AF37] font-medium truncate">{agent.role}</p>
                        <p className="text-[10px] text-[var(--text-secondary)] line-clamp-2 leading-relaxed font-light">
                          {agent.description}
                        </p>

                        <div className="pt-1 flex items-center gap-3 text-[10px] text-[var(--text-secondary)] font-mono flex-wrap">
                          <span className="flex items-center gap-1 text-[#00FF88]">
                            <MessageSquare className="w-3 h-3" />
                            <span>+{agent.phoneWhatsapp}</span>
                          </span>
                          {agent.email && (
                            <span className="truncate flex items-center gap-1 text-[var(--text-muted)]">
                              <Mail className="w-3 h-3" />
                              <span className="truncate">{agent.email}</span>
                            </span>
                          )}

                          {/* Quick Link to Digital Card */}
                          <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('open_agent_card', { detail: agent }))}
                            className="text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer font-medium"
                            title="Ver tarjeta digital vCard"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Tarjeta Digital</span>
                          </button>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-col gap-1 shrink-0">
                        {/* Ver y Compartir Tarjeta Digital vCard */}
                        <button
                          type="button"
                          onClick={() => {
                            window.dispatchEvent(new CustomEvent('open_agent_card', { detail: agent }));
                          }}
                          className="p-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] transition cursor-pointer border border-[#D4AF37]/30"
                          title="Ver y Compartir Tarjeta Digital Profesional (vCard)"
                        >
                          <User className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAgentForQr(agent.id);
                            setIsAdvisorQrModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 text-[#25D366] transition cursor-pointer"
                          title="Vincular WhatsApp de este asesor por Código QR"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEditAgent(agent)}
                          className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition cursor-pointer border border-[var(--border-subtle)]"
                          title="Editar datos del asesor"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        {isMasterAgent ? (
                          <button
                            type="button"
                            onClick={() =>
                              alert(
                                '⚠️ Este es el Asesor Maestro obligatorio de la agencia.\n\n' +
                                'No se puede eliminar porque es el usuario titular y receptor obligatorio de propiedades del CRM.\n\n' +
                                'Para eliminar este perfil, primero designe a otro asesor como Asesor Maestro haciendo clic en su botón de corona (👑).'
                              )
                            }
                            className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400 hover:text-amber-300 hover:bg-amber-500/20 transition cursor-pointer border border-amber-500/20"
                            title="Asesor Maestro Protegido (Obligatorio - No se puede eliminar)"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSetMasterAgent(agent.id)}
                              className="p-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[#D4AF37]/20 text-[var(--text-muted)] hover:text-[#D4AF37] transition cursor-pointer border border-[var(--border-subtle)]"
                              title="Designar como nuevo Asesor Maestro de la agencia"
                            >
                              <Crown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAgent(agent.id)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer border border-rose-500/20"
                              title="Eliminar asesor (sus propiedades se reasignarán al Asesor Maestro)"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Bottom Bar: Public Web Visibility Selector Control */}
                    <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                        <span className="text-[11px] text-[var(--text-secondary)] font-medium">
                          Visibilidad para clientes potenciales:
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleTogglePublicWebVisibility(agent.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                          isVisibleOnWeb
                            ? 'bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 hover:bg-[#00FF88]/25'
                            : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border border-[var(--border-subtle)] hover:bg-[var(--border-subtle)] hover:text-[var(--text-secondary)]'
                        }`}
                        title={
                          isVisibleOnWeb
                            ? 'Visible en la página web pública. Clic para ocultar de los clientes.'
                            : 'Oculto en la página web pública. Clic para mostrar a los clientes.'
                        }
                      >
                        {isVisibleOnWeb ? (
                          <>
                            <Eye className="w-3.5 h-3.5 text-[#00FF88]" />
                            <span>Visible en Web Pública</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                            <span>Oculto en Web Pública</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Modal: Edit or Add Agent */}
      {isAgentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-surface-raised)]">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)]">
                  {currentAgentForm.id ? 'Editar Ficha del Agente' : 'Nuevo Agente Inmobiliario'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAgentModalOpen(false)}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Photo selector for this agent */}
              <div className="flex items-center gap-4 bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)]">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#D4AF37] bg-[var(--bg-surface)] flex items-center justify-center shrink-0">
                  {currentAgentForm.photoUrl ? (
                    <img
                      src={currentAgentForm.photoUrl}
                      alt={currentAgentForm.name}
                      className="w-full h-full object-cover object-top"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User className="w-8 h-8 text-[var(--text-muted)]" />
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-[var(--text-primary)] font-medium">Fotografía del Asesor</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">
                    Cargue desde rollo fotográfico móvil, Google Drive o PC.
                  </p>
                  <button
                    type="button"
                    onClick={() => setImagePickerTarget('agent')}
                    className="py-1 px-2.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#D4AF37] font-semibold text-[11px] transition cursor-pointer flex items-center gap-1 mt-1"
                  >
                    <ImageIcon className="w-3 h-3" />
                    <span>Cargar / Cambiar Foto</span>
                  </button>
                </div>
              </div>

              {/* Name & Badge */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[var(--text-secondary)] font-medium block">Nombre Completo</label>
                  <input
                    type="text"
                    value={currentAgentForm.name || ''}
                    onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, name: e.target.value })}
                    placeholder="Ej. Carlos Rodríguez"
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[var(--text-secondary)] font-medium block">Distintivo / Badge</label>
                  <input
                    type="text"
                    value={currentAgentForm.techBadge || ''}
                    onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, techBadge: e.target.value })}
                    placeholder="Ej. Asesor Certificado o Broker Senior"
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Rol del Asesor con Traducción Automática */}
              <div className="space-y-1.5">
                <label className="text-[var(--text-primary)] font-bold block text-xs">Rol / Cargo del Asesor</label>
                <input
                  type="text"
                  value={currentAgentForm.role || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const autoEn = autoTranslateToEnglishSync(val);
                    setCurrentAgentForm({ ...currentAgentForm, role: val, roleEn: autoEn });
                  }}
                  placeholder="Fundador, Arquitecto & Asesor Senior"
                  className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37] text-xs font-medium"
                />
                <div className="p-2 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-muted)] font-mono font-bold mr-1.5 uppercase">🌐 EN:</span>
                    <span className="text-xs text-[var(--text-secondary)] italic">
                      "{currentAgentForm.roleEn || 'Auto-traduciendo...'}"
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(currentAgentForm.role || '');
                      setCurrentAgentForm({ ...currentAgentForm, roleEn: auto });
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>

              {/* Contact Channels */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[var(--text-secondary)] font-medium block">WhatsApp Directo (ej. 50670255586)</label>
                  <input
                    type="tel"
                    value={currentAgentForm.phoneWhatsapp || ''}
                    onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, phoneWhatsapp: e.target.value.replace(/\D/g, '') })}
                    placeholder="50670255586"
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] font-mono focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[var(--text-secondary)] font-medium block">Correo Electrónico</label>
                  <input
                    type="email"
                    value={currentAgentForm.email || ''}
                    onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, email: e.target.value })}
                    placeholder="asesor@inmobiliaria.com"
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Configuración Avanzada para Tarjeta Digital vCard */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  <span className="text-xs font-bold text-[var(--text-primary)]">
                    Tarjeta Digital Profesional (vCard Móvil)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                      Departamento / Dirección
                    </label>
                    <input
                      type="text"
                      value={currentAgentForm.department || ''}
                      onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, department: e.target.value })}
                      placeholder="Ej. Dirección De Ventas"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                      Identificador URL / Slug (ej. silvia-mora)
                    </label>
                    <input
                      type="text"
                      value={currentAgentForm.slug || ''}
                      onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, slug: e.target.value })}
                      placeholder="silvia-mora"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs font-mono focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                      Dirección u Oficina de Cobertura
                    </label>
                    <input
                      type="text"
                      value={currentAgentForm.officeAddress || ''}
                      onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, officeAddress: e.target.value })}
                      placeholder="Ej. Escazú Corporate Center, San José, Costa Rica"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[11px] text-[var(--text-secondary)] font-medium block">
                      URL Foto de Portada para Tarjeta (Opcional)
                    </label>
                    <input
                      type="url"
                      value={currentAgentForm.coverUrl || ''}
                      onChange={(e) => setCurrentAgentForm({ ...currentAgentForm, coverUrl: e.target.value })}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              </div>

              {/* Redes Sociales del Asesor (Mostrar / Ocultar en Tarjeta Digital Pública) */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-3.5">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-2">
                    <Share2 className="w-4 h-4 text-[#00FF88]" />
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      Redes Sociales del Asesor (Tarjeta Digital Pública)
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--text-secondary)] font-mono">
                    Control Mostrar / Ocultar
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-light">
                  Ingrese las redes sociales que maneja el asesor. Puede agregar múltiples redes y definir si se <strong>muestran u ocultan</strong> individualmente en la tarjeta digital pública.
                </p>

                <div className="space-y-2.5">
                  {/* Instagram */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-pink-500/20 text-pink-400 flex items-center justify-center">
                          <Instagram className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">Instagram</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.instagramVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.instagramVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                instagramVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={currentAgentForm.socialLinks?.instagram || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            instagram: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://instagram.com/asesor o @usuario"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* Facebook */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center">
                          <Facebook className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">Facebook</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.facebookVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.facebookVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                facebookVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={currentAgentForm.socialLinks?.facebook || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            facebook: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://facebook.com/asesor.inmobiliario"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* LinkedIn */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-sky-600/20 text-sky-400 flex items-center justify-center">
                          <Linkedin className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">LinkedIn</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.linkedinVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.linkedinVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                linkedinVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={currentAgentForm.socialLinks?.linkedin || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            linkedin: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://linkedin.com/in/asesor"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* TikTok */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-teal-500/20 text-teal-400 flex items-center justify-center">
                          <span className="text-[10px] font-black font-mono">TK</span>
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">TikTok</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.tiktokVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.tiktokVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                tiktokVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={currentAgentForm.socialLinks?.tiktok || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            tiktok: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://tiktok.com/@asesor o @asesor"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* YouTube */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-red-600/20 text-red-400 flex items-center justify-center">
                          <Youtube className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">YouTube</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.youtubeVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.youtubeVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                youtubeVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={currentAgentForm.socialLinks?.youtube || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            youtube: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://youtube.com/@canal-asesor"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* Twitter / X */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-white/10 text-[var(--text-primary)] flex items-center justify-center">
                          <Twitter className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">X (Twitter)</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.twitterVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.twitterVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                twitterVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="text"
                      value={currentAgentForm.socialLinks?.twitter || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            twitter: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://x.com/asesor o @asesor"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  {/* Web Personal */}
                  <div className="p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center">
                          <Globe className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-semibold text-[var(--text-primary)]">Sitio Web Personal / Blog</span>
                      </div>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {currentAgentForm.socialLinks?.websiteVisible !== false ? 'Mostrar' : 'Ocultar'}
                        </span>
                        <input
                          type="checkbox"
                          checked={currentAgentForm.socialLinks?.websiteVisible !== false}
                          onChange={(e) => {
                            setCurrentAgentForm({
                              ...currentAgentForm,
                              socialLinks: {
                                ...currentAgentForm.socialLinks,
                                websiteVisible: e.target.checked,
                              },
                            });
                          }}
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[#00FF88] relative"></div>
                      </label>
                    </div>
                    <input
                      type="url"
                      value={currentAgentForm.socialLinks?.website || ''}
                      onChange={(e) => {
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          socialLinks: {
                            ...currentAgentForm.socialLinks,
                            website: e.target.value,
                          },
                        });
                      }}
                      placeholder="https://asesorinmobiliario.com"
                      className="w-full bg-[var(--bg-main)] border border-[var(--border-subtle)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>
              </div>

              {/* Public Web Visibility Toggle Switch */}
              <div className="bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#00FF88]" />
                    <span className="text-[var(--text-primary)] font-medium text-xs">
                      Mostrar en Portal Web Público (Clientes Potenciales)
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={currentAgentForm.showInPublicWeb !== false}
                      onChange={(e) =>
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          showInPublicWeb: e.target.checked,
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#00FF88]"></div>
                  </label>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-light">
                  {currentAgentForm.showInPublicWeb !== false
                    ? 'Este asesor aparecerá en la sección "Nuestro Equipo y Experiencia" del portal público con su fotografía, reseña profesional y botón de WhatsApp para clientes potenciales.'
                    : 'Este asesor estará oculto en el portal web público. Continuará disponible en el CRM para asignación de propiedades y gestión comercial interna.'}
                </p>
              </div>

              {/* Master Advisor Toggle Switch */}
              <div className="bg-[var(--bg-surface-raised)] p-3.5 rounded-xl border border-[#D4AF37]/30 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Crown className="w-4 h-4 text-[#D4AF37]" />
                    <span className="text-[var(--text-primary)] font-medium text-xs">
                      Designar como Asesor Maestro de la Agencia
                    </span>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(currentAgentForm.isMaster)}
                      onChange={(e) =>
                        setCurrentAgentForm({
                          ...currentAgentForm,
                          isMaster: e.target.checked,
                          isPrimary: e.target.checked || Boolean(currentAgentForm.isPrimary),
                        })
                      }
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-black/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#D4AF37]"></div>
                  </label>
                </div>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed font-light">
                  {currentAgentForm.isMaster
                    ? '👑 Este asesor será el usuario titular obligatorio de la agencia. Si se borra a cualquier otro asesor del equipo, todas sus propiedades y captaciones se reasignarán automáticamente a este asesor.'
                    : 'Si activa esta opción, este asesor pasará a ser el Asesor Maestro y titular obligatorio del CRM, recibiendo automáticamente las propiedades de asesores que sean eliminados.'}
                </p>
              </div>

              {/* Bio Descriptions con Auto-Traducción Sincronizada */}
              <div className="space-y-1.5">
                <label className="text-[var(--text-primary)] font-bold block text-xs">
                  Descripción / Perfil Profesional del Asesor
                </label>
                <textarea
                  rows={3}
                  value={currentAgentForm.description || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    const autoEn = autoTranslateToEnglishSync(val);
                    setCurrentAgentForm({ ...currentAgentForm, description: val, descriptionEn: autoEn });
                  }}
                  placeholder="Especialista en análisis estructural, revisión de normativas y negociación..."
                  className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-2.5 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37] resize-none leading-relaxed text-xs font-normal"
                />
                <div className="p-2 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-start justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <span className="text-[10px] text-[var(--text-muted)] font-mono font-bold mr-1.5 uppercase">🌐 EN:</span>
                    <span className="text-xs text-[var(--text-secondary)] italic">
                      "{currentAgentForm.descriptionEn || 'Auto-traduciendo...'}"
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const auto = await translateTextToEnglish(currentAgentForm.description || '');
                      setCurrentAgentForm({ ...currentAgentForm, descriptionEn: auto });
                    }}
                    className="text-[10px] text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer shrink-0 font-medium mt-0.5"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsAgentModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] text-xs transition cursor-pointer border border-[var(--border-subtle)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveAgentModal}
                className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Aplicar a la Cartera</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Partner Modal (Agregar / Modificar Partner) */}
      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between bg-[var(--bg-surface-raised)]">
              <div className="flex items-center gap-2">
                <Handshake className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-serif-luxury text-base text-[var(--text-primary)]">
                  {(formData.partners || []).some((p) => p.id === currentPartnerForm.id)
                    ? 'Editar Partner / Aliado Estratégico'
                    : 'Nuevo Partner para el Portal Público'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPartnerModalOpen(false)}
                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-4 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Logo selector for this partner */}
              <div className="flex items-center gap-4 bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)]">
                <div className="w-16 h-16 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                  {currentPartnerForm.logoUrl ? (
                    <img
                      src={currentPartnerForm.logoUrl}
                      alt={currentPartnerForm.name || 'Partner logo'}
                      className="max-h-full max-w-full object-contain rounded"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <Building2 className="w-8 h-8 text-[var(--text-muted)]" />
                  )}
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <p className="text-[var(--text-primary)] font-medium">Logotipo del Partner</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">
                    URL de imagen directa o seleccione desde el banco de recursos.
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => setImagePickerTarget('partner')}
                      className="py-1 px-2.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/30 text-[#D4AF37] font-semibold text-[11px] transition cursor-pointer flex items-center gap-1"
                    >
                      <ImageIcon className="w-3 h-3" />
                      <span>Seleccionar Logo</span>
                    </button>
                    {currentPartnerForm.logoUrl && (
                      <button
                        type="button"
                        onClick={() => setCurrentPartnerForm({ ...currentPartnerForm, logoUrl: '' })}
                        className="text-[10px] text-red-400 hover:underline cursor-pointer"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* URL manual de Logo */}
              <div className="space-y-1">
                <label className="text-[var(--text-secondary)] font-medium block">O pegue la URL directa del Logotipo</label>
                <input
                  type="url"
                  value={currentPartnerForm.logoUrl || ''}
                  onChange={(e) => setCurrentPartnerForm({ ...currentPartnerForm, logoUrl: e.target.value })}
                  placeholder="https://ejemplo.com/logo-partner.png"
                  className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Name & Category */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[var(--text-secondary)] font-medium block">Nombre del Partner / Empresa *</label>
                  <input
                    type="text"
                    value={currentPartnerForm.name || ''}
                    onChange={(e) => setCurrentPartnerForm({ ...currentPartnerForm, name: e.target.value })}
                    placeholder="Ej. BAC Credomatic, Bufete Notarial..."
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[var(--text-secondary)] font-medium block">Categoría / Especialidad</label>
                  <input
                    type="text"
                    value={currentPartnerForm.category || ''}
                    onChange={(e) => setCurrentPartnerForm({ ...currentPartnerForm, category: e.target.value })}
                    placeholder="Ej. Financiamiento Hipotecario, Notaría..."
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl px-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Descripción */}
              <div className="space-y-1">
                <label className="text-[var(--text-secondary)] font-medium block">Descripción del Partner en el Portal Público</label>
                <textarea
                  rows={3}
                  value={currentPartnerForm.description || ''}
                  onChange={(e) => setCurrentPartnerForm({ ...currentPartnerForm, description: e.target.value })}
                  placeholder="Explique el valor y respaldo de este aliado para los clientes (ej. condiciones preferenciales de crédito, peritajes oficiales, revisión de títulos...)"
                  className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl p-3 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-none"
                />
              </div>

              {/* Enlace Web (Referencia a la página del Partner) */}
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-[var(--text-secondary)] font-medium block">Enlace Web (Sitio Oficial del Partner)</label>
                  {currentPartnerForm.websiteUrl && (
                    <a
                      href={
                        currentPartnerForm.websiteUrl.startsWith('http')
                          ? currentPartnerForm.websiteUrl
                          : `https://${currentPartnerForm.websiteUrl}`
                      }
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-1"
                    >
                      <span>Probar enlace</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                <div className="relative">
                  <Globe className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5" />
                  <input
                    type="url"
                    value={currentPartnerForm.websiteUrl || ''}
                    onChange={(e) => setCurrentPartnerForm({ ...currentPartnerForm, websiteUrl: e.target.value })}
                    placeholder="https://www.partner.com"
                    className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl pl-9 pr-3 py-2 text-[var(--text-primary)] focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
                <p className="text-[10px] text-[var(--text-muted)]">
                  En el portal web se mostrará un botón de acceso directo a este enlace.
                </p>
              </div>

              {/* Activo / Visibilidad Toggle */}
              <div className="p-3 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <p className="text-[var(--text-primary)] font-medium">Visibilidad en el Portal Web Público</p>
                  <p className="text-[10px] text-[var(--text-secondary)]">
                    Si está marcado, los visitantes podrán ver la ficha de este partner en la sección de alianzas.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={currentPartnerForm.active !== false}
                  onChange={(e) => setCurrentPartnerForm({ ...currentPartnerForm, active: e.target.checked })}
                  className="w-4 h-4 rounded text-[#D4AF37] focus:ring-[#D4AF37] bg-[var(--bg-surface)] border-[var(--border-subtle)] cursor-pointer"
                />
              </div>
            </div>

            <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsPartnerModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--border-subtle)] text-[var(--text-secondary)] text-xs transition cursor-pointer border border-[var(--border-subtle)]"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSavePartnerModal}
                className="px-5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Guardar Partner</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* General Image Picker Modal */}
      <ImagePickerModal
        isOpen={imagePickerTarget !== null}
        onClose={() => setImagePickerTarget(null)}
        onSelectImage={handleImageSelected}
        currentImageUrl={
          imagePickerTarget === 'logo'
            ? formData.logoUrl
            : imagePickerTarget === 'logoFooter'
            ? formData.logoFooterUrl || formData.logoUrl
            : imagePickerTarget === 'partner'
            ? currentPartnerForm.logoUrl
            : undefined
        }
        title={
          imagePickerTarget === 'logo'
            ? 'Cargar Logotipo Superior Izquierdo'
            : imagePickerTarget === 'logoFooter'
            ? 'Cargar Logotipo del Pie de Página'
            : imagePickerTarget === 'partner'
            ? 'Cargar Logotipo del Partner'
            : 'Cargar Fotografía del Agente'
        }
        recommendedAspect={imagePickerTarget === 'agent' ? 'avatar' : 'square'}
      />

      {/* Modal de Vinculación de WhatsApp por Código QR */}
      <WhatsAppAdvisorQrModal
        isOpen={isAdvisorQrModalOpen}
        onClose={() => setIsAdvisorQrModalOpen(false)}
        initialAdvisorId={selectedAgentForQr}
      />
    </div>
  );
};
