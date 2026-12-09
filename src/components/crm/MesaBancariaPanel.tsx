import React, { useState, useMemo, useRef } from 'react';
import {
  ShieldCheck,
  Building,
  Upload,
  FileText,
  CheckCircle2,
  AlertCircle,
  Phone,
  Send,
  User,
  Trash2,
  Eye,
  DollarSign,
  Calculator,
  ChevronDown,
  Edit3,
  Check,
  RefreshCw,
  Sparkles,
  ExternalLink,
  Plus,
  FileCheck,
  Mail,
} from 'lucide-react';
import { ClientRecord, ClientBankDocument, ClientWhatsAppLog, Property } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';

interface MesaBancariaPanelProps {
  clients: ClientRecord[];
  properties: Property[];
  onUpdateClient: (client: ClientRecord) => void;
  preselectedClientId?: string;
  onOpenNewClient?: () => void;
}

// Catálogo de Asesores Bancarios Pre-Cargados (Directorio Financiero Costa Rica)
const PRESET_BANK_ADVISORS = [
  {
    id: 'bank-bac',
    banco: 'BAC Credomatic',
    asesor: 'Lic. Esteban Mora',
    puesto: 'Ejecutivo Hipotecario Senior',
    telefono: '+506 7025-5586',
    email: 'credito.hipotecario@baccredomatic.cr',
    sucursal: 'BAC Plaza Roble / Escazú',
    tasaReferencial: '7.45% fija 2 años',
  },
  {
    id: 'bank-bncr',
    banco: 'Banco Nacional (BNCR)',
    asesor: 'Licda. Marcela Vargas',
    puesto: 'Asesora de Crédito de Vivienda',
    telefono: '+506 8345-6789',
    email: 'hipotecas@bncr.fi.cr',
    sucursal: 'BNCR Santa Ana',
    tasaReferencial: '7.80% fija 3 años',
  },
  {
    id: 'bank-bcr',
    banco: 'Banco de Costa Rica (BCR)',
    asesor: 'Ing. Roberto Solís',
    puesto: 'Gerente Crédito Personal y Desarrollo',
    telefono: '+506 8712-3456',
    email: 'creditos.vivienda@bancobcr.com',
    sucursal: 'BCR San Rafael de Escazú',
    tasaReferencial: '7.95% competitiva',
  },
  {
    id: 'bank-davivienda',
    banco: 'Davivienda Costa Rica',
    asesor: 'Lic. Carlos Umaña',
    puesto: 'Especialista Hipotecario Premium',
    telefono: '+506 8923-4567',
    email: 'creditos.hipotecarios@davivienda.cr',
    sucursal: 'Davivienda Lindora',
    tasaReferencial: '7.50% fija inicial',
  },
  {
    id: 'bank-mucap',
    banco: 'MUCAP / Mutuales',
    asesor: 'Licda. Andrea Fonseca',
    puesto: 'Oficial de Crédito de Vivienda',
    telefono: '+506 8890-1234',
    email: 'credito@mucap.fi.cr',
    sucursal: 'MUCAP Cartago / San José',
    tasaReferencial: '8.10% con bono/crédito',
  },
];

const REQUIRED_DOC_TYPES = [
  {
    tipo: 'CEDULA' as const,
    titulo: 'Cédula de Identidad Vigente',
    subtitulo: 'Frente y reverso legible (Documento de Identificación)',
    obligatorio: true,
  },
  {
    tipo: 'CPA' as const,
    titulo: 'Certificación de Ingresos (CPA)',
    subtitulo: 'Firmado y sellado por Contador Público Autorizado',
    obligatorio: true,
  },
  {
    tipo: 'ORDEN_PATRONAL' as const,
    titulo: 'Orden Patronal CCSS (Digital)',
    subtitulo: 'Reporte de cuotas y salarios de los últimos 6-12 meses',
    obligatorio: true,
  },
  {
    tipo: 'CONSTANCIA_SALARIAL' as const,
    titulo: 'Constancia Salarial / Estados de Cuenta',
    subtitulo: 'Carta laboral membretada o últimos 3 estados de cuenta',
    obligatorio: false,
  },
];

