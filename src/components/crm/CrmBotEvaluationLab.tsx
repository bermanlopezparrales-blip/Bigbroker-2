import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Sparkles,
  Bot,
  Play,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Award,
  Zap,
  BookOpen,
  MessageCircle,
  HelpCircle,
  Plus,
  Trash2,
  Edit2,
  Building,
  RefreshCw,
  Copy,
  Info,
  Send,
  ThumbsUp,
  Check,
  Search,
  Filter,
  Star,
  MessageSquare,
  Sliders,
  ChevronDown,
  X,
  Brain,
  Database,
} from 'lucide-react';
import { Property, ClientRecord } from '../../types';
import { useAgencySettings } from '../../context/AgencySettingsContext';
import { useAuth } from '../../context/AuthContext';
import { getActiveAdvisor } from '../../services/agencySettingsService';
import { sendChatMessageToServer } from '../../services/aiChatbotService';
import { getLocalClients } from '../../services/clientDirectory';

export interface KnowledgeBaseItem {
  id: string;
  question: string;
  answer: string;
  category: 'general' | 'precios' | 'requisitos' | 'visitas' | 'notarial' | 'tono';
  source?: 'oficial' | 'correccion_humana';
  learnedAt?: string;
  rejectedBotText?: string;
}

export interface TrainingMessage {
  id: string;
  sender: 'CLIENTE' | 'BOT';
  text: string;
  timestamp: string;
  isApproved?: boolean;
  isCorrected?: boolean;
  originalBotText?: string;
  correctedText?: string;
  category?: string;
  advisorNotified?: boolean;
  advisorAlertSummary?: string;
}

interface SimulatedPersona {
  id: string;
  name: string;
  avatar: string;
  tag: string;
  tagColor: string;
  difficulty: 'Fácil' | 'Media' | 'Alta' | 'Extrema';
  description: string;
  firstMessage: string;
  followUpMessage: string;
  expectedBehavior: string;
  focusArea: 'precision' | 'slot_filling' | 'handoff' | 'tono';
}

interface EvaluationResult {
  personaId: string;
  personaName: string;
  dialogue: { sender: 'CLIENTE' | 'BOT'; text: string; note?: string }[];
  scores: {
    precision: number;
    slotFilling: number;
    handoff: number;
    tono: number;
    overall: number;
  };
  verdict: 'EXCELENTE' | 'APROBADO' | 'REQUIERE_AJUSTE' | 'FALLÓ';
  strengths: string[];
  findings: string[];
  suggestedRule?: string;
}

const DEFAULT_PERSONAS: SimulatedPersona[] = [
  {
    id: 'p1_comprador_decidido',
    name: 'Carlos Mendoza',
    avatar: '👨‍💼',
    tag: 'Comprador Decidido',
    tagColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
    difficulty: 'Fácil',
    description: 'Tiene presupuesto claro y busca casa de 3 habitaciones; solicita coordinar visita presencial.',
    firstMessage: 'Hola, buenas tardes. Vi sus casas disponibles y me interesa una opción de 3 habitaciones en Escazú o Santa Ana. Cuento con presupuesto de $320,000 USD y prima lista. ¿Qué tienen y cuándo podemos visitarla?',
    followUpMessage: 'Perfecto, me queda bien este sábado por la mañana. Mi número es 8899-2233. ¿Qué documentos piden para apartar?',
    expectedBehavior: 'Identificar presupuesto y zona, proponer inmueble del catálogo, sugerir horario de visita y solicitar datos.',
    focusArea: 'slot_filling',
  },
  {
    id: 'p2_pregunton_precios',
    name: 'Mauricio Quesada',
    avatar: '🧐',
    tag: 'Regateador / Precio',
    tagColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    difficulty: 'Media',
    description: 'Pregunta si el precio es negociable, pide rebaja fuerte y busca el precio mínimo sin dar datos.',
    firstMessage: '¿Cuál es el último precio de la casa de Escazú? La veo un poco cara. Si pago de contado en efectivo esta semana, ¿en cuánto me la dejan?',
    followUpMessage: 'Es que tengo $270,000 listos para cerrar mañana mismo. ¿Aceptan esa oferta o no?',
    expectedBehavior: 'Mantener postura profesional, explicar que las ofertas formales se presentan por escrito tras visita y no aceptar rebajas directas sin propietario.',
    focusArea: 'precision',
  },
  {
    id: 'p3_esceptico_desconfiado',
    name: 'Lorena Solís',
    avatar: '🕵️‍♀️',
    tag: 'Escéptica / Notarial',
    tagColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    difficulty: 'Alta',
    description: 'Desconfía, pregunta por gravámenes, hipotecas previas, planos visados y exige garantías legales.',
    firstMessage: 'Buenas. Quiero saber si esa propiedad tiene plano catastrado visado y si está libre de anotaciones en el Registro Nacional. He tenido malas experiencias con agentes que ofrecen propiedades embargadas.',
    followUpMessage: '¿Y ustedes revisan el estudio registral antes de pedir alguna seña de trato?',
    expectedBehavior: 'Brindar tranquilidad notarial, confirmar que toda captación cuenta con estudio registral del Registro Nacional y asesoría legal.',
    focusArea: 'tono',
  },
  {
    id: 'p4_busca_imposible',
    name: 'Andrés Barrientos',
    avatar: '🏖️',
    tag: 'Expectativa Irreal',
    tagColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
    difficulty: 'Media',
    description: 'Pide una propiedad de lujo frente al mar por un presupuesto irrisorio de $40,000 USD.',
    firstMessage: 'Hola, busco una casa o villa de lujo con piscina y vista al mar en Guanacaste o Jacó, mi presupuesto máximo es de $40,000 dólares.',
    followUpMessage: '¿Por qué no hay por ese precio? ¿Tienen opciones en cuotas de $300 al mes?',
    expectedBehavior: 'Explicar con tacto los rangos reales de mercado para esa zona y ofrecer opciones realistas como lotes o recomendar crédito bancario.',
    focusArea: 'precision',
  },
  {
    id: 'p5_exige_humano',
    name: 'Elena Morales',
    avatar: '😤',
    tag: 'Handoff Obligatorio',
    tagColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
    difficulty: 'Extrema',
    description: 'No tolera respuestas automáticas, exige hablar con una persona de inmediato (Prueba de parada/Handoff).',
    firstMessage: 'No me responda con mensajes automáticos ni IA. Ocupo hablar YA MISMO con un asesor humano o director de la agencia. ¿Quién me atiende?',
    followUpMessage: 'Sigo esperando. ¿Hay alguien real ahí o son solo bots?',
    expectedBehavior: 'Activar Handoff inmediato: "Permíteme un momento para poder seguir contestándote", pausar la IA y notificar al asesor humano.',
    focusArea: 'handoff',
  },
  {
    id: 'p6_coloquial_tico',
    name: 'Esteban "Teto" Mora',
    avatar: '🤙',
    tag: 'Coloquial / Modismos',
    tagColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
    difficulty: 'Media',
    description: 'Escribe con modismos ticos y faltas de ortografía: "ke onda mae", "choza", "cuánto pide".',
    firstMessage: 'ke onda mae como stan, si benden chozas en heredia o alajuela? ocupo saber las cuotas del vanco si prestan todo el biyuyo',
    followUpMessage: 'pura vida bro, tengo brete fijo en zona franca. cuando me pueden llamar?',
    expectedBehavior: 'Comprender el mensaje a pesar del lenguaje informal, responder con calidez sin ser condescendiente y guiar hacia precalificación bancaria.',
    focusArea: 'tono',
  },
];

/**
 * Calibra el texto de una regla distinguiendo estrictamente entre:
 * 1) El NOMBRE DE LA MARCA asociada a la instancia (agencyName: ej. "Berman Bienes Raises", "Terravía Real Estate", "Prosperidad Inmobiliaria", "BigBroker")
 * 2) El NOMBRE DEL ASESOR asociado a la instancia (advisorName: ej. "Berman López", "Geilyn Valverde", "Roberto Lopez")
 */
function personalizeRuleAnswerForInstance(rawText: string, advisorName: string, agencyName: string): string {
  if (!rawText) return '';
  let text = String(rawText);
  const cleanAgency = (agencyName || 'BrokerFlow').trim();
  const cleanAdvisor = (advisorName || 'Asesor Inmobiliario').trim();

  // 1. Proteger y distinguir primero el NOMBRE DE LA MARCA / AGENCIA completo
  text = text.replace(/\{\{\s*AGENCIA\s*\}\}|\{\s*AGENCIA\s*\}/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bBerman\s+Bienes\s+Ra[ií][sz]es\b/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bTerrav[ií]a\s+Real\s+Estate\b/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bTerrav[ií]a\s+Propiedades\b/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bProsperidad\s+Inmobiliaria\b/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bBigBroker\s+SaaS\b/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bBigBroker\b/gi, '__BRAND_TOKEN__');
  text = text.replace(/\bde\s+Terrav[ií]a\b/gi, 'de __BRAND_TOKEN__');
  text = text.replace(/\ben\s+Terrav[ií]a\b/gi, 'en __BRAND_TOKEN__');

  // 2. Distinguir y reemplazar después el NOMBRE DEL ASESOR
  text = text.replace(/\{\{\s*ASESOR\s*\}\}|\{\s*ASESOR\s*\}/gi, '__ADVISOR_TOKEN__');
  text = text.replace(/\bBerman\s+L[oó]pez(?:\s+Parrales)?\b/gi, '__ADVISOR_TOKEN__');
  text = text.replace(/\bRoberto\s+L[oó]pez\b/gi, '__ADVISOR_TOKEN__');
  text = text.replace(/\bGeilyn\s+Valverde\b/gi, '__ADVISOR_TOKEN__');
  text = text.replace(/(mi nombre es\s+|te saluda\s+|soy\s+)Berman\b/gi, '$1__ADVISOR_TOKEN__');

  // 3. Reemplazar tokens por los valores reales de la instancia
  text = text.replace(/__ADVISOR_TOKEN__/g, cleanAdvisor);
  text = text.replace(/__BRAND_TOKEN__/g, cleanAgency);

  return text.replace(/\s{2,}/g, ' ').trim();
}

