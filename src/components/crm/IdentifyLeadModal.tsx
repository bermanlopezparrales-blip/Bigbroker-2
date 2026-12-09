import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  UserCheck,
  UserPlus,
  Search,
  Phone,
  Mail,
  Building,
  CheckCircle2,
  Users,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ClientRecord } from '../../types';
import { identifyTrackingLead } from '../../services/propertyTrackingService';

export interface IdentifyLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareId: string;
  propertyRef: string;
  propertyTitle: string;
  currentName?: string;
  currentPhone?: string;
  clients: ClientRecord[];
  onLeadIdentified: (client: ClientRecord) => void;
}

export const IdentifyLeadModal: React.FC<IdentifyLeadModalProps> = ({
  isOpen,
  onClose,
  shareId,
  propertyRef,
  propertyTitle,
  currentName = '',
  currentPhone = '',
  clients,
  onLeadIdentified,
}) => {
  const [tab, setTab] = useState<'EXISTING' | 'NEW'>('EXISTING');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedExistingId, setSelectedExistingId] = useState<string>('');

  // New Client Form
  const isGenericInitialName = !currentName || /prospecto\s*(web|whatsapp)?/i.test(currentName);
  const initialSyncedName = isGenericInitialName ? '' : currentName;
  const [newName, setNewName] = useState(initialSyncedName);
  const [newPhone, setNewPhone] = useState(currentPhone || '');
  const [newEmail, setNewEmail] = useState('');
  const [newCategory, setNewCategory] = useState<'COMPRADOR' | 'LEAD' | 'INVERSIONISTA'>('COMPRADOR');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const isGenericName = !currentName || /prospecto\s*(web|whatsapp)?/i.test(currentName);
    setTab(!currentPhone && isGenericName ? 'NEW' : 'EXISTING');
    setSearchTerm('');
    setSelectedExistingId('');
    setErrorMsg(null);
    setNewName(isGenericName ? '' : currentName);
    setNewPhone(currentPhone || '');
    setNewEmail('');
    setNewCategory('COMPRADOR');
  }, [isOpen, shareId, currentName, currentPhone]);

  const isDirty = Boolean(
    (newName.trim() && newName !== initialSyncedName) ||
    (newPhone.trim() && newPhone !== (currentPhone || '')) ||
    newEmail.trim()
  );

  const handleSafeClose = () => {
    if (isDirty) {
      if (!window.confirm('¿Desea cerrar? Los datos del prospecto no se guardarán.')) {
        return;
      }
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSafeClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isDirty]);

  // Filtrar clientes existentes (antes del early return para cumplir reglas de Hooks)
  const filteredClients = useMemo(() => {
    if (!searchTerm.trim()) return clients.slice(0, 8);
    const q = searchTerm.toLowerCase();
    return clients
      .filter(
        (c) =>
          c.nombre?.toLowerCase().includes(q) ||
          c.telefono?.includes(q) ||
          c.email?.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [clients, searchTerm]);

  if (!isOpen) return null;

  const handleLinkExisting = async () => {
    if (!selectedExistingId) return;
    const client = clients.find((c) => c.id === selectedExistingId);
    if (!client) return;

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const res = await identifyTrackingLead({
        shareId,
        clientId: client.id,
        clientNombre: client.nombre,
        clientTelefono: client.telefono,
        clientEmail: client.email,
        createInDirectory: false,
      });

      if (res.success) {
        onLeadIdentified(res.client || client);
        onClose();
      } else {
        setErrorMsg((res as any)?.error || 'No se pudo guardar el contacto en el Directorio.');
      }
    } catch (e: any) {
      console.error('Error al vincular cliente:', e);
      setErrorMsg(e?.message || 'Error de conexión al guardar en el Directorio.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateNewAndLink = async () => {
    if (!newName.trim() && !newPhone.trim()) return;

    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const res = await identifyTrackingLead({
        shareId,
        clientNombre: newName.trim() || 'Nuevo Prospecto',
        clientTelefono: newPhone.trim(),
        clientEmail: newEmail.trim(),
        categoria: newCategory,
        createInDirectory: true,
      });

      if (res.success) {
        const savedClient =
          res.client ||
          ({
            id: `client_${Date.now()}`,
            nombre: newName.trim() || 'Nuevo Prospecto',
            telefono: newPhone.trim(),
            email: newEmail.trim(),
            categoria: newCategory,
          } as unknown as ClientRecord);
        onLeadIdentified(savedClient);
        onClose();
      } else {
        setErrorMsg((res as any)?.error || 'No se pudo guardar el contacto en el Directorio.');
      }
    } catch (e: any) {
      console.error('Error al crear y vincular lead:', e);
      setErrorMsg(e?.message || 'Error de conexión al guardar en el Directorio.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in modal-floating-overlay"
      onClick={(e) => {
        // Prevent accidental closes on touch or drag release outside the modal card
        // Users must click the (X) button to exit
      }}
    >
      <div className="bg-[#111111] border border-white/15 rounded-2xl max-w-md w-full flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-bold text-white truncate">Identificar y Registrar Contacto</h3>
              <p className="text-xs text-white/50 truncate">
                Asocia este prospecto al Directorio para dar seguimiento real.
              </p>
            </div>
          </div>
          <button
            onClick={handleSafeClose}
            className="modal-close-btn p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/60 hover:text-white transition shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Property Reference Pill */}
        <div className="px-5 pt-3 pb-1 flex items-center gap-2 text-xs text-white/60">
          <span className="font-mono text-[#D4AF37] font-bold bg-[#D4AF37]/10 px-2 py-0.5 rounded">
            {propertyRef}
          </span>
          <span className="truncate">{propertyTitle}</span>
        </div>

        {/* Tab Switcher */}
        <div className="p-4 border-b border-white/10 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('EXISTING')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'EXISTING'
                ? 'bg-[#D4AF37] text-black shadow'
                : 'bg-white/5 text-white/60 hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Seleccionar de Directorio</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('NEW')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'NEW'
                ? 'bg-[#D4AF37] text-black shadow'
                : 'bg-white/5 text-white/60 hover:text-white'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Crear Nuevo Lead</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-medium">
              {errorMsg}
            </div>
          )}
          {tab === 'EXISTING' ? (
            <>
              {/* Search input */}
              <div className="relative">
                <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por nombre o teléfono..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full bg-[#181818] border border-white/15 rounded-xl pl-9 pr-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* List */}
              <div className="max-h-56 overflow-y-auto space-y-1.5">
                {filteredClients.length === 0 ? (
                  <p className="text-xs text-white/40 text-center py-4">No se encontraron clientes.</p>
                ) : (
                  filteredClients.map((client) => {
                    const isSelected = selectedExistingId === client.id;
                    return (
                      <div
                        key={client.id}
                        onClick={() => setSelectedExistingId(client.id)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition ${
                          isSelected
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white'
                            : 'bg-white/[0.02] border-white/10 hover:bg-white/[0.05] text-white/80'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{client.nombre}</div>
                          <div className="text-[11px] text-white/50 flex items-center gap-2 mt-0.5">
                            {client.telefono && <span>📞 {client.telefono}</span>}
                            <span className="px-1.5 py-0.2 rounded bg-white/10 text-[9px]">
                              {client.categoria}
                            </span>
                          </div>
                        </div>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                      </div>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                onClick={handleLinkExisting}
                disabled={!selectedExistingId || isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-extrabold text-xs transition shadow-lg cursor-pointer disabled:opacity-40"
              >
                {isSubmitting ? 'Vinculando...' : 'Asignar a este Cliente'}
              </button>
            </>
          ) : (
            /* Nuevo Lead Form */
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/70">Nombre del Prospecto:</label>
                <input
                  type="text"
                  placeholder="Ej: Carlos Gómez"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/70">Teléfono WhatsApp:</label>
                <input
                  type="tel"
                  placeholder="Ej: 8888-9999"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/70">Correo Electrónico (Opcional):</label>
                <input
                  type="email"
                  placeholder="ejemplo@gmail.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-white/70">Categoría:</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as any)}
                  className="w-full bg-[#181818] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#D4AF37]"
                >
                  <option value="COMPRADOR">Comprador</option>
                  <option value="LEAD">Lead General</option>
                  <option value="INVERSIONISTA">Inversionista</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleCreateNewAndLink}
                disabled={(!newName.trim() && !newPhone.trim()) || isSubmitting}
                className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-extrabold text-xs transition shadow-lg cursor-pointer disabled:opacity-40"
              >
                {isSubmitting ? 'Guardando...' : 'Crear en Directorio y Asignar'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
