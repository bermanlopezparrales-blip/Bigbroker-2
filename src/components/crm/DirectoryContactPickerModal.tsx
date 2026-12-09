import React, { useState, useMemo, useEffect } from 'react';
import {
  Search,
  UserCheck,
  Handshake,
  Building2,
  Phone,
  Mail,
  X,
  Check,
  Users,
  Briefcase,
  Plus,
  UserPlus,
  Sparkles,
  RefreshCw,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { ClientRecord, ClientCategory } from '../../types';
import {
  getLocalClients,
  subscribeClients,
  addClientRecord,
  generateAutomaticClientDatabase,
} from '../../services/clientDirectory';
import { formatPhoneDisplay } from '../../utils/phoneUtils';

export interface DirectoryContactPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectContact: (contact: ClientRecord) => void;
  title?: string;
  subtitle?: string;
  defaultFilter?: 'ALL' | 'BROKER' | 'OWNER' | 'BUYER' | 'ALL_CONTACTS';
  filterRole?: 'CORREDOR' | 'PROPIETARIO' | 'COMPRADOR' | 'TODOS' | string;
  clients?: ClientRecord[];
}

export function isContactBroker(c: ClientRecord): boolean {
  if (!c) return false;
  return Boolean(
    c.categoria === 'ASESOR_INMOBILIARIO' ||
    c.rolContacto === 'ASESOR_COMISION' ||
    c.esAsesorExterno ||
    c.divisionCrm === 'CORREDOR_COMPARTE_PROPIEDAD' ||
    c.divisionCrm === 'CORREDOR_BUSCA_PROPIEDAD' ||
    c.colegajeDirection === 'CORREDOR_LE_SOLICITAMOS' ||
    c.colegajeDirection === 'CORREDOR_NOS_SOLICITA' ||
    Boolean(c.colegajeAgencia) ||
    Boolean(c.empresaAsesor) ||
    Boolean(c.empresa && /broker|inmobiliaria|realty|re\/max|century|alred|keller/i.test(c.empresa)) ||
    Boolean(c.notas && /\b(corredor|inmobiliaria|asesor|colega|colegaje|alianza mls)\b/i.test(c.notas))
  );
}

export function isContactOwner(c: ClientRecord): boolean {
  if (!c) return false;
  return Boolean(
    c.categoria === 'PROPIETARIO_VENDIENDO' ||
    c.categoria === 'PROPIETARIO_ALQUILER' ||
    c.rolContacto === 'PROPIETARIO' ||
    c.rolContacto === 'PROPIETARIO_ALQUILER' ||
    c.divisionCrm === 'CLIENTE_VENDEDOR' ||
    c.divisionCrm === 'PROPIETARIO_EN_ALQUILER' ||
    Boolean(c.notas && /\b(propietario|vendedor|dueño|arrendador)\b/i.test(c.notas))
  );
}

export function isContactBuyerOrTenant(c: ClientRecord): boolean {
  if (!c) return false;
  return Boolean(
    c.categoria === 'CLIENTE_COMPRADOR' ||
    c.categoria === 'CLIENTE_BUSCANDO_ALQUILER' ||
    c.rolContacto === 'COMPRADOR' ||
    c.rolContacto === 'INQUILINO' ||
    c.divisionCrm === 'COMPRADOR_CON_PROPIEDAD_ENVIADA' ||
    c.divisionCrm === 'COMPRADOR_SIN_PROPIEDAD' ||
    c.divisionCrm === 'CLIENTE_BUSCANDO_ALQUILER'
  );
}

