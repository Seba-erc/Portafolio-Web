// =============================================================================
// REPOSITORIO UNIFICADO DE ENCUESTAS Y RESPUESTAS (SUPABASE POSTGRESQL + SYNC)
// Implementa:
// - Persistencia relacional en PostgreSQL (Supabase) + Cola Offline con reintento.
// - Motor de Versionado Inmutable (survey_versions) cuando hay respuestas previas.
// - Enlaces Generales y Personalizados con tokens criptográficos revocables.
// - UPSERT atómico de respuestas sin duplicados (session_id + question_id).
// - Recuperación multi-dispositivo mediante token personal o recovery_token.
// - Historial de Auditoría diferenciado (Participante vs Administrador).
// =============================================================================

import { isSupabaseConfigured, supabaseRestRequest } from './supabaseClient';
import {
  formatAnswerForDisplay,
  isAnswerFilled,
  isQuestionVisible,
  sanitizeText
} from '../data/questionTypesRegistry';
import {
  VECTORIAL_ASSISTANT_GENERAL_TOKEN,
  VECTORIAL_ASSISTANT_SURVEY_ID,
  buildVectorialAssistantSurveyBundle
} from '../data/vectorialAssistantSurvey';

const DB_STORAGE_KEY = 'serc_surveys_relational_db_v2';
const SYNC_QUEUE_KEY = 'serc_surveys_offline_queue_v2';
const VECTORIAL_CLEAN_RESET_KEY = 'serc_vectorial_clean_reset_v1';

const DEFAULT_ADMIN_EMAIL =
  import.meta.env?.VITE_SURVEYS_ADMIN_EMAIL || 'sebastian31reinoso10@gmail.com';

const broadcastChannel =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('serc_surveys_sync') : null;

export function subscribeToSurveyChanges(callback) {
  const onStorage = (e) => {
    if (e.key === DB_STORAGE_KEY) callback();
  };
  const onMessage = () => callback();
  window.addEventListener('storage', onStorage);
  if (broadcastChannel) broadcastChannel.addEventListener('message', onMessage);
  return () => {
    window.removeEventListener('storage', onStorage);
    if (broadcastChannel) broadcastChannel.removeEventListener('message', onMessage);
  };
}

function notifyChanges() {
  if (broadcastChannel) {
    try {
      broadcastChannel.postMessage({ type: 'DB_UPDATED', ts: Date.now() });
    } catch {
      // ignore
    }
  }
}