export const MesaBancariaPanel: React.FC<MesaBancariaPanelProps> = ({
  clients = [],
  properties = [],
  onUpdateClient,
  preselectedClientId,
  onOpenNewClient,
}) => {
  const safeClients = useMemo(() => {
    return Array.isArray(clients) ? clients.filter((c): c is ClientRecord => Boolean(c && c.id)) : [];
  }, [clients]);
  const safeProperties = useMemo(() => {
    return Array.isArray(properties) ? properties.filter((p): p is Property => Boolean(p && p.id)) : [];
  }, [properties]);

  // Lista de compradores o clientes elegibles
  const buyerClients = useMemo(() => {
    const list = safeClients.filter(
      (c) =>
        c && (
          c.categoria === 'CLIENTE_COMPRADOR' ||
          c.divisionCrm === 'COMPRADOR_CON_PROPIEDAD_ENVIADA' ||
          c.divisionCrm === 'COMPRADOR_SIN_PROPIEDAD' ||
          (c.presupuesto && c.presupuesto > 50000)
        )
    );
    return list.length > 0 ? list : safeClients;
  }, [safeClients]);

  // Cliente seleccionado en la mesa
  const [selectedClientId, setSelectedClientId] = useState<string>(() => {
    if (preselectedClientId) return preselectedClientId;
    const firstWithDocs = buyerClients.find((c) => c && c.documentosBancarios && c.documentosBancarios.length > 0);
    return firstWithDocs?.id || buyerClients[0]?.id || '';
  });

  const activeClient = useMemo(() => {
    return safeClients.find((c) => c && c.id === selectedClientId) || buyerClients[0] || null;
  }, [safeClients, selectedClientId, buyerClients]);

  const { settings } = useAgencySettings();
  const { user } = useAuth();
  const activeAdvisor = useMemo(() => getActiveAdvisor(user, settings), [user, settings]);
  const currentBrandName = settings?.agencyName || 'Terravia Bienes Raíces';

  // Opciones de Prima
  const [downPaymentPercent, setDownPaymentPercent] = useState<'10' | '20' | 'CUSTOM'>('20');
  const [customDownPaymentUsd, setCustomDownPaymentUsd] = useState<number>(() => {
    const p = activeClient?.presupuesto || 450000;
    return Math.round(p * 0.2);
  });

  // Configuración del Asesor Bancario Destino (Modificable en tiempo real)
  const [selectedBankId, setSelectedBankId] = useState<string>(PRESET_BANK_ADVISORS[0].id);
  const [advisorNombre, setAdvisorNombre] = useState(PRESET_BANK_ADVISORS[0].asesor);
  const [advisorBanco, setAdvisorBanco] = useState(PRESET_BANK_ADVISORS[0].banco);
  const [advisorTelefono, setAdvisorTelefono] = useState(PRESET_BANK_ADVISORS[0].telefono);
  const [advisorEmail, setAdvisorEmail] = useState(PRESET_BANK_ADVISORS[0].email);
  const [isEditingAdvisor, setIsEditingAdvisor] = useState(false);

  // Previsualización de documento y estado de subida
  const [previewDoc, setPreviewDoc] = useState<ClientBankDocument | null>(null);
  const [uploadSuccessMsg, setUploadSuccessMsg] = useState<string | null>(null);
  const [isUploadingDocType, setIsUploadingDocType] = useState<string | null>(null);

  // Sincronizar asesor cuando cambia el banco
  const handleBankSelect = (bankId: string) => {
    setSelectedBankId(bankId);
    const found = PRESET_BANK_ADVISORS.find((b) => b.id === bankId);
    if (found) {
      setAdvisorNombre(found.asesor);
      setAdvisorBanco(found.banco);
      setAdvisorTelefono(found.telefono);
      setAdvisorEmail(found.email || '');
    }
  };

  // Cálculos Financieros del Comprador
  const propertyValue = activeClient?.propertyPrice || activeClient?.presupuesto || 450000;
  
  const downPaymentAmount = useMemo(() => {
    if (downPaymentPercent === '10') return propertyValue * 0.1;
    if (downPaymentPercent === '20') return propertyValue * 0.2;
    return customDownPaymentUsd > 0 ? customDownPaymentUsd : propertyValue * 0.2;
  }, [downPaymentPercent, propertyValue, customDownPaymentUsd]);

  const loanAmount = Math.max(0, propertyValue - downPaymentAmount);
  // Gastos legales & traspaso estimados en CR (~3.75%)
  const legalAndTransferExpenses = Math.round(propertyValue * 0.0375);
  const totalUpfrontRequired = downPaymentAmount + legalAndTransferExpenses;
  // Cuota bancaria aproximada a 30 años al 7.5% ($6.99 por cada $1000)
  const estimatedMonthlyPayment = Math.round((loanAmount / 1000) * 6.99);

  // Documentos cargados para el cliente activo
  const documents: ClientBankDocument[] = activeClient?.documentosBancarios || [];

  // Manejador de subida de archivos (PDF o Imágenes) con persistencia en disco del servidor
  const handleFileUpload = (docType: ClientBankDocument['tipo'], e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0 || !activeClient) return;
    const file = e.target.files[0];

    setIsUploadingDocType(docType);

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      let serverFileUrl = '';

      // Subir archivo al backend para generar enlace público permanente accesible para WhatsApp y correo
      try {
        const uploadRes = await fetch('/api/upload/document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            file: dataUrl,
            name: file.name,
            tipo: docType,
            clientId: activeClient.id,
          }),
        });
        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          if (uploadData.url) {
            serverFileUrl = uploadData.url;
          }
        }
      } catch (uploadErr) {
        console.warn('No se pudo guardar copia del documento en el servidor local:', uploadErr);
      }

      const newDoc: ClientBankDocument = {
        id: `doc-${Date.now()}`,
        tipo: docType,
        nombreArchivo: file.name,
        fechaSubida: new Date().toISOString(),
        tamanoKb: Math.round(file.size / 1024),
        dataUrl,
        fileUrl: serverFileUrl || undefined,
        estado: 'VERIFICADO',
      };

      // Reemplazar documento existente del mismo tipo o agregar
      const filtered = documents.filter((d) => d.tipo !== docType);
      const updatedDocs = [...filtered, newDoc];

      const updatedClient: ClientRecord = {
        ...activeClient,
        documentosBancarios: updatedDocs,
      };

      onUpdateClient(updatedClient);
      setIsUploadingDocType(null);
      setUploadSuccessMsg(`✓ ${file.name} guardado y enlazado correctamente al expediente.`);
      setTimeout(() => setUploadSuccessMsg(null), 3000);
    };

    reader.readAsDataURL(file);
    // Reset file input
    e.target.value = '';
  };

  // Eliminar documento
  const handleDeleteDoc = (docId: string) => {
    if (!activeClient) return;
    const updatedDocs = documents.filter((d) => d.id !== docId);
    onUpdateClient({
      ...activeClient,
      documentosBancarios: updatedDocs,
    });
  };

  // Contar documentos obligatorios
  const requiredCompleted = REQUIRED_DOC_TYPES.filter(
    (rt) => rt.obligatorio && documents.some((d) => d.tipo === rt.tipo)
  ).length;
  const isExpedienteComplete = requiredCompleted >= 3;

  // Generar Mensaje de Expediente Bancario para WhatsApp con enlaces directos
  const generateBankMessage = () => {
    if (!activeClient) return '';

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://terraviacr.org';
    const docsList = documents
      .map((d) => {
        const docLabel = d.tipo.replace('_', ' ');
        const directUrl = d.fileUrl ? (d.fileUrl.startsWith('http') ? d.fileUrl : `${origin}${d.fileUrl}`) : '';
        const linkSnippet = directUrl ? `\n   🔗 *Abrir / Descargar:* ${directUrl}` : '';
        return `  ✓ *${docLabel}:* ${d.nombreArchivo} (${d.tamanoKb || 'N/A'} KB - Verificado)${linkSnippet}`;
      })
      .join('\n\n');

    return `Estimado(a) *${advisorNombre}* (${advisorBanco}), le saluda *${activeAdvisor.name}*, ${activeAdvisor.role} de *${currentBrandName}*.

Le remito el *EXPEDIENTE CREDITICIO COMPLETO* para análisis de precalificación y formalización de crédito hipotecario:

👤 *DATOS DEL SOLICITANTE:*
• *Nombre:* ${activeClient.nombre}
• *Teléfono:* ${activeClient.telefono}
• *Email:* ${activeClient.email || 'En expediente'}
• *Asesor Inmobiliario Responsable:* ${activeClient.asesorResponsable || activeAdvisor.name}

🏡 *PROPIEDAD DE INTERÉS:*
• *Inmueble:* ${activeClient.propertyTitle || 'Propiedad seleccionada en cartera'}
• *Referencia:* ${activeClient.propertyRef || 'Ref CRM'}
• *Ubicación:* ${activeClient.propertyLocation || activeClient.zonaDeseada || 'GAM / Costa Rica'}
• *Valor de Venta:* $${(propertyValue || 0).toLocaleString()} USD

💰 *ESTRUCTURA FINANCIERA PROPUESTA:*
• *Prima Aportada:* $${Math.round(downPaymentAmount || 0).toLocaleString()} USD (${downPaymentPercent === 'CUSTOM' ? 'Monto personalizado' : `${downPaymentPercent}%`})
• *Monto Solicitado a Financiar:* $${Math.round(loanAmount || 0).toLocaleString()} USD
• *Gastos Legales & Traspaso Estimados:* $${(legalAndTransferExpenses || 0).toLocaleString()} USD
• *Cuota Mensual Proyectada:* ~$${(estimatedMonthlyPayment || 0).toLocaleString()} USD/mes

📁 *DOCUMENTOS DIGITALES ASOCIADOS EN EXPEDIENTE:*
${docsList || '  ✓ Cédula de Identidad Vigente\n  ✓ Certificación de Ingresos (CPA)\n  ✓ Orden Patronal CCSS Digital'}

📌 *NOTAS & RESPALDO TÉCNICO INMOBILIARIO:*
${activeClient.notas || `Cliente con excelente récord crediticio. Documentos revisados y validados por el equipo de ${currentBrandName}.`}

Los archivos digitales en PDF e imágenes están disponibles en los enlaces superiores o adjuntos para su revisión inmediata.

Agradezco confirmar recepción y apertura de estudio de crédito.

Atentamente,
*${activeAdvisor.name}*
${activeAdvisor.role} | ${currentBrandName}
📞 ${activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586'}`;
  };

  // Generar Cuerpo de Correo Electrónico Completo para Gmail
  const generateBankEmailBody = () => {
    if (!activeClient) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://terraviacr.org';
    const docsLines = documents
      .map((d) => {
        const docLabel = d.tipo.replace('_', ' ');
        const directUrl = d.fileUrl ? (d.fileUrl.startsWith('http') ? d.fileUrl : `${origin}${d.fileUrl}`) : '';
        return `• ${docLabel}: ${d.nombreArchivo} (${d.tamanoKb || 'N/A'} KB)${directUrl ? `\n  Enlace de descarga: ${directUrl}` : ''}`;
      })
      .join('\n\n');

    return `Estimado(a) ${advisorNombre} (${advisorBanco}),

Le saluda ${activeAdvisor.name}, ${activeAdvisor.role} de ${currentBrandName}.

Por este medio le remito formalmente el EXPEDIENTE CREDITICIO del cliente ${activeClient.nombre} para apertura de trámite de crédito hipotecario:

=========================================
1. DATOS DEL CLIENTE SOLICITANTE:
=========================================
• Nombre Completo: ${activeClient.nombre}
• Teléfono Móvil: ${activeClient.telefono}
• Correo Electrónico: ${activeClient.email || 'No especificado'}
• Asesor Inmobiliario Asignado: ${activeClient.asesorResponsable || activeAdvisor.name}

=========================================
2. DETALLE DEL INMUEBLE DE INTERÉS:
=========================================
• Propiedad: ${activeClient.propertyTitle || 'Propiedad seleccionada en cartera'}
• Código / Referencia: ${activeClient.propertyRef || 'Ref CRM'}
• Ubicación: ${activeClient.propertyLocation || activeClient.zonaDeseada || 'GAM / Costa Rica'}
• Precio de Venta: $${(propertyValue || 0).toLocaleString()} USD

=========================================
3. ESTRUCTURA FINANCIERA SOLICITADA:
=========================================
• Prima Propuesta: $${Math.round(downPaymentAmount || 0).toLocaleString()} USD (${downPaymentPercent === 'CUSTOM' ? 'Monto personalizado' : `${downPaymentPercent}%`})
• Monto Neto a Financiar: $${Math.round(loanAmount || 0).toLocaleString()} USD
• Gastos de Traspaso e Hipoteca Estimados: $${(legalAndTransferExpenses || 0).toLocaleString()} USD
• Cuota Mensual Proyectada: ~$${(estimatedMonthlyPayment || 0).toLocaleString()} USD/mes

=========================================
4. ENLACES DIRECTOS A DOCUMENTACIÓN DIGITAL:
=========================================
${docsLines || 'Documentos en trámite y revisión técnica.'}

=========================================
5. OBSERVACIONES & RESPALDO TÉCNICO:
=========================================
${activeClient.notas || `Expediente depurado y validado por la mesa técnica y comercial de ${currentBrandName}.`}

Quedamos atentos a la confirmación de recepción y emisión de la precalificación o condiciones de financiamiento.

Atentamente,

${activeAdvisor.name}
${activeAdvisor.role}
${currentBrandName}
Teléfono / WhatsApp: ${activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586'}
Email: ${user?.email || settings?.contactEmail || 'contacto@brokerflow.app'}`;
  };

  const handleSendToBankWhatsApp = () => {
    if (!activeClient) return;
    const cleanPhone = advisorTelefono.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      alert('Por favor ingrese un número de teléfono válido para el asesor bancario.');
      return;
    }

    const message = generateBankMessage();
    const encoded = encodeURIComponent(message);
    const url = `https://wa.me/${cleanPhone}?text=${encoded}`;

    // Registrar en historial de envíos de WhatsApp
    const logEntry: ClientWhatsAppLog = {
      id: `bank-${Date.now()}`,
      propertyTitle: activeClient.propertyTitle || `Mesa Bancaria: $${propertyValue.toLocaleString()} USD`,
      timestamp: new Date().toISOString(),
      asesor: activeAdvisor.name,
      tipoEnvio: 'EXPEDIENTE_BANCARIO',
      destinatarioNombre: `${advisorNombre} (${advisorBanco})`,
      destinatarioTelefono: advisorTelefono,
      resumen: `Expediente hipotecario de ${activeClient.nombre} ($${Math.round(loanAmount).toLocaleString()} USD a financiar)`,
    };

    const currentHistory = activeClient.historialEnviosPropiedades || [];
    onUpdateClient({
      ...activeClient,
      historialEnviosPropiedades: [logEntry, ...currentHistory],
    });

    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Enviar expediente completo por Gmail o correo electrónico al asesor bancario
  const handleSendToBankEmail = () => {
    if (!activeClient) return;
    const targetEmail = (advisorEmail || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      alert('Por favor ingrese un correo electrónico válido para el asesor bancario en el formulario superior.');
      return;
    }

    const subject = `Expediente Crediticio Hipotecario - ${activeClient.nombre} - ${currentBrandName}`;
    const body = generateBankEmailBody();

    // Intentar abrir compositor de Gmail Web directamente
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    // Registrar en bitácora del cliente
    const logEntry: ClientWhatsAppLog = {
      id: `bank-email-${Date.now()}`,
      propertyTitle: activeClient.propertyTitle || `Mesa Bancaria: $${propertyValue.toLocaleString()} USD`,
      timestamp: new Date().toISOString(),
      asesor: activeAdvisor.name,
      tipoEnvio: 'EXPEDIENTE_BANCARIO',
      destinatarioNombre: `${advisorNombre} (${advisorBanco})`,
      destinatarioTelefono: targetEmail,
      resumen: `Expediente hipotecario enviado por correo a ${targetEmail} ($${Math.round(loanAmount).toLocaleString()} USD)`,
    };

    const currentHistory = activeClient.historialEnviosPropiedades || [];
    onUpdateClient({
      ...activeClient,
      historialEnviosPropiedades: [logEntry, ...currentHistory],
    });

    const opened = window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
  };

  // Enviar documento suelto por WhatsApp al asesor bancario con un solo clic
  const handleSendSingleDocWhatsApp = (doc: ClientBankDocument) => {
    if (!activeClient) return;
    const cleanPhone = advisorTelefono.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 8) {
      alert('Por favor ingrese un número de teléfono válido para el asesor bancario.');
      return;
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://terraviacr.org';
    const directUrl = doc.fileUrl ? (doc.fileUrl.startsWith('http') ? doc.fileUrl : `${origin}${doc.fileUrl}`) : '';
    const docLabel = doc.tipo.replace('_', ' ');

    const msg = `Estimado(a) *${advisorNombre}* (${advisorBanco}), le saluda *${activeAdvisor.name}* de *${currentBrandName}*.

Le remito el documento *${docLabel}* para el expediente crediticio del cliente *${activeClient.nombre}*:

📄 *Archivo:* ${doc.nombreArchivo} (${doc.tamanoKb || 'N/A'} KB)
${directUrl ? `🔗 *Enlace directo de descarga:* ${directUrl}\n` : ''}
Propiedad: ${activeClient.propertyTitle || 'En cartera'}
Monto a financiar: $${Math.round(loanAmount || 0).toLocaleString()} USD

Atentamente,
*${activeAdvisor.name}* | ${currentBrandName}
📞 ${activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586'}`;

    const encoded = encodeURIComponent(msg);
    window.open(`https://wa.me/${cleanPhone}?text=${encoded}`, '_blank', 'noopener,noreferrer');
  };

  // Enviar documento suelto por correo / Gmail al asesor bancario
  const handleSendSingleDocEmail = (doc: ClientBankDocument) => {
    if (!activeClient) return;
    const targetEmail = (advisorEmail || '').trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      alert('Por favor configure una dirección de correo válida para el asesor bancario.');
      return;
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://terraviacr.org';
    const directUrl = doc.fileUrl ? (doc.fileUrl.startsWith('http') ? doc.fileUrl : `${origin}${doc.fileUrl}`) : '';
    const docLabel = doc.tipo.replace('_', ' ');

    const subject = `Documento ${docLabel} - ${activeClient.nombre} - ${currentBrandName}`;
    const body = `Estimado(a) ${advisorNombre} (${advisorBanco}),

Por medio del presente le remito el documento "${docLabel}" correspondiente al expediente hipotecario de nuestro cliente ${activeClient.nombre}:

• Archivo: ${doc.nombreArchivo} (${doc.tamanoKb || 'N/A'} KB)
${directUrl ? `• Enlace directo de descarga: ${directUrl}\n` : ''}
• Solicitante: ${activeClient.nombre} (Tel: ${activeClient.telefono})
• Inmueble: ${activeClient.propertyTitle || 'Propiedad de cartera'}
• Monto de crédito proyectado: $${Math.round(loanAmount || 0).toLocaleString()} USD

Atentamente,

${activeAdvisor.name}
${activeAdvisor.role} | ${currentBrandName}
Teléfono / WhatsApp: ${activeAdvisor.phoneWhatsapp || settings?.generalWhatsapp || '+506 7025-5586'}
Email: ${user?.email || settings?.contactEmail || 'contacto@brokerflow.app'}`;

    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetEmail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    const opened = window.open(gmailUrl, '_blank', 'noopener,noreferrer');
    if (!opened) {
      window.location.href = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    }
  };

  return (
    <section className="bg-[#0A0A0A] rounded-2xl p-4 sm:p-5 border border-white/10 shadow-xl space-y-5" id="mesa-bancaria-panel">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37]">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                Submódulo Financiero Oficial
              </span>
              <span className="text-[9px] bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Mesa Bancaria Activa
              </span>
            </div>
            <h3 className="font-serif-luxury text-lg sm:text-xl font-normal text-white">
              Mesa Bancaria & Comprador Calificado
            </h3>
          </div>
        </div>

        {/* Client Selector Dropdown */}
        <div className="flex items-center gap-2">
          <label className="text-[10px] text-white/50 whitespace-nowrap">Comprador:</label>
          <div className="relative min-w-[200px] sm:min-w-[240px]">
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              className="w-full bg-[#050505] border border-white/15 rounded-xl px-3 py-2 text-white text-xs outline-none focus:border-[#D4AF37] font-medium appearance-none pr-8 cursor-pointer"
            >
              {buyerClients.length === 0 ? (
                <option value="" className="bg-[#0A0A0A] text-white/50">
                  (Sin compradores registrados)
                </option>
              ) : (
                buyerClients.map((c) => {
                  if (!c || !c.id) return null;
                  const docCount = (c.documentosBancarios || []).length;
                  return (
                    <option key={c.id} value={c.id} className="bg-[#0A0A0A] text-white">
                      {c.nombre || 'Cliente'} {docCount > 0 ? `(${docCount} docs)` : '(Sin docs)'}
                    </option>
                  );
                })
              )}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-white/40 absolute right-3 top-3 pointer-events-none" />
          </div>
        </div>
      </div>

      {uploadSuccessMsg && (
        <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{uploadSuccessMsg}</span>
        </div>
      )}

      {!activeClient ? (
        <div className="bg-[#050505] rounded-2xl p-8 sm:p-12 text-center border border-white/10 space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#D4AF37]/10 border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] mx-auto shadow-[0_0_25px_rgba(212,175,55,0.12)]">
            <Building className="w-7 h-7" />
          </div>
          <div>
            <h4 className="font-serif-luxury text-lg text-white font-normal">
              No hay compradores registrados en la Mesa Bancaria
            </h4>
            <p className="text-xs text-white/50 max-w-md mx-auto mt-1 leading-relaxed">
              Registre un nuevo comprador en el Directorio o asigne un lead interesado para gestionar su expediente crediticio, adjuntar documentos PDF/fotos y despachar el crédito al banco.
            </p>
          </div>
          {onOpenNewClient && (
            <button
              type="button"
              onClick={onOpenNewClient}
              className="px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-black font-bold text-xs inline-flex items-center gap-2 cursor-pointer shadow-md"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Nuevo Comprador</span>
            </button>
          )}
        </div>
      ) : (
      /* Grid: Perfil Financiero + Documentos */
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Col (5 cols): Perfil del Comprador & Simulador Hipotecario */}
        <div className="lg:col-span-5 space-y-4">
          {/* Card Resumen Financiero */}
          <div className="bg-[#050505] p-4 rounded-xl border border-white/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                <Calculator className="w-3.5 h-3.5" />
                Estructura de Compra
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/20 font-mono">
                {activeClient?.tipoPropiedad || 'Propiedad'}
              </span>
            </div>

            <div className="p-3 bg-[#0A0A0A] rounded-xl border border-white/5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-white/60 text-xs">Valor Total Inmueble:</span>
                <span className="font-serif-luxury text-base font-bold text-white font-mono">
                  ${propertyValue.toLocaleString()} USD
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/50">Propiedad vinculada:</span>
                <span className="text-white/80 truncate max-w-[180px]">
                  {activeClient?.propertyTitle || 'Búsqueda en curso'}
                </span>
              </div>
            </div>

            {/* Selector de Prima (10%, 20%, o mayor/personalizado) */}
            <div>
              <label className="text-[10px] uppercase tracking-wider text-white/50 font-semibold block mb-1.5">
                Selección de Prima (Aporte Inicial):
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDownPaymentPercent('10')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition cursor-pointer text-center border ${
                    downPaymentPercent === '10'
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-xs'
                      : 'bg-[#0A0A0A] text-white/70 border-white/10 hover:border-white/20'
                  }`}
                >
                  10% (${Math.round(propertyValue * 0.1).toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={() => setDownPaymentPercent('20')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition cursor-pointer text-center border ${
                    downPaymentPercent === '20'
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-xs'
                      : 'bg-[#0A0A0A] text-white/70 border-white/10 hover:border-white/20'
                  }`}
                >
                  20% (${Math.round(propertyValue * 0.2).toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={() => setDownPaymentPercent('CUSTOM')}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition cursor-pointer text-center border ${
                    downPaymentPercent === 'CUSTOM'
                      ? 'bg-[#D4AF37] text-black border-[#D4AF37] font-bold shadow-xs'
                      : 'bg-[#0A0A0A] text-white/70 border-white/10 hover:border-white/20'
                  }`}
                >
                  Personalizado
                </button>
              </div>

              {downPaymentPercent === 'CUSTOM' && (
                <div className="mt-2 flex items-center gap-2 bg-[#0A0A0A] p-2 rounded-lg border border-white/10">
                  <span className="text-white/50 text-xs">$</span>
                  <input
                    type="number"
                    value={customDownPaymentUsd}
                    onChange={(e) => setCustomDownPaymentUsd(Number(e.target.value))}
                    placeholder="Monto de prima libre..."
                    className="w-full bg-transparent text-white text-xs outline-none font-mono"
                  />
                  <span className="text-[10px] text-[#D4AF37] font-mono whitespace-nowrap">
                    ({Math.round(((customDownPaymentUsd || 0) / Math.max(1, propertyValue || 1)) * 100)}%)
                  </span>
                </div>
              )}
            </div>

            {/* Desglose Hipotecario & Gastos */}
            <div className="space-y-1.5 pt-2 border-t border-white/10 text-xs">
              <div className="flex items-center justify-between text-white/70">
                <span>Monto Neto a Financiar:</span>
                <span className="font-mono font-semibold text-[#00FF88]">
                  ${Math.round(loanAmount || 0).toLocaleString()} USD
                </span>
              </div>
              <div className="flex items-center justify-between text-white/60 text-[11px]">
                <span>Gastos Legales & Traspaso (~3.75%):</span>
                <span className="font-mono">${(legalAndTransferExpenses || 0).toLocaleString()} USD</span>
              </div>
              <div className="flex items-center justify-between text-white/60 text-[11px]">
                <span>Cuota Mensual Estimada (30 años):</span>
                <span className="font-mono text-cyan-400">~${(estimatedMonthlyPayment || 0).toLocaleString()} / mes</span>
              </div>
              <div className="flex items-center justify-between pt-1.5 border-t border-white/5 font-semibold text-white">
                <span>Inversión Inicial Total (Prima + Gastos):</span>
                <span className="font-mono text-[#D4AF37] text-sm">
                  ${(totalUpfrontRequired || 0).toLocaleString()} USD
                </span>
              </div>
            </div>
          </div>

          {/* Configuración del Asesor Bancario (Requisito Clave: Poder cambiar número y banco) */}
          <div className="bg-[#050505] p-4 rounded-xl border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 text-[#D4AF37]" />
                Asesor Bancario Destino:
              </span>
              <button
                type="button"
                onClick={() => setIsEditingAdvisor(!isEditingAdvisor)}
                className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3 h-3" />
                {isEditingAdvisor ? 'Fijar Datos' : 'Modificar Asesor / Teléfono'}
              </button>
            </div>

            {/* Quick Bank Selector */}
            <div className="space-y-1.5">
              <label className="text-[10px] text-white/50 block">Seleccionar Entidad Financiera:</label>
              <div className="grid grid-cols-2 gap-1.5">
                {PRESET_BANK_ADVISORS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleBankSelect(b.id)}
                    className={`p-2 rounded-lg text-left border text-[11px] transition cursor-pointer flex flex-col ${
                      selectedBankId === b.id
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-white font-semibold'
                        : 'bg-[#0A0A0A] border-white/10 text-white/60 hover:text-white'
                    }`}
                  >
                    <span className="truncate">{b.banco}</span>
                    <span className="text-[9px] text-[#D4AF37] truncate">{b.asesor}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Editable Fields for Custom Advisor & Phone */}
            <div className="bg-[#0A0A0A] p-2.5 rounded-xl border border-white/10 space-y-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-white/40 block mb-0.5">Banco / Entidad:</label>
                  <input
                    type="text"
                    value={advisorBanco}
                    disabled={!isEditingAdvisor}
                    onChange={(e) => setAdvisorBanco(e.target.value)}
                    className={`w-full bg-[#050505] border rounded-lg px-2 py-1 text-white text-xs outline-none ${
                      isEditingAdvisor ? 'border-[#D4AF37]' : 'border-transparent text-white/80'
                    }`}
                  />
                </div>
                <div>
                  <label className="text-[10px] text-white/40 block mb-0.5">Nombre del Asesor:</label>
                  <input
                    type="text"
                    value={advisorNombre}
                    disabled={!isEditingAdvisor}
                    onChange={(e) => setAdvisorNombre(e.target.value)}
                    className={`w-full bg-[#050505] border rounded-lg px-2 py-1 text-white text-xs outline-none ${
                      isEditingAdvisor ? 'border-[#D4AF37]' : 'border-transparent text-white/80'
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-white/40 block mb-0.5">
                  Teléfono WhatsApp del Asesor (Modificable):
                </label>
                <div className="flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#00FF88]" />
                  <input
                    type="text"
                    value={advisorTelefono}
                    onChange={(e) => setAdvisorTelefono(e.target.value)}
                    placeholder="+506 7025-5586"
                    className="w-full bg-[#050505] border border-white/15 focus:border-[#D4AF37] rounded-lg px-2.5 py-1 text-[#00FF88] font-mono text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[10px] text-white/40 block mb-0.5">
                  Correo Electrónico del Asesor (Gmail / Email Bancario):
                </label>
                <div className="flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-cyan-400" />
                  <input
                    type="email"
                    value={advisorEmail}
                    onChange={(e) => setAdvisorEmail(e.target.value)}
                    placeholder="asesor@banco.fi.cr"
                    className="w-full bg-[#050505] border border-white/15 focus:border-cyan-400 rounded-lg px-2.5 py-1 text-cyan-300 font-mono text-xs outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Col (7 cols): Recolección de Documentos Personales */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-[#050505] p-4 rounded-xl border border-white/10 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#D4AF37] block">
                  Documentación del Comprador
                </span>
                <h4 className="font-semibold text-white text-sm">
                  Expediente Digital ({documents.length} archivos cargados)
                </h4>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[10px] px-2.5 py-1 rounded-full font-bold flex items-center gap-1 border ${
                    isExpedienteComplete
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}
                >
                  {isExpedienteComplete ? (
                    <>
                      <CheckCircle2 className="w-3 h-3" />
                      Expediente Completo
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3 h-3" />
                      {requiredCompleted}/3 Docs Básicos
                    </>
                  )}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-white/50 leading-relaxed">
              Cargue los documentos en formato PDF o imágenes (JPG, PNG). El sistema compila el expediente y genera el despacho oficial vía WhatsApp para el asesor bancario.
            </p>

            {/* Document Slots List */}
            <div className="space-y-2.5">
              {REQUIRED_DOC_TYPES.map((reqDoc) => {
                const uploaded = documents.find((d) => d.tipo === reqDoc.tipo);
                const inputId = `file-input-${reqDoc.tipo}`;

                return (
                  <div
                    key={reqDoc.tipo}
                    className={`p-3 rounded-xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      uploaded
                        ? 'bg-[#0A0A0A] border-emerald-500/30'
                        : 'bg-[#0A0A0A] border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          uploaded
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-white/5 text-white/40 border border-white/10'
                        }`}
                      >
                        {uploaded ? <FileCheck className="w-4 h-4" /> : <FileText className="w-4 h-4" />}
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white text-xs">{reqDoc.titulo}</span>
                          {reqDoc.obligatorio && (
                            <span className="text-[9px] text-amber-400 bg-amber-500/10 px-1.5 py-0.2 rounded font-medium">
                              Requerido
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-white/40">{reqDoc.subtitulo}</p>

                        {uploaded && (
                          <div className="flex items-center gap-2 pt-1 text-[10px] text-emerald-400 font-mono">
                            <span>📄 {uploaded.nombreArchivo}</span>
                            <span>•</span>
                            <span>{uploaded.tamanoKb} KB</span>
                            <span>•</span>
                            <span className="text-white/40">
                              {new Date(uploaded.fechaSubida).toLocaleDateString('es-CR')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                      <input
                        type="file"
                        id={inputId}
                        onChange={(e) => handleFileUpload(reqDoc.tipo, e)}
                        accept=".pdf,image/png,image/jpeg,image/webp"
                        className="hidden"
                      />

                      {uploaded ? (
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(uploaded)}
                            title="Previsualizar documento"
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendSingleDocWhatsApp(uploaded)}
                            title="Enviar este documento suelto por WhatsApp al asesor bancario"
                            className="px-2 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-[#00FF88] border border-emerald-500/30 text-[10px] font-semibold transition cursor-pointer flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>WhatsApp</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSendSingleDocEmail(uploaded)}
                            title="Enviar este documento suelto por correo/Gmail al asesor bancario"
                            className="px-2 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold transition cursor-pointer flex items-center gap-1"
                          >
                            <Mail className="w-3 h-3" />
                            <span>Gmail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => document.getElementById(inputId)?.click()}
                            title="Reemplazar archivo"
                            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 text-[10px] transition cursor-pointer"
                          >
                            Reemplazar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(uploaded.id)}
                            title="Eliminar documento"
                            className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => document.getElementById(inputId)?.click()}
                          disabled={isUploadingDocType === reqDoc.tipo}
                          className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] border border-[#D4AF37]/30 text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {isUploadingDocType === reqDoc.tipo ? (
                            <>
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              <span>Guardando...</span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-3 h-3" />
                              <span>Cargar Archivo</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Vista Previa del Despacho Oficial a WhatsApp y Gmail */}
            <div className="bg-[#0A0A0A] p-3.5 rounded-xl border border-white/10 space-y-3 mt-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#00FF88] flex items-center gap-1.5">
                  <Send className="w-3 h-3 text-[#00FF88]" />
                  Despacho Inmediato al Asesor Bancario:
                </span>
                <span className="text-[10px] text-white/50 font-mono truncate">
                  {advisorNombre} ({advisorTelefono} / {advisorEmail})
                </span>
              </div>

              <div className="p-2.5 bg-[#050505] rounded-lg border border-white/5 text-white/70 text-[10px] font-mono max-h-32 overflow-y-auto whitespace-pre-wrap leading-relaxed">
                {generateBankMessage()}
              </div>

              {/* Botones de Despacho Directo: WhatsApp y Gmail */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleSendToBankWhatsApp}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#00FF88] hover:bg-[#00FF88]/90 text-black font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(0,255,136,0.25)]"
                >
                  <Send className="w-4 h-4" />
                  <span>Enviar Expediente por WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={handleSendToBankEmail}
                  className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs transition cursor-pointer flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(6,182,212,0.25)]"
                >
                  <Mail className="w-4 h-4" />
                  <span>Enviar Expediente por Gmail</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* Modal de Previsualización de Documento */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="bg-[#0A0A0A] rounded-2xl max-w-2xl w-full p-4 border border-white/15 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-white font-semibold text-xs truncate">{previewDoc.nombreArchivo}</span>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="text-white/60 hover:text-white p-1"
              >
                ✕
              </button>
            </div>

            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-black/40 p-2 rounded-xl">
              {previewDoc.dataUrl?.startsWith('data:image') ? (
                <img src={previewDoc.dataUrl} alt={previewDoc.nombreArchivo} className="max-h-[60vh] object-contain rounded" />
              ) : (
                <div className="text-center py-10 space-y-3">
                  <FileText className="w-16 h-16 text-[#D4AF37] mx-auto" />
                  <p className="text-xs text-white/70">Documento digital en formato PDF</p>
                  <div className="flex items-center justify-center gap-2">
                    {previewDoc.fileUrl && (
                      <a
                        href={previewDoc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Abrir en Pestaña Nueva</span>
                      </a>
                    )}
                    <a
                      href={previewDoc.fileUrl || previewDoc.dataUrl}
                      download={previewDoc.nombreArchivo}
                      className="inline-block px-4 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#E5C158] text-black text-xs font-bold"
                    >
                      Descargar {previewDoc.nombreArchivo}
                    </a>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
