import { Property, LegalDocument } from '../types';
import { updateStoredProperty } from './propertiesService';

/**
 * Obtiene la lista completa de documentos legales asociados a la propiedad.
 * Si la propiedad aún no tiene documentos personalizados en Firestore/localStorage,
 * inicializa el expediente registral costarricense estándar con sus claves técnicas.
 */
export function getPropertyLegalDocuments(prop?: Property | null): LegalDocument[] {
  if (!prop) return [];

  // Si la propiedad ya tiene expediente legal definido (incluso si está vacío porque se eliminaron items), respetar esa lista
  if (Array.isArray(prop.legalDocuments)) {
    return prop.legalDocuments;
  }

  const cleanRef = (prop.ref || 'BBR-101').replace(/\D/g, '') || '101';
  const cantonName = prop.canton || prop.location?.split(',')[0] || 'Santa Ana';
  const todayStr = new Date().toLocaleDateString('es-CR');

  return [
    {
      id: `doc-plano-${prop.id}`,
      name: 'Plano Catastrado visado oficial',
      code: `SJ-${cleanRef}4829-2024`,
      description: `Linderos y cabida oficial verificados ante el Catastro Nacional para "${prop.title}". Visado municipal al día.`,
      status: 'VERIFICADO',
      authority: 'Colegio Profesional de Topografía & Agrimensura',
      date: '14/11/2024',
      tipoDocumento: 'PLANO_CATASTRADO',
    },
    {
      id: `doc-finca-${prop.id}`,
      name: 'Estudio Registro / Gravámenes',
      code: `Finca 1-${cleanRef}920-000`,
      description: `Certificación registral literal del Registro Inmobiliario. Libre de hipotecas, embargos y anotaciones judiciales.`,
      status: 'VERIFICADO',
      authority: 'Registro Nacional de la República de Costa Rica',
      date: '02/02/2025',
      tipoDocumento: 'ESTUDIO_REGISTRO',
    },
    {
      id: `doc-servicios-${prop.id}`,
      name: 'Disponibilidad AyA y CNFL',
      code: 'Vigencia 12 meses',
      description: `Caudal de agua potable aprobado por Instituto de Acueductos y Alcantarillados y red trifásica aprobada.`,
      status: 'VERIFICADO',
      authority: 'AyA / CNFL San José',
      date: '18/01/2025',
      tipoDocumento: 'DISPONIBILIDAD_AGUA',
    },
    {
      id: `doc-suelo-${prop.id}`,
      name: 'Uso de Suelo Residencial',
      code: `Muni ${cantonName} • Densidad Media`,
      description: `Uso conforme residencial de baja y media densidad con cobertura máxima permitida municipal.`,
      status: 'VERIFICADO',
      authority: `Municipalidad de ${cantonName}`,
      date: '05/12/2024',
      tipoDocumento: 'USO_SUELO',
    },
  ];
}

/**
 * Sube un archivo de documento (PDF, JPG, PNG, DOCX) al servidor seguro de la aplicación
 */