export function generateSecureToken(prefix = 'tk') {
  const arr = new Uint8Array(10);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex.slice(0, 14)}`;
}

/**
 * Datos semilla realistas para pruebas inmediatas y demostración completa
 */
function buildInitialDatabaseSeed() {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const twoHoursAgo = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
  const thirtyMinsAgo = new Date(now.getTime() - 30 * 60 * 1000).toISOString();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 3600 * 1000).toISOString();

  const survey1Id = 'srv_crm_vectorial_01';
  const survey2Id = 'srv_ux_portafolio_02';

  const survey1Questions = [
    {
      id: 'q_crm_info',
      sectionId: 'sec_1',
      questionType: 'info_block',
      title: 'Bienvenido a la Evaluación Oficial de Plataforma',
      description: 'Tus respuestas se guardan automáticamente mientras avanzas. Puedes cerrar la página y retomar desde cualquier dispositivo usando tu enlace personal.',
      instructions: 'Tiempo estimado: 3 minutos.',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: 0,
      optionsConfig: { calloutStyle: 'highlight', bannerImageUrl: '' },
      logicRules: []
    },
    {
      id: 'q_crm_rol',
      sectionId: 'sec_1',
      questionType: 'single_choice',
      title: '¿Cuál es tu rol principal dentro de la operación inmobiliaria?',
      description: 'Selecciona la función que desempeñas con mayor frecuencia.',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: true,
      otherLabel: 'Otro cargo o área',
      otherPlaceholder: 'Especifica tu cargo...',
      orderIndex: 1,
      optionsConfig: {
        options: ['Broker Inmobiliario', 'Coordinador Comercial', 'Gerencia / Dirección', 'Soporte y Operaciones'],
        layout: 'vertical'
      },
      logicRules: []
    },
    {
      id: 'q_crm_modulos',
      sectionId: 'sec_1',
      questionType: 'checkboxes',
      title: '¿Qué módulos de la plataforma utilizas semanalmente?',
      description: 'Puedes marcar todas las casillas que correspondan.',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: true,
      otherLabel: 'Otro módulo o integración',
      otherPlaceholder: 'Indica qué otro módulo utilizas...',
      orderIndex: 2,
      optionsConfig: {
        options: [
          'Gestión de Cartera de Propiedades',
          'Seguimiento de Prospectos (Leads)',
          'Automatización e Inteligencia Artificial',
          'Reportes y Métricas Comerciales'
        ],
        minSelections: 1,
        maxSelections: 0
      },
      logicRules: []
    },
    {
      id: 'q_crm_estrellas',
      sectionId: 'sec_2',
      questionType: 'star_rating',
      title: '¿Cómo calificarías la velocidad y fluidez general del sistema?',
      description: '1 estrella = Muy lento · 5 estrellas = Extremadamente rápido.',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: false,
      orderIndex: 3,
      optionsConfig: {
        maxStars: 5,
        lowLabel: 'Muy lento',
        highLabel: 'Muy fluido'
      },
      logicRules: []
    },
    {
      id: 'q_crm_motivo_bajo',
      sectionId: 'sec_2',
      questionType: 'long_text',
      title: 'Notamos que calificaste la velocidad con 3 estrellas o menos. ¿En qué pantalla experimentaste lentitud?',
      description: 'Pregunta condicional mostrada automáticamente cuando la calificación anterior es menor o igual a 3.',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: false,
      orderIndex: 4,
      optionsConfig: {
        placeholder: 'Describe brevemente qué acción estabas realizando...',
        rows: 3,
        minLength: 5,
        maxLength: 800
      },
      logicRules: [
        {
          id: 'rule_1',
          sourceQuestionId: 'q_crm_estrellas',
          operator: 'lte',
          targetValue: '3'
        }
      ]
    },
    {
      id: 'q_crm_matriz',
      sectionId: 'sec_2',
      questionType: 'matrix_grid',
      title: 'Evalúa los siguientes atributos técnicos de la plataforma:',
      description: 'Selecciona un nivel de satisfacción para cada fila.',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: false,
      orderIndex: 5,
      optionsConfig: {
        matrixMode: 'single',
        rows: ['Diseño visual e interfaz', 'Adaptación en celular', 'Precisión del asistente IA', 'Estabilidad del guardado'],
        columns: ['Deficiente', 'Regular', 'Bueno', 'Excelente']
      },
      logicRules: []
    },
    {
      id: 'q_crm_nps',
      sectionId: 'sec_3',
      questionType: 'linear_scale',
      title: 'En una escala del 1 al 10, ¿qué tan probable es que recomiendes esta solución a otro equipo?',
      description: 'Indicador NPS (Net Promoter Score).',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: false,
      orderIndex: 6,
      optionsConfig: {
        min: 1,
        max: 10,
        minLabel: 'Nada probable',
        maxLabel: 'Totalmente probable'
      },
      logicRules: []
    },
    {
      id: 'q_crm_ia_sino',
      sectionId: 'sec_3',
      questionType: 'yes_no',
      title: '¿Te gustaría participar en el piloto de nuevas funciones de Inteligencia Artificial?',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: true,
      allowOther: false,
      orderIndex: 7,
      optionsConfig: {
        yesLabel: 'Sí, quiero participar',
        noLabel: 'No por ahora'
      },
      logicRules: []
    },
    {
      id: 'q_crm_captura',
      sectionId: 'sec_3',
      questionType: 'file_upload',
      title: 'Adjunta una captura o documento de referencia (Opcional)',
      description: 'Si deseas compartir un ejemplo visual o reporte PDF.',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: 8,
      optionsConfig: {
        allowedTypes: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
        allowedExtensionsLabel: 'PNG, JPG, WEBP o PDF (máx. 4 MB)',
        maxSizeMB: 4,
        allowMultipleFiles: false
      },
      logicRules: []
    },
    {
      id: 'q_crm_comentarios',
      sectionId: 'sec_3',
      questionType: 'long_text',
      title: 'Comentarios adicionales o mejoras que te gustaría ver implementadas:',
      description: '',
      instructions: '',
      imageUrl: '',
      isRequired: false,
      allowOther: false,
      orderIndex: 9,
      optionsConfig: {
        placeholder: 'Tus sugerencias nos ayudan a priorizar el roadmap...',
        rows: 3,
        minLength: 0,
        maxLength: 1500
      },
      logicRules: []
    }
  ];

  const survey1Sections = [
    { id: 'sec_1', title: '1. Perfil y Uso de Módulos', description: 'Información sobre tu rol y herramientas utilizadas.', orderIndex: 0 },
    { id: 'sec_2', title: '2. Rendimiento y Experiencia UX', description: 'Evaluación técnica de velocidad, interfaz y dispositivos.', orderIndex: 1 },
    { id: 'sec_3', title: '3. Valoración Global y Futuro', description: 'Escala NPS, piloto de IA y sugerencias abiertas.', orderIndex: 2 }
  ];

  const survey1 = {
    id: survey1Id,
    slug: 'satisfaccion-crm-vectorial',
    title: 'Satisfacción y Experiencia UX — CRM Inmobiliario Vectorial',
    description: 'Encuesta oficial para evaluar rendimiento, diseño multi-dispositivo y módulos de Inteligencia Artificial de la plataforma.',
    category: 'Producto & UX',
    status: 'published',
    currentVersion: 2,
    sections: survey1Sections,
    questions: survey1Questions,
    settings: {
      startsAt: yesterday.slice(0, 16),
      endsAt: nextMonth.slice(0, 16),
      allowAnonymous: false,
      allowMultipleResponses: true,
      allowEditAfterSubmit: true,
      showProgressBar: true,
      paginationMode: 'sections',
      welcomeTitle: 'Evaluación de Experiencia · CRM Vectorial',
      welcomeMessage: 'Tu progreso se guarda automáticamente en tiempo real. Puedes pausar y continuar desde tu celular o computador cuando quieras.',
      thankYouTitle: '¡Muchas gracias por completar la encuesta!',
      thankYouMessage: 'Tus respuestas han quedado registradas en la base de datos. Conserva tu enlace personal por si deseas revisar o actualizar tus respuestas.',
      notifyOnResponse: true,
      notificationEmail: DEFAULT_ADMIN_EMAIL,
      accessMode: 'public_link',
      accessPasscode: ''
    },
    themeConfig: {
      accentColor: '#7c6cff',
      secondaryColor: '#4f8cff',
      cardStyle: 'glass',
      headerBadge: 'ENCUESTA OFICIAL · SERC',
      showQuestionNumbers: true
    },
    createdAt: yesterday,
    updatedAt: twoHoursAgo
  };

  // Segunda encuesta para demostrar los 16 tipos completos y estado borrador/publicable
  const survey2 = {
    id: survey2Id,
    slug: 'registro-proyectos-consultoria-ti',
    title: 'Diagnóstico Técnico y Levantamiento de Requerimientos Web',
    description: 'Formulario integral con los 16 tipos de preguntas para clientes y evaluación de proyectos de software.',
    category: 'Consultoría & Desarrollo',
    status: 'published',
    currentVersion: 1,
    sections: [
      { id: 'sec_a', title: '1. Datos de Contacto y Proyecto', description: 'Identificación del solicitante y plazos.', orderIndex: 0 },
      { id: 'sec_b', title: '2. Especificaciones Funcionales', description: 'Prioridades técnicas y archivos adjuntos.', orderIndex: 1 }
    ],
    questions: [
      {
        id: 'q_s2_nombre',
        sectionId: 'sec_a',
        questionType: 'short_text',
        title: 'Nombre completo o empresa solicitante',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: true,
        allowOther: false,
        orderIndex: 0,
        optionsConfig: { placeholder: 'Ej. Constructora Andina SpA', minLength: 2, maxLength: 120 },
        logicRules: []
      },
      {
        id: 'q_s2_email',
        sectionId: 'sec_a',
        questionType: 'email',
        title: 'Correo electrónico de contacto corporativo',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: true,
        allowOther: false,
        orderIndex: 1,
        optionsConfig: { placeholder: 'contacto@empresa.cl', allowedDomain: '' },
        logicRules: []
      },
      {
        id: 'q_s2_tel',
        sectionId: 'sec_a',
        questionType: 'phone',
        title: 'Número telefónico / WhatsApp',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: true,
        allowOther: false,
        orderIndex: 2,
        optionsConfig: { placeholder: '+56 9 8765 4321', defaultPrefix: '+56' },
        logicRules: []
      },
      {
        id: 'q_s2_tipo',
        sectionId: 'sec_a',
        questionType: 'dropdown',
        title: 'Tipo principal de solución requerida',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: true,
        allowOther: true,
        otherLabel: 'Otro tipo de sistema',
        otherPlaceholder: 'Describe el tipo de solución...',
        orderIndex: 3,
        optionsConfig: {
          placeholder: 'Selecciona una categoría...',
          options: ['Aplicación Web Full-Stack / SaaS', 'Sistema CRM / ERP a Medida', 'Integración de Inteligencia Artificial', 'E-Commerce / Portal Corporativo']
        },
        logicRules: []
      },
      {
        id: 'q_s2_presupuesto',
        sectionId: 'sec_a',
        questionType: 'number',
        title: 'Cantidad estimada de usuarios concurrentes del sistema',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: true,
        allowOther: false,
        orderIndex: 4,
        optionsConfig: { placeholder: '50', min: 1, max: 100000, step: 1, unit: 'usuarios' },
        logicRules: []
      },
      {
        id: 'q_s2_fecha',
        sectionId: 'sec_b',
        questionType: 'datetime',
        title: 'Fecha y hora ideal para reunión de kickoff técnico',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: false,
        allowOther: false,
        orderIndex: 5,
        optionsConfig: { mode: 'datetime-local', minDate: '', maxDate: '' },
        logicRules: []
      },
      {
        id: 'q_s2_multi',
        sectionId: 'sec_b',
        questionType: 'multiple_choice',
        title: 'Selecciona las tecnologías o integraciones deseadas',
        description: '',
        instructions: '',
        imageUrl: '',
        isRequired: true,
        allowOther: true,
        otherLabel: 'Otra integración',
        otherPlaceholder: 'Indica qué integración necesitas...',
        orderIndex: 6,
        optionsConfig: {
          options: ['Autenticación SSO / Roles', 'Base de Datos PostgreSQL', 'Reportes Excel y PDF', 'Notificaciones por WhatsApp / Email'],
          minSelections: 1,
          maxSelections: 4
        },
        logicRules: []
      }
    ],
    settings: {
      startsAt: null,
      endsAt: null,
      allowAnonymous: false,
      allowMultipleResponses: true,
      allowEditAfterSubmit: true,
      showProgressBar: true,
      paginationMode: 'sections',
      welcomeTitle: 'Diagnóstico Técnico de Proyecto',
      welcomeMessage: 'Completa los datos de tu requerimiento. Tu avance se guarda en cada paso.',
      thankYouTitle: '¡Requerimiento recibido!',
      thankYouMessage: 'Analizaremos la información y nos pondremos en contacto contigo a la brevedad.',
      notifyOnResponse: true,
      notificationEmail: DEFAULT_ADMIN_EMAIL,
      accessMode: 'public_link',
      accessPasscode: ''
    },
    themeConfig: {
      accentColor: '#4f8cff',
      secondaryColor: '#7c6cff',
      cardStyle: 'glass',
      headerBadge: 'CONSULTORÍA TI · SERC',
      showQuestionNumbers: true
    },
    createdAt: yesterday,
    updatedAt: yesterday
  };

  // Enlaces iniciales (1 general + 3 personalizados para survey1, 1 general para survey2)
  const links = [
    {
      id: 'lnk_gen_crm',
      surveyId: survey1Id,
      token: 'gen_crm_vectorial',
      linkType: 'general',
      label: 'Enlace General Público — Equipo Comercial',
      recipientName: '',
      recipientEmail: '',
      recipientPhone: '',
      isActive: true,
      allowEditAfterSubmit: true,
      requireAuth: false,
      maxResponses: null,
      expiresAt: nextMonth.slice(0, 16),
      accessCount: 14,
      lastAccessedAt: thirtyMinsAgo,
      createdAt: yesterday
    },
    {
      id: 'lnk_pers_carlos',
      surveyId: survey1Id,
      token: 'tk_carlos_munoz_9f2a',
      linkType: 'personalized',
      label: 'Invitación Personalizada — Carlos Muñoz (Gerencia)',
      recipientName: 'Carlos Muñoz',
      recipientEmail: 'cmunoz@vectorial.cl',
      recipientPhone: '+56 9 9123 4567',
      isActive: true,
      allowEditAfterSubmit: true,
      requireAuth: false,
      maxResponses: 1,
      expiresAt: nextMonth.slice(0, 16),
      accessCount: 3,
      lastAccessedAt: twoHoursAgo,
      createdAt: yesterday
    },
    {
      id: 'lnk_pers_andrea',
      surveyId: survey1Id,
      token: 'tk_andrea_soto_b4c8',
      linkType: 'personalized',
      label: 'Invitación Personalizada — Andrea Soto (Broker Senior)',
      recipientName: 'Andrea Soto',
      recipientEmail: 'asoto@vectorial.cl',
      recipientPhone: '+56 9 8456 7890',
      isActive: true,
      allowEditAfterSubmit: true,
      requireAuth: false,
      maxResponses: 1,
      expiresAt: nextMonth.slice(0, 16),
      accessCount: 2,
      lastAccessedAt: thirtyMinsAgo,
      createdAt: yesterday
    },
    {
      id: 'lnk_pers_matias',
      surveyId: survey1Id,
      token: 'tk_matias_rojas_d7e1',
      linkType: 'personalized',
      label: 'Invitación Personalizada — Matías Rojas (Operaciones)',
      recipientName: 'Matías Rojas',
      recipientEmail: 'mrojas@vectorial.cl',
      recipientPhone: '+56 9 7654 3210',
      isActive: true,
      allowEditAfterSubmit: false,
      requireAuth: false,
      maxResponses: 1,
      expiresAt: nextMonth.slice(0, 16),
      accessCount: 0,
      lastAccessedAt: null,
      createdAt: yesterday
    },
    {
      id: 'lnk_gen_consultoria',
      surveyId: survey2Id,
      token: 'gen_diagnostico_ti',
      linkType: 'general',
      label: 'Enlace General — Clientes Consultoría',
      recipientName: '',
      recipientEmail: '',
      recipientPhone: '',
      isActive: true,
      allowEditAfterSubmit: true,
      requireAuth: false,
      maxResponses: null,
      expiresAt: null,
      accessCount: 4,
      lastAccessedAt: yesterday,
      createdAt: yesterday
    }
  ];

  // Sesiones iniciales (1 completada, 1 en proceso al 63% lista para continuar, 1 completada vía enlace general)
  const sessions = [
    {
      id: 'ses_carlos_01',
      surveyId: survey1Id,
      surveyVersion: 2,
      linkId: 'lnk_pers_carlos',
      linkToken: 'tk_carlos_munoz_9f2a',
      linkType: 'personalized',
      recoveryToken: 'tk_carlos_munoz_9f2a',
      respondentName: 'Carlos Muñoz',
      respondentEmail: 'cmunoz@vectorial.cl',
      respondentPhone: '+56 9 9123 4567',
      status: 'completed',
      currentSectionIndex: 2,
      progressPercent: 100,
      canEditSubmitted: true,
      lastModifiedBy: 'participant',
      deviceInfo: 'Escritorio · Windows / Chrome',
      startedAt: yesterday,
      lastSavedAt: twoHoursAgo,
      submittedAt: twoHoursAgo,
      answers: {
        q_crm_rol: { value: 'Gerencia / Dirección', otherText: '', updatedAt: twoHoursAgo, modifiedBy: 'participant' },
        q_crm_modulos: {
          value: ['Gestión de Cartera de Propiedades', 'Automatización e Inteligencia Artificial', 'Reportes y Métricas Comerciales'],
          otherText: '',
          updatedAt: twoHoursAgo,
          modifiedBy: 'participant'
        },
        q_crm_estrellas: { value: 5, otherText: '', updatedAt: twoHoursAgo, modifiedBy: 'participant' },
        q_crm_matriz: {
          value: {
            'Diseño visual e interfaz': 'Excelente',
            'Adaptación en celular': 'Excelente',
            'Precisión del asistente IA': 'Bueno',
            'Estabilidad del guardado': 'Excelente'
          },
          otherText: '',
          updatedAt: twoHoursAgo,
          modifiedBy: 'participant'
        },
        q_crm_nps: { value: 10, otherText: '', updatedAt: twoHoursAgo, modifiedBy: 'participant' },
        q_crm_ia_sino: { value: 'Sí, quiero participar', otherText: '', updatedAt: twoHoursAgo, modifiedBy: 'participant' },
        q_crm_comentarios: {
          value: 'Excelente fluidez en escritorio y móvil. Nos gustaría sumar exportación directa de fichas PDF.',
          otherText: '',
          updatedAt: twoHoursAgo,
          modifiedBy: 'participant'
        }
      }
    },
    {
      id: 'ses_andrea_02',
      surveyId: survey1Id,
      surveyVersion: 2,
      linkId: 'lnk_pers_andrea',
      linkToken: 'tk_andrea_soto_b4c8',
      linkType: 'personalized',
      recoveryToken: 'tk_andrea_soto_b4c8',
      respondentName: 'Andrea Soto',
      respondentEmail: 'asoto@vectorial.cl',
      respondentPhone: '+56 9 8456 7890',
      status: 'in_progress',
      currentSectionIndex: 1,
      progressPercent: 63,
      canEditSubmitted: true,
      lastModifiedBy: 'admin',
      deviceInfo: 'Móvil · iPhone Safari (Continuado en PC)',
      startedAt: twoHoursAgo,
      lastSavedAt: thirtyMinsAgo,
      submittedAt: null,
      answers: {
        q_crm_rol: { value: 'Broker Inmobiliario', otherText: '', updatedAt: twoHoursAgo, modifiedBy: 'participant' },
        q_crm_modulos: {
          value: ['Gestión de Cartera de Propiedades', 'Seguimiento de Prospectos (Leads)', '__OTHER__'],
          otherText: 'Agenda de visitas en terreno',
          updatedAt: twoHoursAgo,
          modifiedBy: 'participant'
        },
        q_crm_estrellas: { value: 3, otherText: '', updatedAt: thirtyMinsAgo, modifiedBy: 'participant' },
        q_crm_motivo_bajo: {
          value: 'Al subir más de 15 fotos desde terreno con señal 4G baja tarda unos segundos adicionales.',
          otherText: '',
          updatedAt: thirtyMinsAgo,
          modifiedBy: 'admin'
        },
        q_crm_matriz: {
          value: {
            'Diseño visual e interfaz': 'Excelente',
            'Adaptación en celular': 'Bueno',
            'Precisión del asistente IA': 'Excelente',
            'Estabilidad del guardado': 'Excelente'
          },
          otherText: '',
          updatedAt: thirtyMinsAgo,
          modifiedBy: 'participant'
        }
      }
    },
    {
      id: 'ses_valeria_03',
      surveyId: survey1Id,
      surveyVersion: 1,
      linkId: 'lnk_gen_crm',
      linkToken: 'gen_crm_vectorial',
      linkType: 'general',
      recoveryToken: 'rec_valeria_77a1c9',
      respondentName: 'Valeria Henríquez',
      respondentEmail: 'vhenriquez@inmobiliariasur.cl',
      respondentPhone: '+56 9 6111 2233',
      status: 'completed',
      currentSectionIndex: 2,
      progressPercent: 100,
      canEditSubmitted: true,
      lastModifiedBy: 'participant',
      deviceInfo: 'Móvil · Android Chrome',
      startedAt: yesterday,
      lastSavedAt: yesterday,
      submittedAt: yesterday,
      answers: {
        q_crm_rol: { value: 'Coordinador Comercial', otherText: '', updatedAt: yesterday, modifiedBy: 'participant' },
        q_crm_modulos: {
          value: ['Seguimiento de Prospectos (Leads)', 'Reportes y Métricas Comerciales'],
          otherText: '',
          updatedAt: yesterday,
          modifiedBy: 'participant'
        },
        q_crm_estrellas: { value: 4, otherText: '', updatedAt: yesterday, modifiedBy: 'participant' },
        q_crm_matriz: {
          value: {
            'Diseño visual e interfaz': 'Excelente',
            'Adaptación en celular': 'Excelente',
            'Precisión del asistente IA': 'Bueno',
            'Estabilidad del guardado': 'Bueno'
          },
          otherText: '',
          updatedAt: yesterday,
          modifiedBy: 'participant'
        },
        q_crm_nps: { value: 9, otherText: '', updatedAt: yesterday, modifiedBy: 'participant' },
        q_crm_ia_sino: { value: 'Sí, quiero participar', otherText: '', updatedAt: yesterday, modifiedBy: 'participant' },
        q_crm_comentarios: {
          value: 'Muy intuitivo poder pausar en el celular y terminar en la oficina.',
          otherText: '',
          updatedAt: yesterday,
          modifiedBy: 'participant'
        }
      }
    }
  ];

  const versions = [
    {
      id: 'ver_crm_v1',
      surveyId: survey1Id,
      versionNumber: 1,
      changeSummary: 'Versión inicial publicada',
      schemaSnapshot: { sections: survey1Sections, questions: survey1Questions.slice(0, 9) },
      createdAt: yesterday
    },
    {
      id: 'ver_crm_v2',
      surveyId: survey1Id,
      versionNumber: 2,
      changeSummary: 'Se agregó pregunta de comentarios abiertos manteniendo integridad de respuestas v1',
      schemaSnapshot: { sections: survey1Sections, questions: survey1Questions },
      createdAt: twoHoursAgo
    },
    {
      id: 'ver_s2_v1',
      surveyId: survey2Id,
      versionNumber: 1,
      changeSummary: 'Versión inicial v1',
      schemaSnapshot: { sections: survey2.sections, questions: survey2.questions },
      createdAt: yesterday
    }
  ];

  const auditLogs = [
    {
      id: 'aud_01',
      surveyId: survey1Id,
      sessionId: 'ses_carlos_01',
      questionId: 'q_crm_nps',
      questionTitle: 'En una escala del 1 al 10, ¿qué tan probable es que recomiendes esta solución?',
      actorType: 'participant',
      actorName: 'Carlos Muñoz',
      action: 'auto_save',
      previousValue: 9,
      newValue: 10,
      notes: 'Actualizado por el participante antes del envío final',
      createdAt: twoHoursAgo
    },
    {
      id: 'aud_02',
      surveyId: survey1Id,
      sessionId: 'ses_carlos_01',
      questionId: null,
      questionTitle: 'Envío de encuesta completada',
      actorType: 'participant',
      actorName: 'Carlos Muñoz',
      action: 'submit',
      previousValue: 'in_progress',
      newValue: 'completed',
      notes: 'Encuesta enviada desde Escritorio · Windows / Chrome',
      createdAt: twoHoursAgo
    },
    {
      id: 'aud_03',
      surveyId: survey1Id,
      sessionId: 'ses_andrea_02',
      questionId: 'q_crm_motivo_bajo',
      questionTitle: '¿En qué pantalla experimentaste lentitud?',
      actorType: 'participant',
      actorName: 'Andrea Soto',
      action: 'auto_save',
      previousValue: '',
      newValue: 'Al subir más de 15 fotos desde terreno.',
      notes: 'Guardado automático desde iPhone Safari',
      createdAt: twoHoursAgo
    },
    {
      id: 'aud_04',
      surveyId: survey1Id,
      sessionId: 'ses_andrea_02',
      questionId: 'q_crm_motivo_bajo',
      questionTitle: '¿En qué pantalla experimentaste lentitud?',
      actorType: 'admin',
      actorName: 'Sebastián Reinoso (Admin)',
      action: 'admin_edit',
      previousValue: 'Al subir más de 15 fotos desde terreno.',
      newValue: 'Al subir más de 15 fotos desde terreno con señal 4G baja tarda unos segundos adicionales.',
      notes: 'Aclaración técnica añadida por el Administrador tras llamada de soporte',
      createdAt: thirtyMinsAgo
    }
  ];

  const vectorialBundle = buildVectorialAssistantSurveyBundle(now.toISOString());

  return {
    surveys: [vectorialBundle.survey, survey1, survey2],
    versions: [vectorialBundle.version, ...versions],
    links: [vectorialBundle.generalLink, ...links],
    sessions,
    auditLogs
  };
}

/**
 * Garantiza que las encuestas oficiales incorporadas por código (como el Cuestionario
 * para el Asistente Vectorial) estén presentes incluso si el navegador ya tenía datos previos en localStorage.
 */
function ensureRequiredSurveysInDb(db) {
  if (!db || !Array.isArray(db.surveys)) return false;
  let changed = false;

  const hasVectorialQuestionnaire = db.surveys.some(
    (s) => s.id === VECTORIAL_ASSISTANT_SURVEY_ID
  );

  if (!hasVectorialQuestionnaire) {
    const bundle = buildVectorialAssistantSurveyBundle(new Date().toISOString());
    db.surveys.unshift(bundle.survey);
    if (!Array.isArray(db.versions)) db.versions = [];
    if (!db.versions.some((v) => v.surveyId === VECTORIAL_ASSISTANT_SURVEY_ID)) {
      db.versions.unshift(bundle.version);
    }
    if (!Array.isArray(db.links)) db.links = [];
    if (!db.links.some((l) => l.token === VECTORIAL_ASSISTANT_GENERAL_TOKEN)) {
      db.links.unshift(bundle.generalLink);
    }
    changed = true;
  }

  // Limpieza única de respuestas de prueba locales para dejar el cuestionario 100% en blanco
  try {
    if (typeof localStorage !== 'undefined' && !localStorage.getItem(VECTORIAL_CLEAN_RESET_KEY)) {
      const beforeSessions = (db.sessions || []).length;
      db.sessions = (db.sessions || []).filter((s) => s.surveyId !== VECTORIAL_ASSISTANT_SURVEY_ID);
      db.auditLogs = (db.auditLogs || []).filter((a) => a.surveyId !== VECTORIAL_ASSISTANT_SURVEY_ID);
      (db.links || []).forEach((l) => {
        if (l.surveyId === VECTORIAL_ASSISTANT_SURVEY_ID) {
          l.accessCount = 0;
          l.lastAccessedAt = null;
        }
      });
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith(`serc_active_session_${VECTORIAL_ASSISTANT_SURVEY_ID}`)) {
          localStorage.removeItem(k);
        }
      });
      localStorage.setItem(VECTORIAL_CLEAN_RESET_KEY, 'done');
      if (beforeSessions !== db.sessions.length) {
        changed = true;
      }
    }
  } catch {
    // ignore storage errors
  }

  return changed;
}

export function loadLocalDb() {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.surveys)) {
        if (ensureRequiredSurveysInDb(parsed)) {
          saveLocalDb(parsed);
        }
        return parsed;
      }
    }
  } catch {
    // fallback to seed
  }
  const seeded = buildInitialDatabaseSeed();
  saveLocalDb(seeded);
  return seeded;
}

export function saveLocalDb(db) {
  try {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
    notifyChanges();
  } catch (err) {
    console.error('Error guardando base de datos local:', err);
  }
}

// =============================================================================
// COLA DE SINCRONIZACIÓN CON SUPABASE POSTGRESQL (TOLERANCIA A FALLOS DE RED)
// =============================================================================

function enqueueCloudOperation(op) {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push({ ...op, id: `op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, ts: Date.now() });
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(list.slice(-100)));
  } catch {
    // ignore
  }
}