export const DirectoryContactPickerModal: React.FC<DirectoryContactPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectContact,
  title = 'Cargar desde el Directorio de Contactos',
  subtitle = 'Seleccione un colega corredor, propietario o contacto activo para auto-completar los datos',
  defaultFilter = 'BROKER',
  filterRole,
  clients: clientsProp,
}) => {
  const [clients, setClients] = useState<ClientRecord[]>(() => {
    if (clientsProp && clientsProp.length > 0) return clientsProp;
    return getLocalClients();
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | 'BROKER' | 'OWNER' | 'BUYER'>('BROKER');
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isGeneratingDemo, setIsGeneratingDemo] = useState(false);

  // Formulario de creación rápida inline
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newRole, setNewRole] = useState<'BROKER' | 'OWNER' | 'BUYER'>('BROKER');
  const [newCommissionPct, setNewCommissionPct] = useState('50');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. Sincronización reactiva del directorio en tiempo real
  useEffect(() => {
    if (!isOpen) return;

    // Cargar inmediatamente desde props o almacenamiento local
    const local = getLocalClients();
    if (clientsProp && clientsProp.length > 0) {
      setClients(clientsProp);
    } else if (local.length > 0) {
      setClients(local);
    }

    // Suscribirse a cambios en vivo (backend, SSD, otras ventanas)
    const unsub = subscribeClients((liveList) => {
      if (Array.isArray(liveList) && liveList.length > 0) {
        setClients(liveList);
      }
    });

    const handleClientsUpdated = (e: any) => {
      const list = e?.detail || getLocalClients();
      if (Array.isArray(list) && list.length > 0) {
        setClients(list);
      }
    };

    window.addEventListener('clients_updated', handleClientsUpdated);
    window.addEventListener('storage', handleClientsUpdated);

    return () => {
      unsub();
      window.removeEventListener('clients_updated', handleClientsUpdated);
      window.removeEventListener('storage', handleClientsUpdated);
    };
  }, [isOpen, clientsProp]);

  // 2. Establecer tab activo al abrir según `filterRole` o `defaultFilter`
  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
      setIsQuickAddOpen(false);

      const targetRole = (filterRole || defaultFilter || 'BROKER').toUpperCase();
      if (targetRole === 'CORREDOR' || targetRole === 'BROKER') {
        setActiveTab('BROKER');
        setNewRole('BROKER');
      } else if (targetRole === 'PROPIETARIO' || targetRole === 'OWNER') {
        setActiveTab('OWNER');
        setNewRole('OWNER');
      } else if (targetRole === 'COMPRADOR' || targetRole === 'BUYER') {
        setActiveTab('BUYER');
        setNewRole('BUYER');
      } else {
        setActiveTab('ALL');
        setNewRole('BROKER');
      }
    }
  }, [isOpen, filterRole, defaultFilter]);

  // Conteos exactos por categoría
  const brokerCount = useMemo(() => clients.filter(isContactBroker).length, [clients]);
  const ownerCount = useMemo(() => clients.filter(isContactOwner).length, [clients]);
  const buyerCount = useMemo(() => clients.filter(isContactBuyerOrTenant).length, [clients]);
  const allCount = clients.length;

  // Filtrado de contactos para renderizado
  const filteredContacts = useMemo(() => {
    return clients.filter((c) => {
      // Filtrado por pestaña
      if (activeTab === 'BROKER' && !isContactBroker(c)) return false;
      if (activeTab === 'OWNER' && !isContactOwner(c)) return false;
      if (activeTab === 'BUYER' && !isContactBuyerOrTenant(c)) return false;

      // Filtrado por término de búsqueda (exhaustivo)
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchName = (c.nombre || '').toLowerCase().includes(q);
        const matchPhone = (c.telefono || '').toLowerCase().includes(q);
        const matchEmail = (c.email || '').toLowerCase().includes(q);
        const matchCompany = (
          c.empresa ||
          (c as any).inmobiliaria ||
          c.empresaAsesor ||
          c.colegajeAgencia ||
          ''
        ).toLowerCase().includes(q);
        const matchNotes = (c.notas || '').toLowerCase().includes(q);

        if (!matchName && !matchPhone && !matchEmail && !matchCompany && !matchNotes) {
          return false;
        }
      }

      return true;
    });
  }, [clients, activeTab, searchTerm]);

  // Manejador para crear contacto rápidamente y auto-seleccionarlo
  const handleCreateQuickContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;

    setIsSubmitting(true);
    try {
      let cat: ClientCategory = 'ASESOR_INMOBILIARIO';
      let divCrm: any = 'CORREDOR_COMPARTE_PROPIEDAD';
      let rol: any = 'ASESOR_COMISION';

      if (newRole === 'OWNER') {
        cat = 'PROPIETARIO_VENDIENDO';
        divCrm = 'CLIENTE_VENDEDOR';
        rol = 'PROPIETARIO';
      } else if (newRole === 'BUYER') {
        cat = 'CLIENTE_COMPRADOR';
        divCrm = 'COMPRADOR_SIN_PROPIEDAD';
        rol = 'COMPRADOR';
      }

      const commissionNumber = parseFloat(newCommissionPct) || 50;

      const newRecord = await addClientRecord({
        nombre: newName.trim(),
        telefono: newPhone.trim(),
        email: newEmail.trim() || undefined,
        empresa: newCompany.trim() || undefined,
        empresaAsesor: newRole === 'BROKER' ? newCompany.trim() || 'Broker Colega' : undefined,
        colegajeAgencia: newRole === 'BROKER' ? newCompany.trim() || 'Broker Colega' : undefined,
        colegajeComisionPct: newRole === 'BROKER' ? commissionNumber : undefined,
        colegajeDirection: newRole === 'BROKER' ? 'CORREDOR_LE_SOLICITAMOS' : undefined,
        categoria: cat,
        divisionCrm: divCrm,
        rolContacto: rol,
        esAsesorExterno: newRole === 'BROKER',
        estadoSeguimiento: 'ACTIVO',
        notas: newRole === 'BROKER'
          ? `Colega asociado registrado desde selección rápida. Inmobiliaria: ${newCompany || 'Independiente'}.`
          : `Contacto registrado desde selección rápida de operaciones.`,
      });

      // Seleccionar automáticamente el contacto creado y cerrar modal
      onSelectContact(newRecord);
      onClose();
    } catch (err) {
      console.error('Error creando contacto rápido:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Manejador para autocompletar directorio de demo/semilla si está en 0
  const handlePopulateDemo = async () => {
    setIsGeneratingDemo(true);
    try {
      const generated = await generateAutomaticClientDatabase();
      setClients(generated);
    } catch (err) {
      console.error('Error generando directorio de demostración:', err);
    } finally {
      setIsGeneratingDemo(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-[#0B0B0B] text-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col border border-white/15 shadow-2xl overflow-hidden">
        {/* Encabezado */}
        <div className="p-4 sm:p-5 border-b border-white/10 flex items-center justify-between bg-[#121212]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#00FF88]/15 border border-[#00FF88]/30 flex items-center justify-center text-[#00FF88] shrink-0">
              <Handshake className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-white tracking-wide">{title}</h3>
              <p className="text-[11px] text-white/50">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar: Búsqueda + Pestañas de Filtro */}
        <div className="p-3 sm:p-4 border-b border-white/10 bg-[#0F0F0F] space-y-2.5">
          {/* Barra de Búsqueda y Botón de Creación Rápida */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por nombre, inmobiliaria, teléfono, email..."
                className="w-full bg-[#181818] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-white/40 outline-none focus:border-[#00FF88]"
                autoFocus
              />
            </div>
            <button
              type="button"
              onClick={() => setIsQuickAddOpen(!isQuickAddOpen)}
              className="px-3 py-2 rounded-xl bg-[#00FF88]/15 hover:bg-[#00FF88]/25 text-[#00FF88] text-xs font-bold border border-[#00FF88]/40 flex items-center gap-1.5 transition cursor-pointer shrink-0"
              title="Registrar nuevo contacto en el directorio"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Nuevo Contacto</span>
            </button>
          </div>

          {/* Formulario Desplegable de Creación Rápida Inline */}
          {isQuickAddOpen && (
            <form
              onSubmit={handleCreateQuickContact}
              className="p-3.5 rounded-xl bg-[#151515] border border-[#00FF88]/40 space-y-2.5 animate-in slide-in-from-top-2 duration-150"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#00FF88] flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" />
                  Registrar Nuevo Contacto y Seleccionar
                </span>
                <button
                  type="button"
                  onClick={() => setIsQuickAddOpen(false)}
                  className="text-white/40 hover:text-white text-xs cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Lic. Rodrigo Jiménez"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Teléfono / WhatsApp *</label>
                  <input
                    type="tel"
                    required
                    placeholder="+506 8888-7777"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-xs font-mono text-white outline-none focus:border-[#00FF88]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Empresa / Inmobiliaria</label>
                  <input
                    type="text"
                    placeholder="Ej: RE/MAX, Alianza o Dueño"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Correo Electrónico</label>
                  <input
                    type="email"
                    placeholder="contacto@inmobiliaria.cr"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-white/50 mb-0.5">Rol en el Directorio</label>
                  <select
                    value={newRole}
                    onChange={(e) => setNewRole(e.target.value as any)}
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg p-2 text-xs text-white outline-none focus:border-[#00FF88]"
                  >
                    <option value="BROKER">Corredor Colega Asociado</option>
                    <option value="OWNER">Propietario</option>
                    <option value="BUYER">Comprador / Inquilino</option>
                  </select>
                </div>
              </div>

              {newRole === 'BROKER' && (
                <div className="flex items-center gap-2 pt-1">
                  <label className="text-[10px] text-white/50">% Comisión Acordada:</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={newCommissionPct}
                    onChange={(e) => setNewCommissionPct(e.target.value)}
                    className="w-20 bg-[#0A0A0A] border border-white/10 rounded-lg px-2 py-1 text-xs text-[#00FF88] font-bold text-center outline-none focus:border-[#00FF88]"
                  />
                  <span className="text-[10px] text-white/40">% (ej: 50% co-corretaje)</span>
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting || !newName.trim() || !newPhone.trim()}
                  className="px-4 py-1.5 rounded-lg bg-[#00FF88] hover:bg-[#00FF88]/90 text-black text-xs font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>{isSubmitting ? 'Guardando...' : 'Crear y Seleccionar'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Filtros Rápidos / Pestañas */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('BROKER')}
              className={`text-xs px-3 py-1 rounded-lg font-medium transition cursor-pointer border ${
                activeTab === 'BROKER'
                  ? 'bg-[#00FF88]/20 text-[#00FF88] border-[#00FF88]/40 font-bold'
                  : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
              }`}
            >
              🤝 Corredores Colegas ({brokerCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('OWNER')}
              className={`text-xs px-3 py-1 rounded-lg font-medium transition cursor-pointer border ${
                activeTab === 'OWNER'
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 font-bold'
                  : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
              }`}
            >
              🏠 Propietarios ({ownerCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('BUYER')}
              className={`text-xs px-3 py-1 rounded-lg font-medium transition cursor-pointer border ${
                activeTab === 'BUYER'
                  ? 'bg-blue-500/20 text-blue-400 border-blue-500/40 font-bold'
                  : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
              }`}
            >
              👥 Compradores / Inquilinos ({buyerCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              className={`text-xs px-3 py-1 rounded-lg font-medium transition cursor-pointer border ${
                activeTab === 'ALL'
                  ? 'bg-purple-500/20 text-purple-400 border-purple-500/40 font-bold'
                  : 'bg-white/5 text-white/60 border-white/10 hover:text-white'
              }`}
            >
              Todos ({allCount})
            </button>
          </div>
        </div>

        {/* Lista de Contactos */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-2">
          {filteredContacts.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-white/40">
                <Users className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <p className="text-sm font-semibold text-white/90">
                  {searchTerm
                    ? 'No se encontraron contactos que coincidan con la búsqueda.'
                    : `No hay contactos disponibles en la categoría "${activeTab === 'BROKER' ? 'Corredores Colegas' : activeTab === 'OWNER' ? 'Propietarios' : activeTab === 'BUYER' ? 'Compradores' : 'Todos'}".`}
                </p>
                <p className="text-xs text-white/50 max-w-md mx-auto">
                  {allCount > 0
                    ? `Tienes ${allCount} contacto(s) en otras categorías del directorio.`
                    : 'El directorio de contactos aún no tiene registros en esta instancia.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition cursor-pointer"
                  >
                    Limpiar búsqueda
                  </button>
                )}

                {allCount > 0 && activeTab !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('ALL')}
                    className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 text-xs font-bold transition cursor-pointer flex items-center gap-1.5"
                  >
                    <span>Ver todos los contactos ({allCount})</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsQuickAddOpen(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#00FF88] hover:bg-[#00FF88]/90 text-black text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shadow-md"
                >
                  <UserPlus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Registrar Nuevo Contacto</span>
                </button>

                {allCount === 0 && (
                  <button
                    type="button"
                    onClick={handlePopulateDemo}
                    disabled={isGeneratingDemo}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/40 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isGeneratingDemo ? 'Cargando directorio...' : 'Cargar Contactos y Colegas Iniciales'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            filteredContacts.map((contact) => {
              const isBroker = isContactBroker(contact);
              const isOwner = isContactOwner(contact);

              const companyDisplay =
                contact.empresa ||
                contact.empresaAsesor ||
                contact.colegajeAgencia ||
                (contact as any).inmobiliaria ||
                (isBroker ? 'Corredor / Inmobiliaria Colega' : isOwner ? 'Propietario Directo' : 'Cliente Directo');

              return (
                <div
                  key={contact.id}
                  onClick={() => {
                    onSelectContact(contact);
                    onClose();
                  }}
                  className="p-3 bg-[#141414] hover:bg-[#1C1C1C] border border-white/10 hover:border-[#00FF88]/50 rounded-xl transition flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer group"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-xs text-white group-hover:text-[#00FF88] transition">
                        {contact.nombre}
                      </span>
                      {isBroker ? (
                        <span className="text-[9px] px-2 py-0.5 rounded font-mono font-bold bg-[#00FF88]/15 text-[#00FF88] border border-[#00FF88]/30 flex items-center gap-1">
                          <Handshake className="w-2.5 h-2.5" />
                          COLEGA ASOCIADO
                        </span>
                      ) : isOwner ? (
                        <span className="text-[9px] px-2 py-0.5 rounded font-mono font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                          <Building2 className="w-2.5 h-2.5" />
                          PROPIETARIO
                        </span>
                      ) : (
                        <span className="text-[9px] px-2 py-0.5 rounded font-mono font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center gap-1">
                          <UserCheck className="w-2.5 h-2.5" />
                          CLIENTE DIRECTO
                        </span>
                      )}

                      {contact.colegajeComisionPct ? (
                        <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-purple-500/15 text-purple-300 border border-purple-500/30">
                          {contact.colegajeComisionPct}% Comisión
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-white/60 flex-wrap">
                      <span className="flex items-center gap-1">
                        <Briefcase className="w-3 h-3 text-white/40" />
                        <span className="truncate max-w-[200px]">{companyDisplay}</span>
                      </span>
                      <span className="flex items-center gap-1 font-mono">
                        <Phone className="w-3 h-3 text-white/40" />
                        <span>{formatPhoneDisplay(contact.telefono)}</span>
                      </span>
                      {contact.email && (
                        <span className="flex items-center gap-1 text-[10px] text-white/40 truncate max-w-[180px]">
                          <Mail className="w-3 h-3" />
                          <span>{contact.email}</span>
                        </span>
                      )}
                    </div>

                    {contact.notas && (
                      <p className="text-[10px] text-white/40 truncate max-w-[420px] italic">
                        {contact.notas}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectContact(contact);
                      onClose();
                    }}
                    className="self-end sm:self-center px-3 py-1.5 rounded-lg bg-[#00FF88] hover:bg-[#00FF88]/90 text-black font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer shrink-0"
                  >
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>Seleccionar</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Pie de Página */}
        <div className="p-3 bg-[#121212] border-t border-white/10 flex items-center justify-between">
          <div className="text-[11px] text-white/40 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#00FF88]" />
            <span>Directorio CRM activo y sincronizado</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