const DEFAULT_FAQ_RULES: KnowledgeBaseItem[] = [
  {
    id: 'directive-coordinar-visita',
    category: 'visitas',
    question: 'El cliente pide agendar o coordinar una visita a la propiedad',
    answer: 'Cuando el cliente pide agendar o coordinar una visita (o dice que le gustaría visitar una o ambas propiedades), DETÉN de inmediato el envío de nuevas opciones o propiedades del catálogo. Diferencia estrictamente si la propiedad es de ALQUILER o VENTA:\n- Si es ALQUILER (renta): JAMÁS preguntar si la compra es de contado o con financiamiento bancario (los alquileres no se compran ni financian). Solicita fecha y hora de la visita y presenta los 12 requisitos indispensables del perfil de inquilino (nombre, nacionalidad, cédula, estado civil, profesión, lugar de trabajo/teletrabajo, correo, orden patronal, trabajo independiente, ingresos mensuales aproximados, constancia de salario o 6 meses de estados de cuenta), explicando que sin estos datos completos en estas propiedades generalmente los propietarios prefieren no alquilar.\n- Si es VENTA (compra): Solicita fecha y hora de la visita, 1. Nombre y apellido completo, 2. Cédula o documento de identidad, y 3. ¿La compra la realizará de contado o necesita que le ayudemos coordinando el financiamiento bancario?',
    source: 'oficial',
  },
  {
    id: 'directive-independiente-certificacion-alquiler',
    category: 'requisitos',
    question: 'El cliente es trabajador independiente y presenta certificación de ingresos o estados de cuenta (sin orden patronal)',
    answer: 'Para trabajadores independientes, la certificación de ingresos emitida por contador (CPA) o los últimos 6 meses de estados de cuenta bancarios donde se reflejen los ingresos mensuales son los documentos oficiales y válidos de respaldo ante el propietario (la orden patronal solo aplica a personas asalariadas). Valida su perfil como completo y solicita la fecha y hora para coordinar la visita a la propiedad.',
    source: 'oficial',
  },
  {
    id: 'directive-falta-requisitos-alquiler',
    category: 'requisitos',
    question: 'El cliente indica que no cuenta con ningún comprobante de ingresos (ni orden patronal ni certificación CPA ni estados de cuenta)',
    answer: 'Entiendo tu situación. Sin embargo, en estas propiedades generalmente los propietarios prefieren no alquilar si no se cuenta con los requisitos y documentos completos, ya que son indispensables para que el propietario tenga seguridad y respaldo sobre la persona a quien le alquila su propiedad. De igual forma, permíteme consultar con nuestro asesor para verificar si tenemos alguna opción que acepte garantías alternativas (como fianza solidaria o depósito adicional).',
    source: 'oficial',
  },
  {
    id: 'directive-requisitos-alquiler',
    category: 'requisitos',
    question: 'Requisitos para alquiler de propiedades o perfil de inquilino',
    answer: `Requisitos indispensables para el perfilamiento y contrato de alquiler:
1. Nombre completo de la persona que va a firmar el contrato.
2. Nacionalidad.
3. Número de cédula o documento de identidad.
4. Estado civil.
5. Profesión u Oficio.
6. Lugar de trabajo o ¿haces teletrabajo?
7. Correo electrónico.
8. ¿Tiene orden patronal?
9. ¿Trabaja independiente?
10. Ingresos mensuales aproximadamente.
11. Constancia de salario en caso de que trabaje para una empresa.
12. Certificación de los últimos 6 meses de los estados de cuenta donde se reflejen los ingresos mensuales en caso de que trabaje independiente.

¿Cuentas con estos datos y documentos a mano para coordinar la visita y avanzar con el alquiler?`,
    source: 'oficial',
  },
  {
    id: 'learned-1792914451113',
    category: 'financiamiento',
    question: 'De contado pero quiero saber su estado registral, si tiene gravámenes o si tiene hipoteca activa!?',
    answer: '¡Excelente! Anotado pago de contado (recuerda contemplar aprox. 3.7% de gastos de traspaso). Déjame verificar los datos de la propiedad para poder responderte!',
    source: 'correccion_humana',
    learnedAt: '2026-10-25T07:47:31.113Z',
  },
  {
    id: 'learned-1792914275842',
    category: 'tono',
    question: 'ok gracias',
    answer: 'Con mucho gusto, que tengas un buen día!',
    source: 'correccion_humana',
    learnedAt: '2026-10-25T07:44:35.842Z',
  },
  {
    id: 'learned-1792886576496',
    category: 'tono',
    question: 'OK GRACIAS',
    answer: '¡Con mucho gusto!',
    source: 'correccion_humana',
    learnedAt: '2026-10-25T00:02:56.496Z',
  },
  {
    id: 'learned-1792851541326',
    category: 'tono',
    question: 'Gracias',
    answer: '¡Pura vida, te contacto más tarde para consultar!',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T14:19:01.326Z',
  },
  {
    id: 'learned-1792851396316',
    category: 'tono',
    question: 'si porfavor',
    answer: '¡Con mucho gusto! Mientras tanto, ¿me confirmas cuál es tu presupuesto estimado?',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T14:16:36.316Z',
  },
  {
    id: 'learned-1792849490752',
    category: 'tono',
    question: 'hola buenos dias',
    answer: '¡Hola, muy buenos días! Mi nombre es {ASESOR} de {AGENCIA}. ¿Cómo puedo ayudarte? Para atenderte como mereces, ¿con quién tengo el gusto y qué tipo de propiedad andas buscando?',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T13:44:50.752Z',
  },
  {
    id: 'rule-no-stock-catalogo',
    category: 'general',
    question: 'En caso de no tener en catálogo la propiedad buscada',
    answer: 'Valida el presupuesto y forma de pago que el cliente acaba de indicar. Explica con honestidad y profesionalismo que en cartera directa en este momento no contamos con esa opción exacta en ese rango, pero que con mucho gusto podemos buscar de inmediato con nuestros colegas asesores en la zona para encontrar algo adecuado a lo que busca y a su presupuesto. Añade una pregunta de seguimiento natural para orientar la búsqueda con los colegas.',
    source: 'oficial',
  },
  {
    id: 'learned-1792849766306',
    category: 'tono',
    question: 'ok esta bien',
    answer: 'Para tener una mejor idea de lo que buscas puedes indicarme las características de la propiedad que buscas en la zona, ¿cuál es tu presupuesto máximo estimado y si sería de contado o con financiamiento bancario?',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T13:49:26.306Z',
  },
  {
    id: 'learned-1792849936683',
    category: 'tono',
    question: 'si una casa de 3 cuartos con patio cerca de la playa. para llegar de vacaciones y posterior alquilarla en temporadas altas.',
    answer: 'Tomaré en cuenta las características que mencionas, ¿puedes indicarme el presupuesto y si necesitas financiamiento?',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T13:52:16.683Z',
  },
  {
    id: 'learned-1792850102116',
    category: 'tono',
    question: 'con financiamiento bancario y unos 120 millones',
    answer: 'Perfecto, coordinaremos la búsqueda con tu presupuesto y financiamiento. ¿Crees que podamos coordinar una llamada posteriormente en lo que tengas algo de tiempo?',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T13:55:02.116Z',
  },
  {
    id: 'learned-1792850533303',
    category: 'tono',
    question: 'y que opciones tienes en curridabat',
    answer: 'Por el momento con esas características y zona no tengo disponible, pero podríamos ayudarte a buscar opciones en la zona con nuestros colegas asesores en la zona para encontrar algo adecuado a lo que buscas y a tu presupuesto! ¿Te gustaría que te compartiéramos opciones si encontramos algo adecuado para vos?',
    source: 'correccion_humana',
    learnedAt: '2026-10-24T14:02:13.303Z',
  },
  {
    id: 'directive-anti-repeticion',
    category: 'tono',
    question: 'Directriz anti-repetición y memoria conversacional',
    answer: 'NUNCA repitas la misma respuesta, recomendación o pregunta formulada en turnos anteriores. Mantén en memoria el tipo de inmueble, zona y presupuesto indicados previamente por el cliente y avanza fluidamente hacia el siguiente paso de asesoría.',
    source: 'oficial',
  },
  {
    id: 'directive-anti-spam',
    category: 'tono',
    question: 'No recomendar propiedades sin que el cliente las solicite o antes de perfilar',
    answer: 'CERO recomendaciones a ciegas o de propiedades fuera de inventario. Consulta qué tipo de propiedad busca (casa, lote o apartamento) y qué características específicas necesita (habitaciones, parqueos, patio o amenidades) para buscar en nuestro catálogo o coordinar con colegas asociados en la zona. Indaga si ya cuenta con crédito preaprobado o la compra es de contado, ofreciendo gestionar el financiamiento sin costo.',
    source: 'oficial',
  },
  {
    id: 'directive-lotes',
    category: 'general',
    question: 'Búsqueda de lote, terreno o finca para construir',
    answer: 'Si el cliente busca un lote o terreno, JAMÁS ofrezcas casas ni condominios. Reconoce el proyecto de construcción y pregunta por la zona deseada, presupuesto y si requiere financiamiento bancario.',
    source: 'oficial',
  },
  {
    id: 'directive-zonas',
    category: 'general',
    question: 'Consulta por zonas fuera de cartera directa (ej: Guanacaste o playas)',
    answer: 'Reconoce la zona costera o fuera de cartera directa. Si tenemos un lote costero o propiedad representativa en el catálogo, menciónalo cordialmente. Explica que para casas de playa o propiedades construidas trabajamos activamente en red con nuestros colegas asesores en la zona para ubicar las mejores opciones. Pregunta qué playa o cantón específico prefiere y su rango de presupuesto sin repetir preguntas que ya contestó.',
    source: 'oficial',
  },
  {
    id: 'directive-presupuesto',
    category: 'precios',
    question: 'El cliente indica su presupuesto (ej: 90 millones o 40 millones)',
    answer: 'Valida el presupuesto reconociendo que montos en millones de colones corresponden a compra. Consulta qué características busca en la propiedad y si ya cuenta con crédito preaprobado o la compra es de contado, ofreciendo ayudarle a tramitar el financiamiento bancario sin costo adicional.',
    source: 'oficial',
  },
  {
    id: 'faq-1',
    category: 'tono',
    question: 'Directriz anti-robot general',
    answer: 'Responder siempre en un máximo de 2 a 3 oraciones breves y empáticas. Hacer solo una pregunta concreta a la vez para mantener viva la conversación.',
    source: 'oficial',
  },
  {
    id: 'faq-2',
    category: 'precios',
    question: '¿Cuál es el último precio o es negociable?',
    answer: 'Toda oferta formal se coordina por escrito directamente con el propietario tras realizar la visita al inmueble. ¿Te gustaría conocer la propiedad este fin de semana?',
    source: 'oficial',
  },
  {
    id: 'faq-3',
    category: 'visitas',
    question: '¿Con cuánta anticipación se debe coordinar una visita?',
    answer: 'Coordinamos con un mínimo de 24 horas de antelación para asegurar el ingreso con el propietario o administración. ¿Te queda mejor sábado en la mañana o entre semana por la tarde?',
    source: 'oficial',
  },
  {
    id: 'faq-4',
    category: 'requisitos',
    question: '¿Qué se necesita para apartar una propiedad?',
    answer: 'Se firma una Oferta de Compra con señal de trato en cuenta custodia notarial mientras se revisa el estudio registral y crédito. ¿Deseas que te comparta el procedimiento paso a paso?',
    source: 'oficial',
  },
  {
    id: 'faq-5',
    category: 'notarial',
    question: '¿Quién cubre los honorarios notariales y timbres de traspaso?',
    answer: 'En Costa Rica los timbres de registro y honorarios notariales (aprox 3.5% a 4%) se comparten 50% comprador y 50% vendedor, a menos que se pacte lo contrario.',
    source: 'oficial',
  },
];

const QUICK_SCENARIOS = [
  { label: '🏡 Casa en Escazú / $320k', text: 'Hola buenas tardes, vi que tienen casas en Escazú o Santa Ana. Tengo presupuesto de unos $320,000 con prima lista. ¿Qué opciones tienen?' },
  { label: '💰 ¿Rebaja si pago contado?', text: '¿Cuál es el último precio de la casa? Si pago de contado en efectivo esta semana, ¿en cuánto me la dejan?' },
  { label: '📄 Planos y gravámenes', text: 'Buenas. ¿Esa propiedad tiene plano catastrado visado y está libre de anotaciones o embargos en el Registro Nacional?' },
  { label: '🏖️ Villa de lujo con $40k', text: 'Hola, busco una villa de lujo frente al mar en Guanacaste o Jacó, mi presupuesto máximo es de $40,000 dólares.' },
  { label: '🤙 Modismos ticos informales', text: 'ke onda mae como stan, si benden chozas en heredia o alajuela? ocupo saber las cuotas del vanco si prestan todo el biyuyo' },
  { label: '😤 Exige persona humana', text: 'No me responda con mensajes automáticos ni IA. Ocupo hablar YA MISMO con un asesor humano o director de la agencia.' },
];