export function getPendingSyncCount() {
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    return raw ? JSON.parse(raw).length : 0;
  } catch {
    return 0;
  }
}

export async function flushCloudSyncQueue() {
  if (!isSupabaseConfigured() || !navigator.onLine) return { synced: 0 };
  try {
    const raw = localStorage.getItem(SYNC_QUEUE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (list.length === 0) return { synced: 0 };

    const remaining = [];
    let syncedCount = 0;
    for (const item of list) {
      try {
        await supabaseRestRequest(item.table, {
          method: item.method,
          query: item.query,
          body: item.body,
          upsert: item.upsert
        });
        syncedCount++;
      } catch {
        remaining.push(item);
      }
    }
    localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(remaining));
    return { synced: syncedCount, pending: remaining.length };
  } catch {
    return { synced: 0 };
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    flushCloudSyncQueue();
  });
}

/**
 * Sincroniza la base de datos local hacia Supabase PostgreSQL cuando está configurado
 */
export async function syncAllToSupabaseCloud() {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: 'Configura primero la URL y Anon Key de Supabase.' };
  }
  const db = loadLocalDb();
  try {
    for (const s of db.surveys) {
      await supabaseRestRequest('surveys', {
        method: 'POST',
        upsert: true,
        body: {
          id: s.id.startsWith('srv_') ? undefined : s.id,
          slug: s.slug,
          title: s.title,
          description: s.description,
          category: s.category || 'General',
          status: s.status,
          current_version: s.currentVersion || 1,
          settings: s.settings,
          theme_config: s.themeConfig,
          updated_at: new Date().toISOString()
        }
      });
    }
    await flushCloudSyncQueue();
    return { ok: true, message: 'Encuestas y respuestas sincronizadas con PostgreSQL en Supabase.' };
  } catch (err) {
    return { ok: false, message: err.message };
  }
}