export async function uploadPropertyDocumentFile(
  file: File,
  docType: string,
  propertyRef: string
): Promise<{ url: string; filename: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Error al leer el archivo en el navegador.'));
    reader.onload = async () => {
      try {
        const payload = {
          file: reader.result,
          name: `${propertyRef}_${file.name}`,
          tipo: docType || 'expediente',
        };

        const res = await fetch('/api/upload/document', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData?.error || `Error ${res.status} al guardar documento en el servidor.`);
        }

        const data = await res.json();
        resolve({
          url: data.url,
          filename: data.filename || file.name,
          sizeKb: data.sizeKb || Math.round(file.size / 1024),
        });
      } catch (err: any) {
        reject(err);
      }
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Asocia y guarda un nuevo documento en el expediente de la propiedad.
 * Preserva el orden natural de subida y permite actualizar documentos existentes o rellenar plantillas.
 * Soporta múltiples documentos del mismo tipo (ej. varios planos catastrados, varios usos de suelo).
 */
export async function attachDocumentToProperty(
  property: Property,
  newDoc: LegalDocument
): Promise<Property> {
  const currentDocs = getPropertyLegalDocuments(property);
  // 1. Si coincide el ID exacto, actualizar en su misma posición
  const existingIdIdx = currentDocs.findIndex((d) => d.id === newDoc.id);
  let updatedDocs: LegalDocument[];

  if (existingIdIdx >= 0) {
    updatedDocs = [...currentDocs];
    updatedDocs[existingIdIdx] = newDoc;
  } else {
    // 2. Si existe un documento plantilla sin archivo del mismo tipo (ej. doc-plano-..., doc-finca-...),
    // reemplazar esa plantilla con el archivo real en lugar de duplicarlo al final
    const mockMatchingIdx = currentDocs.findIndex(
      (d) => d.tipoDocumento === newDoc.tipoDocumento && !d.fileUrl && !d.driveUrl
    );

    if (mockMatchingIdx >= 0) {
      updatedDocs = [...currentDocs];
      updatedDocs[mockMatchingIdx] = {
        ...currentDocs[mockMatchingIdx],
        ...newDoc,
        id: newDoc.id || currentDocs[mockMatchingIdx].id,
      };
    } else {
      // 3. Documento nuevo: añadir AL FINAL en orden natural cronológico (1, 2, 3...)
      updatedDocs = [...currentDocs, newDoc];
    }
  }

  const updatedProperty: Property = {
    ...property,
    legalDocuments: updatedDocs,
  };

  await updateStoredProperty(updatedProperty);
  return updatedProperty;
}

/**
 * Asocia un lote de múltiples documentos al expediente de una propiedad en una sola operación atómica.
 */
export async function attachMultipleDocumentsToProperty(
  property: Property,
  newDocs: LegalDocument[]
): Promise<Property> {
  if (!newDocs || newDocs.length === 0) return property;

  let currentDocs = [...getPropertyLegalDocuments(property)];

  for (const newDoc of newDocs) {
    const existingIdIdx = currentDocs.findIndex((d) => d.id === newDoc.id);
    if (existingIdIdx >= 0) {
      currentDocs[existingIdIdx] = newDoc;
      continue;
    }

    const mockMatchingIdx = currentDocs.findIndex(
      (d) => d.tipoDocumento === newDoc.tipoDocumento && !d.fileUrl && !d.driveUrl
    );

    if (mockMatchingIdx >= 0) {
      currentDocs[mockMatchingIdx] = {
        ...currentDocs[mockMatchingIdx],
        ...newDoc,
        id: newDoc.id || currentDocs[mockMatchingIdx].id,
      };
    } else {
      currentDocs.push(newDoc);
    }
  }

  const updatedProperty: Property = {
    ...property,
    legalDocuments: currentDocs,
  };

  await updateStoredProperty(updatedProperty);
  return updatedProperty;
}

/**
 * Reordena los documentos legales de una propiedad moviendo un item de fromIndex a toIndex
 */
export async function reorderPropertyLegalDocuments(
  property: Property,
  fromIndex: number,
  toIndex: number
): Promise<Property> {
  const currentDocs = [...getPropertyLegalDocuments(property)];
  if (fromIndex < 0 || fromIndex >= currentDocs.length || toIndex < 0 || toIndex >= currentDocs.length) {
    return property;
  }

  const [moved] = currentDocs.splice(fromIndex, 1);
  currentDocs.splice(toIndex, 0, moved);

  const updatedProperty: Property = {
    ...property,
    legalDocuments: currentDocs,
  };

  await updateStoredProperty(updatedProperty);
  return updatedProperty;
}

/**
 * Elimina un documento del expediente de la propiedad
 */
export async function removeDocumentFromProperty(
  property: Property,
  docId: string
): Promise<Property> {
  const currentDocs = getPropertyLegalDocuments(property);
  const updatedDocs = currentDocs.filter((d) => d.id !== docId);

  const updatedProperty: Property = {
    ...property,
    legalDocuments: updatedDocs,
  };

  await updateStoredProperty(updatedProperty);
  return updatedProperty;
}

/**
 * Genera el texto formal y enlace para compartir un documento o expediente vía WhatsApp
 */
export function buildDocumentWhatsAppShareUrl(
  phone: string | undefined,
  property: Property,
  doc: LegalDocument,
  advisorName: string = 'Director Inmobiliario',
  agencyName: string = 'Terravia Bienes Raíces'
): string {
  const docUrl = doc.fileUrl || doc.pdfUrl || doc.driveUrl;
  const fullDocUrl = docUrl
    ? (docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`)
    : `${window.location.origin}/#crm`;

  const msg =
    `Estimado/a cliente / colega,\n\n` +
    `Le saluda ${advisorName} de ${agencyName}. Le comparto el documento legal verificado de la propiedad *${property.title}* (Ref: *${property.ref}*):\n\n` +
    `📄 *Documento:* ${doc.name}\n` +
    `🏛️ *Autoridad:* ${doc.authority}\n` +
    `📋 *Código/Finca:* ${doc.code}\n` +
    `📅 *Fecha de Emisión:* ${doc.date}\n` +
    `✅ *Estatus:* ${doc.status}\n` +
    (doc.description ? `📝 *Dictamen:* ${doc.description}\n` : '') +
    `\n🔗 *Enlace directo de visualización / descarga:* ${fullDocUrl}\n\n` +
    `Quedo a su disposición para coordinar la visita técnica o avanzar en el cierre de la negociación.`;

  const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
}

/**
 * Genera el enlace de correo para compartir el documento
 */
export function buildDocumentEmailShareUrl(
  property: Property,
  doc: LegalDocument,
  advisorName: string = 'Director Inmobiliario',
  agencyName: string = 'Terravia Bienes Raíces'
): string {
  const docUrl = doc.fileUrl || doc.pdfUrl || doc.driveUrl;
  const fullDocUrl = docUrl
    ? (docUrl.startsWith('http') ? docUrl : `${window.location.origin}${docUrl}`)
    : `${window.location.origin}/#crm`;

  const subject = `Expediente Legal Verificado: ${doc.name} - Propiedad ${property.ref}`;
  const body =
    `Estimado cliente / colega,\n\n` +
    `Le saluda ${advisorName} de ${agencyName}.\n\n` +
    `Le compartimos la documentación técnica y legal oficial correspondiente a la propiedad:\n` +
    `Título: ${property.title}\n` +
    `Referencia: ${property.ref}\n` +
    `Ubicación: ${property.location}\n\n` +
    `DETALLES DEL DOCUMENTO:\n` +
    `Documento: ${doc.name}\n` +
    `Código / Finca / Catastro: ${doc.code}\n` +
    `Entidad Emisora: ${doc.authority}\n` +
    `Estatus de Verificación: ${doc.status}\n\n` +
    `Enlace directo de descarga y visualización:\n${fullDocUrl}\n\n` +
    `Atentamente,\n${advisorName}\n${agencyName}`;

  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return gmailUrl;
}
