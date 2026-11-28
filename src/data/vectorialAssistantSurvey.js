// =============================================================================
// CUESTIONARIO OFICIAL PARA EL ASISTENTE VECTORIAL
// CRM Vectorial · Información de las gestiones
// Incluye las fichas completas (Secciones 2 a 5 + Ficha adicional condicional)
// y las secciones 1, 6, 7, 8, 9 y 10 íntegras.
// =============================================================================

export const VECTORIAL_ASSISTANT_SURVEY_ID = 'srv_cuestionario_asistente_vectorial';
export const VECTORIAL_ASSISTANT_SURVEY_SLUG = 'cuestionario-asistente-vectorial';
export const VECTORIAL_ASSISTANT_GENERAL_TOKEN = 'asistente-vectorial';

/**
 * Genera las 14 preguntas estándar de una Ficha de Gestión (Secciones 2 a 5 y Ficha adicional)
 */
function buildGestionFichaQuestions({
  prefix,
  sectionId,
  gestionName,
  variantesExample,
  startOrderIndex,
  logicRules = [],
  includeCustomNameField = false
}) {
  const questions = [];
  let idx = startOrderIndex;

  questions.push({
    id: `${prefix}_intro`,
    sectionId,
    questionType: 'info_block',
    title: `Ficha de la gestión: ${gestionName}`,
    description: 'Responda pensando solo en esta gestión. Si alguna pregunta no aplica, escriba «No aplica»; si no tiene la respuesta en este momento, puede dejarla en blanco.',
    instructions: 'Recuerde que su avance se guarda automáticamente en tiempo real.',
    imageUrl: '',
    isRequired: false,
    allowOther: false,
    orderIndex: idx++,
    optionsConfig: { calloutStyle: 'highlight', bannerImageUrl: '' },
    logicRules
  });

  if (includeCustomNameField) {
    questions.push({
      id: `${prefix}_nombre_gestion`,
      sectionId,
      questionType: 'short_text',
      title: 'Nombre de la gestión adicional',
      description: 'Indique el nombre exacto con el que debe aparecer esta gestión en el CRM.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: idx++,
      optionsConfig: {
        placeholder: 'Ej: Regularización / Alzamiento de hipoteca / Estudio cabida...',
        minLength: 0,
        maxLength: 140,
        celesteBox: true
      },
      logicRules
    });
  }

  const baseFichaItems = [
    {
      suffix: 'q1_etiqueta_ayuda',
      questionType: 'long_text',
      title: 'Texto para la etiqueta de ayuda: en una o dos frases, ¿qué hace esta gestión?',
      description: 'Máximo 200 caracteres. Es el texto que verá el broker al tocar el botón ⓘ junto a la gestión.',
      optionsConfig: {
        placeholder: 'Escriba aquí una explicación breve (máx. 200 caracteres)...',
        rows: 2,
        minLength: 0,
        maxLength: 200,
        celesteBox: true
      }
    },
    {
      suffix: 'q2_explicacion_completa',
      questionType: 'long_text',
      title: 'Explicación completa: ¿en qué consiste? Explíquelo como a un broker nuevo.',
      description: 'La usará el Asistente Vectorial para orientar a los brokers.',
      optionsConfig: {
        placeholder: 'Explique con detalle en qué consiste esta gestión...',
        rows: 4,
        minLength: 0,
        maxLength: 4000,
        celesteBox: true
      }
    },
    {
      suffix: 'q3_entregable',
      questionType: 'long_text',
      title: '¿Qué recibe el broker o su cliente al terminar?',
      description: 'Por ejemplo: un informe, un contrato o un plano.',
      optionsConfig: {
        placeholder: 'Indique el entregable final...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      }
    },
    {
      suffix: 'q4_variantes',
      questionType: 'long_text',
      title: '¿Tiene variantes? ¿Cuáles?',
      description: variantesExample,
      optionsConfig: {
        placeholder: 'Indique las variantes si existen, o «No aplica»...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      }
    },
    {
      suffix: 'q5_situaciones_broker',
      questionType: 'long_text',
      title: '¿En qué situaciones la pide un broker? Indique ejemplos de lo que dice.',
      description: 'Por ejemplo: «necesito saber cuánto vale», «el cliente quiere dividir el terreno».',
      optionsConfig: {
        placeholder: 'Escriba situaciones habituales y frases de ejemplo...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      }
    },
    {
      suffix: 'q6_datos_al_pedir',
      questionType: 'long_text',
      title: '¿Qué datos debe entregar el broker al pedirla?',
      description: 'Por ejemplo: dirección, rol, datos del propietario, plazos del cliente.',
      optionsConfig: {
        placeholder: 'Liste los datos iniciales requeridos...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      }
    },
    {
      suffix: 'q7_documentos_despues',
      questionType: 'long_text',
      title: '¿Qué documentos se necesitan después?',
      description: 'Por ejemplo: escritura, certificado de dominio vigente, planos.',
      optionsConfig: {
        placeholder: 'Indique los antecedentes o documentos posteriores...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      }
    },
    {
      suffix: 'q8_demora_aprox',
      questionType: 'long_text',
      title: '¿Cuánto se demora, aproximadamente?',
      description: '',
      optionsConfig: {
        placeholder: 'Ej: 5 a 7 días hábiles (puede detallar por variante si corresponde)...',
        rows: 2,
        minLength: 0,
        maxLength: 1000,
        celesteBox: true
      }
    },
    {
      suffix: 'q9_informar_plazo',
      questionType: 'yes_no',
      title: '¿Se le puede informar ese plazo al broker?',
      description: '',
      optionsConfig: {
        yesLabel: 'Sí',
        noLabel: 'No'
      }
    },
    {
      suffix: 'q10_precio_referencia',
      questionType: 'long_text',
      title: '¿Tiene un precio de referencia? ¿Cuál?',
      description: '',
      optionsConfig: {
        placeholder: 'Indique el precio o rango de referencia (UF / CLP), o «No» / «No aplica»...',
        rows: 2,
        minLength: 0,
        maxLength: 1000,
        celesteBox: true
      }
    },
    {
      suffix: 'q11_informar_precio',
      questionType: 'yes_no',
      title: '¿Se le puede informar ese precio al broker?',
      description: '',
      optionsConfig: {
        yesLabel: 'Sí',
        noLabel: 'No'
      }
    },
    {
      suffix: 'q12_sin_propiedad_crm',
      questionType: 'yes_no',
      title: '¿Se puede pedir sin una propiedad cargada en el CRM?',
      description: '',
      optionsConfig: {
        yesLabel: 'Sí',
        noLabel: 'No'
      }
    },
    {
      suffix: 'q13_tipos_no_corresponde',
      questionType: 'checkboxes',
      title: '¿Para qué tipos de propiedad NO corresponde? Marque todas las que apliquen.',
      description: '',
      optionsConfig: {
        options: [
          'Casa',
          'Departamento',
          'Terreno',
          'Comercial',
          'Corresponde para todas'
        ],
        exclusiveOption: 'Corresponde para todas',
        minSelections: 0,
        maxSelections: 0
      }
    },
    {
      suffix: 'q14_junto_con_otra',
      questionType: 'long_text',
      title: '¿Se suele pedir junto con otra gestión? ¿Con cuál?',
      description: '',
      optionsConfig: {
        placeholder: 'Indique con qué otra gestión suele combinarse, o «No aplica»...',
        rows: 2,
        minLength: 0,
        maxLength: 1200,
        celesteBox: true
      }
    }
  ];

  for (const item of baseFichaItems) {
    questions.push({
      id: `${prefix}_${item.suffix}`,
      sectionId,
      questionType: item.questionType,
      title: item.title,
      description: item.description,
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: idx++,
      optionsConfig: item.optionsConfig,
      logicRules
    });
  }

  return { questions, nextOrderIndex: idx };
}

export function buildVectorialAssistantSurveyBundle(isoNow = new Date().toISOString()) {
  const sections = [
    {
      id: 'sec_av_01_inicio',
      title: 'Datos y 1. Gestiones que ofrecen',
      description: 'Instrucciones generales, datos de quien responde y catálogo de gestiones en el CRM.',
      orderIndex: 0
    },
    {
      id: 'sec_av_02_estudio_titulo',
      title: '2. Ficha: Estudio de título',
      description: 'Ficha de la gestión: 2. Estudio de título · Responda pensando solo en esta gestión.',
      orderIndex: 1
    },
    {
      id: 'sec_av_03_tasacion',
      title: '3. Ficha: Tasación',
      description: 'Ficha de la gestión: 3. Tasación · Responda pensando solo en esta gestión.',
      orderIndex: 2
    },
    {
      id: 'sec_av_04_contrato',
      title: '4. Ficha: Contrato',
      description: 'Ficha de la gestión: 4. Contrato · Responda pensando solo en esta gestión.',
      orderIndex: 3
    },
    {
      id: 'sec_av_05_subdivision',
      title: '5. Ficha: Subdivisión',
      description: 'Ficha de la gestión: 5. Subdivisión · Responda pensando solo en esta gestión.',
      orderIndex: 4
    },
    {
      id: 'sec_av_05b_adicional',
      title: 'Ficha adicional: Otra gestión',
      description: 'Ficha para la nueva gestión adicional indicada en la sección 1.',
      orderIndex: 5
    },
    {
      id: 'sec_av_06_proceso',
      title: '6. Proceso después de la solicitud',
      description: 'Tiempos de contacto, canales, estados de una solicitud, pagos y seguimiento.',
      orderIndex: 6
    },
    {
      id: 'sec_av_07_faq',
      title: '7. Preguntas frecuentes de los brokers',
      description: 'Beneficios, referidos, proveedores, gratuidad y consultas habituales.',
      orderIndex: 7
    },
    {
      id: 'sec_av_08_limites',
      title: '8. Límites y derivación',
      description: 'Restricciones temáticas del asistente, contactos de escalamiento y casos urgentes.',
      orderIndex: 8
    },
    {
      id: 'sec_av_09_frases',
      title: '9. Frases reales para probar',
      description: 'Mensajes reales anonimizados para evaluar la precisión del asistente antes de lanzarlo.',
      orderIndex: 9
    },
    {
      id: 'sec_av_10_informe',
      title: '10. Informe del proyecto de título',
      description: 'Antecedentes sobre Vectorial y el flujo previo al CRM para la institución académica.',
      orderIndex: 10
    }
  ];

  const questions = [];
  let orderIdx = 0;

  // =========================================================================
  // SECCIÓN INICIAL: PARA QUÉ ES + CÓMO RESPONDER + DATOS + 1. GESTIONES
  // =========================================================================
  questions.push(
    {
      id: 'q_av_intro_proposito',
      sectionId: 'sec_av_01_inicio',
      questionType: 'info_block',
      title: 'Para qué es este cuestionario',
      description:
        'Con sus respuestas vamos a: (1) Mostrar al broker una explicación de cada gestión al tocar el botón ⓘ en «Solicitar gestión»; (2) Configurar el Asistente Vectorial, que orientará a los brokers y creará sus solicitudes de gestión; y (3) Completar el informe del proyecto de título sobre el CRM (sección 10).',
      instructions:
        'Cómo responder: Escriba dentro de los recuadros celestes (se agrandan solos si necesita más espacio). En las opciones, marque las casillas correspondientes. Si una pregunta no aplica, escriba «No aplica». Si no tiene la respuesta, déjela en blanco. Lo más importante son las fichas de cada gestión (secciones 2 a 5).',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'highlight', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_datos_header',
      sectionId: 'sec_av_01_inicio',
      questionType: 'info_block',
      title: 'Datos de quien responde',
      description: 'Identificación general de quien completa este cuestionario.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'info', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_datos_nombre',
      sectionId: 'sec_av_01_inicio',
      questionType: 'short_text',
      title: 'Nombre',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Nombre y apellido de quien responde...',
        minLength: 0,
        maxLength: 180,
        autoFillRespondentName: true,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_datos_cargo',
      sectionId: 'sec_av_01_inicio',
      questionType: 'short_text',
      title: 'Cargo',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: Socio fundador, Director Comercial, Operaciones...',
        minLength: 0,
        maxLength: 180,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_datos_fecha',
      sectionId: 'sec_av_01_inicio',
      questionType: 'datetime',
      title: 'Fecha',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        mode: 'date',
        minDate: '',
        maxDate: '',
        autoFillToday: true,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s1_header',
      sectionId: 'sec_av_01_inicio',
      questionType: 'info_block',
      title: '1. Gestiones que ofrecen',
      description: 'Revisión del catálogo de gestiones disponibles en el CRM Vectorial.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'info', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s1_otra_gestion',
      sectionId: 'sec_av_01_inicio',
      questionType: 'long_text',
      title: 'Además de Estudio de título, Tasación, Contrato y Subdivisión, ¿ofrecen otra gestión que deba aparecer en el CRM? ¿Cuál?',
      description: 'Si agregan una, puede habilitar abajo una ficha adicional automática con las mismas preguntas de las secciones 2 a 5.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique cuál otra gestión ofrecen, o escriba «No» / «No aplica»...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s1_habilitar_ficha_extra',
      sectionId: 'sec_av_01_inicio',
      questionType: 'yes_no',
      title: '¿Desea completar también la ficha detallada de una gestión adicional?',
      description: 'Si marca «Sí», se agregará automáticamente una sección extra después de Subdivisión para rellenar su ficha.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        yesLabel: 'Sí, agregar ficha de otra gestión',
        noLabel: 'No, solo las 4 gestiones actuales'
      },
      logicRules: []
    }
  );

  // =========================================================================
  // SECCIÓN 2: ESTUDIO DE TÍTULO
  // =========================================================================
  const ficha2 = buildGestionFichaQuestions({
    prefix: 'q_av_s2',
    sectionId: 'sec_av_02_estudio_titulo',
    gestionName: '2. Estudio de título',
    variantesExample: 'Por ejemplo: estudio completo, revisión rápida.',
    startOrderIndex: orderIdx
  });
  questions.push(...ficha2.questions);
  orderIdx = ficha2.nextOrderIndex;

  // =========================================================================
  // SECCIÓN 3: TASACIÓN
  // =========================================================================
  const ficha3 = buildGestionFichaQuestions({
    prefix: 'q_av_s3',
    sectionId: 'sec_av_03_tasacion',
    gestionName: '3. Tasación',
    variantesExample: 'Por ejemplo: tasación comercial, tasación bancaria.',
    startOrderIndex: orderIdx
  });
  questions.push(...ficha3.questions);
  orderIdx = ficha3.nextOrderIndex;

  // =========================================================================
  // SECCIÓN 4: CONTRATO
  // =========================================================================
  const ficha4 = buildGestionFichaQuestions({
    prefix: 'q_av_s4',
    sectionId: 'sec_av_04_contrato',
    gestionName: '4. Contrato',
    variantesExample: 'Por ejemplo: promesa de compraventa, compraventa, arriendo.',
    startOrderIndex: orderIdx
  });
  questions.push(...ficha4.questions);
  orderIdx = ficha4.nextOrderIndex;

  // =========================================================================
  // SECCIÓN 5: SUBDIVISIÓN
  // =========================================================================
  const ficha5 = buildGestionFichaQuestions({
    prefix: 'q_av_s5',
    sectionId: 'sec_av_05_subdivision',
    gestionName: '5. Subdivisión',
    variantesExample: 'Por ejemplo: loteo, subdivisión rural, subdivisión urbana.',
    startOrderIndex: orderIdx
  });
  questions.push(...ficha5.questions);
  orderIdx = ficha5.nextOrderIndex;

  // =========================================================================
  // SECCIÓN 5B (CONDICIONAL): FICHA ADICIONAL SI AGREGAN OTRA GESTIÓN
  // =========================================================================
  const extraFichaRules = [
    {
      id: 'rule_ficha_extra',
      sourceQuestionId: 'q_av_s1_habilitar_ficha_extra',
      operator: 'equals',
      targetValue: 'Sí, agregar ficha de otra gestión'
    }
  ];
  const fichaExtra = buildGestionFichaQuestions({
    prefix: 'q_av_s5b',
    sectionId: 'sec_av_05b_adicional',
    gestionName: 'Otra gestión adicional',
    variantesExample: 'Indique si tiene modalidades o variantes específicas.',
    startOrderIndex: orderIdx,
    logicRules: extraFichaRules,
    includeCustomNameField: true
  });
  questions.push(...fichaExtra.questions);
  orderIdx = fichaExtra.nextOrderIndex;

  // =========================================================================
  // SECCIÓN 6: PROCESO DESPUÉS DE LA SOLICITUD
  // =========================================================================
  questions.push(
    {
      id: 'q_av_s6_intro',
      sectionId: 'sec_av_06_proceso',
      questionType: 'info_block',
      title: '6. Proceso después de la solicitud',
      description: 'Cómo opera el seguimiento, comunicación, estados y facturación una vez ingresada una solicitud.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'info', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s6_q1_tiempo_primera_resp',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Cuánto tarda el equipo en dar la primera respuesta a una solicitud?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: Menos de 2 horas hábiles / Dentro del mismo día...',
        rows: 2,
        minLength: 0,
        maxLength: 1000,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q2_quien_contacta',
      sectionId: 'sec_av_06_proceso',
      questionType: 'single_choice',
      title: '¿Quién contacta al broker después de la solicitud?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        options: ['Vectorial', 'El proveedor', 'Ambos'],
        layout: 'vertical'
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q3_canal_contacto',
      sectionId: 'sec_av_06_proceso',
      questionType: 'checkboxes',
      title: '¿Por qué canal se contacta al broker? Marque todos los que apliquen.',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: true,
      otherLabel: 'Otro',
      otherPlaceholder: 'Si marcó «Otro», indique cuál...',
      orderIndex: orderIdx++,
      optionsConfig: {
        options: ['WhatsApp', 'Correo', 'Llamada'],
        minSelections: 0,
        maxSelections: 0
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q4_estado_pendiente',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Qué significa para el broker el estado «Pendiente»?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Explique qué implica que una solicitud esté «Pendiente»...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q5_estado_en_proceso',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Qué significa el estado «En proceso»?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Explique qué implica que una solicitud esté «En proceso»...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q6_estado_resuelta',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Qué significa el estado «Resuelta»?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Explique qué implica que una solicitud esté «Resuelta»...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q7_estado_facturada',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Qué significa el estado «Facturada»?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Explique qué implica que una solicitud esté «Facturada»...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q8_quien_paga',
      sectionId: 'sec_av_06_proceso',
      questionType: 'single_choice',
      title: '¿Quién paga la gestión?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        options: ['El broker', 'El propietario', 'El cliente', 'Depende'],
        layout: 'vertical'
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q9_como_se_factura',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Cómo se factura?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Detalle cómo funciona el proceso de cobro y facturación...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q10_cancelar_o_cambiar',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Se puede cancelar o cambiar una solicitud? ¿Cómo lo pide el broker?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique condiciones y procedimiento para cancelar o modificar...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q11_sin_movimiento',
      sectionId: 'sec_av_06_proceso',
      questionType: 'long_text',
      title: '¿Qué pasa si una solicitud lleva varios días sin movimiento?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique qué seguimiento o protocolo se aplica...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s6_q12_informar_estado',
      sectionId: 'sec_av_06_proceso',
      questionType: 'yes_no',
      title: '¿El asistente también debe informar al broker el estado de sus solicitudes?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        yesLabel: 'Sí',
        noLabel: 'No'
      },
      logicRules: []
    }
  );

  // =========================================================================
  // SECCIÓN 7: PREGUNTAS FRECUENTES DE LOS BROKERS
  // =========================================================================
  questions.push(
    {
      id: 'q_av_s7_intro',
      sectionId: 'sec_av_07_faq',
      questionType: 'info_block',
      title: '7. Preguntas frecuentes de los brokers',
      description: 'Consultas habituales de los corredores para que el Asistente Vectorial las responda con exactitud.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'info', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s7_q1_que_gana_broker',
      sectionId: 'sec_av_07_faq',
      questionType: 'long_text',
      title: '¿Qué gana el broker al pedir gestiones a través de Vectorial?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Describa los beneficios o ventajas para el broker...',
        rows: 3,
        minLength: 0,
        maxLength: 3000,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s7_q2_referidos',
      sectionId: 'sec_av_07_faq',
      questionType: 'long_text',
      title: '¿Cómo funcionan los referidos?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Explique la mecánica de referidos o comisiones si aplica...',
        rows: 3,
        minLength: 0,
        maxLength: 3000,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s7_q3_varias_gestiones',
      sectionId: 'sec_av_07_faq',
      questionType: 'yes_no',
      title: '¿Puede el broker pedir varias gestiones para la misma propiedad?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        yesLabel: 'Sí',
        noLabel: 'No'
      },
      logicRules: []
    },
    {
      id: 'q_av_s7_q4_informar_proveedor',
      sectionId: 'sec_av_07_faq',
      questionType: 'yes_no',
      title: '¿Se le puede informar al broker qué proveedor hace su gestión?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        yesLabel: 'Sí',
        noLabel: 'No'
      },
      logicRules: []
    },
    {
      id: 'q_av_s7_q5_proveedor_no_responde',
      sectionId: 'sec_av_07_faq',
      questionType: 'long_text',
      title: '¿Qué debe hacer el broker si el proveedor no le responde?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique los pasos a seguir o a quién acudir...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s7_q6_crm_gratuito',
      sectionId: 'sec_av_07_faq',
      questionType: 'long_text',
      title: '¿El uso del CRM es gratuito para el broker? ¿Tiene algún compromiso?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Aclare costos, condiciones de acceso o compromisos...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s7_q7_otras_preguntas',
      sectionId: 'sec_av_07_faq',
      questionType: 'long_text',
      title: 'Escriba otras preguntas que les hacen los brokers, con su respuesta.',
      description: 'Lo ideal son entre 10 y 20. Formato sugerido: «P: …  R: …».',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'P: ¿...?\nR: ...\n\nP: ¿...?\nR: ...',
        rows: 8,
        minLength: 0,
        maxLength: 20000,
        celesteBox: true
      },
      logicRules: []
    }
  );

  // =========================================================================
  // SECCIÓN 8: LÍMITES Y DERIVACIÓN
  // =========================================================================
  questions.push(
    {
      id: 'q_av_s8_intro',
      sectionId: 'sec_av_08_limites',
      questionType: 'info_block',
      title: '8. Límites y derivación',
      description: 'Temas restringidos para el asistente y canales de atención humana cuando requiera derivar.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'info', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s8_q1_temas_prohibidos',
      sectionId: 'sec_av_08_limites',
      questionType: 'checkboxes',
      title: '¿De qué temas el asistente nunca debe hablar? Marque todos los que apliquen.',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: true,
      otherLabel: 'Otro',
      otherPlaceholder: 'Si marcó «Otro», indique cuál...',
      orderIndex: orderIdx++,
      optionsConfig: {
        options: [
          'Precios',
          'Plazos garantizados',
          'Asesoría legal',
          'Asesoría tributaria',
          'Opiniones sobre proveedores'
        ],
        minSelections: 0,
        maxSelections: 0
      },
      logicRules: []
    },
    {
      id: 'q_av_s8_q2_correo_derivacion',
      sectionId: 'sec_av_08_limites',
      questionType: 'short_text',
      title: 'Cuando el asistente no sepa responder, ¿a qué correo debe derivar?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: contacto@vectorial.cl',
        minLength: 0,
        maxLength: 250,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s8_q3_whatsapp_derivacion',
      sectionId: 'sec_av_08_limites',
      questionType: 'short_text',
      title: '¿A qué WhatsApp o teléfono debe derivar?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: +56 9 1234 5678',
        minLength: 0,
        maxLength: 250,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s8_q4_persona_y_horario',
      sectionId: 'sec_av_08_limites',
      questionType: 'long_text',
      title: '¿Quién es la persona de contacto y cuál es su horario de atención?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique nombre/cargo de contacto y días/horarios de atención...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s8_q5_casos_urgentes',
      sectionId: 'sec_av_08_limites',
      questionType: 'long_text',
      title: '¿Hay casos urgentes que deban pasar directo a una persona? ¿Cuáles?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Describa situaciones urgentes que requieran atención humana directa...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s8_q6_alcance_preguntas',
      sectionId: 'sec_av_08_limites',
      questionType: 'single_choice',
      title: '¿Puede el asistente responder preguntas generales del rubro inmobiliario, o solo sobre las gestiones de Vectorial?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        options: ['Solo gestiones de Vectorial', 'También preguntas generales'],
        layout: 'vertical'
      },
      logicRules: []
    }
  );

  // =========================================================================
  // SECCIÓN 9: FRASES REALES PARA PROBAR
  // =========================================================================
  questions.push(
    {
      id: 'q_av_s9_intro',
      sectionId: 'sec_av_09_frases',
      questionType: 'info_block',
      title: '9. Frases reales para probar',
      description:
        'Estas frases no se usan para entrenar al asistente, sino para comprobar que responde bien antes de lanzarlo.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'highlight', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s9_q1_mensajes_reales',
      sectionId: 'sec_av_09_frases',
      questionType: 'long_text',
      title: 'Pegue entre 20 y 30 mensajes reales de brokers en los que piden gestiones o preguntan por su estado (de WhatsApp o correo).',
      description:
        'Quite nombres, teléfonos, RUT y direcciones completas. Si puede, indique al lado qué gestión correspondía.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder:
          '1. «Hola, necesito revisar los papeles de una casa antes de firmar promesa...» -> Estudio de título\n2. «¿Cómo va la tasación de la parcela?» -> Estado de solicitud\n...',
        rows: 10,
        minLength: 0,
        maxLength: 25000,
        celesteBox: true
      },
      logicRules: []
    }
  );

  // =========================================================================
  // SECCIÓN 10: PARA EL INFORME DEL PROYECTO DE TÍTULO
  // =========================================================================
  questions.push(
    {
      id: 'q_av_s10_intro',
      sectionId: 'sec_av_10_informe',
      questionType: 'info_block',
      title: '10. Para el informe del proyecto de título',
      description:
        'Estas preguntas no son para el asistente. Son para el informe del proyecto de título sobre el CRM Vectorial, que se presenta a la institución académica.',
      instructions: 'Subsección A: Sobre la empresa',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'highlight', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s10_q1_anio_inicio',
      sectionId: 'sec_av_10_informe',
      questionType: 'short_text',
      title: '¿En qué año comenzó Vectorial?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: 2021',
        minLength: 0,
        maxLength: 200,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q2_como_surgio',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Cómo surgió el servicio de apoyo a corredores inmobiliarios?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Cuéntenos brevemente el origen y motivación del servicio...',
        rows: 4,
        minLength: 0,
        maxLength: 4000,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q3_integrantes_equipo',
      sectionId: 'sec_av_10_informe',
      questionType: 'short_text',
      title: '¿Cuántas personas integran actualmente el equipo?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: 5 personas internas + red de especialistas...',
        minLength: 0,
        maxLength: 300,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q4_cargos_socios',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Qué cargos tienen Esteban Gallegos y Fabián Núñez en Vectorial?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique el cargo y rol de cada uno...',
        rows: 2,
        minLength: 0,
        maxLength: 1200,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q5_cantidad_corredores',
      sectionId: 'sec_av_10_informe',
      questionType: 'short_text',
      title: '¿A cuántos corredores atienden actualmente?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique la cantidad aproximada de corredores...',
        minLength: 0,
        maxLength: 300,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q6_solicitudes_mes',
      sectionId: 'sec_av_10_informe',
      questionType: 'short_text',
      title: '¿Cuántas solicitudes reciben en un mes habitual?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique el volumen mensual aproximado...',
        minLength: 0,
        maxLength: 300,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q7_gestiones_frecuentes',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Cuáles son los tipos de gestión más frecuentes?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Indique cuáles se solicitan con mayor frecuencia...',
        rows: 2,
        minLength: 0,
        maxLength: 1500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_antes_crm_header',
      sectionId: 'sec_av_10_informe',
      questionType: 'info_block',
      title: 'Sobre cómo trabajaban antes del CRM',
      description: 'Antecedentes del proceso previo para documentar las mejoras logradas con el CRM Vectorial.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: { calloutStyle: 'info', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_av_s10_q8_canales_antes',
      sectionId: 'sec_av_10_informe',
      questionType: 'checkboxes',
      title: '¿Por qué canales llegaban las solicitudes? Marque todos los que apliquen.',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: true,
      otherLabel: 'Otro',
      otherPlaceholder: 'Si marcó «Otro», indique cuál...',
      orderIndex: orderIdx++,
      optionsConfig: {
        options: ['WhatsApp', 'Correo', 'Llamada', 'Presencial'],
        minSelections: 0,
        maxSelections: 0
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q9_quien_recibia',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Quién las recibía, las derivaba y hacía el seguimiento?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Describa cómo se distribuían estas tareas en el equipo...',
        rows: 3,
        minLength: 0,
        maxLength: 2500,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q10_principal_dificultad',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Cuál era la principal dificultad de ese proceso?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Describa los principales cuellos de botella o dificultades...',
        rows: 3,
        minLength: 0,
        maxLength: 3000,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q11_caso_real',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Pueden compartir un caso real anonimizado y contar cómo llegó la solicitud, cómo se gestionó y cómo se cerró?',
      description: 'Quite nombres, teléfonos, RUT y direcciones.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Relate brevemente el caso de principio a fin (sin datos personales)...',
        rows: 5,
        minLength: 0,
        maxLength: 6000,
        celesteBox: true
      },
      logicRules: []
    },
    {
      id: 'q_av_s10_q12_tiempo_recuperar',
      sectionId: 'sec_av_10_informe',
      questionType: 'long_text',
      title: '¿Cuánto tiempo tomaba, aproximadamente, recuperar los antecedentes de una solicitud?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: orderIdx++,
      optionsConfig: {
        placeholder: 'Ej: Entre 15 y 30 minutos buscando en chats y correos...',
        rows: 2,
        minLength: 0,
        maxLength: 1200,
        celesteBox: true
      },
      logicRules: []
    }
  );

  const survey = {
    id: VECTORIAL_ASSISTANT_SURVEY_ID,
    slug: VECTORIAL_ASSISTANT_SURVEY_SLUG,
    title: 'Cuestionario para el Asistente Vectorial',
    description:
      'CRM Vectorial · Información de las gestiones (Estudio de título, Tasación, Contrato, Subdivisión), flujo operativo, límites del asistente e informe de proyecto de título.',
    category: 'CRM Vectorial · IA',
    status: 'published',
    currentVersion: 1,
    sections,
    questions,
    settings: {
      startsAt: null,
      endsAt: null,
      allowAnonymous: false,
      allowMultipleResponses: true,
      allowEditAfterSubmit: true,
      showProgressBar: true,
      paginationMode: 'sections',
      welcomeTitle: 'Cuestionario para el Asistente Vectorial',
      welcomeMessage:
        'Su progreso se guarda automáticamente mientras escribe. Puede avanzar libremente entre secciones, dejar en blanco lo que no tenga a mano y retomar cuando quiera.',
      thankYouTitle: '¡Gracias por su tiempo!',
      thankYouMessage:
        'Sus respuestas han quedado guardadas correctamente y se han enviado de forma automática. También puede descargar una copia en PDF o archivo de respaldo desde los botones inferiores.',
      notifyOnResponse: true,
      notificationEmail: 'sebastian31reinoso10@gmail.com',
      accessMode: 'public_link',
      accessPasscode: ''
    },
    themeConfig: {
      accentColor: '#0284c7',
      secondaryColor: '#0d9488',
      cardStyle: 'glass',
      headerBadge: 'CRM VECTORIAL · INFORMACIÓN DE LAS GESTIONES',
      showQuestionNumbers: true,
      numberBySection: true
    },
    createdAt: isoNow,
    updatedAt: isoNow
  };

  const version = {
    id: 'ver_asistente_vectorial_v1',
    surveyId: VECTORIAL_ASSISTANT_SURVEY_ID,
    versionNumber: 1,
    changeSummary: 'Publicación oficial del Cuestionario para el Asistente Vectorial (v1)',
    schemaSnapshot: { sections, questions },
    createdAt: isoNow
  };

  const generalLink = {
    id: 'lnk_gen_asistente_vectorial',
    surveyId: VECTORIAL_ASSISTANT_SURVEY_ID,
    token: VECTORIAL_ASSISTANT_GENERAL_TOKEN,
    linkType: 'general',
    label: 'Enlace Oficial — Cuestionario Asistente Vectorial',
    recipientName: '',
    recipientEmail: '',
    recipientPhone: '',
    isActive: true,
    allowEditAfterSubmit: true,
    requireAuth: false,
    maxResponses: null,
    expiresAt: null,
    accessCount: 0,
    lastAccessedAt: null,
    createdAt: isoNow
  };

  return { survey, version, generalLink };
}