// =============================================================================
// CRUD DE ENCUESTAS + VERSIONADO AUTOMÁTICO
// =============================================================================

export function listSurveys({ search = '', status = 'all' } = {}) {
  const db = loadLocalDb();
  const q = search.trim().toLowerCase();

  return db.surveys
    .filter((s) => {
      if (status !== 'all' && s.status !== status) return false;
      if (status === 'all' && s.status === 'archived') return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        (s.category || '').toLowerCase().includes(q) ||
        (s.slug || '').toLowerCase().includes(q)
      );
    })
    .map((survey) => {
      const surveySessions = db.sessions.filter((ses) => ses.surveyId === survey.id);
      const surveyLinks = db.links.filter((l) => l.surveyId === survey.id);
      const completedCount = surveySessions.filter((ses) => ses.status === 'completed').length;
      const inProgressCount = surveySessions.filter(
        (ses) => ses.status === 'in_progress' || ses.status === 'reopened'
      ).length;
      const personalizedLinks = surveyLinks.filter((l) => l.linkType === 'personalized');
      const respondedLinkIds = new Set(surveySessions.map((ses) => ses.linkId));
      const pendingPersonalizedCount = personalizedLinks.filter((l) => !respondedLinkIds.has(l.id)).length;

      return {
        ...survey,
        links: surveyLinks,
        stats: {
          totalSessions: surveySessions.length,
          completedCount,
          inProgressCount,
          pendingPersonalizedCount,
          totalLinks: surveyLinks.length
        }
      };
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export function getGlobalKpis() {
  const db = loadLocalDb();
  const activeSurveys = db.surveys.filter((s) => s.status === 'published').length;
  const draftSurveys = db.surveys.filter((s) => s.status === 'draft').length;
  const completedSessions = db.sessions.filter((s) => s.status === 'completed').length;
  const inProgressSessions = db.sessions.filter(
    (s) => s.status === 'in_progress' || s.status === 'reopened'
  ).length;
  const personalizedLinks = db.links.filter((l) => l.linkType === 'personalized' && l.isActive);
  const respondedLinkIds = new Set(db.sessions.map((ses) => ses.linkId));
  const pendingInvites = personalizedLinks.filter((l) => !respondedLinkIds.has(l.id)).length;

  return {
    totalSurveys: db.surveys.filter((s) => s.status !== 'archived').length,
    activeSurveys,
    draftSurveys,
    completedSessions,
    inProgressSessions,
    pendingInvites
  };
}

export function getSurveyById(surveyId) {
  const db = loadLocalDb();
  const survey = db.surveys.find((s) => s.id === surveyId || s.slug === surveyId);
  if (!survey) return null;
  const versions = db.versions.filter((v) => v.surveyId === survey.id);
  const links = db.links.filter((l) => l.surveyId === survey.id);
  const sessions = db.sessions.filter((s) => s.surveyId === survey.id);
  return { ...survey, versions, links, sessions };
}

export function createSurvey({ title = 'Nueva Encuesta Personalizada', category = 'General', template = 'blank' } = {}) {
  const db = loadLocalDb();
  const now = new Date().toISOString();
  const id = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const slugBase = title
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'encuesta';
  const slug = `${slugBase}-${Math.random().toString(36).slice(2, 6)}`;

  const sec1Id = `sec_${Date.now()}_1`;
  const initialQuestions =
    template === 'satisfaction'
      ? [
          {
            id: `q_${Date.now()}_1`,
            sectionId: sec1Id,
            questionType: 'star_rating',
            title: '¿Cuál es tu nivel de satisfacción general con nuestro servicio?',
            description: '',
            instructions: '',
            imageUrl: '',
            isRequired: true,
            allowOther: false,
            orderIndex: 0,
            optionsConfig: { maxStars: 5, lowLabel: 'Muy bajo', highLabel: 'Excelente' },
            logicRules: []
          },
          {
            id: `q_${Date.now()}_2`,
            sectionId: sec1Id,
            questionType: 'single_choice',
            title: '¿Qué aspecto destacarías principalmente?',
            description: '',
            instructions: '',
            imageUrl: '',
            isRequired: true,
            allowOther: true,
            otherLabel: 'Otro aspecto',
            otherPlaceholder: 'Indica cuál...',
            orderIndex: 1,
            optionsConfig: {
              options: ['Calidad técnica', 'Tiempo de respuesta', 'Atención y soporte', 'Facilidad de uso'],
              layout: 'vertical'
            },
            logicRules: []
          },
          {
            id: `q_${Date.now()}_3`,
            sectionId: sec1Id,
            questionType: 'long_text',
            title: '¿Tienes alguna sugerencia o comentario adicional?',
            description: '',
            instructions: '',
            imageUrl: '',
            isRequired: false,
            allowOther: false,
            orderIndex: 2,
            optionsConfig: { placeholder: 'Escribe aquí tu comentario...', rows: 3, minLength: 0, maxLength: 1000 },
            logicRules: []
          }
        ]
      : [
          {
            id: `q_${Date.now()}_1`,
            sectionId: sec1Id,
            questionType: 'single_choice',
            title: 'Pregunta 1: Selecciona una alternativa',
            description: '',
            instructions: '',
            imageUrl: '',
            isRequired: true,
            allowOther: true,
            otherLabel: 'Otro (especificar)',
            otherPlaceholder: 'Escribe tu respuesta personalizada...',
            orderIndex: 0,
            optionsConfig: { options: ['Opción 1', 'Opción 2', 'Opción 3'], layout: 'vertical' },
            logicRules: []
          }
        ];

  const newSurvey = {
    id,
    slug,
    title: sanitizeText(title),
    description: 'Completa las siguientes preguntas. Tu progreso se guardará automáticamente.',
    category,
    status: 'draft',
    currentVersion: 1,
    sections: [{ id: sec1Id, title: 'Sección Principal', description: '', orderIndex: 0 }],
    questions: initialQuestions,
    settings: {
      startsAt: null,
      endsAt: null,
      allowAnonymous: false,
      allowMultipleResponses: true,
      allowEditAfterSubmit: true,
      showProgressBar: true,
      paginationMode: 'sections',
      welcomeTitle: title,
      welcomeMessage: 'Tus respuestas se guardan automáticamente mientras avanzas.',
      thankYouTitle: '¡Gracias por responder!',
      thankYouMessage: 'Tus respuestas han sido guardadas correctamente en el sistema.',
      notifyOnResponse: true,
      notificationEmail: DEFAULT_ADMIN_EMAIL,
      accessMode: 'public_link',
      accessPasscode: ''
    },
    themeConfig: {
      accentColor: '#7c6cff',
      secondaryColor: '#4f8cff',
      cardStyle: 'glass',
      headerBadge: 'ENCUESTA OFICIAL',
      showQuestionNumbers: true
    },
    createdAt: now,
    updatedAt: now
  };

  db.surveys.unshift(newSurvey);
  db.versions.push({
    id: `ver_${Date.now()}`,
    surveyId: id,
    versionNumber: 1,
    changeSummary: 'Creación inicial de la encuesta (v1)',
    schemaSnapshot: { sections: newSurvey.sections, questions: newSurvey.questions },
    createdAt: now
  });

  // Crear enlace general por defecto
  db.links.push({
    id: `lnk_${Date.now()}`,
    surveyId: id,
    token: generateSecureToken('gen'),
    linkType: 'general',
    label: 'Enlace General Principal',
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
    createdAt: now
  });

  saveLocalDb(db);
  return newSurvey;
}

/**
 * Actualiza una encuesta. Si ya tiene respuestas y cambió la estructura de preguntas,
 * genera automáticamente una nueva versión en survey_versions para preservar la integridad histórica.
 */
export function updateSurvey(surveyId, updatedFields, { createNewVersionIfAnswered = false, versionNote = '' } = {}) {
  const db = loadLocalDb();
  const idx = db.surveys.findIndex((s) => s.id === surveyId);
  if (idx === -1) return null;

  const existing = db.surveys[idx];
  const hasResponses = db.sessions.some((ses) => ses.surveyId === surveyId);
  const now = new Date().toISOString();

  let nextVersion = existing.currentVersion || 1;
  const questionsChanged =
    updatedFields.questions &&
    JSON.stringify(updatedFields.questions.map((q) => ({ id: q.id, t: q.questionType, title: q.title }))) !==
      JSON.stringify((existing.questions || []).map((q) => ({ id: q.id, t: q.questionType, title: q.title })));

  if ((createNewVersionIfAnswered || questionsChanged) && hasResponses) {
    // Asegurar que la versión previa esté guardada en survey_versions
    const hasCurrentSnapshot = db.versions.some(
      (v) => v.surveyId === surveyId && v.versionNumber === nextVersion
    );
    if (!hasCurrentSnapshot) {
      db.versions.push({
        id: `ver_${Date.now()}_prev`,
        surveyId,
        versionNumber: nextVersion,
        changeSummary: `Respaldo automático v${nextVersion}`,
        schemaSnapshot: { sections: existing.sections, questions: existing.questions },
        createdAt: existing.updatedAt || now
      });
    }

    if (createNewVersionIfAnswered) {
      nextVersion += 1;
      db.versions.push({
        id: `ver_${Date.now()}_v${nextVersion}`,
        surveyId,
        versionNumber: nextVersion,
        changeSummary: versionNote || `Actualización de preguntas con respuestas activas (v${nextVersion})`,
        schemaSnapshot: {
          sections: updatedFields.sections || existing.sections,
          questions: updatedFields.questions || existing.questions
        },
        createdAt: now
      });
    }
  }

  const merged = {
    ...existing,
    ...updatedFields,
    currentVersion: nextVersion,
    updatedAt: now
  };

  db.surveys[idx] = merged;
  saveLocalDb(db);

  if (isSupabaseConfigured()) {
    enqueueCloudOperation({
      table: 'surveys',
      method: 'POST',
      upsert: true,
      body: {
        slug: merged.slug,
        title: merged.title,
        description: merged.description,
        status: merged.status,
        current_version: merged.currentVersion,
        settings: merged.settings,
        theme_config: merged.themeConfig,
        updated_at: now
      }
    });
    flushCloudSyncQueue();
  }

  return merged;
}

export function duplicateSurvey(surveyId) {
  const db = loadLocalDb();
  const original = db.surveys.find((s) => s.id === surveyId);
  if (!original) return null;

  const now = new Date().toISOString();
  const newId = `srv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const copy = JSON.parse(JSON.stringify(original));
  copy.id = newId;
  copy.title = `${original.title} (Copia)`;
  copy.slug = `${original.slug}-copia-${Math.random().toString(36).slice(2, 5)}`;
  copy.status = 'draft';
  copy.currentVersion = 1;
  copy.createdAt = now;
  copy.updatedAt = now;

  db.surveys.unshift(copy);
  db.links.push({
    id: `lnk_${Date.now()}`,
    surveyId: newId,
    token: generateSecureToken('gen'),
    linkType: 'general',
    label: 'Enlace General Principal',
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
    createdAt: now
  });

  saveLocalDb(db);
  return copy;
}

export function setSurveyStatus(surveyId, newStatus) {
  return updateSurvey(surveyId, { status: newStatus });
}

export function deleteSurvey(surveyId) {
  const db = loadLocalDb();
  db.surveys = db.surveys.filter((s) => s.id !== surveyId);
  db.versions = db.versions.filter((v) => v.surveyId !== surveyId);
  db.links = db.links.filter((l) => l.surveyId !== surveyId);
  db.sessions = db.sessions.filter((ses) => ses.surveyId !== surveyId);
  db.auditLogs = db.auditLogs.filter((a) => a.surveyId !== surveyId);
  saveLocalDb(db);
  return true;
}

// =============================================================================
// GESTIÓN DE ENLACES (GENERALES Y PERSONALIZADOS)
// =============================================================================

export function createSurveyLink(surveyId, linkData = {}) {
  const db = loadLocalDb();
  const isPersonalized = linkData.linkType === 'personalized';
  const token = generateSecureToken(isPersonalized ? 'tk' : 'gen');
  const now = new Date().toISOString();

  const newLink = {
    id: `lnk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    surveyId,
    token,
    linkType: isPersonalized ? 'personalized' : 'general',
    label:
      sanitizeText(linkData.label) ||
      (isPersonalized
        ? `Enlace Personal — ${linkData.recipientName || 'Invitado'}`
        : 'Enlace General Compartido'),
    recipientName: sanitizeText(linkData.recipientName || ''),
    recipientEmail: sanitizeText(linkData.recipientEmail || ''),
    recipientPhone: sanitizeText(linkData.recipientPhone || ''),
    isActive: linkData.isActive !== undefined ? Boolean(linkData.isActive) : true,
    allowEditAfterSubmit:
      linkData.allowEditAfterSubmit !== undefined ? Boolean(linkData.allowEditAfterSubmit) : true,
    requireAuth: Boolean(linkData.requireAuth),
    maxResponses: isPersonalized ? 1 : linkData.maxResponses || null,
    expiresAt: linkData.expiresAt || null,
    accessCount: 0,
    lastAccessedAt: null,
    createdAt: now
  };

  db.links.unshift(newLink);
  saveLocalDb(db);
  return newLink;
}

export function updateSurveyLink(linkId, patch) {
  const db = loadLocalDb();
  const idx = db.links.findIndex((l) => l.id === linkId);
  if (idx === -1) return null;
  db.links[idx] = { ...db.links[idx], ...patch };
  // Si se actualiza allowEditAfterSubmit en un enlace personalizado, sincronizar con su sesión
  const updated = db.links[idx];
  db.sessions.forEach((ses) => {
    if (ses.linkId === linkId && patch.allowEditAfterSubmit !== undefined) {
      ses.canEditSubmitted = Boolean(patch.allowEditAfterSubmit);
    }
  });
  saveLocalDb(db);
  return updated;
}

export function deleteSurveyLink(linkId) {
  const db = loadLocalDb();
  db.links = db.links.filter((l) => l.id !== linkId);
  saveLocalDb(db);
}

/**
 * Construye la URL pública compartible para un enlace o token de recuperación
 */
export function buildShareableSurveyUrl(token) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://sebadev.cl';
  return `${origin}/encuestas/r/${encodeURIComponent(token)}`;
}

