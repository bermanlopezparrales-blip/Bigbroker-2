import React, { useState, useEffect, useMemo } from 'react';
import {
  Handshake,
  Search,
  Plus,
  Trash2,
  Edit2,
  DollarSign,
  Percent,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Building,
  Building2,
  Phone,
  Mail,
  ExternalLink,
  MapPin,
  Clock,
  Sparkles,
  Calendar,
  Layers,
  Filter,
  UserCheck,
  RefreshCw,
  Users,
  XCircle,
  ArrowRight,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { DirectoryContactPickerModal } from './DirectoryContactPickerModal';
import {
  ThirdPartyBrokerDemand,
  subscribeThirdPartyBrokerDemands,
  addThirdPartyBrokerDemand,
  updateThirdPartyBrokerDemand,
  deleteThirdPartyBrokerDemand,
  getPropertyCoverImage,
  syncOperationsFromTracking,
} from '../../services/thirdPartyBrokerDemandsService';
import { Property, ClientRecord } from '../../types';
import { subscribeProperties } from '../../services/propertiesService';
import { buildWhatsAppUrl, formatPhoneDisplay } from '../../utils/phoneUtils';
import { useAuth } from '../../context/AuthContext';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';

const EXCHANGE_RATE = 518.5;

interface Props {
  onNotify?: (msg: string) => void;
}

export const ThirdPartyBrokerDemandsSubmodule: React.FC<Props> = ({ onNotify }) => {
  const { user } = useAuth();
  const { settings } = useAgencySettings();
  const activeAdvisor = useMemo(() => getActiveAdvisor(user, settings), [user, settings]);
  const currentBrandName = settings?.agencyName || 'Terravia Bienes Raíces';

  const [demands, setDemands] = useState<ThirdPartyBrokerDemand[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('TODAS');
  const [searchTerm, setSearchTerm] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDemand, setEditingDemand] = useState<ThirdPartyBrokerDemand | null>(null);

  // Selector modal de contactos (compartido para Colega, Tercero o Cliente)
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<'BROKER' | 'TERCERO' | 'CLIENTE'>('BROKER');

  // Form State: Corredor Solicitante
  const [formCorredorId, setFormCorredorId] = useState('');
  const [formCorredorNombre, setFormCorredorNombre] = useState('');
  const [formCorredorEmpresa, setFormCorredorEmpresa] = useState('');
  const [formCorredorTelefono, setFormCorredorTelefono] = useState('');
  const [formCorredorEmail, setFormCorredorEmail] = useState('');

  // Form State: Propiedad
  const [formPropertyMode, setFormPropertyMode] = useState<'CATALOGO_CRM' | 'EXTERNA'>('CATALOGO_CRM');
  const [formPropertyId, setFormPropertyId] = useState('');
  const [formPropertyRef, setFormPropertyRef] = useState('');
  const [formPropertyTitle, setFormPropertyTitle] = useState('');
  const [formPropertyImageUrl, setFormPropertyImageUrl] = useState('');
  const [formIsInventarioPropio, setFormIsInventarioPropio] = useState(true);

  const [formTipoPropiedad, setFormTipoPropiedad] = useState<ThirdPartyBrokerDemand['tipoPropiedad']>('Casa');
  const [formOperacion, setFormOperacion] = useState<'VENTA' | 'ALQUILER'>('VENTA');
  const [formPresupuestoUsd, setFormPresupuestoUsd] = useState('350000');
  const [formPresupuestoCrc, setFormPresupuestoCrc] = useState(String(Math.round(350000 * EXCHANGE_RATE)));
  const [activeCurrencyPresupuesto, setActiveCurrencyPresupuesto] = useState<'USD' | 'CRC'>('USD');
  const [formZonaDeseada, setFormZonaDeseada] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formDetallesTecnicos, setFormDetallesTecnicos] = useState('');

  // Form State: Tercero
  const [formTerceroId, setFormTerceroId] = useState('');
  const [formTerceroNombre, setFormTerceroNombre] = useState('');
  const [formTerceroEmpresa, setFormTerceroEmpresa] = useState('');
  const [formTerceroTelefono, setFormTerceroTelefono] = useState('');
  const [formTerceroEmail, setFormTerceroEmail] = useState('');
  const [formPropiedadTerceroRef, setFormPropiedadTerceroRef] = useState('');
  const [formPropiedadTerceroLink, setFormPropiedadTerceroLink] = useState('');
  const [formPrecioTerceroUsd, setFormPrecioTerceroUsd] = useState('');
  const [formPrecioTerceroCrc, setFormPrecioTerceroCrc] = useState('');
  const [activeCurrencyPrecioTercero, setActiveCurrencyPrecioTercero] = useState<'USD' | 'CRC'>('USD');
  const [formEstadoTercero, setFormEstadoTercero] = useState<ThirdPartyBrokerDemand['estadoTercero']>('SONDEANDO');

  // Form State: Cliente Potencial Involucrado
  const [formClienteId, setFormClienteId] = useState('');
  const [formClienteNombre, setFormClienteNombre] = useState('');
  const [formClienteTelefono, setFormClienteTelefono] = useState('');
  const [formClienteEmail, setFormClienteEmail] = useState('');
  const [formClienteStage, setFormClienteStage] = useState('LEAD');
  const [formClienteNotas, setFormClienteNotas] = useState('');

  // Conversiones bi-direccionales automáticas
  const handlePresupuestoUsdChange = (valStr: string) => {
    setFormPresupuestoUsd(valStr);
    const num = parseFloat(valStr);
    if (!isNaN(num) && num >= 0) {
      setFormPresupuestoCrc(String(Math.round(num * EXCHANGE_RATE)));
    } else {
      setFormPresupuestoCrc('');
    }
  };

  const handlePresupuestoCrcChange = (valStr: string) => {
    setFormPresupuestoCrc(valStr);
    const num = parseFloat(valStr);
    if (!isNaN(num) && num >= 0) {
      setFormPresupuestoUsd(String(Math.round(num / EXCHANGE_RATE)));
    } else {
      setFormPresupuestoUsd('');
    }
  };

  const handlePrecioTerceroUsdChange = (valStr: string) => {
    setFormPrecioTerceroUsd(valStr);
    const num = parseFloat(valStr);
    if (!isNaN(num) && num >= 0) {
      setFormPrecioTerceroCrc(String(Math.round(num * EXCHANGE_RATE)));
    } else {
      setFormPrecioTerceroCrc('');
    }
  };

  const handlePrecioTerceroCrcChange = (valStr: string) => {
    setFormPrecioTerceroCrc(valStr);
    const num = parseFloat(valStr);
    if (!isNaN(num) && num >= 0) {
      setFormPrecioTerceroUsd(String(Math.round(num / EXCHANGE_RATE)));
    } else {
      setFormPrecioTerceroUsd('');
    }
  };

  // Comisión
  const [formComisionTotalPct, setFormComisionTotalPct] = useState('5');
  const [formNuestraComisionPct, setFormNuestraComisionPct] = useState('50');
  const [formComisionColegaPct, setFormComisionColegaPct] = useState('50');
  const [formComisionTerceroPct, setFormComisionTerceroPct] = useState('0');
  const [formNotasInternas, setFormNotasInternas] = useState('');

  const [isCompiling, setIsCompiling] = useState(false);

  const handleSyncFromTracking = async () => {
    setIsCompiling(true);
    try {
      const updated = await syncOperationsFromTracking();
      if (Array.isArray(updated) && updated.length > 0) {
        setDemands(updated);
        onNotify?.(`⚡ Sincronización exitosa: ${updated.length} operaciones con clientes en evaluación.`);
      }
    } catch (e) {
      console.warn('Error sincronizando operaciones desde métricas:', e);
    } finally {
      setIsCompiling(false);
    }
  };

  useEffect(() => {
    const unsubDemands = subscribeThirdPartyBrokerDemands((list) => {
      setDemands(list);
    });
    const unsubProperties = subscribeProperties((list) => {
      setProperties(list);
    });
    // Auto-compilar operaciones en evaluación al abrir el módulo
    handleSyncFromTracking();
    return () => {
      unsubDemands();
      unsubProperties();
    };
  }, []);

  const openNewModal = () => {
    setEditingDemand(null);
    setFormCorredorId('');
    setFormCorredorNombre('');
    setFormCorredorEmpresa('');
    setFormCorredorTelefono('');
    setFormCorredorEmail('');

    setFormPropertyMode('CATALOGO_CRM');
    setFormPropertyId('');
    setFormPropertyRef('');
    setFormPropertyTitle('');
    setFormPropertyImageUrl('');
    setFormIsInventarioPropio(true);

    setFormTipoPropiedad('Casa');
    setFormOperacion('VENTA');
    setFormPresupuestoUsd('350000');
    setFormPresupuestoCrc(String(Math.round(350000 * EXCHANGE_RATE)));
    setActiveCurrencyPresupuesto('USD');
    setFormZonaDeseada('Santa Ana / Escazú');
    setFormDescripcion('');
    setFormDetallesTecnicos('3 habitaciones, 2 baños, estacionamiento');

    setFormTerceroId('');
    setFormTerceroNombre('');
    setFormTerceroEmpresa('');
    setFormTerceroTelefono('');
    setFormTerceroEmail('');
    setFormPropiedadTerceroRef('');
    setFormPropiedadTerceroLink('');
    setFormPrecioTerceroUsd('');
    setFormPrecioTerceroCrc('');
    setActiveCurrencyPrecioTercero('USD');
    setFormEstadoTercero('SONDEANDO');

    setFormClienteId('');
    setFormClienteNombre('');
    setFormClienteTelefono('');
    setFormClienteEmail('');
    setFormClienteStage('LEAD');
    setFormClienteNotas('');

    setFormComisionTotalPct('5');
    setFormNuestraComisionPct('50');
    setFormComisionColegaPct('50');
    setFormComisionTerceroPct('0');
    setFormNotasInternas('');
    setIsModalOpen(true);
  };

  const openEditModal = (demand: ThirdPartyBrokerDemand) => {
    setEditingDemand(demand);
    setFormCorredorId(demand.corredorSolicitanteId || '');
    setFormCorredorNombre(demand.corredorSolicitanteNombre);
    setFormCorredorEmpresa(demand.corredorSolicitanteEmpresa || '');
    setFormCorredorTelefono(demand.corredorSolicitanteTelefono);
    setFormCorredorEmail(demand.corredorSolicitanteEmail || '');

    setFormPropertyMode(demand.isInventarioPropio ? 'CATALOGO_CRM' : 'EXTERNA');
    setFormPropertyId(demand.propertyId || '');
    setFormPropertyRef(demand.propertyRef || '');
    setFormPropertyTitle(demand.propertyTitle || '');
    setFormPropertyImageUrl(demand.propertyImageUrl || '');
    setFormIsInventarioPropio(demand.isInventarioPropio ?? true);

    setFormTipoPropiedad(demand.tipoPropiedad);
    setFormOperacion(demand.operacion);
    const pUsd = demand.presupuestoMaximoUsd || 0;
    const pCrc = demand.presupuestoMaximoCrc || Math.round(pUsd * EXCHANGE_RATE);
    setFormPresupuestoUsd(String(pUsd));
    setFormPresupuestoCrc(String(pCrc));
    setActiveCurrencyPresupuesto(demand.monedaPresupuesto || 'USD');
    setFormZonaDeseada(demand.zonaDeseada);
    setFormDescripcion(demand.descripcionRequerimiento);
    setFormDetallesTecnicos(demand.detallesTecnicos || '');

    setFormTerceroId(demand.terceroId || '');
    setFormTerceroNombre(demand.terceroNombre || '');
    setFormTerceroEmpresa(demand.terceroEmpresa || '');
    setFormTerceroTelefono(demand.terceroTelefono || '');
    setFormTerceroEmail(demand.terceroEmail || '');
    setFormPropiedadTerceroRef(demand.propiedadTerceroRef || '');
    setFormPropiedadTerceroLink(demand.propiedadTerceroLink || '');
    if (demand.precioTerceroUsd) {
      setFormPrecioTerceroUsd(String(demand.precioTerceroUsd));
      setFormPrecioTerceroCrc(String(demand.precioTerceroCrc || Math.round(demand.precioTerceroUsd * EXCHANGE_RATE)));
    } else if (demand.precioTerceroCrc) {
      setFormPrecioTerceroCrc(String(demand.precioTerceroCrc));
      setFormPrecioTerceroUsd(String(Math.round(demand.precioTerceroCrc / EXCHANGE_RATE)));
    } else {
      setFormPrecioTerceroUsd('');
      setFormPrecioTerceroCrc('');
    }
    setActiveCurrencyPrecioTercero(demand.monedaPrecioTercero || 'USD');
    setFormEstadoTercero(demand.estadoTercero);

    setFormClienteId(demand.clienteInvolucradoId || '');
    setFormClienteNombre(demand.clienteInvolucradoNombre || '');
    setFormClienteTelefono(demand.clienteInvolucradoTelefono || '');
    setFormClienteEmail(demand.clienteInvolucradoEmail || '');
    setFormClienteStage(demand.clienteInvolucradoStage || 'LEAD');
    setFormClienteNotas(demand.clienteInvolucradoNotas || '');

    setFormComisionTotalPct(String(demand.comisionTotalPct));
    setFormNuestraComisionPct(String(demand.nuestraComisionPct));
    setFormComisionColegaPct(String(demand.comisionCorredorSolicitantePct));
    setFormComisionTerceroPct(String(demand.comisionTerceroPct));
    setFormNotasInternas(demand.notasInternas || '');
    setIsModalOpen(true);
  };

  const handleSelectCrmProperty = (prop: Property) => {
    setFormPropertyId(prop.id);
    setFormPropertyRef(prop.ref || 'CRM-REF');
    setFormPropertyTitle(prop.title || 'Propiedad de Catálogo');
    setFormPropertyImageUrl(prop.imageUrl || prop.galleryImages?.[0] || '');
    setFormIsInventarioPropio(true);

    if (prop.propertyType) {
      setFormTipoPropiedad(prop.propertyType as any);
    }
    if (prop.operation) {
      setFormOperacion(prop.operation === 'ALQUILER' ? 'ALQUILER' : 'VENTA');
    }
    if (prop.priceUsd) {
      handlePresupuestoUsdChange(String(prop.priceUsd));
    }
    if (prop.location?.canton || prop.location?.address) {
      setFormZonaDeseada(prop.location?.canton || prop.location?.address || '');
    }

    // Auto-detectar colega o tercero si está registrado en la ficha
    if (prop.propietario?.nombreCorredorColega && !formCorredorNombre) {
      setFormCorredorNombre(prop.propietario.nombreCorredorColega);
      setFormCorredorTelefono(prop.propietario.telefonoCorredorColega || '');
      setFormCorredorEmpresa('Colega en Ficha');
    }
    if (prop.propietario?.nombreTercero && !formTerceroNombre) {
      setFormTerceroNombre(prop.propietario.nombreTercero);
      setFormTerceroTelefono(prop.propietario.telefonoTercero || '');
      setFormTerceroEmpresa(prop.propietario.empresaTercero || 'Tercero en Ficha');
      setFormPropiedadTerceroRef(prop.ref || '');
    }
  };

  // Calculations for form
  const numPresupuesto = parseFloat(formPresupuestoUsd) || 0;
  const numPresupuestoCrc = parseFloat(formPresupuestoCrc) || Math.round(numPresupuesto * EXCHANGE_RATE);
  const numTotalComisionPct = formOperacion === 'ALQUILER' ? 100 : parseFloat(formComisionTotalPct) || 5;
  const numNuestraComisionPct = parseFloat(formNuestraComisionPct) || 0;
  const numColegaComisionPct = parseFloat(formComisionColegaPct) || 0;
  const numTerceroComisionPct = parseFloat(formComisionTerceroPct) || 0;

  const montoTotalComisionUsd = formOperacion === 'ALQUILER'
    ? numPresupuesto
    : Math.round(numPresupuesto * (numTotalComisionPct / 100));
  const montoTotalComisionCrc = Math.round(montoTotalComisionUsd * EXCHANGE_RATE);

  const montoNuestraGananciaUsd = Math.round(montoTotalComisionUsd * (numNuestraComisionPct / 100));
  const montoNuestraGananciaCrc = Math.round(montoNuestraGananciaUsd * EXCHANGE_RATE);

  const isFormBalanced = Math.abs(numNuestraComisionPct + numColegaComisionPct + numTerceroComisionPct - 100) < 0.1;

  const handleSaveDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCorredorNombre.trim() || !formCorredorTelefono.trim()) {
      alert('Por favor ingrese el nombre y teléfono del corredor colega');
      return;
    }

    const payload: Omit<ThirdPartyBrokerDemand, 'id' | 'createdAt'> = {
      corredorSolicitanteId: formCorredorId || undefined,
      corredorSolicitanteNombre: formCorredorNombre.trim(),
      corredorSolicitanteEmpresa: formCorredorEmpresa.trim() || undefined,
      corredorSolicitanteTelefono: formCorredorTelefono.trim(),
      corredorSolicitanteEmail: formCorredorEmail.trim() || undefined,

      tipoPropiedad: formTipoPropiedad,
      operacion: formOperacion,
      presupuestoMaximoUsd: numPresupuesto,
      presupuestoMaximoCrc: numPresupuestoCrc,
      monedaPresupuesto: activeCurrencyPresupuesto,
      zonaDeseada: formZonaDeseada.trim() || 'Costa Rica',
      descripcionRequerimiento: formDescripcion.trim() || 'Búsqueda activa con colega',
      detallesTecnicos: formDetallesTecnicos.trim() || undefined,

      propertyId: formPropertyId || undefined,
      propertyRef: formPropertyRef || undefined,
      propertyTitle: formPropertyTitle || undefined,
      propertyImageUrl: formPropertyImageUrl || undefined,
      isInventarioPropio: formIsInventarioPropio,

      terceroId: formTerceroId || undefined,
      terceroNombre: formTerceroNombre.trim() || undefined,
      terceroEmpresa: formTerceroEmpresa.trim() || undefined,
      terceroTelefono: formTerceroTelefono.trim() || undefined,
      terceroEmail: formTerceroEmail.trim() || undefined,
      propiedadTerceroRef: formPropiedadTerceroRef.trim() || undefined,
      propiedadTerceroLink: formPropiedadTerceroLink.trim() || undefined,
      precioTerceroUsd: formPrecioTerceroUsd ? parseFloat(formPrecioTerceroUsd) : undefined,
      precioTerceroCrc: formPrecioTerceroCrc ? parseFloat(formPrecioTerceroCrc) : (formPrecioTerceroUsd ? Math.round(parseFloat(formPrecioTerceroUsd) * EXCHANGE_RATE) : undefined),
      monedaPrecioTercero: activeCurrencyPrecioTercero,
      estadoTercero: formEstadoTercero,

      clienteInvolucradoId: formClienteId || undefined,
      clienteInvolucradoNombre: formClienteNombre.trim() || undefined,
      clienteInvolucradoTelefono: formClienteTelefono.trim() || undefined,
      clienteInvolucradoEmail: formClienteEmail.trim() || undefined,
      clienteInvolucradoStage: formClienteStage || 'LEAD',
      clienteInvolucradoNotas: formClienteNotas.trim() || undefined,

      comisionTotalPct: numTotalComisionPct,
      nuestraComisionPct: numNuestraComisionPct,
      comisionCorredorSolicitantePct: numColegaComisionPct,
      comisionTerceroPct: numTerceroComisionPct,
      montoComisionTotalUsd: montoTotalComisionUsd,
      montoComisionTotalCrc: montoTotalComisionCrc,
      nuestraGananciaUsd: montoNuestraGananciaUsd,
      nuestraGananciaCrc: montoNuestraGananciaCrc,
      status: (editingDemand?.status || 'ACTIVA') as ThirdPartyBrokerDemand['status'],
      notasInternas: formNotasInternas.trim() || undefined,
      asesorResponsable: activeAdvisor.name,
    };

    if (editingDemand) {
      await updateThirdPartyBrokerDemand(editingDemand.id, payload);
      onNotify?.(`Demanda de ${formCorredorNombre} actualizada correctamente.`);
    } else {
      await addThirdPartyBrokerDemand(payload);
      onNotify?.(`Demanda de colega registrada con éxito.`);
    }
    setIsModalOpen(false);
  };

  const handleDelete = async (id: string, nombre: string) => {
    if (confirm(`¿Desea eliminar la intermediación de ${nombre}?`)) {
      await deleteThirdPartyBrokerDemand(id);
      onNotify?.(`Demanda eliminada.`);
    }
  };

  // Quick link / assign client from Directory
  const openPickerFor = (target: 'BROKER' | 'TERCERO' | 'CLIENTE') => {
    setPickerTarget(target);
    setIsPickerOpen(true);
  };

  const handleContactSelected = (contact: ClientRecord) => {
    if (pickerTarget === 'BROKER') {
      setFormCorredorId(contact.id);
      setFormCorredorNombre(contact.nombre);
      setFormCorredorEmpresa(contact.empresa || contact.empresaAsesor || contact.colegajeAgencia || '');
      setFormCorredorTelefono(contact.telefono);
      setFormCorredorEmail(contact.email || '');
      if (contact.colegajeComisionPct) {
        setFormComisionColegaPct(String(contact.colegajeComisionPct));
      }
    } else if (pickerTarget === 'TERCERO') {
      setFormTerceroId(contact.id);
      setFormTerceroNombre(contact.nombre);
      setFormTerceroEmpresa(contact.empresa || contact.categoria || 'Tercero');
      setFormTerceroTelefono(contact.telefono);
      setFormTerceroEmail(contact.email || '');
    } else if (pickerTarget === 'CLIENTE') {
      setFormClienteId(contact.id);
      setFormClienteNombre(contact.nombre);
      setFormClienteTelefono(contact.telefono);
      setFormClienteEmail(contact.email || '');
      setFormClienteStage(contact.salesFunnelStage || 'LEAD');
      setFormClienteNotas(contact.notas || '');
    }
  };

  // Overall statistics (Active only, excluding discarded/cancelled)
  const stats = useMemo(() => {
    const activeDemands = demands.filter(
      (d) => d.status !== 'DESCARTADA_POR_CLIENTE' && d.status !== 'CANCELADA'
    );
    const totalCount = activeDemands.length;
    const totalVolumeUsd = activeDemands.reduce((acc, d) => acc + (d.presupuestoMaximoUsd || 0), 0);
    const totalNuestraComisionUsd = activeDemands.reduce((acc, d) => acc + (d.nuestraGananciaUsd || 0), 0);
    const conTerceroCount = activeDemands.filter((d) => Boolean(d.terceroNombre)).length;
    const descartadasCount = demands.filter(
      (d) => d.status === 'DESCARTADA_POR_CLIENTE' || d.status === 'CANCELADA'
    ).length;

    return {
      totalCount,
      totalVolumeUsd,
      totalNuestraComisionUsd,
      conTerceroCount,
      descartadasCount,
    };
  }, [demands]);

  // Filtered List
  const filteredDemands = useMemo(() => {
    return demands.filter((d) => {
      let matchStatus = true;
      if (filterStatus === 'TODAS') {
        // En "Todas" mostramos por defecto las activas para no distorsionar el pipeline
        matchStatus = d.status !== 'DESCARTADA_POR_CLIENTE' && d.status !== 'CANCELADA';
      } else if (filterStatus === 'DESCARTADAS_PERDIDAS') {
        matchStatus = d.status === 'DESCARTADA_POR_CLIENTE' || d.status === 'CANCELADA';
      } else if (filterStatus === 'CON_TERCERO') {
        matchStatus = Boolean(d.terceroNombre) && d.status !== 'DESCARTADA_POR_CLIENTE' && d.status !== 'CANCELADA';
      } else {
        matchStatus = d.status === filterStatus;
      }

      const q = searchTerm.toLowerCase();
      const matchSearch =
        !q ||
        d.corredorSolicitanteNombre.toLowerCase().includes(q) ||
        (d.corredorSolicitanteEmpresa || '').toLowerCase().includes(q) ||
        (d.clienteInvolucradoNombre || '').toLowerCase().includes(q) ||
        (d.propertyRef || '').toLowerCase().includes(q) ||
        (d.propertyTitle || '').toLowerCase().includes(q) ||
        d.zonaDeseada.toLowerCase().includes(q) ||
        d.tipoPropiedad.toLowerCase().includes(q) ||
        (d.terceroNombre || '').toLowerCase().includes(q);

      return matchStatus && matchSearch;
    });
  }, [demands, filterStatus, searchTerm]);

  return (
    <div className="space-y-4">
      {/* Top Banner: Submódulo Informativo & KPIs */}
      <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-4 sm:p-6 space-y-4 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-[#00FF88] shrink-0">
              <Handshake className="w-5 h-5 text-emerald-600 dark:text-[#00FF88]" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)] tracking-wide">
                  Colegas & Búsqueda con Terceros
                </h2>
                <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30">
                  Intermediación Externa & Cruce Triangular
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] font-mono border border-[var(--border-subtle)]">
                  Asesor: {activeAdvisor.name}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl leading-relaxed">
                Gestión automatizada de corretaje compartido: sincroniza al <strong>Socio Corredor</strong> con la{' '}
                <strong>Propiedad</strong> y el <strong>Cliente Potencial Evaluando</strong>. Si el cliente rechaza o pasa a
                PERDIDA, se descarta automáticamente de la estimación.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap self-start lg:self-auto shrink-0">
            <button
              type="button"
              onClick={handleSyncFromTracking}
              disabled={isCompiling}
              className="px-3.5 py-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-500 dark:text-blue-300 font-bold text-xs flex items-center gap-2 border border-blue-500/30 transition cursor-pointer shadow-sm"
              title="Compilar y sincronizar automáticamente todas las operaciones enviadas a clientes en métricas"
            >
              <RefreshCw className={`w-4 h-4 ${isCompiling ? 'animate-spin' : ''}`} />
              <span>{isCompiling ? 'Sincronizando...' : 'Auto-Compilar Envíos y Métricas'}</span>
            </button>

            <button
              type="button"
              onClick={openNewModal}
              className="px-4 py-2.5 rounded-xl bg-[#00FF88] hover:bg-[#00FF88]/90 text-black font-bold text-xs flex items-center gap-2 shadow-lg shadow-[#00FF88]/20 transition cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Nueva Demanda</span>
            </button>
          </div>
        </div>

        {/* 4 Stat Metric Cards (Active Pipeline Only) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] space-y-0.5">
            <span className="text-[10px] text-[var(--text-muted)] block uppercase tracking-wider">Demandas Activas</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-serif-luxury text-[var(--text-primary)]">{stats.totalCount}</span>
              <span className="text-[10px] text-[var(--text-muted)]">en curso</span>
            </div>
          </div>

          <div className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] space-y-0.5">
            <span className="text-[10px] text-[var(--text-muted)] block uppercase tracking-wider">Volumen Demanda Activa</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-[var(--text-primary)]">
                ${(stats.totalVolumeUsd / 1000).toFixed(0)}k
              </span>
              <span className="text-[10px] text-[var(--text-muted)]">USD</span>
            </div>
            <span className="text-[9px] text-[var(--text-muted)] block font-mono">
              ≈ ₡{Math.round((stats.totalVolumeUsd * EXCHANGE_RATE) / 1000000).toFixed(1)}M CRC
            </span>
          </div>

          <div className="bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/30 space-y-0.5">
            <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] block uppercase tracking-wider font-semibold">
              Nuestra Comisión Proyectada
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-mono text-emerald-600 dark:text-[#00FF88]">
                ${stats.totalNuestraComisionUsd.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-600/80 dark:text-[#00FF88]/80 font-mono">USD</span>
            </div>
            <span className="text-[9px] text-[var(--text-muted)] block font-mono">
              ≈ ₡{Math.round(stats.totalNuestraComisionUsd * EXCHANGE_RATE).toLocaleString()} CRC
            </span>
          </div>

          <div className="bg-[var(--bg-surface-raised)] p-3 rounded-xl border border-[var(--border-subtle)] space-y-0.5">
            <span className="text-[10px] text-[var(--text-muted)] block uppercase tracking-wider">Terceros Enlazados</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-bold font-serif-luxury text-[#D4AF37]">{stats.conTerceroCount}</span>
              <span className="text-[10px] text-[var(--text-muted)]">con inmueble</span>
            </div>
          </div>
        </div>

        {/* Filter Toolbar: Fine Buttons, No Scrollbars */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          {/* Status Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'TODAS', label: 'Todas Activas' },
              { id: 'ACTIVA', label: 'Búsqueda Activa' },
              { id: 'CON_TERCERO', label: 'Tercero Localizado' },
              { id: 'VISITA_AGENDADA', label: 'Visita Agendada' },
              { id: 'EN_OFERTA', label: 'En Oferta' },
              { id: 'CERRADA_EXITO', label: 'Cerrada con Éxito' },
              { id: 'DESCARTADAS_PERDIDAS', label: `Descartadas / Perdidas (${stats.descartadasCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterStatus(f.id)}
                className={`text-[11px] px-3 py-1.5 rounded-lg font-medium transition cursor-pointer border ${
                  filterStatus === f.id
                    ? f.id === 'DESCARTADAS_PERDIDAS'
                      ? 'bg-rose-500/15 text-rose-500 border-rose-500/40 font-bold shadow-sm'
                      : 'bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border-emerald-500/40 font-bold shadow-sm'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por colega, cliente, propiedad..."
              className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)] outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </div>

      {/* Demands List */}
      {filteredDemands.length === 0 ? (
        <div className="bg-[var(--bg-surface)] rounded-2xl border border-[var(--border-subtle)] p-10 text-center space-y-3">
          <Handshake className="w-10 h-10 text-[var(--text-muted)] mx-auto opacity-50" />
          <h3 className="text-sm font-bold text-[var(--text-primary)]">No hay operaciones en este filtro</h3>
          <p className="text-xs text-[var(--text-secondary)] max-w-sm mx-auto">
            {filterStatus === 'DESCARTADAS_PERDIDAS'
              ? 'No hay demandas descartadas o canceladas por el momento.'
              : 'Registre una nueva demanda cuando un colega corredor le solicite una propiedad o proponga un negocio compartido.'}
          </p>
          {filterStatus !== 'DESCARTADAS_PERDIDAS' && (
            <button
              type="button"
              onClick={openNewModal}
              className="px-3.5 py-2 rounded-xl bg-[#00FF88] text-black font-bold text-xs inline-flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear Demanda de Colega</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDemands.map((demand) => {
            const coverPhoto = getPropertyCoverImage(demand);
            const isDiscarded = demand.status === 'DESCARTADA_POR_CLIENTE';
            const isCancelled = demand.status === 'CANCELADA';

            // WhatsApp colega draft
            const waColleagueDraft = `Hola ${demand.corredorSolicitanteNombre}, le saluda ${activeAdvisor.name}, de ${currentBrandName}. Respecto a la búsqueda que coordinamos de ${demand.tipoPropiedad} en ${demand.zonaDeseada} (Ref: ${demand.propertyRef || demand.propiedadTerceroRef || 'Inmueble'}), ${
              demand.clienteInvolucradoNombre
                ? `tenemos al cliente potencial ${demand.clienteInvolucradoNombre} revisando la propuesta con reparto pactado de comisión.`
                : 'estamos afinando la propuesta comercial compartida.'
            } ¿Podemos coordinar para afinar la visita técnica? Saludos cordiales.`;
            const waColleagueUrl = buildWhatsAppUrl(demand.corredorSolicitanteTelefono, waColleagueDraft);

            // WhatsApp tercero draft
            const waThirdPartyDraft = demand.terceroTelefono
              ? `Estimado/a ${demand.terceroNombre || 'Propietario / Colega'}, le saluda ${activeAdvisor.name}, asesor inmobiliario de ${currentBrandName}. Tengo un colega corredor con cliente interesado evaluando su propiedad (${demand.propiedadTerceroRef || demand.propertyRef || 'Ref Compartida'}). Quisiéramos coordinar una visita técnica para formalizar la alianza. ¿Qué disponibilidad de horario tiene? Saludos cordiales.`
              : '';
            const waThirdPartyUrl = demand.terceroTelefono ? buildWhatsAppUrl(demand.terceroTelefono, waThirdPartyDraft) : '#';

            // WhatsApp cliente draft
            const waClientDraft = demand.clienteInvolucradoTelefono
              ? `Hola ${demand.clienteInvolucradoNombre || 'Estimado/a'}, le saluda ${activeAdvisor.name} de ${currentBrandName}. Le preparé los detalles de la propiedad que estamos coordinando con nuestro socio corredor en ${demand.zonaDeseada} (${demand.propertyRef || demand.propiedadTerceroRef || demand.tipoPropiedad}). ¿Pudo revisar la información? Con gusto podemos agendar una visita técnica presencial.`
              : '';
            const waClientUrl = demand.clienteInvolucradoTelefono ? buildWhatsAppUrl(demand.clienteInvolucradoTelefono, waClientDraft) : '#';

            return (
              <div
                key={demand.id}
                className={`bg-[var(--bg-surface)] rounded-2xl border transition-all overflow-hidden shadow-lg ${
                  isDiscarded || isCancelled
                    ? 'border-rose-500/30 opacity-85 bg-rose-500/[0.02]'
                    : 'border-[var(--border-subtle)] hover:border-emerald-500/40'
                }`}
              >
                {/* Visual Header with Property Cover Photo & Quick Controls */}
                <div className="p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-raised)]/60">
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    {/* Cover Photo */}
                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden shrink-0 border border-[var(--border-subtle)] shadow-md group">
                      <img
                        src={coverPhoto}
                        alt={demand.propertyTitle || demand.tipoPropiedad}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute top-1.5 left-1.5">
                        <span
                          className={`text-[9px] font-bold font-mono px-1.5 py-0.5 rounded shadow ${
                            demand.isInventarioPropio
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-black'
                          }`}
                        >
                          {demand.isInventarioPropio ? 'CRM' : 'TERCERO'}
                        </span>
                      </div>
                    </div>

                    {/* Title & Metadata */}
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30">
                          {demand.operacion} • {demand.tipoPropiedad}
                        </span>
                        <span className="text-[10px] font-mono font-bold text-[var(--text-muted)] bg-[var(--bg-surface)] px-2 py-0.5 rounded border border-[var(--border-subtle)]">
                          Ref: {demand.propertyRef || demand.propiedadTerceroRef || demand.id.slice(-6).toUpperCase()}
                        </span>
                        {demand.isInventarioPropio ? (
                          <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] font-semibold flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            Inventario Propio CRM
                          </span>
                        ) : (
                          <span className="text-[10px] text-amber-500 font-semibold flex items-center gap-1">
                            <Building2 className="w-3 h-3" />
                            Búsqueda Externa
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-sm sm:text-base text-[var(--text-primary)] truncate max-w-xl">
                        {demand.propertyTitle || `${demand.tipoPropiedad} en ${demand.zonaDeseada}`}
                      </h3>

                      <div className="flex items-center gap-3 text-xs text-[var(--text-secondary)] flex-wrap">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#D4AF37]" />
                          {demand.zonaDeseada}
                        </span>
                        <span className="font-mono font-bold text-emerald-600 dark:text-[#00FF88]">
                          ${demand.presupuestoMaximoUsd.toLocaleString()} USD
                        </span>
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          ≈ ₡{(demand.presupuestoMaximoCrc || Math.round(demand.presupuestoMaximoUsd * EXCHANGE_RATE)).toLocaleString()} CRC
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Status Dropdown & Actions */}
                  <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                    <select
                      value={demand.status}
                      onChange={async (e) => {
                        const newStatus = e.target.value as any;
                        await updateThirdPartyBrokerDemand(demand.id, { status: newStatus });
                        onNotify?.(`Estado de demanda actualizado: ${newStatus}`);
                      }}
                      className={`text-[11px] font-bold rounded-lg px-2.5 py-1.5 outline-none cursor-pointer border ${
                        isDiscarded
                          ? 'bg-rose-500/15 text-rose-500 border-rose-500/40'
                          : isCancelled
                          ? 'bg-gray-500/15 text-gray-400 border-gray-500/40'
                          : demand.status === 'CERRADA_EXITO'
                          ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/40'
                          : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-subtle)] focus:border-emerald-500'
                      }`}
                    >
                      <option value="ACTIVA">🟢 BÚSQUEDA ACTIVA</option>
                      <option value="EN_GESTION_TERCERO">🟡 EN GESTIÓN TERCERO</option>
                      <option value="VISITA_AGENDADA">🟣 VISITA AGENDADA</option>
                      <option value="EN_OFERTA">🔵 EN OFERTA</option>
                      <option value="CERRADA_EXITO">🏆 CERRADA CON ÉXITO</option>
                      <option value="DESCARTADA_POR_CLIENTE">🚫 DESCARTADA POR CLIENTE</option>
                      <option value="CANCELADA">⚪ CANCELADA / PERDIDA</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => openEditModal(demand)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition cursor-pointer"
                      title="Editar requerimiento"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(demand.id, demand.corredorSolicitanteNombre)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-rose-500 hover:bg-rose-500/10 transition cursor-pointer"
                      title="Eliminar requerimiento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 4-Column Triangular Deal Grid */}
                <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
                  {/* Column 1: Socio Corredor Solicitante */}
                  <div className="p-3 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] space-y-2 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-500 dark:text-blue-400 flex items-center gap-1.5">
                          <UserCheck className="w-3.5 h-3.5" />
                          Socio Corredor
                        </span>
                        <span className="text-[9px] text-[var(--text-muted)] font-mono">Solicitante</span>
                      </div>

                      <div>
                        <h4 className="font-bold text-sm text-[var(--text-primary)]">{demand.corredorSolicitanteNombre}</h4>
                        <p className="text-[11px] text-[var(--text-muted)]">{demand.corredorSolicitanteEmpresa || 'Inmobiliaria Independiente'}</p>
                      </div>

                      <div className="text-[11px] space-y-0.5 font-mono text-[var(--text-secondary)]">
                        <div>Tel: {formatPhoneDisplay(demand.corredorSolicitanteTelefono)}</div>
                        {demand.corredorSolicitanteEmail && (
                          <div className="truncate text-[var(--text-muted)] text-[10px]">{demand.corredorSolicitanteEmail}</div>
                        )}
                      </div>
                    </div>

                    <div className="pt-2">
                      <a
                        href={waColleagueUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-1.5 px-2.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-500 dark:text-blue-300 border border-blue-500/30 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5 fill-current" />
                        <span>WhatsApp Colega</span>
                      </a>
                    </div>
                  </div>

                  {/* Column 2: Inmueble con Tercero / Dueño */}
                  <div className="p-3 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] space-y-2 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5" />
                          Tercero con Inmueble
                        </span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-[#D4AF37]/15 text-[#D4AF37] font-mono">
                          {demand.estadoTercero}
                        </span>
                      </div>

                      {demand.terceroNombre ? (
                        <>
                          <div>
                            <h4 className="font-bold text-sm text-[var(--text-primary)]">{demand.terceroNombre}</h4>
                            <p className="text-[11px] text-[var(--text-muted)]">{demand.terceroEmpresa || 'Propietario / Broker Tercero'}</p>
                          </div>

                          <div className="text-[11px] text-[var(--text-primary)] bg-[var(--bg-surface)] p-1.5 rounded border border-[var(--border-subtle)]">
                            <span className="text-[9px] text-[#D4AF37] block">Inmueble:</span>
                            <span className="font-semibold truncate block">
                              {demand.propiedadTerceroRef || demand.propertyRef || 'Ref disponible'}
                            </span>
                            {demand.precioTerceroUsd && (
                              <div className="mt-0.5 flex flex-wrap items-baseline gap-1 font-mono">
                                <span className="text-emerald-600 dark:text-[#00FF88] font-bold">
                                  ${demand.precioTerceroUsd.toLocaleString()} USD
                                </span>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="py-2 text-center text-[var(--text-muted)] text-[11px]">
                          Sin tercero asignado
                        </div>
                      )}
                    </div>

                    <div className="pt-2">
                      {demand.terceroTelefono ? (
                        <a
                          href={waThirdPartyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-1.5 px-2.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5 fill-current" />
                          <span>WhatsApp Tercero</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditModal(demand)}
                          className="w-full py-1.5 rounded-lg bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:text-[var(--text-primary)] text-[10px] font-medium"
                        >
                          + Vincular Tercero
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Column 3: CLIENTE POTENCIAL INVOLUCRADO (Evaluando Propiedad) */}
                  <div className="p-3 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] space-y-2 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-purple-400 flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          Cliente Evaluando
                        </span>
                        {demand.clienteInvolucradoStage && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-purple-500/15 text-purple-300 font-mono">
                            {demand.clienteInvolucradoStage}
                          </span>
                        )}
                      </div>

                      {demand.clienteInvolucradoNombre ? (
                        <>
                          <div>
                            <h4 className="font-bold text-sm text-[var(--text-primary)]">{demand.clienteInvolucradoNombre}</h4>
                            <p className="text-[11px] font-mono text-[var(--text-muted)]">
                              {formatPhoneDisplay(demand.clienteInvolucradoTelefono || '')}
                            </p>
                          </div>

                          <div className="text-[11px] text-[var(--text-secondary)] bg-[var(--bg-surface)] p-1.5 rounded border border-[var(--border-subtle)] space-y-0.5">
                            <span className="text-[9px] uppercase font-bold text-purple-400 block">Condición:</span>
                            <p className="truncate text-[10px]">
                              {demand.clienteInvolucradoNotas || 'Evaluando ficha técnica enviada'}
                            </p>
                          </div>
                        </>
                      ) : (
                        <div className="py-2 text-center text-[var(--text-muted)] text-[11px] space-y-1">
                          <span>Aún sin cliente asignado</span>
                          <p className="text-[10px] text-[var(--text-secondary)]">
                            Asocie al comprador interesado del directorio
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="pt-2">
                      {demand.clienteInvolucradoTelefono ? (
                        <a
                          href={waClientUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-1.5 px-2.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition"
                        >
                          <MessageCircle className="w-3.5 h-3.5 fill-current" />
                          <span>WhatsApp Cliente</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            openEditModal(demand);
                          }}
                          className="w-full py-1.5 rounded-lg bg-[var(--bg-surface)] text-purple-400 border border-purple-500/30 hover:bg-purple-500/10 text-[10px] font-medium"
                        >
                          + Asignar Cliente CRM
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Column 4: Reparto de Comisión Pactado (50/50) */}
                  <div className="p-3 bg-emerald-500/5 rounded-xl border border-emerald-500/30 space-y-2 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-[#00FF88] flex items-center gap-1.5">
                        <Percent className="w-3.5 h-3.5" />
                        Reparto de Comisión
                      </span>

                      {/* Presupuesto */}
                      <div className="flex justify-between items-baseline text-[11px] border-b border-[var(--border-subtle)] pb-1">
                        <span className="text-[var(--text-muted)]">Presupuesto:</span>
                        <span className="font-mono font-bold text-[var(--text-primary)]">
                          ${demand.presupuestoMaximoUsd.toLocaleString()} USD
                        </span>
                      </div>

                      {/* NUESTRA COMISIÓN (DESTACADA) */}
                      <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30 space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-[#00FF88]">
                            NUESTRA COMISIÓN ({demand.nuestraComisionPct}%):
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between">
                          <span className="text-sm font-mono font-bold text-[var(--text-primary)]">
                            ${(demand.nuestraGananciaUsd || 0).toLocaleString()} USD
                          </span>
                          <span className="text-[10px] font-mono text-emerald-600 dark:text-[#00FF88]">
                            ≈ ₡{(demand.nuestraGananciaCrc || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Desglose */}
                      <div className="space-y-0.5 text-[10px] text-[var(--text-secondary)]">
                        <div className="flex justify-between">
                          <span>Socio Colega:</span>
                          <span className="font-mono text-[var(--text-primary)] font-semibold">{demand.comisionCorredorSolicitantePct}%</span>
                        </div>
                        {demand.comisionTerceroPct > 0 && (
                          <div className="flex justify-between">
                            <span>Tercero Inmueble:</span>
                            <span className="font-mono text-[var(--text-primary)] font-semibold">{demand.comisionTerceroPct}%</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="pt-1 border-t border-[var(--border-subtle)] text-[9px] text-[var(--text-muted)] flex justify-between font-mono">
                      <span>Total Operación:</span>
                      <span>${(demand.montoComisionTotalUsd || 0).toLocaleString()} USD ({demand.comisionTotalPct}%)</span>
                    </div>
                  </div>
                </div>

                {/* Footer Banner: Estado Automático & Regla */}
                <div className="px-4 py-2.5 bg-[var(--bg-surface-raised)] border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
                  {isDiscarded ? (
                    <div className="flex items-center gap-2 text-rose-500 font-medium">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>Inmueble Descartado por el Cliente:</strong>{' '}
                        {demand.motivoDescarte || 'El cliente indicó que no cumple sus requerimientos.'} (Excluido de la estimación activa).
                      </span>
                    </div>
                  ) : isCancelled ? (
                    <div className="flex items-center gap-2 text-gray-400 font-medium">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>
                        <strong>Operación Cancelada:</strong>{' '}
                        {demand.motivoCancelacion || 'El cliente involucrado pasó a etapa PERDIDA en el embudo.'} (Excluido de la estimación activa).
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                      <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>
                        <strong>Regla Activa:</strong> Si el cliente rechaza la propiedad o pasa a <em>PERDIDA</em>, el sistema lo descuenta automáticamente del volumen y de la comisión proyectada.
                      </span>
                    </div>
                  )}

                  {(isDiscarded || isCancelled) && (
                    <button
                      type="button"
                      onClick={async () => {
                        await updateThirdPartyBrokerDemand(demand.id, {
                          status: 'ACTIVA',
                          motivoDescarte: undefined,
                          motivoCancelacion: undefined,
                        });
                        onNotify?.('Operación reactivada en el pipeline activo');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-600 dark:text-[#00FF88] text-[10px] font-bold border border-emerald-500/30 cursor-pointer self-start sm:self-auto"
                    >
                      ↺ Reactivar Operación
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Crear / Editar Requerimiento de Colega con Tercero */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[var(--bg-surface)] rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-y-auto border border-[var(--border-subtle)] shadow-2xl p-5 space-y-4 text-[var(--text-primary)]">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-[#00FF88] flex items-center justify-center">
                  <Handshake className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-[var(--text-primary)]">
                    {editingDemand ? 'Editar Demanda de Colega' : 'Nueva Demanda de Colega & Cruce Triangular'}
                  </h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Conexión entre Socio Corredor, Inmueble y Cliente Potencial con reparto de comisión pactado
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDemand} className="space-y-4 text-xs">
              {/* Sección 1: Corredor Colega Solicitante */}
              <div className="p-3.5 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-blue-500 dark:text-blue-400 tracking-wider flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5" />
                    1. Socio Corredor Solicitante
                  </span>
                  <button
                    type="button"
                    onClick={() => openPickerFor('BROKER')}
                    className="px-2.5 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 text-[10px] font-bold border border-blue-500/30 flex items-center gap-1 transition cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>⚡ Cargar del Directorio</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Nombre del Corredor *</label>
                    <input
                      type="text"
                      required
                      value={formCorredorNombre}
                      onChange={(e) => setFormCorredorNombre(e.target.value)}
                      placeholder="Ej: Lic. Rodrigo Jiménez"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] outline-none focus:border-blue-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Inmobiliaria / Franquicia</label>
                    <input
                      type="text"
                      value={formCorredorEmpresa}
                      onChange={(e) => setFormCorredorEmpresa(e.target.value)}
                      placeholder="Ej: Century 21, RE/MAX, Independiente"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] outline-none focus:border-blue-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Teléfono / WhatsApp *</label>
                    <input
                      type="tel"
                      required
                      value={formCorredorTelefono}
                      onChange={(e) => setFormCorredorTelefono(e.target.value)}
                      placeholder="+506 8888-8888"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] font-mono outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Correo Electrónico</label>
                    <input
                      type="email"
                      value={formCorredorEmail}
                      onChange={(e) => setFormCorredorEmail(e.target.value)}
                      placeholder="colega@inmobiliaria.cr"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] outline-none focus:border-blue-400"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 2: Propiedad Vinculada (Catálogo CRM vs Externa) */}
              <div className="p-3.5 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-amber-500 dark:text-amber-400 tracking-wider flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5" />
                    2. Inmueble Involucrado & Foto de Portada
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setFormPropertyMode('CATALOGO_CRM');
                        setFormIsInventarioPropio(true);
                      }}
                      className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition ${
                        formPropertyMode === 'CATALOGO_CRM'
                          ? 'bg-emerald-500 text-black border-emerald-500'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      Catálogo Propio CRM
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormPropertyMode('EXTERNA');
                        setFormIsInventarioPropio(false);
                      }}
                      className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition ${
                        formPropertyMode === 'EXTERNA'
                          ? 'bg-amber-500 text-black border-amber-500'
                          : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                      }`}
                    >
                      Búsqueda Externa / Tercero
                    </button>
                  </div>
                </div>

                {formPropertyMode === 'CATALOGO_CRM' && (
                  <div className="p-2.5 bg-[var(--bg-surface)] rounded-lg border border-emerald-500/30 space-y-2">
                    <label className="block text-[10px] font-bold text-emerald-600 dark:text-[#00FF88]">
                      Seleccione la Propiedad de su Catálogo CRM:
                    </label>
                    <select
                      value={formPropertyId}
                      onChange={(e) => {
                        const selected = properties.find((p) => p.id === e.target.value);
                        if (selected) handleSelectCrmProperty(selected);
                      }}
                      className="w-full bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] font-medium outline-none focus:border-emerald-500"
                    >
                      <option value="">-- Elija un inmueble del inventario propio --</option>
                      {properties.map((p) => (
                        <option key={p.id} value={p.id}>
                          [{p.ref || 'SIN-REF'}] {p.title} - ${p.priceUsd?.toLocaleString() || 0} USD ({p.operation})
                        </option>
                      ))}
                    </select>

                    {formPropertyImageUrl && (
                      <div className="flex items-center gap-3 pt-1">
                        <img
                          src={formPropertyImageUrl}
                          alt="Cover"
                          className="w-14 h-14 rounded-lg object-cover border border-[var(--border-subtle)]"
                        />
                        <div className="text-[11px]">
                          <span className="font-bold text-[var(--text-primary)] block">{formPropertyTitle}</span>
                          <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] font-mono">Ref: {formPropertyRef}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Tipo de Inmueble</label>
                    <select
                      value={formTipoPropiedad}
                      onChange={(e) => setFormTipoPropiedad(e.target.value as any)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] outline-none focus:border-amber-400"
                    >
                      <option value="Casa">Casa</option>
                      <option value="Apartamento">Apartamento</option>
                      <option value="Lote">Lote / Terreno</option>
                      <option value="Finca">Finca</option>
                      <option value="Edificio comercial">Edificio Comercial</option>
                      <option value="Bodega">Bodega Industrial</option>
                      <option value="Villa">Villa / Quinta</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Operación</label>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setFormOperacion('VENTA');
                          setFormComisionTotalPct('5');
                        }}
                        className={`flex-1 py-2 rounded-lg font-bold text-xs border ${
                          formOperacion === 'VENTA'
                            ? 'bg-[#D4AF37] text-black border-[#D4AF37]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        Venta
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormOperacion('ALQUILER');
                          setFormComisionTotalPct('100');
                        }}
                        className={`flex-1 py-2 rounded-lg font-bold text-xs border ${
                          formOperacion === 'ALQUILER'
                            ? 'bg-emerald-500 text-black border-emerald-500'
                            : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                        }`}
                      >
                        Alquiler
                      </button>
                    </div>
                  </div>

                  {/* Presupuesto en Dólares ($ USD) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] text-[var(--text-muted)] font-medium">Presupuesto ($ USD)</label>
                      <span className="text-[9px] text-emerald-600 dark:text-[#00FF88] font-mono font-bold">Dólares</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--text-muted)]">$</span>
                      <input
                        type="number"
                        step="1000"
                        value={formPresupuestoUsd}
                        onChange={(e) => {
                          setActiveCurrencyPresupuesto('USD');
                          handlePresupuestoUsdChange(e.target.value);
                        }}
                        placeholder="350000"
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-6 pr-2 py-2 text-[var(--text-primary)] font-mono font-bold focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {/* Presupuesto en Colones (₡ CRC) */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] text-[var(--text-muted)] font-medium">Presupuesto (₡ CRC)</label>
                      <span className="text-[9px] text-[#D4AF37] font-mono font-bold">Colones</span>
                    </div>
                    <div className="relative">
                      <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--text-muted)]">₡</span>
                      <input
                        type="number"
                        step="100000"
                        value={formPresupuestoCrc}
                        onChange={(e) => {
                          setActiveCurrencyPresupuesto('CRC');
                          handlePresupuestoCrcChange(e.target.value);
                        }}
                        placeholder="181475000"
                        className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg pl-6 pr-2 py-2 text-[var(--text-primary)] font-mono font-bold focus:border-amber-400"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Zona o Ubicación de Interés *</label>
                    <input
                      type="text"
                      required
                      value={formZonaDeseada}
                      onChange={(e) => setFormZonaDeseada(e.target.value)}
                      placeholder="Ej: Santa Ana, Pozos, Escazú, Rohrmoser"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">URL Foto Portada (Opcional)</label>
                    <input
                      type="url"
                      value={formPropertyImageUrl}
                      onChange={(e) => setFormPropertyImageUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/... (Dejar en blanco para foto arquitectónica automática)"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 3: CLIENTE POTENCIAL EVALUANDO (Cruce Triangular) */}
              <div className="p-3.5 bg-purple-500/10 rounded-xl border border-purple-500/30 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-purple-400 tracking-wider flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" />
                    3. Cliente Potencial Involucrado (Evaluando la Propiedad)
                  </span>
                  <button
                    type="button"
                    onClick={() => openPickerFor('CLIENTE')}
                    className="px-2.5 py-1 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 text-[10px] font-bold border border-purple-500/30 flex items-center gap-1 transition cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>⚡ Cargar Cliente del CRM</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Nombre del Cliente</label>
                    <input
                      type="text"
                      value={formClienteNombre}
                      onChange={(e) => setFormClienteNombre(e.target.value)}
                      placeholder="Ej: Huberth Laguna / Rosaura Mora"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] focus:border-purple-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Teléfono / WhatsApp</label>
                    <input
                      type="tel"
                      value={formClienteTelefono}
                      onChange={(e) => setFormClienteTelefono(e.target.value)}
                      placeholder="+506 8888-9999"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] font-mono focus:border-purple-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Etapa en Embudo de Ventas</label>
                    <select
                      value={formClienteStage}
                      onChange={(e) => setFormClienteStage(e.target.value)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] focus:border-purple-400"
                    >
                      <option value="LEAD">Prospecto / Lead</option>
                      <option value="CONTACTADO">Contactado</option>
                      <option value="VISITA_COORDINADA">Visita Coordinada</option>
                      <option value="NEGOCIACION">En Negociación</option>
                      <option value="CIERRE">Cierre / Trámite</option>
                      <option value="PERDIDA">Perdida / Descartada</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] text-[var(--text-muted)] mb-1">Notas del Interés del Cliente</label>
                  <input
                    type="text"
                    value={formClienteNotas}
                    onChange={(e) => setFormClienteNotas(e.target.value)}
                    placeholder="Ej: Precalificado con banco, solicitó visita para el fin de semana..."
                    className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* Sección 4: Tercero que Dispone del Inmueble (si aplica) */}
              <div className="p-3.5 bg-[var(--bg-surface-raised)] rounded-xl border border-[var(--border-subtle)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-[#D4AF37] tracking-wider flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />
                    4. Tercero que Dispone del Inmueble (Propietario / Broker Aliado)
                  </span>
                  <button
                    type="button"
                    onClick={() => openPickerFor('TERCERO')}
                    className="px-2.5 py-1 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] text-[10px] font-bold border border-[#D4AF37]/30 flex items-center gap-1 transition cursor-pointer"
                  >
                    <Users className="w-3 h-3" />
                    <span>⚡ Cargar del Directorio</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Nombre del Tercero</label>
                    <input
                      type="text"
                      value={formTerceroNombre}
                      onChange={(e) => setFormTerceroNombre(e.target.value)}
                      placeholder="Ej: Ing. Fernando Arguedas"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Empresa / Origen</label>
                    <input
                      type="text"
                      value={formTerceroEmpresa}
                      onChange={(e) => setFormTerceroEmpresa(e.target.value)}
                      placeholder="Ej: Dueño directo, Franquicia aliada"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Teléfono / WhatsApp Tercero</label>
                    <input
                      type="tel"
                      value={formTerceroTelefono}
                      onChange={(e) => setFormTerceroTelefono(e.target.value)}
                      placeholder="+506 8888-0000"
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] font-mono focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 5: Porcentajes de Comisión & Nuestra Ganancia */}
              <div className="p-3.5 bg-emerald-500/10 rounded-xl border border-emerald-500/40 space-y-3">
                <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-[#00FF88] tracking-wider flex items-center gap-1.5">
                  <Percent className="w-3.5 h-3.5" />
                  5. Esquema de Comisión & Porcentaje que Llevamos en la Operación
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">Comisión Total (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formComisionTotalPct}
                      onChange={(e) => setFormComisionTotalPct(e.target.value)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] font-mono font-bold"
                    />
                  </div>

                  {/* NUESTRA COMISIÓN % (ASIGNABLE) */}
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-emerald-600 dark:text-[#00FF88] mb-1">
                      NUESTRO PORCENTAJE DE COMISIÓN (%) *
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        step="0.5"
                        value={formNuestraComisionPct}
                        onChange={(e) => setFormNuestraComisionPct(e.target.value)}
                        className="w-24 bg-[var(--bg-surface)] border border-emerald-500 rounded-lg p-2 text-[var(--text-primary)] font-mono font-bold text-center text-sm"
                      />
                      <span className="text-xs font-bold text-emerald-600 dark:text-[#00FF88]">%</span>

                      {/* Botones Rápidos */}
                      <div className="flex items-center gap-1 ml-auto">
                        {[
                          { label: '50%', val: '50' },
                          { label: '40%', val: '40' },
                          { label: '33.3%', val: '33.33' },
                          { label: '25%', val: '25' },
                        ].map((btn) => (
                          <button
                            key={btn.val}
                            type="button"
                            onClick={() => {
                              setFormNuestraComisionPct(btn.val);
                              if (btn.val === '50') {
                                setFormComisionColegaPct('50');
                                setFormComisionTerceroPct('0');
                              } else if (btn.val === '33.33') {
                                setFormComisionColegaPct('33.33');
                                setFormComisionTerceroPct('33.34');
                              }
                            }}
                            className={`px-2 py-1 rounded text-[10px] font-mono border transition ${
                              formNuestraComisionPct === btn.val
                                ? 'bg-emerald-500 text-black font-bold border-emerald-500'
                                : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] text-[var(--text-muted)] mb-1">% Corredor Colega</label>
                    <input
                      type="number"
                      step="0.5"
                      value={formComisionColegaPct}
                      onChange={(e) => setFormComisionColegaPct(e.target.value)}
                      className="w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-lg p-2 text-[var(--text-primary)] font-mono"
                    />
                  </div>
                </div>

                {/* Live Financial Calculation Box */}
                <div className="p-3 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] block uppercase font-bold">
                      Nuestra Ganancia Neta Estimada:
                    </span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-mono font-bold text-[var(--text-primary)]">
                        ${montoNuestraGananciaUsd.toLocaleString()} USD
                      </span>
                      <span className="text-xs font-mono text-emerald-600 dark:text-[#00FF88]">
                        ≈ ₡{montoNuestraGananciaCrc.toLocaleString()} CRC
                      </span>
                    </div>
                  </div>

                  <div className="text-right text-[11px] text-[var(--text-muted)] space-y-0.5">
                    <div>
                      Comisión Total: <strong className="text-[var(--text-primary)]">${montoTotalComisionUsd.toLocaleString()} USD</strong>
                      <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] ml-1">
                        (≈ ₡{montoTotalComisionCrc.toLocaleString()})
                      </span>
                    </div>
                    <div className={isFormBalanced ? 'text-emerald-600 dark:text-[#00FF88] font-semibold' : 'text-amber-500 font-semibold'}>
                      {isFormBalanced ? '✓ Reparto 100% balanceado' : `⚠️ Suma: ${(numNuestraComisionPct + numColegaComisionPct + numTerceroComisionPct).toFixed(1)}%`}
                    </div>
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[var(--bg-surface-raised)] hover:opacity-80 text-[var(--text-secondary)] border border-[var(--border-subtle)] text-xs font-medium cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#00FF88] hover:bg-[#00FF88]/90 text-black text-xs font-bold shadow-lg transition cursor-pointer flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{editingDemand ? 'Guardar Cambios' : 'Registrar Requerimiento'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Selector de Directorio de Contactos (Reutilizable para Colega, Tercero o Cliente) */}
      <DirectoryContactPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        filterRole={pickerTarget === 'BROKER' ? 'CORREDOR' : pickerTarget === 'TERCERO' ? 'PROPIETARIO' : 'COMPRADOR'}
        title={
          pickerTarget === 'BROKER'
            ? 'Seleccionar Socio Corredor Solicitante'
            : pickerTarget === 'TERCERO'
            ? 'Seleccionar Tercero que Dispone del Inmueble'
            : 'Seleccionar Cliente Potencial Evaluando'
        }
        onSelectContact={handleContactSelected}
      />
    </div>
  );
};
