/**
 * src/tools/brokerTools.js
 * Herramientas de dominio que el agente de Antigravity puede ejecutar en BrokerFlow.
 */

// Base de datos en memoria para BrokerFlow
const POLICIES_DB = [
  {
    id: "POL-101",
    client: "Juan Perez",
    dni: "12345678A",
    type: "Auto",
    details: "Toyota Corolla 2022",
    coverage: "Cobertura Total / Todo Riesgo",
    deductible: 500,
    annualPremium: 980,
    active: true
  },
  {
    id: "POL-202",
    client: "Maria Lopez",
    dni: "87654321B",
    type: "Vida",
    details: "Seguro de Vida Individual",
    coverage: "Fallecimiento e Invalidez",
    deductible: 0,
    annualPremium: 450,
    active: true
  },
  {
    id: "POL-303",
    client: "Carlos Ruiz",
    dni: "45678912C",
    type: "Hogar",
    details: "Apartamento Centro Ciudad 120m2",
    coverage: "Incendio, Daños por Agua y Robo",
    deductible: 300,
    annualPremium: 380,
    active: true
  }
];

const CLAIMS_DB = [];

// Declaraciones de funciones (Function Declarations) compatibles con el SDK de Antigravity / Gemini
const toolsDeclarations = [
  {
    name: "getPolicyDetails",
    description: "Consulta los detalles, coberturas, deducible y estado de una póliza en BrokerFlow buscando por ID de póliza o nombre del cliente.",
    parameters: {
      type: "OBJECT",
      properties: {
        query: {
          type: "STRING",
          description: "ID de póliza (ej. POL-101) o nombre del cliente asegurado."
        }
      },
      required: ["query"]
    }
  },
  {
    name: "calculateQuote",
    description: "Calcula una cotización estimada de prima anual y mensual para una nueva póliza según el ramo y valor del bien asegurado.",
    parameters: {
      type: "OBJECT",
      properties: {
        insuranceType: {
          type: "STRING",
          enum: ["Auto", "Hogar", "Vida", "Salud"],
          description: "Ramo del seguro a cotizar."
        },
        estimatedValue: {
          type: "NUMBER",
          description: "Valor estimado del bien o capital asegurado en USD."
        }
      },
      required: ["insuranceType", "estimatedValue"]
    }
  },
  {
    name: "registerClaim",
    description: "Registra un nuevo siniestro o reclamación asociado a una póliza existente.",
    parameters: {
      type: "OBJECT",
      properties: {
        policyId: {
          type: "STRING",
          description: "Identificador de la póliza (ej. POL-101)."
        },
        incidentDescription: {
          type: "STRING",
          description: "Descripción detallada del incidente o siniestro."
        },
        estimatedLoss: {
          type: "NUMBER",
          description: "Monto aproximado de los daños o reclamo en USD."
        }
      },
      required: ["policyId", "incidentDescription"]
    }
  },
  {
    name: "listActivePolicies",
    description: "Devuelve un resumen de todas las pólizas activas en la cartera de BrokerFlow.",
    parameters: {
      type: "OBJECT",
      properties: {}
    }
  }
];

// Ejecutores de las funciones de BrokerFlow
const toolsExecutors = {
  getPolicyDetails: async ({ query }) => {
    const term = query.toLowerCase().trim();
    const policy = POLICIES_DB.find(
      p => p.id.toLowerCase() === term || p.client.toLowerCase().includes(term)
    );

    if (!policy) {
      return {
        found: false,
        message: `No se encontró póliza en BrokerFlow para: "${query}".`
      };
    }

    return {
      found: true,
      policy
    };
  },

  calculateQuote: async ({ insuranceType, estimatedValue }) => {
    const rateMap = {
      Auto: 0.045,   // 4.5% anual
      Hogar: 0.022,  // 2.2% anual
      Vida: 0.015,   // 1.5% anual
      Salud: 0.038   // 3.8% anual
    };

    const rate = rateMap[insuranceType] || 0.03;
    const premiumAnnual = +(estimatedValue * rate).toFixed(2);
    const premiumMonthly = +(premiumAnnual / 12).toFixed(2);
    const standardDeductible = +(estimatedValue * 0.02).toFixed(2);

    return {
      success: true,
      quote: {
        insuranceType,
        estimatedValue,
        premiumAnnual,
        premiumMonthly,
        estimatedDeductible: standardDeductible,
        currency: "USD",
        validityDays: 30
      }
    };
  },

  registerClaim: async ({ policyId, incidentDescription, estimatedLoss = 0 }) => {
    const policy = POLICIES_DB.find(p => p.id.toLowerCase() === policyId.toLowerCase().trim());
    if (!policy) {
      return {
        success: false,
        message: `No existe la póliza ${policyId} para registrar el siniestro.`
      };
    }

    const claimId = `CLM-${Date.now().toString().slice(-4)}`;
    const newClaim = {
      claimId,
      policyId: policy.id,
      client: policy.client,
      description: incidentDescription,
      estimatedLoss,
      status: "En Revisión",
      createdAt: new Date().toISOString()
    };

    CLAIMS_DB.push(newClaim);

    return {
      success: true,
      message: `Siniestro ${claimId} registrado con éxito.`,
      claim: newClaim
    };
  },

  listActivePolicies: async () => {
    return {
      total: POLICIES_DB.length,
      policies: POLICIES_DB.map(p => ({
        id: p.id,
        client: p.client,
        type: p.type,
        active: p.active
      }))
    };
  }
};

module.exports = {
  POLICIES_DB,
  CLAIMS_DB,
  toolsDeclarations,
  toolsExecutors
};