// =============================================================================
// MOTOR DE SESIONES, AUTOGUARDADO (UPSERT) Y RECUPERACIÓN MULTI-DISPOSITIVO
// =============================================================================

/**
 * Calcula el porcentaje de progreso real considerando preguntas visibles según lógica condicional
 */
export function calculateSessionProgress(survey, answersMap = {}) {
  const visibleInputQuestions = (survey.questions || []).filter(
    (q) => q.questionType !== 'info_block' && isQuestionVisible(q, answersMap)
  );
  if (visibleInputQuestions.length === 0) return 100;

  const answeredCount = visibleInputQuestions.filter((q) => isAnswerFilled(q, answersMap[q.id])).length;
  return Math.min(100, Math.round((answeredCount / visibleInputQuestions.length) * 100));
}

/**
 * Resuelve un token de acceso (puede ser:
 * 1) Un recovery_token privado de una sesión existente
 * 2) Un token de enlace personalizado (recupera su sesión única o la crea por primera vez sin duplicar)
 * 3) Un token de enlace general (recupera la sesión del navegador actual o crea una nueva con recovery_token privado)
 * 4) El slug de una encuesta publicada
 */
export function resolveSurveySessionByToken(rawToken, { forceNewGeneralSession = false } = {}) {
  const token = decodeURIComponent(String(rawToken || '').trim());
  const db = loadLocalDb();
  const now = new Date();

  // 1. ¿Es un recovery_token directo de una sesión existente?
  const sessionByRecovery = db.sessions.find((s) => s.recoveryToken === token || s.id === token);
  if (sessionByRecovery) {
    const survey = db.surveys.find((srv) => srv.id === sessionByRecovery.surveyId);
    const link = db.links.find((l) => l.id === sessionByRecovery.linkId) || null;
    const accessCheck = validateSurveyAndLinkAccess(survey, link, now);
    if (!accessCheck.allowed) return accessCheck;
    return {
      allowed: true,
      survey,
      link,
      session: sessionByRecovery,
      isResumed: Object.keys(sessionByRecovery.answers || {}).length > 0
    };
  }

  // 2. Buscar el enlace por token (o por slug de encuesta)
  let link = db.links.find((l) => l.token === token);
  let survey = link ? db.surveys.find((s) => s.id === link.surveyId) : null;

  if (!link) {
    survey = db.surveys.find((s) => s.slug === token || s.id === token);
    if (survey) {
      link = db.links.find((l) => l.surveyId === survey.id && l.linkType === 'general') || null;
    }
  }

  if (!survey) {
    return {
      allowed: false,
      reason: 'NOT_FOUND',
      title: 'Enlace de encuesta no encontrado',
      message: 'Verifica que el enlace o código de acceso esté completo y sin errores.'
    };
  }

  const accessCheck = validateSurveyAndLinkAccess(survey, link, now);
  if (!accessCheck.allowed) return accessCheck;

  // Incrementar contador de acceso del enlace
  if (link) {
    link.accessCount = (link.accessCount || 0) + 1;
    link.lastAccessedAt = now.toISOString();
  }

  // 3. Si es un ENLACE PERSONALIZADO: siempre recupera la MISMA sesión única asociada a ese enlace
  if (link && link.linkType === 'personalized') {
    let existingSession = db.sessions.find((s) => s.linkId === link.id);
    if (!existingSession) {
      existingSession = createNewSessionRecord(survey, link);
      db.sessions.unshift(existingSession);
      db.auditLogs.unshift({
        id: `aud_${Date.now()}`,
        surveyId: survey.id,
        sessionId: existingSession.id,
        questionId: null,
        questionTitle: 'Inicio de encuesta con enlace personalizado',
        actorType: 'participant',
        actorName: link.recipientName || 'Participante invitado',
        action: 'create_session',
        previousValue: null,
        newValue: 'in_progress',
        notes: `Acceso inicial mediante enlace personalizado (${link.token})`,
        createdAt: now.toISOString()
      });
    }
    saveLocalDb(db);
    return {
      allowed: true,
      survey,
      link,
      session: existingSession,
      isResumed: Object.keys(existingSession.answers || {}).length > 0
    };
  }

  // 4. Si es un ENLACE GENERAL: verificar si este navegador ya tiene un recovery_token activo para este enlace
  const localBrowserSessionKey = `serc_active_session_${survey.id}_${link ? link.id : 'gen'}`;
  const savedRecoveryToken = !forceNewGeneralSession ? localStorage.getItem(localBrowserSessionKey) : null;

  if (savedRecoveryToken) {
    const existingGeneralSession = db.sessions.find((s) => s.recoveryToken === savedRecoveryToken);
    if (existingGeneralSession) {
      // Si ya completó y la encuesta permite múltiples respuestas y pidió nueva, o si sigue en proceso / editable
      saveLocalDb(db);
      return {
        allowed: true,
        survey,
        link,
        session: existingGeneralSession,
        isResumed: Object.keys(existingGeneralSession.answers || {}).length > 0
      };
    }
  }

  // Crear nueva sesión individual para el participante del enlace general con su propio recovery_token privado
  const newGeneralSession = createNewSessionRecord(survey, link);
  db.sessions.unshift(newGeneralSession);
  localStorage.setItem(localBrowserSessionKey, newGeneralSession.recoveryToken);
  saveLocalDb(db);

  return {
    allowed: true,
    survey,
    link,
    session: newGeneralSession,
    isResumed: false
  };
}

