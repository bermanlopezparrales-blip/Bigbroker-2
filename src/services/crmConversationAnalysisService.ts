import { CrmConversationAnalysisResult, ClientRecord } from '../types';

export interface AnalyzeConversationParams {
  conversationText: string;
  tipoCanal?: 'WHATSAPP' | 'MESSENGER';
  currentDateIso?: string;
}

export interface AnalyzeConversationApiResponse {
  success: boolean;
  data: CrmConversationAnalysisResult;
  modelUsed?: string;
  error?: string;
}

/**
 * Executes CRM Conversation Analysis against the Gemini API Structured Outputs endpoint.
 */
export async function analyzeCrmConversation(
  params: AnalyzeConversationParams
): Promise<CrmConversationAnalysisResult> {
  const currentDateIso = params.currentDateIso || new Date().toISOString();

  const response = await fetch('/api/gemini/analyze-conversation', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      conversationText: params.conversationText,
      tipoCanal: params.tipoCanal || 'WHATSAPP',
      currentDateIso,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Error en el análisis estructurado de conversación: ${response.status} ${errText}`);
  }

  const result: AnalyzeConversationApiResponse = await response.json();
  if (!result.success || !result.data) {
    throw new Error(result.error || 'No se recibió una respuesta estructurada válida del modelo.');
  }

  return result.data;
}

/**
 * Updates a client record based on the structured CRM evaluation.
 */
export function applyAnalysisToClientRecord(
  client: ClientRecord,
  analysis: CrmConversationAnalysisResult
): ClientRecord {
  const updated: ClientRecord = { ...client };

  // Update contact identity if discovered
  if (analysis.contacto.nombre && (!client.nombre || client.nombre.toLowerCase().includes('lead') || client.nombre.toLowerCase().includes('desconocido'))) {
    updated.nombre = analysis.contacto.nombre;
  }

  // Update pipeline category and stage
  if (analysis.enrutamiento_crm.embudo_principal === 'VENTAS') {
    updated.categoria = 'CLIENTE_COMPRADOR';
  } else if (analysis.enrutamiento_crm.embudo_principal === 'CAPTACION') {
    updated.categoria = 'PROPIETARIO_VENDIENDO';
  }

  // Stage mapping
  if (analysis.enrutamiento_crm.cliente_desiste) {
    updated.estadoSeguimiento = 'CERRADO';
  } else if (analysis.accion_calendario.crear_evento) {
    updated.estadoSeguimiento = 'VISITA_PROGRAMADA';
  } else if (analysis.enrutamiento_crm.temperatura === 'CALIENTE') {
    updated.estadoSeguimiento = 'EN_NEGOCIACION';
  } else {
    updated.estadoSeguimiento = 'ACTIVO';
  }

  // Desired property details mapping
  if (analysis.contacto.tipo_propiedad && analysis.contacto.tipo_propiedad !== 'INDETERMINADO') {
    const typeMap: Record<string, 'Casa' | 'Apartamento' | 'Lote' | 'Edificio comercial' | 'General'> = {
      CASA: 'Casa',
      APARTAMENTO: 'Apartamento',
      LOTE_TERRENO: 'Lote',
      COMERCIAL: 'Edificio comercial',
    };
    updated.tipoPropiedad = typeMap[analysis.contacto.tipo_propiedad] || 'General';
  }

  if (analysis.contacto.ubicacion_interes && !updated.zonaDeseada) {
    updated.zonaDeseada = analysis.contacto.ubicacion_interes;
  }

  // Record summary notes
  const noteEntry = `[${analysis.tipo_canal} - ${new Date().toLocaleDateString('es-CR')}]: ${analysis.registro_conversacion.resumen_ejecutivo}`;
  updated.notas = updated.notas ? `${updated.notas}\n\n${noteEntry}` : noteEntry;
  updated.ultimoContacto = new Date().toISOString();

  return updated;
}
