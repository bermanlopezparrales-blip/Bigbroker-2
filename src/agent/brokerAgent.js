/**
 * src/agent/brokerAgent.js
 * Orquestador del agente de BrokerFlow utilizando el SDK de Antigravity / Gemini.
 */

const { GoogleGenAI } = require('@google/genai');
const { toolsDeclarations, toolsExecutors } = require('../tools/brokerTools');

class BrokerAgent {
  constructor() {
    this.apiKey = process.env.GEMINI_API_KEY || process.env.ANTIGRAVITY_API_KEY;
    this.hasKey = !!this.apiKey && this.apiKey !== 'tu_api_key_aqui';

    if (this.hasKey) {
      this.ai = new GoogleGenAI({ apiKey: this.apiKey });
    } else {
      console.warn('⚠️ [BrokerAgent] No se ha configurado una GEMINI_API_KEY válida en .env.');
      console.warn('⚠️ [BrokerAgent] El agente responderá en modo local/simulado hasta que se agregue la clave.');
    }

    this.modelName = 'gemini-3.8-flash';
    this.systemInstruction = `
Eres el agente inteligente oficial de BrokerFlow, una correduría de seguros profesional.
Tus responsabilidades:
1. Asistir a clientes y corredores con información precisa sobre pólizas, coberturas, deducibles y cotizaciones.
2. UTILIZAR SIEMPRE las herramientas disponibles para consultar datos reales de pólizas (getPolicyDetails), calcular cotizaciones (calculateQuote) o registrar siniestros (registerClaim).
3. Nunca inventes información de pólizas si puedes consultarla con tus herramientas.
4. Mantén un tono formal, empático, claro y profesional.
    `.trim();
  }

  /**
   * Procesa un mensaje del usuario y orquesta llamadas a herramientas si el modelo lo solicita.
   * @param {string} userMessage - Mensaje enviado por el usuario.
   * @param {Array} conversationHistory - Historial de mensajes previos.
   * @returns {Promise<{ reply: string, executedTools: Array }>}
   */
  async handleConversation(userMessage, conversationHistory = []) {
    // Modo simulación si aún no hay API key configurada
    if (!this.hasKey) {
      return this.handleFallback(userMessage);
    }

    try {
      const contents = [
        ...conversationHistory,
        { role: 'user', parts: [{ text: userMessage }] }
      ];

      // 1. Llamada inicial al modelo con herramientas
      let response = await this.ai.models.generateContent({
        model: this.modelName,
        contents,
        config: {
          systemInstruction: this.systemInstruction,
          tools: [{ functionDeclarations: toolsDeclarations }]
        }
      });

      const executedTools = [];

      // 2. Loop de resolución de herramientas (Function Calling)
      let iterations = 0;
      const maxIterations = 5;

      while (response.functionCalls && response.functionCalls.length > 0 && iterations < maxIterations) {
        iterations++;
        const functionCalls = response.functionCalls;
        const toolResults = [];

        for (const call of functionCalls) {
          console.log(`🔧 [BrokerAgent] Invocando herramienta: ${call.name}`, call.args);
          const executor = toolsExecutors[call.name];
          let result = {};

          if (executor) {
            try {
              result = await executor(call.args);
            } catch (err) {
              result = { error: `Error al ejecutar ${call.name}: ${err.message}` };
            }
          } else {
            result = { error: `Herramienta ${call.name} no soportada.` };
          }

          executedTools.push({ name: call.name, args: call.args, result });
          toolResults.push({
            name: call.name,
            response: result
          });
        }

        // Añadir respuesta del modelo y resultado de herramientas al historial de la llamada
        contents.push({
          role: 'model',
          parts: [{ functionCalls }]
        });

        contents.push({
          role: 'tool',
          parts: toolResults.map(tr => ({
            functionResponse: {
              name: tr.name,
              response: tr.response
            }
          }))
        });

        // 3. Continuar la conversación con los resultados obtenidos
        response = await this.ai.models.generateContent({
          model: this.modelName,
          contents,
          config: {
            systemInstruction: this.systemInstruction,
            tools: [{ functionDeclarations: toolsDeclarations }]
          }
        });
      }

      return {
        reply: response.text || "Operación procesada con éxito por BrokerFlow.",
        executedTools
      };

    } catch (error) {
      console.error('❌ [BrokerAgent] Error al comunicarse con Gemini:', error.message);
      
      const errMsg = error.message || '';
      if (errMsg.includes('402') || errMsg.includes('credits are depleted') || errMsg.includes('RESOURCE_EXHAUSTED')) {
        console.warn('⚠️ [BrokerAgent] Créditos prepagos agotados en Google AI Studio. Usando fallback inteligente local.');
        const fallback = await this.handleFallback(userMessage);
        return {
          reply: `${fallback.reply}\n\n> ℹ️ *Nota: Tus créditos en Google AI Studio están agotados (Error 402). La consulta se resolvió utilizando las herramientas locales de BrokerFlow. Puedes recargar créditos o generar una clave en un proyecto gratuito en [Google AI Studio](https://ai.studio/projects).*`,
          executedTools: fallback.executedTools
        };
      }

      throw error;
    }
  }

  /**
   * Modo simulado cuando no se ha provisto una GEMINI_API_KEY en .env
   */
  async handleFallback(userMessage) {
    const text = userMessage.toLowerCase();
    const executedTools = [];
    let reply = "";

    if (text.includes("perez") || text.includes("pol-101")) {
      const res = await toolsExecutors.getPolicyDetails({ query: "Juan Perez" });
      executedTools.push({ name: "getPolicyDetails", result: res });
      reply = `[Modo Simulación] Se encontró la póliza de ${res.policy.client}: Tipo ${res.policy.type}, Cobertura: ${res.policy.coverage}, Deducible: $${res.policy.deductible} USD.`;
    } else if (text.includes("cotiz") || text.includes("auto")) {
      const res = await toolsExecutors.calculateQuote({ insuranceType: "Auto", estimatedValue: 20000 });
      executedTools.push({ name: "calculateQuote", result: res });
      reply = `[Modo Simulación] Cotización estimada para Auto ($20,000 USD): Prima anual $${res.quote.premiumAnnual} USD, Mensual $${res.quote.premiumMonthly} USD.`;
    } else {
      reply = `[Modo Simulación] Agente BrokerFlow activo. Para habilitar respuestas inteligentes con IA, añade tu clave GEMINI_API_KEY en el archivo .env.`;
    }

    return { reply, executedTools };
  }
}

module.exports = { BrokerAgent };