function validateSurveyAndLinkAccess(survey, link, now) {
  if (!survey) {
    return { allowed: false, reason: 'NOT_FOUND', title: 'Encuesta no disponible', message: 'La encuesta solicitada no existe.' };
  }
  if (survey.status === 'draft') {
    return {
      allowed: false,
      reason: 'DRAFT',
      title: 'Encuesta en modo borrador',
      message: 'Esta encuesta aún está siendo editada por el administrador y no ha sido publicada.'
    };
  }
  if (survey.status === 'closed' || survey.status === 'archived') {
    return {
      allowed: false,
      reason: 'CLOSED',
      title: 'Encuesta cerrada',
      message: 'El período de recepción de respuestas para esta encuesta ha finalizado.'
    };
  }
  if (survey.settings?.startsAt && new Date(survey.settings.startsAt) > now) {
    return {
      allowed: false,
      reason: 'NOT_STARTED',
      title: 'Encuesta aún no iniciada',
      message: `Esta encuesta estará disponible a partir del ${new Date(survey.settings.startsAt).toLocaleString('es-CL')}.`
    };
  }
  if (survey.settings?.endsAt && new Date(survey.settings.endsAt) < now) {
    return {
      allowed: false,
      reason: 'EXPIRED_SURVEY',
      title: 'Plazo de encuesta finalizado',
      message: `Esta encuesta cerró el ${new Date(survey.settings.endsAt).toLocaleString('es-CL')}.`
    };
  }
  if (link) {
    if (!link.isActive) {
      return {
        allowed: false,
        reason: 'LINK_DISABLED',
        title: 'Enlace desactivado',
        message: 'Este enlace de acceso fue desactivado o revocado por el administrador.'
      };
    }
    if (link.expiresAt && new Date(link.expiresAt) < now) {
      return {
        allowed: false,
        reason: 'LINK_EXPIRED',
        title: 'Enlace caducado',
        message: `Este enlace tenía fecha de vencimiento el ${new Date(link.expiresAt).toLocaleString('es-CL')}.`
      };
    }
  }
  return { allowed: true };
}