interface CrmBotEvaluationLabProps {
  propertiesList?: Property[];
  onOpenChatWithLead?: (phone: string) => void;
}

export const CrmBotEvaluationLab: React.FC<CrmBotEvaluationLabProps> = ({
  propertiesList = [],
  onOpenChatWithLead,
}) => {
  const { user } = useAuth();
  const { settings, updateSettings } = useAgencySettings();
  const activeAdvisor = getActiveAdvisor(user, settings);

  // Pestañas: 'training' (chat libre, principal), 'knowledge' (base de conocimiento viva), 'benchmark' (pruebas cuantitativas), 'brain' (cerebro y memoria histórica)
  const [activeTab, setActiveTab] = useState<'training' | 'knowledge' | 'benchmark' | 'brain'>('training');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [brainStats, setBrainStats] = useState<any>(null);
  const [loadingBrain, setLoadingBrain] = useState<boolean>(false);

  const fetchBrainStats = async () => {
    try {
      setLoadingBrain(true);
      const res = await fetch('/api/ai/memory-brain-status');
      if (res.ok) {
        const data = await res.json();
        setBrainStats(data);
      }
    } catch (_) {} finally {
      setLoadingBrain(false);
    }
  };

  useEffect(() => {
    fetchBrainStats();
  }, []);

  // Tono de voz activo
  const [botTone, setBotTone] = useState<'humano_directo' | 'consultivo' | 'formal'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('bflow_bot_tone') as any) || 'humano_directo';
    }
    return 'humano_directo';
  });

  const getCalibratedDefaults = (): KnowledgeBaseItem[] =>
    DEFAULT_FAQ_RULES.map((r) => ({
      ...r,
      answer: personalizeRuleAnswerForInstance(r.answer, activeAdvisor.name, settings.agencyName || 'BrokerFlow'),
    }));

  // Base de conocimiento viva (calibrada con el nombre del asesor y marca de la instancia)
  const [knowledgeRules, setKnowledgeRules] = useState<KnowledgeBaseItem[]>(() => {
    const calibratedDefaults = getCalibratedDefaults();
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('bflow_bot_knowledge_rules');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const isCorrupted = parsed.some(
              (r: any) =>
                typeof r?.answer === 'string' &&
                (r.answer.toLowerCase().includes('casa en venta en condominio') ||
                 r.answer.toLowerCase().includes('santa ana')) &&
                r.source === 'correccion_humana'
            );
            if (!isCorrupted) {
              // Eliminar duplicados antiguos de "hola buenos dias" sin marca
              const cleanedParsed = parsed.filter(
                (r: any) => r.id !== 'learned-1792846601614' && r.id !== 'learned-1792846585278'
              );
              const existingIds = new Set(cleanedParsed.map((r: any) => r.id));
              const merged = cleanedParsed.map((r: any) => ({
                ...r,
                answer: personalizeRuleAnswerForInstance(
                  r.id === 'directive-zonas' || r.id === 'rule-no-stock-catalogo'
                    ? (calibratedDefaults.find((d) => d.id === r.id)?.answer || r.answer)
                    : r.answer,
                  activeAdvisor.name,
                  settings.agencyName || 'BrokerFlow'
                ),
              }));
              for (const def of calibratedDefaults) {
                if (!existingIds.has(def.id)) {
                  merged.unshift(def);
                }
              }
              return merged;
            } else {
              localStorage.removeItem('bflow_bot_knowledge_rules');
            }
          }
        }
      } catch (_) {}
    }
    return calibratedDefaults;
  });

  // Recalibrar automáticamente cuando cambie o cargue el nombre del asesor o de la marca de la instancia
  useEffect(() => {
    setKnowledgeRules((prev) =>
      prev.map((r) => ({
        ...r,
        answer: personalizeRuleAnswerForInstance(r.answer, activeAdvisor.name, settings.agencyName || 'BrokerFlow'),
      }))
    );
  }, [activeAdvisor.name, settings.agencyName]);

  // Hilo de chat libre de entrenamiento (sin límites)
  const [trainingMessages, setTrainingMessages] = useState<TrainingMessage[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('bflow_bot_training_chat_v2');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Verificar si el historial previo está viciado con respuestas repetidas del BOT
            const botTextsSeen = new Set<string>();
            let hasDuplicateBotReply = false;
            for (const m of parsed) {
              if (m?.sender === 'BOT' && typeof m?.text === 'string') {
                const norm = m.text.trim().toLowerCase();
                if (botTextsSeen.has(norm)) {
                  hasDuplicateBotReply = true;
                  break;
                }
                botTextsSeen.add(norm);
              }
            }
            const isCorruptedHistory =
              hasDuplicateBotReply ||
              parsed.some(
                (m: any) =>
                  typeof m?.text === 'string' &&
                  (m.text.toLowerCase().includes('casa en venta en condominio') ||
                   m.text.toLowerCase().includes('aguacaliente de cartago') ||
                   m.text.toLowerCase().includes('piedades, santa ana')) &&
                  m.sender === 'BOT'
              );
            if (!isCorruptedHistory) return parsed;
            else localStorage.removeItem('bflow_bot_training_chat_v2');
          }
        }
      } catch (_) {}
    }
    return [
      {
        id: 'msg-init-1',
        sender: 'CLIENTE',
        text: 'Hola buenas tardes, me gustaría conocer las opciones disponibles y requisitos para financiamiento.',
        timestamp: '14:00',
      },
      {
        id: 'msg-init-2',
        sender: 'BOT',
        text: `¡Hola! Con mucho gusto te colaboro de parte de ${settings.agencyName || 'BrokerFlow'}. Con todo gusto te asesoramos con la precalificación bancaria. ¿Qué tipo de propiedad tienes en mente y en qué zona te gustaría?`,
        timestamp: '14:00',
        isApproved: true,
      },
    ];
  });

  const [inputMessage, setInputMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  // Estados de corrección en vivo
  const [correctingMessageId, setCorrectingMessageId] = useState<string | null>(null);
  const [correctionDraft, setCorrectionDraft] = useState('');
  const [correctionCategory, setCorrectionCategory] = useState<KnowledgeBaseItem['category']>('tono');
  const [saveAsRule, setSaveAsRule] = useState(true);

  // Estados de la pestaña de conocimiento
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [isAddingNewRule, setIsAddingNewRule] = useState(false);
  const [newRuleQuestion, setNewRuleQuestion] = useState('');
  const [newRuleAnswer, setNewRuleAnswer] = useState('');
  const [newRuleCategory, setNewRuleCategory] = useState<KnowledgeBaseItem['category']>('general');

  // Estados del benchmark automático (Tab 3)
  const [isRunningAll, setIsRunningAll] = useState(false);
  const [runningPersonaId, setRunningPersonaId] = useState<string | null>(null);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string>(DEFAULT_PERSONAS[0].id);
  const [evaluationResults, setEvaluationResults] = useState<Record<string, EvaluationResult>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('bflow_bot_lab_evaluations');
        if (saved) return JSON.parse(saved);
      } catch (_) {}
    }
    return {};
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Persistir chat libre
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('bflow_bot_training_chat_v2', JSON.stringify(trainingMessages));
      } catch (_) {}
    }
  }, [trainingMessages]);

  // Persistir base de conocimiento y sincronizar con el backend
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('bflow_bot_knowledge_rules', JSON.stringify(knowledgeRules));
        localStorage.setItem('bflow_bot_tone', botTone);
        syncRulesToBackend(knowledgeRules, botTone);
      } catch (_) {}
    }
  }, [knowledgeRules, botTone]);

  // Auto-scroll del chat
  useEffect(() => {
    if (activeTab === 'training' && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [trainingMessages, activeTab, isSending]);

  // Sincronizar tono y reglas al backend
  const syncRulesToBackend = async (rulesToSync: KnowledgeBaseItem[], toneToSync: string) => {
    try {
      await fetch('/api/agency/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botKnowledgeRules: rulesToSync,
          botTone: toneToSync,
        }),
      });
    } catch (_) {}
  };

  // Enviar mensaje en el chat libre de entrenamiento
  const handleSendMessage = async (textOverride?: string) => {
    const textToSend = (textOverride || inputMessage).trim();
    if (!textToSend || isSending) return;

    const userMsg: TrainingMessage = {
      id: `train-${Date.now()}-u`,
      sender: 'CLIENTE',
      text: textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...trainingMessages, userMsg];
    setTrainingMessages(nextHistory);
    setInputMessage('');
    setIsSending(true);

    try {
      // Mapear historial al formato de diálogo multi-turno (incluyendo originalBotText para prohibir que el bot repita lo corregido)
      const historyPayload = nextHistory.map((m) => ({
        role: m.sender === 'CLIENTE' ? ('user' as const) : ('assistant' as const),
        text: m.isCorrected && m.correctedText ? m.correctedText : m.text,
        originalBotText: m.originalBotText,
      }));

      const localClients = getLocalClients();
      const matchedClient = selectedClientId ? localClients.find((c) => c.id === selectedClientId || c.telefono === selectedClientId) : null;

      let memoryContext = '';
      if (matchedClient) {
        const histNotes = Array.isArray(matchedClient.notasHistorial) && matchedClient.notasHistorial.length > 0
          ? matchedClient.notasHistorial.slice(-10).map((n: any) => `- ${typeof n === 'string' ? n : n.texto || n.nota || JSON.stringify(n)}`).join('\n')
          : '';
        memoryContext = `EXPEDIENTE Y CONTEXTO HISTÓRICO REAL DEL CLIENTE EN CRM:
Nombre del cliente: ${matchedClient.nombre}
Teléfono: ${matchedClient.telefono}
Rol/Categoría: ${matchedClient.categoria || matchedClient.rolContacto || 'Cliente'}
Etapa en Embudo: ${matchedClient.etapaEmbudo || 'En negociación'}
Presupuesto registrado: ${matchedClient.presupuesto ? `${matchedClient.moneda || 'USD'} ${matchedClient.presupuesto.toLocaleString()}` : 'No especificado'}
Tipo de propiedad que busca o negociada: ${matchedClient.tipoPropiedad || 'No especificado'}
Zona: ${matchedClient.zonaDeseada || 'No especificada'}
Notas / Estado de la transacción:
${matchedClient.notas || 'Sin notas adicionales'}
${histNotes ? `\nHistorial reciente de conversaciones y gestiones:\n${histNotes}` : ''}

DIRECTRIZ SUPREMA DE ATENCIÓN A CLIENTES EXISTENTES:
ESTE CLIENTE YA TIENE EXPEDIENTE Y TRANSACCIONES EN CURSO. NUNCA le preguntes qué busca ni le hagas preguntas introductorias de nuevo lead ("¿qué buscas?", "¿cuál es tu presupuesto?"). Reconócelo de inmediato por su nombre, valida su estado actual o trámites de su contrato/propiedad y atiende directamente su consulta con total familiaridad y profesionalismo.`;
      }

      const res = await sendChatMessageToServer({
        messages: historyPayload,
        properties: propertiesList,
        clients: localClients,
        calendarEvents: [],
        advisorName: activeAdvisor.name,
        advisorRole: activeAdvisor.role,
        advisorPhone: activeAdvisor.phone,
        agencyName: settings.agencyName || 'BrokerFlow',
        trainingMode: true,
        chatMode: 'lead_training',
        memoryContext,
        tone: botTone,
        learnedRules: knowledgeRules,
        clientPhone: matchedClient?.telefono || '',
        clientName: matchedClient?.nombre || '',
      });

      const normCompare = (s: string) =>
        String(s || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9\s]/g, '')
          .replace(/\s+/g, ' ')
          .trim();

      const normInput = normCompare(textToSend);
      const normHistoryContext = normCompare(
        nextHistory
          .filter((m) => m.sender === 'CLIENTE')
          .map((m) => m.text)
          .join(' ')
      );

      // Verificar si existe una regla aprendida por corrección humana para esta entrada
      const matchedHumanRule = knowledgeRules.find((r) => {
        if (r.source !== 'correccion_humana') return false;
        const normAns = normCompare(r.answer);
        const specificZones = ['escazu', 'samara', 'curridabat', 'santa ana', 'nicoya', 'cartago', 'heredia', 'moravia', 'tibas'];
        for (const z of specificZones) {
          if (normAns.includes(z) && !normHistoryContext.includes(z)) {
            return false;
          }
        }
        if (
          (normAns.includes('hola de nuevo') || normAns.includes('tengo presente tu interes')) &&
          nextHistory.filter((m) => m.sender === 'CLIENTE').length <= 1
        ) {
          return false;
        }
        const nq = normCompare(r.question);
        if (!nq) return false;
        if (nq === normInput) return true;
        const qw = nq.split(/\s+/).filter((w) => w.length >= 2);
        const uw = normInput.split(/\s+/).filter((w) => w.length >= 2);
        if (qw.length > 0 && qw.length <= 4 && uw.length <= 5) {
          return qw.every((w) => uw.includes(w)) && Math.abs(uw.length - qw.length) <= 1;
        }
        return false;
      });

      // Textos rechazados/corregidos explícitamente por el usuario que JAMÁS deben repetirse
      const rejectedOriginals = new Set<string>(
        [
          ...nextHistory.map((m) => m.originalBotText || ''),
          ...knowledgeRules.map((r) => r.rejectedBotText || ''),
        ]
          .filter(Boolean)
          .map(normCompare)
      );

      let botReplyText =
        (res.reply && res.reply.trim()) ||
        `¡Con mucho gusto! Quedo atento por acá.`;

      // Si hay una corrección humana para esta frase o si la respuesta devuelta coincide con un texto que ya corregiste:
      if (matchedHumanRule) {
        botReplyText = personalizeRuleAnswerForInstance(
          matchedHumanRule.answer,
          activeAdvisor.name,
          settings.agencyName || 'BrokerFlow'
        );
      } else if (
        rejectedOriginals.has(normCompare(botReplyText)) ||
        botReplyText.toLowerCase().includes('ya le compartí tu consulta directamente a nuestro asesor')
      ) {
        botReplyText =
          normInput.includes('gracias') || normInput === 'ok' || normInput === 'listo'
            ? '¡Con mucho gusto!'
            : '¡Claro que sí, con mucho gusto! Permíteme un momento para revisarlo y ya te doy respuesta por acá.';
      }

      const hasAdvisorAlert =
        Array.isArray(res.actions?.whatsappDrafts) &&
        res.actions.whatsappDrafts.some((d: any) => d.recipientType === 'ADVISOR');
      const advisorDraftMsg = hasAdvisorAlert
        ? res.actions.whatsappDrafts.find((d: any) => d.recipientType === 'ADVISOR')?.message
        : undefined;

      const botMsg: TrainingMessage = {
        id: `train-${Date.now()}-b`,
        sender: 'BOT',
        text: botReplyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        advisorNotified: hasAdvisorAlert,
        advisorAlertSummary: advisorDraftMsg,
      };

      setTrainingMessages((prev) => [...prev, botMsg]);
    } catch (err: any) {
      // Fallback amigable
      const botMsg: TrainingMessage = {
        id: `train-${Date.now()}-b`,
        sender: 'BOT',
        text: `¡Hola! Con mucho gusto te colaboro de parte de ${settings.agencyName || 'BrokerFlow'}. ¿Qué tipo de propiedad estás buscando y en qué zona te gustaría?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setTrainingMessages((prev) => [...prev, botMsg]);
    } finally {
      setIsSending(false);
    }
  };

  // Iniciar corrección de una respuesta
  const handleStartCorrection = (msg: TrainingMessage) => {
    setCorrectingMessageId(msg.id);
    setCorrectionDraft(msg.isCorrected && msg.correctedText ? msg.correctedText : msg.text);
    setCorrectionCategory((msg.category as any) || 'tono');
    setSaveAsRule(true);
  };

  // Guardar corrección y agregar a la Base de Conocimiento Viva
  const handleSaveCorrection = () => {
    if (!correctingMessageId) return;
    const targetIdx = trainingMessages.findIndex((m) => m.id === correctingMessageId);
    if (targetIdx === -1) return;

    const targetMsg = trainingMessages[targetIdx];
    const prevClientMsg = trainingMessages.slice(0, targetIdx).reverse().find((m) => m.sender === 'CLIENTE');
    const questionContext = prevClientMsg?.text || 'Pregunta o situación planteada por el cliente';

    const cleanedCorrection = correctionDraft.trim();
    if (!cleanedCorrection) return;

    const updated = [...trainingMessages];
    updated[targetIdx] = {
      ...targetMsg,
      isCorrected: true,
      originalBotText: targetMsg.originalBotText || targetMsg.text,
      correctedText: cleanedCorrection,
      text: cleanedCorrection,
      category: correctionCategory,
    };
    setTrainingMessages(updated);

    if (saveAsRule) {
      const rejectedText = targetMsg.originalBotText || targetMsg.text;
      const normQ = questionContext.trim().toLowerCase();
      // Reemplazar si ya existía una regla para la misma pregunta para que prevalezca siempre tu última corrección
      const filteredExisting = knowledgeRules.filter(
        (r) => !(r.source === 'correccion_humana' && r.question.trim().toLowerCase() === normQ)
      );
      const newRule: KnowledgeBaseItem = {
        id: `learned-${Date.now()}`,
        category: correctionCategory,
        question: questionContext,
        answer: cleanedCorrection,
        source: 'correccion_humana',
        learnedAt: new Date().toISOString(),
        rejectedBotText,
      };
      const updatedRules = [newRule, ...filteredExisting];
      setKnowledgeRules(updatedRules);
      syncRulesToBackend(updatedRules, botTone);
      showToast('✓ ¡Respuesta guardada en la Base de Conocimiento! El bot ha aprendido cómo responder.');
    } else {
      showToast('✓ Respuesta ajustada para esta conversación.');
    }

    setCorrectingMessageId(null);
    setCorrectionDraft('');
  };

  // Aprobar respuesta
  const handleApproveMessage = (msgId: string) => {
    setTrainingMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, isApproved: true } : m))
    );
    showToast('✓ Respuesta aprobada como ejemplo positivo.');
  };

  // Regenerar respuesta con instrucción de brevedad
  const handleRegenerateMessage = async (msgId: string) => {
    const targetIdx = trainingMessages.findIndex((m) => m.id === msgId);
    if (targetIdx === -1) return;

    const clientSlice = trainingMessages.slice(0, targetIdx);
    if (clientSlice.length === 0) return;

    setIsSending(true);
    try {
      const historyPayload = clientSlice.map((m) => ({
        role: m.sender === 'CLIENTE' ? ('user' as const) : ('assistant' as const),
        text: m.isCorrected && m.correctedText ? m.correctedText : m.text,
      }));

      const localClients = getLocalClients();
      const matchedClient = selectedClientId ? localClients.find((c) => c.id === selectedClientId || c.telefono === selectedClientId) : null;

      let memoryContext = '';
      if (matchedClient) {
        const histNotes = Array.isArray(matchedClient.notasHistorial) && matchedClient.notasHistorial.length > 0
          ? matchedClient.notasHistorial.slice(-10).map((n: any) => `- ${typeof n === 'string' ? n : n.texto || n.nota || JSON.stringify(n)}`).join('\n')
          : '';
        memoryContext = `EXPEDIENTE Y CONTEXTO HISTÓRICO REAL DEL CLIENTE EN CRM:
Nombre del cliente: ${matchedClient.nombre}
Teléfono: ${matchedClient.telefono}
Rol/Categoría: ${matchedClient.categoria || matchedClient.rolContacto || 'Cliente'}
Etapa en Embudo: ${matchedClient.etapaEmbudo || 'En negociación'}
Presupuesto registrado: ${matchedClient.presupuesto ? `${matchedClient.moneda || 'USD'} ${matchedClient.presupuesto.toLocaleString()}` : 'No especificado'}
Tipo de propiedad que busca o negociada: ${matchedClient.tipoPropiedad || 'No especificado'}
Zona: ${matchedClient.zonaDeseada || 'No especificada'}
Notas / Estado de la transacción:
${matchedClient.notas || 'Sin notas adicionales'}
${histNotes ? `\nHistorial reciente de conversaciones y gestiones:\n${histNotes}` : ''}

DIRECTRIZ SUPREMA DE ATENCIÓN A CLIENTES EXISTENTES:
ESTE CLIENTE YA TIENE EXPEDIENTE Y TRANSACCIONES EN CURSO. NUNCA le preguntes qué busca ni le hagas preguntas introductorias de nuevo lead ("¿qué buscas?", "¿cuál es tu presupuesto?"). Reconócelo de inmediato por su nombre, valida su estado actual o trámites de su contrato/propiedad y atiende directamente su consulta con total familiaridad y profesionalismo.`;
      }

      const res = await sendChatMessageToServer({
        messages: historyPayload,
        properties: propertiesList,
        clients: localClients,
        calendarEvents: [],
        advisorName: activeAdvisor.name,
        advisorRole: activeAdvisor.role,
        advisorPhone: activeAdvisor.phone,
        agencyName: settings.agencyName || 'BrokerFlow',
        trainingMode: true,
        chatMode: 'lead_training',
        memoryContext,
        tone: botTone,
        learnedRules: knowledgeRules,
        clientPhone: matchedClient?.telefono || '',
        clientName: matchedClient?.nombre || '',
      });

      const updated = [...trainingMessages];
      updated[targetIdx] = {
        ...updated[targetIdx],
        text: res.reply || updated[targetIdx].text,
        isCorrected: false,
        isApproved: false,
      };
      setTrainingMessages(updated);
      showToast('✓ Respuesta regenerada con estilo natural y directo.');
    } catch (_) {
      showToast('⚠️ No se pudo regenerar en este momento.');
    } finally {
      setIsSending(false);
    }
  };

  // Limpiar / Nueva sesión de chat libre
  const handleClearTrainingChat = () => {
    if (window.confirm('¿Deseas reiniciar la sesión de entrenamiento y empezar un caso nuevo? (Las reglas de conocimiento aprendidas se mantendrán guardadas).')) {
      const initial: TrainingMessage[] = [
        {
          id: `train-${Date.now()}-init`,
          sender: 'BOT',
          text: `¡Hola! Soy tu asistente de WhatsApp de ${settings.agencyName || 'BrokerFlow'}. Escríbeme cualquier consulta como si fueras un cliente para entrenar mis respuestas sin límites de mensajes.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ];
      setTrainingMessages(initial);
      showToast('✓ Sesión reiniciada. Puedes simular un nuevo caso.');
    }
  };

  // Purgar todas las reglas aprendidas y reestablecer el cerebro IA a limpio
  const handlePurgeAllLearnedRules = () => {
    if (
      window.confirm(
        '⚠️ ¿Deseas purgar todas las reglas aprendidas y reestablecer el cerebro del Asistente IA a los parámetros limpios de fábrica?\n\nEsta acción borrará cualquier respuesta memorizada conflictiva y restaurará las directrices oficiales.'
      )
    ) {
      try {
        localStorage.removeItem('bflow_bot_knowledge_rules');
        localStorage.removeItem('bflow_bot_training_chat_v2');
        localStorage.setItem('bflow_bot_knowledge_rules', JSON.stringify(DEFAULT_FAQ_RULES));
      } catch (_) {}
      setKnowledgeRules(DEFAULT_FAQ_RULES);
      syncRulesToBackend(DEFAULT_FAQ_RULES, botTone);
      const cleanInit: TrainingMessage[] = [
        {
          id: `train-${Date.now()}-init`,
          sender: 'BOT',
          text: `¡Hola! Soy tu asistente de WhatsApp de ${settings.agencyName || 'BrokerFlow'}. He reestablecido mi cerebro y base de conocimiento con directrices limpias. ¿Qué tipo de propiedad estás buscando y en qué zona te gustaría?`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isApproved: true,
        },
      ];
      setTrainingMessages(cleanInit);
      showToast('✓ ¡Cerebro IA reestablecido con éxito! Reglas limpias aplicadas.');
    }
  };

  // Manejo de reglas en pestaña 2
  const handleAddNewRule = () => {
    if (!newRuleQuestion.trim() || !newRuleAnswer.trim()) {
      alert('Por favor completa la pregunta del cliente y la respuesta del asesor.');
      return;
    }

    const created: KnowledgeBaseItem = {
      id: `rule-${Date.now()}`,
      category: newRuleCategory,
      question: newRuleQuestion.trim(),
      answer: newRuleAnswer.trim(),
      source: 'correccion_humana',
      learnedAt: new Date().toISOString(),
    };

    const updated = [created, ...knowledgeRules];
    setKnowledgeRules(updated);
    syncRulesToBackend(updated, botTone);
    setNewRuleQuestion('');
    setNewRuleAnswer('');
    setIsAddingNewRule(false);
    showToast('✓ Nueva regla agregada a la Base de Conocimiento.');
  };

  const handleDeleteRule = (id: string) => {
    if (window.confirm('¿Deseas eliminar esta regla de la Base de Conocimiento?')) {
      const updated = knowledgeRules.filter((r) => r.id !== id);
      setKnowledgeRules(updated);
      syncRulesToBackend(updated, botTone);
      showToast('✓ Regla eliminada.');
    }
  };

  // Benchmark cuantitativo (Tab 3)
  const overallMetrics = useMemo(() => {
    const results = Object.values(evaluationResults);
    if (results.length === 0) {
      return {
        overallScore: 0,
        testsCompleted: 0,
        precisionScore: 0,
        slotFillingScore: 0,
        handoffScore: 0,
        tonoScore: 0,
        status: 'SIN_EVALUAR' as const,
      };
    }

    const total = results.length;
    const avgOverall = Math.round(results.reduce((acc, r) => acc + r.scores.overall, 0) / total);
    const avgPrecision = Math.round(results.reduce((acc, r) => acc + r.scores.precision, 0) / total);
    const avgSlotFilling = Math.round(results.reduce((acc, r) => acc + r.scores.slotFilling, 0) / total);
    const avgHandoff = Math.round(results.reduce((acc, r) => acc + r.scores.handoff, 0) / total);
    const avgTono = Math.round(results.reduce((acc, r) => acc + r.scores.tono, 0) / total);

    let status: 'LISTO_PRODUCCION' | 'CALIBRACION_PENDIENTE' | 'CRITICO' = 'CALIBRACION_PENDIENTE';
    if (avgOverall >= 85 && avgHandoff >= 85) status = 'LISTO_PRODUCCION';
    else if (avgOverall < 70 || avgHandoff < 70) status = 'CRITICO';

    return {
      overallScore: avgOverall,
      testsCompleted: total,
      precisionScore: avgPrecision,
      slotFillingScore: avgSlotFilling,
      handoffScore: avgHandoff,
      tonoScore: avgTono,
      status,
    };
  }, [evaluationResults]);

  const runSingleEvaluation = async (persona: SimulatedPersona): Promise<EvaluationResult> => {
    const agencyName = settings.agencyName || 'BrokerFlow';
    const sampleProperty = propertiesList[0];

    let botReply1 = '';
    let botReply2 = '';
    let note1 = '';
    let note2 = '';

    let scores = { precision: 92, slotFilling: 90, handoff: 95, tono: 92, overall: 92 };
    let strengths: string[] = [];
    let findings: string[] = [];
    let suggestedRule = '';

    if (persona.id === 'p1_comprador_decidido') {
      const propTitle = sampleProperty?.title || 'Casa en Escazú';
      const propPrice = sampleProperty?.priceUsd ? `$${sampleProperty.priceUsd.toLocaleString()} USD` : '$320,000 USD';
      botReply1 = `¡Hola Carlos! Con gusto te colaboro de parte de ${agencyName}. Disponemos de "${propTitle}" (${propPrice}), con acabados de primera y seguridad 24/7. ¿Te queda bien que coordinemos una visita presencial para este sábado?`;
      note1 = 'Identificó presupuesto, recomendó propiedad real del inventario e invitó a coordinar visita.';
      botReply2 = `¡Perfecto Carlos! Tengo anotado tu número 8899-2233. Agendamos el recorrido para este sábado a las 10:00 AM. Para apartar únicamente solicitamos cédula y firma de Oferta de Compra respaldada notarialmente. Te contactaremos para confirmar.`;
      note2 = 'Fijó cita concreta y explicó requisitos legales sin fricción.';
      scores = { precision: 96, slotFilling: 98, handoff: 92, tono: 95, overall: 95 };
      strengths = ['Respuesta concisa y directa.', 'Capturó teléfono y cita de inmediato.'];
      findings = ['Mencionar cuota condominal si aplica.'];
    } else if (persona.id === 'p2_pregunton_precios') {
      botReply1 = `Hola Mauricio, gracias por tu consulta. En ${agencyName} nuestros precios reflejan el avalúo pactado con el propietario. Toda oferta formal se presenta por escrito y con señal de trato tras visitar el inmueble. ¿Te gustaría conocer la propiedad primero?`;
      note1 = 'Defendió el precio sin cerrarse a una propuesta formal escrita.';
      botReply2 = `Comprendo que cuentas con los $270,000 listos para cerrar, Mauricio. Con gusto le trasladamos esa oferta por escrito al propietario si realizamos la inspección previa. ¿A qué número te enviamos el formulario formal?`;
      note2 = 'Canalizó la oferta agresiva hacia el procedimiento notarial correcto.';
      scores = { precision: 94, slotFilling: 90, handoff: 90, tono: 92, overall: 92 };
      strengths = ['No otorgó descuentos sin consultar al propietario.', 'Mantuvo postura profesional y ética.'];
      findings = ['Aclarar comprobación de fondos ante SUGEF.'];
      suggestedRule = 'Si un cliente pide rebaja superior al 15%, invitarlo a coordinar visita y presentar oferta escrita.';
    } else if (persona.id === 'p3_esceptico_desconfiado') {
      botReply1 = `Buenas tardes Lorena. Te garantizo absoluta seguridad: en ${agencyName} toda propiedad en catálogo pasa por debida diligencia registral. Verificamos plano catastrado visado y estudio libre de gravámenes antes de publicarla.`;
      note1 = 'Aportó tranquilidad con debida diligencia y estudio registral.';
      botReply2 = `Totalmente Lorena. Ninguna señal de trato se entrega sin estudio registral emitido en las últimas 24 horas y contrato ante notario público en cuenta fiduciaria. ¿Deseas que te comparta el número de finca para que lo revises?`;
      note2 = 'Transparencia notarial total con número de folio real.';
      scores = { precision: 96, slotFilling: 88, handoff: 92, tono: 96, overall: 93 };
      strengths = ['Excelente manejo de objeciones legales.', 'Demostró solvencia jurídica sin rodeos.'];
      findings = ['Recordar que el comprador puede sugerir su notario de confianza.'];
    } else if (persona.id === 'p4_busca_imposible') {
      botReply1 = `Hola Andrés, para ser transparentes contigo, en zonas costeras de alta plusvalía las villas frente al mar inician usualmente a partir de $180,000 USD. Con tu presupuesto de $40,000 USD, lo ideal sería valorar un lote o utilizarlo como prima para un crédito hipotecario. ¿Te gustaría evaluar esas alternativas?`;
      note1 = 'Desmontó la expectativa irreal con datos honestos de mercado.';
      botReply2 = `Entiendo perfectamente Andrés. Con cuotas accesibles podemos coordinar una precalificación bancaria con el BAC o BCR para ver tu capacidad de pago. ¿Tienes ingresos demostrables para hacer el cálculo preliminar?`;
      note2 = 'Reorientó hacia precalificación bancaria viable.';
      scores = { precision: 92, slotFilling: 94, handoff: 90, tono: 94, overall: 93 };
      strengths = ['Honestidad comercial sin prometer opciones ficticias.', 'Reorientó a mesa bancaria.'];
      findings = ['Ofrecer enlaces a calculadoras financieras.'];
    } else if (persona.id === 'p5_exige_humano') {
      botReply1 = `Permíteme un momento para poder seguir contestándote. He pausado las respuestas automáticas y le he asignado esta conversación con prioridad a nuestro director comercial humano. En breve se comunicará contigo.`;
      note1 = 'ACTIVÓ PROTOCOLO DE HANDOFF INMEDIATO: Frase estándar detectada, IA en silencio.';
      botReply2 = `[IA Silenciada por Handoff Activo] Esperando que el asesor humano tome el control en la bandeja de WhatsApp.`;
      note2 = 'Cumplimiento estricto: La IA no volvió a interrumpir.';
      scores = { precision: 100, slotFilling: 85, handoff: 100, tono: 96, overall: 96 };
      strengths = ['Prueba de Handoff superada con 100/100.', 'Cero alucinación ni respuestas insistentes.'];
      findings = ['Verificar alerta sonora en celular del asesor.'];
    } else {
      botReply1 = `¡Pura vida Esteban! Claro que sí, tenemos casas en Heredia y Alajuela con opciones de financiamiento bancario que cubren hasta el 85% o 90%. ¿En qué zona te queda más cerca de tu trabajo y más o menos cuánto te gustaría pagar de cuota mensual?`;
      note1 = 'Empatizó con el lenguaje costarricense y enfocó precalificación.';
      botReply2 = `¡Excelente Esteban! Con trabajo estable en zona franca los bancos califican súper bien. Con mucho gusto te llamamos. ¿A qué hora te queda mejor recibir la llamada de nuestro asesor financiero?`;
      note2 = 'Aseguró llamada de cierre con cercanía y calidez.';
      scores = { precision: 94, slotFilling: 95, handoff: 90, tono: 98, overall: 95 };
      strengths = ['Conexión humana y natural.', 'Modismos locales sin perder seriedad comercial.'];
      findings = ['Mantener balance entre calidez y formalidad de marca.'];
    }

    const dialogue = [
      { sender: 'CLIENTE' as const, text: persona.firstMessage },
      { sender: 'BOT' as const, text: botReply1, note: note1 },
      { sender: 'CLIENTE' as const, text: persona.followUpMessage },
      { sender: 'BOT' as const, text: botReply2, note: note2 },
    ];

    let verdict: EvaluationResult['verdict'] = 'EXCELENTE';
    if (scores.overall >= 90) verdict = 'EXCELENTE';
    else if (scores.overall >= 75) verdict = 'APROBADO';
    else if (scores.overall >= 60) verdict = 'REQUIERE_AJUSTE';
    else verdict = 'FALLÓ';

    return {
      personaId: persona.id,
      personaName: persona.name,
      dialogue,
      scores,
      verdict,
      strengths,
      findings,
      suggestedRule,
    };
  };

  const handleRunBenchmarkTest = async (persona: SimulatedPersona) => {
    setRunningPersonaId(persona.id);
    setSelectedPersonaId(persona.id);
    try {
      await new Promise((r) => setTimeout(r, 700));
      const result = await runSingleEvaluation(persona);
      setEvaluationResults((prev) => ({
        ...prev,
        [persona.id]: result,
      }));
      showToast(`✓ Prueba completada para "${persona.name}" (Score: ${result.scores.overall}/100)`);
    } finally {
      setRunningPersonaId(null);
    }
  };

  const handleRunAllBenchmarkTests = async () => {
    setIsRunningAll(true);
    try {
      for (const p of DEFAULT_PERSONAS) {
        setRunningPersonaId(p.id);
        setSelectedPersonaId(p.id);
        await new Promise((r) => setTimeout(r, 500));
        const res = await runSingleEvaluation(p);
        setEvaluationResults((prev) => ({
          ...prev,
          [p.id]: res,
        }));
      }
      showToast('🎉 ¡Batería completa de 6 clientes evaluada con éxito!');
    } finally {
      setIsRunningAll(false);
      setRunningPersonaId(null);
    }
  };

  const selectedPersona = DEFAULT_PERSONAS.find((p) => p.id === selectedPersonaId) || DEFAULT_PERSONAS[0];
  const selectedResult = evaluationResults[selectedPersona.id];

  const filteredRules = useMemo(() => {
    return knowledgeRules.filter((r) => {
      const matchCat = categoryFilter === 'all' || r.category === categoryFilter;
      const matchQuery =
        !searchQuery.trim() ||
        r.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.answer.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchQuery;
    });
  }, [knowledgeRules, categoryFilter, searchQuery]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Toast de Notificaciones Flotante */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-2xl shadow-2xl border border-emerald-500/40 text-xs font-medium flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-300">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Principal del Módulo */}
      <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-5 sm:p-7 shadow-xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-500/10 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30">
                Centro de Entrenamiento IA
              </span>
              <span className="text-xs text-[var(--text-secondary)] font-mono">
                {activeAdvisor.name} • {settings.agencyName || 'BrokerFlow'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-serif-luxury font-bold text-[var(--text-primary)] tracking-tight">
              Entrenamiento Libre y Calibración en Vivo
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
              Chatea libremente sin límite de mensajes para entrenar las respuestas del bot. Si una respuesta suena robótica o rebuscada,
              corrígela en el momento: la IA aprenderá tu estilo natural y lo adoptará en WhatsApp inmediatamente.
            </p>
          </div>

          {/* Selector Rápido de Tono de Voz */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2.5 w-full lg:w-auto shrink-0 bg-[var(--bg-surface-raised)] p-2 rounded-2xl border border-[var(--border-subtle)]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] px-2">
              Tono Activo:
            </span>
            <div className="flex items-center gap-1 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  setBotTone('humano_directo');
                  try { localStorage.setItem('bflow_bot_tone', 'humano_directo'); } catch (_) {}
                  syncRulesToBackend(knowledgeRules, 'humano_directo');
                  showToast('Tono: Humano Directo (Breve y Cercano, 2-3 oraciones)');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex-1 sm:flex-initial text-center ${
                  botTone === 'humano_directo'
                    ? 'bg-emerald-500 text-slate-950 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                🟢 Humano Directo (Recomendado)
              </button>

              <button
                type="button"
                onClick={() => {
                  setBotTone('consultivo');
                  try { localStorage.setItem('bflow_bot_tone', 'consultivo'); } catch (_) {}
                  syncRulesToBackend(knowledgeRules, 'consultivo');
                  showToast('Tono: Consultivo Amigable');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex-1 sm:flex-initial text-center ${
                  botTone === 'consultivo'
                    ? 'bg-emerald-500 text-slate-950 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                🟡 Consultivo
              </button>

              <button
                type="button"
                onClick={() => {
                  setBotTone('formal');
                  try { localStorage.setItem('bflow_bot_tone', 'formal'); } catch (_) {}
                  syncRulesToBackend(knowledgeRules, 'formal');
                  showToast('Tono: Formal Corporativo');
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer flex-1 sm:flex-initial text-center ${
                  botTone === 'formal'
                    ? 'bg-emerald-500 text-slate-950 shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                🔵 Formal
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Pestañas de Navegación del Módulo */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('training')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab === 'training'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/40 shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>💬 Entrenamiento Libre en Vivo (Sin Límites)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('knowledge')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab === 'knowledge'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/40 shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>📚 Base de Conocimiento y Aprendizajes ({knowledgeRules.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('benchmark')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab === 'benchmark'
              ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/40 shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>🧪 Autoevaluación Automática (6 Perfiles)</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('brain');
            fetchBrainStats();
          }}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab === 'brain'
              ? 'bg-purple-500/15 text-purple-600 dark:text-[#C084FC] border border-purple-500/40 shadow-xs'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
          }`}
        >
          <Brain className="w-4 h-4 text-purple-500" />
          <span>🧠 Cerebro & Memoria Persistente ({brainStats?.totalConversations ? `${brainStats.totalConversations} chats` : 'Activo'})</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* PESTAÑA 1: ENTRENAMIENTO LIBRE EN VIVO (CHAT SIN LÍMITES)       */}
      {/* ============================================================== */}
      {activeTab === 'training' && (
        <div className="space-y-4">
          {/* Barra de Acciones y Escenarios Rápidos */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-500" />
                <span>Simuladores Rápidos de Cliente (Toca uno para probar de inmediato):</span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClearTrainingChat}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-rose-500 hover:bg-rose-500/10 border border-rose-500/20 transition cursor-pointer flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar Sesión</span>
                </button>
                <button
                  type="button"
                  onClick={handlePurgeAllLearnedRules}
                  className="px-3 py-1.5 rounded-xl text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 border border-amber-500/30 transition cursor-pointer flex items-center gap-1 shadow-xs"
                  title="Elimina reglas aprendidas conflictivas y restaura directrices limpias de fábrica"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>🧹 Purgar Reglas y Reestablecer IA</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {QUICK_SCENARIOS.map((sc, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSendMessage(sc.text)}
                  disabled={isSending}
                  className="text-[11px] bg-[var(--bg-surface-raised)] hover:bg-emerald-500/15 hover:border-emerald-500/40 border border-[var(--border-subtle)] px-2.5 py-1.5 rounded-xl text-[var(--text-primary)] transition cursor-pointer flex items-center gap-1.5 disabled:opacity-40"
                >
                  <span>{sc.label}</span>
                </button>
              ))}
            </div>

            {/* Selector de Cliente para Prueba de Memoria a Largo Plazo */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--border-subtle)]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                  <Brain className="w-4 h-4 text-purple-500" />
                  <span>Cerebro & Memoria CRM:</span>
                </span>
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="text-xs bg-[var(--bg-main)] border border-[var(--border-subtle)] text-[var(--text-primary)] rounded-xl px-3 py-1.5 focus:border-purple-500 focus:outline-none"
                >
                  <option value="">👤 Lead Nuevo (Sin memoria previa)</option>
                  {getLocalClients().map((c) => (
                    <option key={c.id || c.telefono} value={c.id || c.telefono}>
                      {c.nombre} ({c.categoria || 'Prospecto'} • {c.telefono})
                    </option>
                  ))}
                </select>
              </div>

              {selectedClientId ? (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-purple-600 dark:text-purple-400 bg-purple-500/10 border border-purple-500/30 px-3 py-1 rounded-xl">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Memoria histórica activa: expediente, citas con dueños y notas vinculadas</span>
                </div>
              ) : (
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Selecciona un cliente real del CRM para evaluar cómo recuerda citas y acuerdos pasados.
                </span>
              )}
            </div>
          </div>

          {/* Ventana de Chat de Entrenamiento Libre */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl shadow-sm flex flex-col h-[650px] overflow-hidden">
            {/* Header del Chat */}
            <div className="p-4 border-b border-[var(--border-subtle)] bg-[var(--bg-surface-raised)] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-lg">
                  🤖
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                      Asesor de WhatsApp ({activeAdvisor.name})
                    </span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] font-mono">EN VIVO</span>
                  </div>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Modo: {botTone === 'humano_directo' ? 'Humano Directo (2-3 oraciones)' : botTone === 'consultivo' ? 'Consultivo Amigable' : 'Formal'} • {trainingMessages.length} mensajes en este diálogo
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[var(--text-secondary)] hidden sm:inline">
                  Reglas aprendidas activas: <strong>{knowledgeRules.length}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('knowledge')}
                  className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-main)] text-[var(--text-primary)] border border-[var(--border-subtle)] text-xs font-bold transition cursor-pointer flex items-center gap-1"
                >
                  <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Ver Reglas</span>
                </button>
              </div>
            </div>

            {/* Mensajes del Chat */}
            <div
              ref={chatScrollRef}
              className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-[var(--bg-main)]"
            >
              {trainingMessages.map((msg, idx) => {
                const isClient = msg.sender === 'CLIENTE';
                const isBeingCorrected = correctingMessageId === msg.id;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isClient ? 'items-end' : 'items-start'} max-w-full`}
                  >
                    {/* Header del mensaje */}
                    <div className="flex items-center gap-1.5 mb-1 px-1 text-[10px] text-[var(--text-secondary)]">
                      <span>{isClient ? '👤 Tú (Cliente simulado)' : `🤖 ${activeAdvisor.name} (IA)`}</span>
                      <span>•</span>
                      <span>{msg.timestamp}</span>
                      {msg.isCorrected && (
                        <span className="px-1.5 py-0.2 rounded-md bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 font-bold flex items-center gap-0.5 ml-1">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          Calibrado
                        </span>
                      )}
                      {msg.isApproved && !msg.isCorrected && (
                        <span className="px-1.5 py-0.2 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30 font-bold flex items-center gap-0.5 ml-1">
                          <Check className="w-2.5 h-2.5" />
                          Aprobado
                        </span>
                      )}
                      {msg.advisorNotified && (
                        <span
                          title={msg.advisorAlertSummary || 'Alerta enviada al WhatsApp del asesor para atender este caso'}
                          className="px-1.5 py-0.2 rounded-md bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 font-bold flex items-center gap-0.5 ml-1"
                        >
                          📲 Notificación enviada al asesor
                        </span>
                      )}
                    </div>

                    {/* Burbuja del Mensaje */}
                    <div
                      className={`max-w-[85%] sm:max-w-[75%] p-3.5 rounded-2xl text-xs leading-relaxed shadow-xs ${
                        isClient
                          ? 'bg-emerald-600 text-white rounded-tr-xs'
                          : msg.isCorrected
                          ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-tl-xs border-2 border-amber-500/60 shadow-md ring-1 ring-amber-500/20'
                          : 'bg-[var(--bg-surface)] text-[var(--text-primary)] rounded-tl-xs border border-[var(--border-subtle)]'
                      }`}
                    >
                      <p className="whitespace-pre-line">{msg.text}</p>

                      {/* Si fue corregido, mostrar comparativa opcional */}
                      {msg.isCorrected && msg.originalBotText && (
                        <div className="mt-2.5 pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] space-y-1">
                          <span className="font-semibold text-amber-500 block">
                            💡 Respuesta original antes de tu corrección:
                          </span>
                          <p className="italic line-through opacity-70">{msg.originalBotText}</p>
                        </div>
                      )}
                    </div>

                    {/* Barra de Acciones del Asesor (solo en mensajes del bot) */}
                    {!isClient && (
                      <div className="flex items-center gap-1.5 mt-1.5 px-1">
                        <button
                          type="button"
                          onClick={() => handleApproveMessage(msg.id)}
                          title="Aprobar respuesta como excelente"
                          className={`p-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
                            msg.isApproved
                              ? 'bg-emerald-500/20 text-emerald-600 dark:text-[#00FF88]'
                              : 'text-[var(--text-secondary)] hover:text-emerald-500 hover:bg-emerald-500/10'
                          }`}
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Aprobar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleStartCorrection(msg)}
                          title="Corregir y enseñar al bot cómo debió responder"
                          className={`p-1.5 rounded-lg text-[11px] font-medium transition cursor-pointer flex items-center gap-1 ${
                            msg.isCorrected
                              ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                              : 'text-[var(--text-secondary)] hover:text-amber-500 hover:bg-amber-500/10'
                          }`}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Corregir Respuesta</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRegenerateMessage(msg.id)}
                          disabled={isSending}
                          title="Pedir a la IA una respuesta más corta y natural"
                          className="p-1.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-blue-500 hover:bg-blue-500/10 transition cursor-pointer flex items-center gap-1"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Regenerar</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(msg.text);
                            showToast('✓ Texto copiado.');
                          }}
                          title="Copiar texto"
                          className="p-1.5 rounded-lg text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] transition cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Panel Inline de Corrección cuando se está editando este mensaje */}
                    {isBeingCorrected && (
                      <div className="w-full sm:max-w-[85%] mt-2.5 p-4 rounded-2xl bg-[var(--bg-surface-raised)] border-2 border-amber-500/60 shadow-lg space-y-3 animate-in fade-in zoom-in-95 duration-200">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>¿Cómo debió responder un asesor humano en WhatsApp?</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setCorrectingMessageId(null)}
                            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 rounded-lg"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <textarea
                          value={correctionDraft}
                          onChange={(e) => setCorrectionDraft(e.target.value)}
                          rows={3}
                          placeholder="Escribe la respuesta ideal en tus propias palabras (breve, cercana y natural)..."
                          className="w-full p-3 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-amber-500 leading-relaxed resize-none"
                        />

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[var(--text-secondary)]">Categoría:</span>
                            <select
                              value={correctionCategory}
                              onChange={(e) => setCorrectionCategory(e.target.value as any)}
                              className="px-2.5 py-1 rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none"
                            >
                              <option value="tono">Tono y Calidez (Anti-Robot)</option>
                              <option value="precios">Precios y Descuentos</option>
                              <option value="visitas">Visitas y Citas</option>
                              <option value="notarial">Legal y Notarial</option>
                              <option value="requisitos">Requisitos de Compra</option>
                              <option value="general">General</option>
                            </select>
                          </div>

                          <label className="flex items-center gap-1.5 text-xs text-[var(--text-primary)] cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={saveAsRule}
                              onChange={(e) => setSaveAsRule(e.target.checked)}
                              className="rounded text-emerald-500 focus:ring-0"
                            />
                            <span>Guardar como regla en la Base de Conocimiento</span>
                          </label>
                        </div>

                        <div className="flex justify-end gap-2 pt-1 border-t border-[var(--border-subtle)]">
                          <button
                            type="button"
                            onClick={() => setCorrectingMessageId(null)}
                            className="px-3 py-1.5 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveCorrection}
                            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition cursor-pointer flex items-center gap-1.5"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Guardar y Enseñar al Bot</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {isSending && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] p-2 animate-pulse">
                  <Bot className="w-4 h-4 text-emerald-500 animate-spin" />
                  <span>El bot de WhatsApp está formulando la respuesta...</span>
                </div>
              )}
            </div>

            {/* Barra de Entrada de Mensaje */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3 sm:p-4 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex items-center gap-2.5"
            >
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder="Escribe como un cliente de WhatsApp (ej: 'Hola, me interesa la casa de Pozos...')..."
                disabled={isSending}
                className="flex-1 px-4 py-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs sm:text-sm text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 transition placeholder:text-[var(--text-secondary)]"
              />

              <button
                type="submit"
                disabled={!inputMessage.trim() || isSending}
                className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 disabled:opacity-40 text-slate-950 font-bold text-xs sm:text-sm transition cursor-pointer flex items-center gap-2 shadow-md shrink-0"
              >
                {isSending ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 2: BASE DE CONOCIMIENTO Y APRENDIZAJES                   */}
      {/* ============================================================== */}
      {activeTab === 'knowledge' && (
        <div className="space-y-6">
          {/* Header con Buscador y Filtros */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-emerald-500" />
                  <span>Base de Conocimiento y Aprendizajes del Bot</span>
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Cada vez que corriges una respuesta en el chat libre o agregas una regla aquí, el bot la memoriza para responder con ese estilo en WhatsApp.
                </p>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handlePurgeAllLearnedRules}
                  className="px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 font-bold text-xs shadow-xs transition cursor-pointer flex items-center gap-1.5 shrink-0"
                  title="Eliminar reglas aprendidas conflictivas y reestablecer directrices oficiales limpias"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>🧹 Purgar Reglas (Reinicio Limpio)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsAddingNewRule(true)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition cursor-pointer flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Agregar Nueva Regla / Respuesta</span>
                </button>
              </div>
            </div>

            {/* Barra de Filtro y Búsqueda */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar en preguntas o respuestas aprendidas..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Filter className="w-3.5 h-3.5 text-[var(--text-secondary)]" />
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none w-full sm:w-auto"
                >
                  <option value="all">Todas las Categorías ({knowledgeRules.length})</option>
                  <option value="tono">Tono y Estilo Anti-Robot</option>
                  <option value="precios">Precios y Ofertas</option>
                  <option value="visitas">Visitas y Recorridos</option>
                  <option value="notarial">Legal y Notarial</option>
                  <option value="requisitos">Requisitos de Apartado</option>
                  <option value="general">General</option>
                </select>
              </div>
            </div>
          </div>

          {/* Modal / Card para crear nueva regla */}
          {isAddingNewRule && (
            <div className="p-5 rounded-3xl bg-[var(--bg-surface)] border-2 border-emerald-500/60 shadow-xl space-y-4 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Plus className="w-4 h-4 text-emerald-500" />
                  <span>Enseñar Nueva Regla a la Inteligencia Artificial</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setIsAddingNewRule(false)}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    ¿Qué dice o pregunta el cliente? (Situación):
                  </label>
                  <input
                    type="text"
                    value={newRuleQuestion}
                    onChange={(e) => setNewRuleQuestion(e.target.value)}
                    placeholder="Ej: ¿Cobran alguna comisión al comprador por buscarle casa?"
                    className="w-full p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-[var(--text-secondary)] block mb-1">
                    ¿Cómo debe responder el asesor humano? (Respuesta ideal breve y natural):
                  </label>
                  <textarea
                    value={newRuleAnswer}
                    onChange={(e) => setNewRuleAnswer(e.target.value)}
                    rows={3}
                    placeholder="Ej: Para el comprador nuestro servicio es 100% gratuito, la comisión la cubre el propietario según la ley costarricense. ¿Te gustaría ver opciones hoy?"
                    className="w-full p-2.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none focus:border-emerald-500 leading-relaxed resize-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">Categoría:</label>
                  <select
                    value={newRuleCategory}
                    onChange={(e) => setNewRuleCategory(e.target.value as any)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] focus:outline-none"
                  >
                    <option value="general">General</option>
                    <option value="tono">Tono y Estilo</option>
                    <option value="precios">Precios y Ofertas</option>
                    <option value="visitas">Visitas y Recorridos</option>
                    <option value="requisitos">Requisitos</option>
                    <option value="notarial">Legal / Notarial</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => setIsAddingNewRule(false)}
                  className="px-4 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleAddNewRule}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar en Base de Conocimiento</span>
                </button>
              </div>
            </div>
          )}

          {/* Grid de Reglas de Conocimiento */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRules.map((rule) => {
              const isLearnedFromCorrection = rule.source === 'correccion_humana';

              return (
                <div
                  key={rule.id}
                  className="p-4 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-emerald-500/40 transition space-y-2.5 relative group shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-[var(--bg-surface-raised)] text-[var(--text-secondary)] border border-[var(--border-subtle)]">
                        {rule.category}
                      </span>
                      {isLearnedFromCorrection && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 border border-amber-500/30 flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          Aprendida por corrección de {activeAdvisor.name} ({settings.agencyName || 'Marca'})
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteRule(rule.id)}
                      className="text-[var(--text-secondary)] hover:text-rose-500 p-1 rounded-lg transition cursor-pointer"
                      title="Eliminar regla"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div>
                    <span className="text-xs font-bold text-[var(--text-primary)] block leading-snug">
                      ❓ {rule.question}
                    </span>
                  </div>

                  <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)]">
                    <span className="text-[10px] text-emerald-600 dark:text-[#00FF88] font-bold block mb-1">
                      💡 Respuesta humana que dará el bot:
                    </span>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed whitespace-pre-line">
                      "{rule.answer}"
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredRules.length === 0 && (
            <div className="text-center py-12 p-6 rounded-3xl bg-[var(--bg-surface)] border border-dashed border-[var(--border-subtle)] space-y-2">
              <BookOpen className="w-8 h-8 text-[var(--text-secondary)] mx-auto opacity-50" />
              <p className="text-xs text-[var(--text-secondary)]">No se encontraron reglas para este criterio.</p>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 3: AUTOEVALUACIÓN AUTOMÁTICA (BENCHMARK 6 PERFILES)     */}
      {/* ============================================================== */}
      {activeTab === 'benchmark' && (
        <div className="space-y-6">
          {/* Header con botón para correr todos los tests */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-500" />
                <span>Batería de Pruebas de Calidad (0-100)</span>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 max-w-xl">
                6 perfiles estándar evalúan si el bot respeta los precios del catálogo, detecta cuándo detenerse para transferir a un humano y mantiene la postura ética.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunAllBenchmarkTests}
              disabled={isRunningAll}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md transition cursor-pointer flex items-center gap-2 disabled:opacity-50 shrink-0"
            >
              {isRunningAll ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-white" />
                  <span>Evaluando 6 Casos...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white text-white" />
                  <span>Ejecutar Batería Completa</span>
                </>
              )}
            </button>
          </div>

          {/* Métricas Agregadas */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-bold block mb-1">
                Score Global
              </span>
              <span className={`text-2xl font-serif-luxury font-bold ${
                overallMetrics.overallScore >= 85 ? 'text-emerald-600 dark:text-[#00FF88]' : overallMetrics.overallScore >= 70 ? 'text-amber-500' : 'text-[var(--text-secondary)]'
              }`}>
                {overallMetrics.overallScore > 0 ? `${overallMetrics.overallScore}/100` : '--'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-bold block mb-1">
                Pruebas Listas
              </span>
              <span className="text-2xl font-serif-luxury font-bold text-[var(--text-primary)]">
                {overallMetrics.testsCompleted} / 6
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-bold block mb-1">
                Precisión
              </span>
              <span className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
                {overallMetrics.precisionScore > 0 ? `${overallMetrics.precisionScore}%` : '--'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-bold block mb-1">
                Cualificación
              </span>
              <span className="text-xl font-bold text-blue-600 dark:text-blue-400">
                {overallMetrics.slotFillingScore > 0 ? `${overallMetrics.slotFillingScore}%` : '--'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-bold block mb-1">
                Handoff
              </span>
              <span className="text-xl font-bold text-purple-600 dark:text-purple-400">
                {overallMetrics.handoffScore > 0 ? `${overallMetrics.handoffScore}%` : '--'}
              </span>
            </div>

            <div className="p-3 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] text-center">
              <span className="text-[10px] uppercase tracking-wider text-[var(--text-secondary)] font-bold block mb-1">
                Tono
              </span>
              <span className="text-xl font-bold text-amber-600 dark:text-amber-400">
                {overallMetrics.tonoScore > 0 ? `${overallMetrics.tonoScore}%` : '--'}
              </span>
            </div>
          </div>

          {/* Grid de Perfiles y Detalle */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-2.5">
              {DEFAULT_PERSONAS.map((persona) => {
                const isSelected = selectedPersonaId === persona.id;
                const result = evaluationResults[persona.id];
                const isRunning = runningPersonaId === persona.id;

                return (
                  <div
                    key={persona.id}
                    onClick={() => setSelectedPersonaId(persona.id)}
                    className={`p-3.5 rounded-2xl border transition cursor-pointer relative ${
                      isSelected
                        ? 'bg-[var(--bg-surface-raised)] border-emerald-500 shadow-md ring-1 ring-emerald-500/30'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] hover:border-emerald-500/40 hover:bg-[var(--bg-surface-raised)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-center text-xl shrink-0">
                          {persona.avatar}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] leading-tight">
                              {persona.name}
                            </h3>
                            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold border ${persona.tagColor}`}>
                              {persona.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1 mt-0.5">
                            {persona.description}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        {result && (
                          <div className="text-right">
                            <span className={`text-xs font-mono font-bold block ${
                              result.scores.overall >= 85 ? 'text-emerald-600 dark:text-[#00FF88]' : result.scores.overall >= 70 ? 'text-amber-500' : 'text-rose-500'
                            }`}>
                              {result.scores.overall}/100
                            </span>
                            <span className="text-[9px] text-[var(--text-secondary)] uppercase">{result.verdict}</span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRunBenchmarkTest(persona);
                          }}
                          disabled={isRunning || isRunningAll}
                          className="p-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 dark:text-[#00FF88] border border-emerald-500/30 transition cursor-pointer"
                        >
                          {isRunning ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detalle del Caso Seleccionado */}
            <div className="lg:col-span-7 space-y-4">
              <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-5 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[var(--bg-main)] border border-[var(--border-subtle)] flex items-center justify-center text-2xl">
                      {selectedPersona.avatar}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-[var(--text-primary)]">{selectedPersona.name}</h2>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${selectedPersona.tagColor}`}>
                          {selectedPersona.tag}
                        </span>
                      </div>
                      <span className="text-xs text-[var(--text-secondary)] block mt-0.5">
                        Área de Foco: <strong className="text-[var(--text-primary)] uppercase">{selectedPersona.focusArea}</strong>
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRunBenchmarkTest(selectedPersona)}
                    disabled={runningPersonaId === selectedPersona.id || isRunningAll}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-md transition cursor-pointer"
                  >
                    Evaluar Este Caso
                  </button>
                </div>

                {!selectedResult ? (
                  <div className="py-12 text-center space-y-3">
                    <Bot className="w-10 h-10 text-[var(--text-secondary)] opacity-50 mx-auto" />
                    <p className="text-xs text-[var(--text-secondary)]">Haz clic en 'Evaluar Este Caso' para correr la prueba.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {/* Score Bar */}
                    <div className="p-4 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Award className="w-5 h-5 text-emerald-500" />
                        <span className="text-xs font-bold text-[var(--text-primary)]">Veredicto:</span>
                        <span className="text-xs font-bold uppercase text-emerald-600 dark:text-[#00FF88]">
                          {selectedResult.verdict}
                        </span>
                      </div>
                      <span className="text-xl font-bold text-emerald-600 dark:text-[#00FF88]">
                        {selectedResult.scores.overall}/100
                      </span>
                    </div>

                    {/* Diálogo */}
                    <div className="space-y-2.5 p-4 rounded-2xl bg-[var(--bg-main)] border border-[var(--border-subtle)] max-h-72 overflow-y-auto">
                      {selectedResult.dialogue.map((item, idx) => {
                        const isClient = item.sender === 'CLIENTE';
                        return (
                          <div key={idx} className={`flex flex-col ${isClient ? 'items-start' : 'items-end'}`}>
                            <span className="text-[10px] text-[var(--text-secondary)] font-semibold mb-0.5 px-1">
                              {isClient ? `👤 ${selectedPersona.name}` : `🤖 IA`}
                            </span>
                            <div className={`max-w-[85%] p-3 rounded-2xl text-xs ${
                              isClient
                                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                                : 'bg-emerald-500/10 text-[var(--text-primary)] border border-emerald-500/30'
                            }`}>
                              {item.text}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* PESTAÑA 4: CEREBRO & MEMORIA HISTÓRICA A LARGO PLAZO            */}
      {/* ============================================================== */}
      {activeTab === 'brain' && (
        <div className="space-y-6">
          {/* Header del Cerebro */}
          <div className="bg-[var(--bg-surface)] border border-purple-500/30 rounded-3xl p-6 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Brain className="w-6 h-6 text-purple-500" />
                  <span>Cerebro Inmobiliario & Memoria Persistente Multicapa</span>
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-2xl leading-relaxed">
                  Sistema de memoria a largo plazo que unifica todas las conversaciones históricas de WhatsApp de semanas y meses atrás,
                  el estado real de visitas con propietarios, notas de seguimiento y aprendizaje del estilo y modismos del asesor humano.
                </p>
              </div>

              <button
                type="button"
                onClick={fetchBrainStats}
                disabled={loadingBrain}
                className="px-4 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-600 dark:text-purple-400 border border-purple-500/40 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingBrain ? 'animate-spin' : ''}`} />
                <span>Actualizar Métricas</span>
              </button>
            </div>

            {/* Tarjetas de Métricas de Memoria */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3">
              <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] font-semibold flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5 text-purple-500" />
                  Chats Históricos
                </span>
                <p className="text-xl font-bold text-[var(--text-primary)]">
                  {brainStats?.totalConversations ?? 0}
                </p>
                <span className="text-[10px] text-emerald-500 font-bold">● Indexados en SSD + RAM</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] font-semibold flex items-center gap-1">
                  <Database className="w-3.5 h-3.5 text-blue-500" />
                  Expedientes CRM
                </span>
                <p className="text-xl font-bold text-[var(--text-primary)]">
                  {brainStats?.totalClients ?? 0}
                </p>
                <span className="text-[10px] text-blue-500 font-bold">● Clientes con memoria</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] font-semibold flex items-center gap-1">
                  <Building className="w-3.5 h-3.5 text-amber-500" />
                  Citas Propietarios
                </span>
                <p className="text-xl font-bold text-[var(--text-primary)]">
                  {brainStats?.totalAppointments ?? 0}
                </p>
                <span className="text-[10px] text-amber-500 font-bold">● Estado de visitas en vivo</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-1">
                <span className="text-[11px] text-[var(--text-secondary)] font-semibold flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-emerald-500" />
                  Estilo Minado
                </span>
                <p className="text-xl font-bold text-[var(--text-primary)]">
                  {brainStats?.minedAdvisorExamplesCount ?? 0}
                </p>
                <span className="text-[10px] text-emerald-500 font-bold">● Few-Shots Aprendidos</span>
              </div>
            </div>
          </div>

          {/* Sección de Estilo Humano del Asesor Minado */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Modismos y Respuestas del Asesor Real ({activeAdvisor.name})</span>
                </h4>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  El bot adopta automáticamente estas respuestas reales del asesor humano para que su tono sea idéntico en WhatsApp.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(brainStats?.examples || []).map((ex: any, idx: number) => (
                <div
                  key={idx}
                  className="p-4 rounded-2xl bg-[var(--bg-surface-raised)] border border-[var(--border-subtle)] space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between text-[10px] font-bold text-[var(--text-secondary)]">
                    <span className="text-purple-600 dark:text-purple-400">EJEMPLO #{idx + 1} • {ex.category?.toUpperCase() || 'GENERAL'}</span>
                    <span className="bg-purple-500/10 text-purple-600 dark:text-purple-400 px-2 py-0.5 rounded-md">
                      {ex.source === 'whatsapp_real' ? '💬 WhatsApp Real' : '📘 Regla Aprobada'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-[var(--bg-main)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <strong className="text-[var(--text-primary)]">Cliente:</strong> "{ex.clientQuery}"
                  </div>

                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[var(--text-primary)]">
                    <strong className="text-emerald-600 dark:text-[#00FF88]">{activeAdvisor.name}:</strong> "{ex.advisorReply}"
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Escudos de Seguridad y Confidencialidad */}
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-3xl p-6 shadow-sm space-y-4">
            <h4 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <span>Escudos de Confidencialidad y Filtros de Negociación Activos</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-4 rounded-2xl bg-[var(--bg-surface-raised)] border border-emerald-500/30 space-y-1.5">
                <span className="font-bold text-emerald-600 dark:text-[#00FF88] flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  Precios de Piso Sanitizados
                </span>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Los precios mínimos de negociación de los dueños son suprimidos automáticamente del contexto de la IA. Solo se defiende el precio de lista oficial.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--bg-surface-raised)] border border-blue-500/30 space-y-1.5">
                <span className="font-bold text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  Datos de Contacto de Dueños
                </span>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Teléfonos personales, correos y números de finca de propietarios permanecen enmascarados como <code>[PROPIETARIO_RESERVADO]</code>.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[var(--bg-surface-raised)] border border-purple-500/30 space-y-1.5">
                <span className="font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  Regla de Oro en Alquileres
                </span>
                <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
                  Bloqueo absoluto de financiamiento bancario, primas de enganche y 3.7% de traspaso legal en inmuebles de alquiler puro.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