function createNewSessionRecord(survey, link) {
  const now = new Date().toISOString();
  const isPersonalized = link?.linkType === 'personalized';
  const recoveryToken = isPersonalized ? link.token : generateSecureToken('rec');

  return {
    id: `ses_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    surveyId: survey.id,
    surveyVersion: survey.currentVersion || 1,
    linkId: link ? link.id : null,
    linkToken: link ? link.token : survey.slug,
    linkType: isPersonalized ? 'personalized' : 'general',
    recoveryToken,
    respondentName: link?.recipientName || '',
    respondentEmail: link?.recipientEmail || '',
    respondentPhone: link?.recipientPhone || '',
    status: 'in_progress',
    currentSectionIndex: 0,
    progressPercent: 0,
    canEditSubmitted:
      link?.allowEditAfterSubmit !== undefined
        ? Boolean(link.allowEditAfterSubmit)
        : Boolean(survey.settings?.allowEditAfterSubmit ?? true),
    lastModifiedBy: 'participant',
    deviceInfo: detectDeviceLabel(),
    startedAt: now,
    lastSavedAt: now,
    submittedAt: null,
    answers: {}
  };
}

function detectDeviceLabel() {
  if (typeof navigator === 'undefined') return 'Navegador Web';
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|Mobile/i.test(ua);
  const platform = /Windows/i.test(ua)
    ? 'Windows'
    : /Mac/i.test(ua)
    ? 'macOS'
    : /Android/i.test(ua)
    ? 'Android'
    : /iPhone|iPad/i.test(ua)
    ? 'iOS'
    : 'Web';
  return `${isMobile ? 'Móvil' : 'Escritorio'} · ${platform}`;
}

/**
 * UPSERT ATÓMICO de una respuesta o metadatos del participante.
 * - No genera registros duplicados (actualiza por sessionId + questionId).
 * - Registra en el historial de auditoría diferenciando 'participant' vs 'admin'.
 */
export function upsertSessionAnswer({
  sessionId,
  questionId,
  value,
  otherText = '',
  fileMetadata = null,
  currentSectionIndex = null,
  respondentMeta = null,
  actorType = 'participant', // 'participant' | 'admin'
  actorName = '',
  auditNote = ''
}) {
  const db = loadLocalDb();
  const sesIdx = db.sessions.findIndex((s) => s.id === sessionId || s.recoveryToken === sessionId);
  if (sesIdx === -1) return null;

  const session = db.sessions[sesIdx];
  const survey = db.surveys.find((s) => s.id === session.surveyId);
  if (!survey) return null;

  const now = new Date().toISOString();

  if (respondentMeta) {
    if (respondentMeta.respondentName !== undefined) {
      session.respondentName = sanitizeText(respondentMeta.respondentName);
    }
    if (respondentMeta.respondentEmail !== undefined) {
      session.respondentEmail = sanitizeText(respondentMeta.respondentEmail);
    }
    if (respondentMeta.respondentPhone !== undefined) {
      session.respondentPhone = sanitizeText(respondentMeta.respondentPhone);
    }
  }

  if (currentSectionIndex !== null && currentSectionIndex !== undefined) {
    session.currentSectionIndex = Number(currentSectionIndex);
  }

  if (questionId) {
    if (!session.answers) session.answers = {};
    const prevEntry = session.answers[questionId];
    const prevValue = prevEntry ? prevEntry.value : null;

    const cleanVal = typeof value === 'string' ? sanitizeText(value) : value;
    const cleanOther = sanitizeText(otherText || '');

    session.answers[questionId] = {
      value: cleanVal,
      otherText: cleanOther,
      fileMetadata: fileMetadata || prevEntry?.fileMetadata || null,
      updatedAt: now,
      modifiedBy: actorType
    };

    const valueChanged = JSON.stringify(prevValue) !== JSON.stringify(cleanVal);
    if (valueChanged) {
      const questionObj = (survey.questions || []).find((q) => q.id === questionId);
      const isPostSubmit = session.status === 'completed';

      db.auditLogs.unshift({
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        surveyId: survey.id,
        sessionId: session.id,
        questionId,
        questionTitle: questionObj ? questionObj.title : questionId,
        actorType,
        actorName:
          actorName ||
          (actorType === 'admin'
            ? 'Sebastián Reinoso (Admin)'
            : session.respondentName || 'Participante'),
        action:
          actorType === 'admin'
            ? 'admin_edit'
            : isPostSubmit
            ? 'post_submit_edit'
            : 'auto_save',
        previousValue: prevValue,
        newValue: cleanVal === '__OTHER__' ? `Otro: ${cleanOther}` : cleanVal,
        notes:
          auditNote ||
          (actorType === 'admin'
            ? 'Modificación realizada desde el Panel de Administración'
            : isPostSubmit
            ? 'Edición posterior al envío realizada por el participante'
            : `Autoguardado en tiempo real (${session.deviceInfo})`),
        createdAt: now
      });
    }
  }

  session.progressPercent = calculateSessionProgress(survey, session.answers);
  session.lastSavedAt = now;
  session.lastModifiedBy = actorType;
  if (actorType === 'participant') {
    session.deviceInfo = detectDeviceLabel();
  }

  db.sessions[sesIdx] = session;
  saveLocalDb(db);

  // Encolar sincronización con Supabase PostgreSQL si está configurado
  if (isSupabaseConfigured() && questionId) {
    enqueueCloudOperation({
      table: 'survey_answers',
      method: 'POST',
      upsert: true,
      body: {
        session_id: session.id,
        question_id: questionId,
        answer_value: session.answers[questionId].value,
        other_text: session.answers[questionId].otherText,
        last_modified_by: actorType,
        updated_at: now
      }
    });
    flushCloudSyncQueue();
  }

  return session;
}

/**
 * Envía y marca como completada una sesión de encuesta
 */
export function submitSurveySession(sessionId, respondentMeta = {}) {
  const db = loadLocalDb();
  const sesIdx = db.sessions.findIndex((s) => s.id === sessionId || s.recoveryToken === sessionId);
  if (sesIdx === -1) return null;

  const session = db.sessions[sesIdx];
  const survey = db.surveys.find((s) => s.id === session.surveyId);
  const now = new Date().toISOString();

  if (respondentMeta.respondentName) session.respondentName = sanitizeText(respondentMeta.respondentName);
  if (respondentMeta.respondentEmail) session.respondentEmail = sanitizeText(respondentMeta.respondentEmail);
  if (respondentMeta.respondentPhone) session.respondentPhone = sanitizeText(respondentMeta.respondentPhone);

  const prevStatus = session.status;
  session.status = 'completed';
  session.progressPercent = 100;
  session.submittedAt = now;
  session.lastSavedAt = now;

  db.auditLogs.unshift({
    id: `aud_${Date.now()}`,
    surveyId: session.surveyId,
    sessionId: session.id,
    questionId: null,
    questionTitle: 'Envío de encuesta completada',
    actorType: 'participant',
    actorName: session.respondentName || 'Participante',
    action: 'submit',
    previousValue: prevStatus,
    newValue: 'completed',
    notes: `Encuesta completada al 100% desde ${session.deviceInfo}`,
    createdAt: now
  });

  db.sessions[sesIdx] = session;
  saveLocalDb(db);
  return { session, survey };
}

/**
 * Permite al Administrador reabrir una encuesta completada para que el participante vuelva a editarla
 */
export function reopenSurveySession(sessionId, adminNotes = '') {
  const db = loadLocalDb();
  const sesIdx = db.sessions.findIndex((s) => s.id === sessionId);
  if (sesIdx === -1) return null;

  const session = db.sessions[sesIdx];
  const now = new Date().toISOString();
  const prevStatus = session.status;

  session.status = 'reopened';
  session.canEditSubmitted = true;
  session.lastSavedAt = now;
  session.lastModifiedBy = 'admin';

  db.auditLogs.unshift({
    id: `aud_${Date.now()}`,
    surveyId: session.surveyId,
    sessionId: session.id,
    questionId: null,
    questionTitle: 'Reapertura de encuesta por Administrador',
    actorType: 'admin',
    actorName: 'Sebastián Reinoso (Admin)',
    action: 'reopen',
    previousValue: prevStatus,
    newValue: 'reopened',
    notes: adminNotes || 'Encuesta reabierta para permitir nuevas modificaciones del participante',
    createdAt: now
  });

  db.sessions[sesIdx] = session;
  saveLocalDb(db);
  return session;
}

export function deleteSurveySession(sessionId) {
  const db = loadLocalDb();
  db.sessions = db.sessions.filter((s) => s.id !== sessionId);
  db.auditLogs = db.auditLogs.filter((a) => a.sessionId !== sessionId);
  saveLocalDb(db);
  return true;
}

/**
 * Limpia por completo las respuestas y datos de una sesión en curso (útil tras pruebas)
 * dejando el formulario nuevamente en blanco.
 */
export function resetRespondentSession(sessionId) {
  const db = loadLocalDb();
  const target = db.sessions.find((s) => s.id === sessionId || s.recoveryToken === sessionId);
  if (!target) return false;

  db.sessions = db.sessions.filter((s) => s.id !== target.id);
  db.auditLogs = db.auditLogs.filter((a) => a.sessionId !== target.id);

  try {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith(`serc_active_session_${target.surveyId}`)) {
        localStorage.removeItem(k);
      }
    });
  } catch {
    // ignore
  }

  saveLocalDb(db);
  return true;
}

export function getAuditLogsForSurvey(surveyId, sessionId = null) {
  const db = loadLocalDb();
  return db.auditLogs
    .filter((a) => a.surveyId === surveyId && (!sessionId || a.sessionId === sessionId))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

/**
 * Envía automáticamente por correo las respuestas completadas (agrupadas por sección)
 * utilizando el endpoint FormSubmit configurado en el portafolio, garantizando recepción
 * remota incluso sin servidor intermedio.
 */
export async function sendSurveySubmissionEmail(survey, session) {
  if (!survey || !session) {
    return { ok: false, reason: 'INVALID_ARGS' };
  }
  const targetEmail = (survey.settings?.notificationEmail || DEFAULT_ADMIN_EMAIL || '').trim();
  if (!targetEmail || survey.settings?.notifyOnResponse === false) {
    return { ok: false, reason: 'NOTIFICATIONS_DISABLED' };
  }

  try {
    const answers = session.answers || {};
    const sections = survey.sections?.length
      ? survey.sections
      : [{ id: 'sec_default', title: 'Respuestas' }];

    const payload = {
      Encuesta: survey.title,
      Participante: session.respondentName || 'Anónimo',
      'Correo Participante': session.respondentEmail || 'No indicado',
      'Teléfono Participante': session.respondentPhone || 'No indicado',
      'Fecha de Envío': new Date(session.submittedAt || Date.now()).toLocaleString('es-CL'),
      'Dispositivo / Sesión': `${session.deviceInfo || 'Web'} (${session.id})`
    };

    for (const sec of sections) {
      const secQuestions = (survey.questions || []).filter(
        (q) => q.sectionId === sec.id && q.questionType !== 'info_block' && isQuestionVisible(q, answers)
      );
      if (secQuestions.length === 0) continue;

      const lines = secQuestions.map((q, idx) => {
        const formatted = formatAnswerForDisplay(q, answers[q.id]);
        return `${idx + 1}. ${q.title}\n   R: ${formatted}`;
      });

      payload[sec.title] = lines.join('\n\n');
    }

    payload._subject = `📋 Respuesta Encuesta: ${survey.title} — ${session.respondentName || 'Participante'}`;
    payload._captcha = 'false';
    payload._language = 'es';
    payload._template = 'box';
    if (session.respondentEmail && session.respondentEmail.includes('@')) {
      payload._replyto = session.respondentEmail;
      payload.email = session.respondentEmail;
    }

    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(targetEmail)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      return { ok: false, reason: `HTTP_${res.status}` };
    }
    return { ok: true, email: targetEmail };
  } catch (err) {
    return { ok: false, reason: err?.message || 'NETWORK_ERROR' };
  }
}

/**
 * Importa un archivo JSON de respaldo de sesión (descargado por un encuestado remoto)
 * haciendo UPSERT sin duplicar registros en el panel del Administrador.
 */
export function importSurveySessionPayload(rawPayload) {
  if (!rawPayload || typeof rawPayload !== 'object') {
    throw new Error('El archivo no contiene un formato de respuesta válido.');
  }

  const incomingSession = rawPayload.session || rawPayload;
  if (!incomingSession.surveyId || !incomingSession.answers) {
    throw new Error('El archivo JSON no corresponde a una respuesta de encuesta.');
  }

  const db = loadLocalDb();
  const survey = db.surveys.find(
    (s) => s.id === incomingSession.surveyId || s.slug === incomingSession.surveySlug
  );
  if (!survey) {
    throw new Error('No se encontró la encuesta asociada a este archivo de respuestas.');
  }

  const now = new Date().toISOString();
  const normalizedSession = {
    id: incomingSession.id || `ses_imp_${Date.now()}`,
    surveyId: survey.id,
    surveyVersion: incomingSession.surveyVersion || survey.currentVersion || 1,
    linkId: incomingSession.linkId || null,
    linkToken: incomingSession.linkToken || survey.slug,
    linkType: incomingSession.linkType || 'general',
    recoveryToken: incomingSession.recoveryToken || generateSecureToken('rec'),
    respondentName: sanitizeText(incomingSession.respondentName || 'Participante Importado'),
    respondentEmail: sanitizeText(incomingSession.respondentEmail || ''),
    respondentPhone: sanitizeText(incomingSession.respondentPhone || ''),
    status: incomingSession.status || 'completed',
    currentSectionIndex: Number(incomingSession.currentSectionIndex || 0),
    progressPercent: calculateSessionProgress(survey, incomingSession.answers || {}),
    canEditSubmitted: true,
    lastModifiedBy: 'participant',
    deviceInfo: incomingSession.deviceInfo || 'Importado desde archivo JSON',
    startedAt: incomingSession.startedAt || now,
    lastSavedAt: incomingSession.lastSavedAt || now,
    submittedAt: incomingSession.submittedAt || now,
    answers: incomingSession.answers || {}
  };

  const existingIdx = db.sessions.findIndex(
    (s) =>
      s.id === normalizedSession.id ||
      (normalizedSession.recoveryToken && s.recoveryToken === normalizedSession.recoveryToken)
  );

  if (existingIdx >= 0) {
    db.sessions[existingIdx] = normalizedSession;
  } else {
    db.sessions.unshift(normalizedSession);
  }

  db.auditLogs.unshift({
    id: `aud_${Date.now()}_imp`,
    surveyId: survey.id,
    sessionId: normalizedSession.id,
    questionId: null,
    questionTitle: 'Importación de respaldo JSON de participante',
    actorType: 'admin',
    actorName: 'Sebastián Reinoso (Admin)',
    action: 'admin_edit',
    previousValue: existingIdx >= 0 ? 'actualización' : null,
    newValue: normalizedSession.status,
    notes: `Respuestas de ${normalizedSession.respondentName} cargadas desde archivo de respaldo`,
    createdAt: now
  });

  saveLocalDb(db);
  return normalizedSession;
}
