// =============================================================================
// REGISTRO EXTENSIBLE DE TIPOS DE PREGUNTAS (16 TIPOS + LÓGICA CONDICIONAL)
// Diseñado con el patrón Registry para permitir agregar nuevos tipos en el futuro
// simplemente registrando una nueva entrada con registerQuestionType().
// =============================================================================

export const QUESTION_CATEGORIES = [
  { id: 'text', label: 'Texto y Datos' },
  { id: 'choice', label: 'Selección y Opciones' },
  { id: 'rating', label: 'Valoración y Escalas' },
  { id: 'advanced', label: 'Matrices, Archivos y Bloques' }
];

const INITIAL_QUESTION_TYPES = [
  {
    id: 'short_text',
    label: 'Texto corto',
    shortLabel: 'Texto corto',
    category: 'text',
    icon: 'Aa',
    description: 'Respuesta breve de una sola línea (nombres, cargos, respuestas puntuales).',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      placeholder: 'Escribe tu respuesta aquí...',
      minLength: 0,
      maxLength: 180
    }
  },
  {
    id: 'long_text',
    label: 'Texto largo',
    shortLabel: 'Párrafo',
    category: 'text',
    icon: '¶',
    description: 'Campo amplio multilínea para opiniones, comentarios detallados o sugerencias.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      placeholder: 'Desarrolla tu respuesta con detalle...',
      rows: 4,
      minLength: 0,
      maxLength: 2000
    }
  },
  {
    id: 'single_choice',
    label: 'Selección única',
    shortLabel: 'Opción única',
    category: 'choice',
    icon: '◉',
    description: 'El participante elige exactamente una alternativa de la lista (admite opción «Otro»).',
    supportsOther: true,
    isInput: true,
    defaultConfig: {
      options: ['Opción 1', 'Opción 2', 'Opción 3'],
      layout: 'vertical'
    }
  },
  {
    id: 'multiple_choice',
    label: 'Selección múltiple',
    shortLabel: 'Selección múlt.',
    category: 'choice',
    icon: '❖',
    description: 'Tarjetas interactivas donde se pueden elegir varias opciones a la vez (admite «Otro»).',
    supportsOther: true,
    isInput: true,
    defaultConfig: {
      options: ['Alternativa A', 'Alternativa B', 'Alternativa C'],
      minSelections: 0,
      maxSelections: 0
    }
  },
  {
    id: 'checkboxes',
    label: 'Casillas de verificación',
    shortLabel: 'Casillas',
    category: 'choice',
    icon: '☑',
    description: 'Lista de casillas de verificación múltiples con límite opcional (admite «Otro»).',
    supportsOther: true,
    isInput: true,
    defaultConfig: {
      options: ['Elemento 1', 'Elemento 2', 'Elemento 3'],
      minSelections: 0,
      maxSelections: 0
    }
  },
  {
    id: 'dropdown',
    label: 'Lista desplegable',
    shortLabel: 'Desplegable',
    category: 'choice',
    icon: '▾',
    description: 'Menú desplegable compacto ideal para listas extensas de opciones (admite «Otro»).',
    supportsOther: true,
    isInput: true,
    defaultConfig: {
      placeholder: 'Selecciona una opción de la lista...',
      options: ['Opción A', 'Opción B', 'Opción C']
    }
  },
  {
    id: 'yes_no',
    label: 'Sí o No',
    shortLabel: 'Sí / No',
    category: 'choice',
    icon: '⚖',
    description: 'Pregunta dicotómica rápida con botones destacados para Sí o No.',
    supportsOther: true,
    isInput: true,
    defaultConfig: {
      yesLabel: 'Sí',
      noLabel: 'No'
    }
  },
  {
    id: 'linear_scale',
    label: 'Escala de valoración',
    shortLabel: 'Escala 1–10',
    category: 'rating',
    icon: '📊',
    description: 'Escala numérica lineal (ej. 1 a 5 o 0 a 10 tipo NPS) con etiquetas en los extremos.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      min: 1,
      max: 5,
      minLabel: 'Muy insatisfecho',
      maxLabel: 'Muy satisfecho'
    }
  },
  {
    id: 'star_rating',
    label: 'Calificación mediante estrellas',
    shortLabel: 'Estrellas ★',
    category: 'rating',
    icon: '★',
    description: 'Valoración visual interactiva mediante estrellas (de 3 a 10 estrellas).',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      maxStars: 5,
      lowLabel: 'Deficiente',
      highLabel: 'Excelente'
    }
  },
  {
    id: 'datetime',
    label: 'Fecha y hora',
    shortLabel: 'Fecha / Hora',
    category: 'text',
    icon: '📅',
    description: 'Selector validado de fecha, hora o fecha y hora combinadas.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      mode: 'datetime-local', // 'date' | 'time' | 'datetime-local'
      minDate: '',
      maxDate: ''
    }
  },
  {
    id: 'number',
    label: 'Respuesta numérica',
    shortLabel: 'Número #',
    category: 'text',
    icon: '#',
    description: 'Campo exclusivo para valores numéricos con rango mínimo, máximo y unidad.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      placeholder: '0',
      min: null,
      max: null,
      step: 1,
      unit: ''
    }
  },
  {
    id: 'email',
    label: 'Correo electrónico',
    shortLabel: 'Email @',
    category: 'text',
    icon: '@',
    description: 'Campo con verificación automática de formato de correo electrónico válido.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      placeholder: 'nombre@empresa.cl',
      allowedDomain: ''
    }
  },
  {
    id: 'phone',
    label: 'Número telefónico',
    shortLabel: 'Teléfono ☎',
    category: 'text',
    icon: '☎',
    description: 'Campo para teléfono móvil o fijo con validación de dígitos y código de país.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      placeholder: '+56 9 1234 5678',
      defaultPrefix: '+56'
    }
  },
  {
    id: 'file_upload',
    label: 'Carga de archivos e imágenes',
    shortLabel: 'Archivo / Img',
    category: 'advanced',
    icon: '📎',
    description: 'Permite adjuntar imágenes, documentos PDF o archivos con validación de peso y formato.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      allowedTypes: ['image/png', 'image/jpeg', 'image/webp', 'application/pdf'],
      allowedExtensionsLabel: 'PNG, JPG, WEBP o PDF',
      maxSizeMB: 4,
      allowMultipleFiles: false
    }
  },
  {
    id: 'matrix_grid',
    label: 'Matrices de preguntas',
    shortLabel: 'Matriz / Tabla',
    category: 'advanced',
    icon: '▦',
    description: 'Tabla de filas por columnas para evaluar múltiples criterios con la misma escala.',
    supportsOther: false,
    isInput: true,
    defaultConfig: {
      matrixMode: 'single', // 'single' | 'multiple'
      rows: ['Calidad del servicio', 'Tiempo de respuesta', 'Facilidad de uso'],
      columns: ['Bajo', 'Regular', 'Bueno', 'Excelente']
    }
  },
  {
    id: 'info_block',
    label: 'Instrucciones, imagen o texto informativo',
    shortLabel: 'Bloque Info',
    category: 'advanced',
    icon: 'ℹ',
    description: 'Bloque visual para mostrar instrucciones detalladas, avisos o imágenes de apoyo entre preguntas.',
    supportsOther: false,
    isInput: false,
    defaultConfig: {
      calloutStyle: 'info', // 'info' | 'highlight' | 'warning'
      bannerImageUrl: ''
    }
  }
];

const registryMap = new Map();
INITIAL_QUESTION_TYPES.forEach((t) => registryMap.set(t.id, t));

/**
 * Permite registrar dinámicamente nuevos tipos de preguntas en el futuro
 */
export function registerQuestionType(typeDefinition) {
  if (!typeDefinition || !typeDefinition.id) {
    throw new Error('El tipo de pregunta debe incluir un identificador único (id).');
  }
  registryMap.set(typeDefinition.id, {
    supportsOther: false,
    isInput: true,
    defaultConfig: {},
    ...typeDefinition
  });
}

export function getQuestionTypes() {
  return Array.from(registryMap.values());
}

export function getQuestionTypeById(typeId) {
  return registryMap.get(typeId) || registryMap.get('short_text');
}

export function createNewQuestion(typeId = 'short_text', sectionId = 'sec_1', orderIndex = 0) {
  const def = getQuestionTypeById(typeId);
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    sectionId,
    questionType: def.id,
    title: def.id === 'info_block' ? 'Instrucciones para esta sección' : 'Nueva pregunta sin título',
    description: '',
    instructions: '',
    imageUrl: '',
    isRequired: def.isInput ? false : false,
    allowOther: false,
    otherLabel: 'Otro (especificar)',
    otherPlaceholder: 'Escribe tu respuesta personalizada...',
    orderIndex,
    optionsConfig: JSON.parse(JSON.stringify(def.defaultConfig || {})),
    logicRules: []
  };
}

/**
 * Sanitiza entradas de texto contra inyección de HTML/scripts
 */
export function sanitizeText(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '');
}

/**
 * Comprueba si una pregunta tiene una respuesta válida/no vacía
 */
export function isAnswerFilled(question, answerEntry) {
  if (!question || question.questionType === 'info_block') return true;
  if (!answerEntry) return false;
  const val = answerEntry.value;

  if (val === '__OTHER__') {
    return Boolean(answerEntry.otherText && String(answerEntry.otherText).trim().length > 0);
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return false;
    if (val.includes('__OTHER__')) {
      return Boolean(answerEntry.otherText && String(answerEntry.otherText).trim().length > 0);
    }
    return true;
  }
  if (question.questionType === 'matrix_grid') {
    if (!val || typeof val !== 'object') return false;
    const rows = question.optionsConfig?.rows || [];
    if (rows.length === 0) return true;
    return rows.every((row) => {
      const cell = val[row];
      if (Array.isArray(cell)) return cell.length > 0;
      return cell !== undefined && cell !== null && String(cell).trim() !== '';
    });
  }
  if (question.questionType === 'file_upload') {
    return Boolean(
      (answerEntry.fileMetadata && answerEntry.fileMetadata.name) ||
      (val && typeof val === 'object' && val.name)
    );
  }
  if (typeof val === 'number') return !Number.isNaN(val);
  if (typeof val === 'string') return val.trim().length > 0;
  return Boolean(val);
}

/**
 * Valida la respuesta de una pregunta tanto en frontend como antes de persistir
 */
export function validateQuestionAnswer(question, answerEntry) {
  if (!question || question.questionType === 'info_block') {
    return { valid: true, error: null };
  }

  const filled = isAnswerFilled(question, answerEntry);
  if (question.isRequired && !filled) {
    if (
      answerEntry &&
      (answerEntry.value === '__OTHER__' ||
        (Array.isArray(answerEntry.value) && answerEntry.value.includes('__OTHER__'))) &&
      (!answerEntry.otherText || !answerEntry.otherText.trim())
    ) {
      return { valid: false, error: 'Por favor especifica tu respuesta en la opción «Otro».' };
    }
    if (question.questionType === 'matrix_grid') {
      return { valid: false, error: 'Por favor responde todas las filas de esta matriz.' };
    }
    return { valid: false, error: 'Esta pregunta es obligatoria.' };
  }

  if (!filled) {
    return { valid: true, error: null };
  }

  const val = answerEntry?.value;
  const cfg = question.optionsConfig || {};

  // Si seleccionó "Otro", exigir texto personalizado
  if (
    (val === '__OTHER__' || (Array.isArray(val) && val.includes('__OTHER__'))) &&
    (!answerEntry?.otherText || !String(answerEntry.otherText).trim())
  ) {
    return { valid: false, error: 'Debes escribir el detalle de la opción «Otro».' };
  }

  switch (question.questionType) {
    case 'short_text':
    case 'long_text': {
      const str = String(val || '').trim();
      if (cfg.minLength && str.length < Number(cfg.minLength)) {
        return { valid: false, error: `Debe contener al menos ${cfg.minLength} caracteres.` };
      }
      if (cfg.maxLength && str.length > Number(cfg.maxLength)) {
        return { valid: false, error: `No puede exceder los ${cfg.maxLength} caracteres.` };
      }
      break;
    }
    case 'email': {
      const str = String(val || '').trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(str)) {
        return { valid: false, error: 'Ingresa una dirección de correo electrónico válida.' };
      }
      if (cfg.allowedDomain && !str.toLowerCase().endsWith(cfg.allowedDomain.toLowerCase())) {
        return { valid: false, error: `El correo debe pertenecer al dominio ${cfg.allowedDomain}.` };
      }
      break;
    }
    case 'phone': {
      const str = String(val || '').trim();
      const digits = str.replace(/\D/g, '');
      if (digits.length < 7 || digits.length > 15) {
        return { valid: false, error: 'Ingresa un número telefónico válido (7 a 15 dígitos).' };
      }
      break;
    }
    case 'number': {
      const num = Number(val);
      if (Number.isNaN(num)) {
        return { valid: false, error: 'Ingresa un valor numérico válido.' };
      }
      if (cfg.min !== null && cfg.min !== '' && cfg.min !== undefined && num < Number(cfg.min)) {
        return { valid: false, error: `El valor mínimo permitido es ${cfg.min}.` };
      }
      if (cfg.max !== null && cfg.max !== '' && cfg.max !== undefined && num > Number(cfg.max)) {
        return { valid: false, error: `El valor máximo permitido es ${cfg.max}.` };
      }
      break;
    }
    case 'multiple_choice':
    case 'checkboxes': {
      const arr = Array.isArray(val) ? val : [];
      if (cfg.minSelections && Number(cfg.minSelections) > 0 && arr.length < Number(cfg.minSelections)) {
        return { valid: false, error: `Selecciona al menos ${cfg.minSelections} opciones.` };
      }
      if (cfg.maxSelections && Number(cfg.maxSelections) > 0 && arr.length > Number(cfg.maxSelections)) {
        return { valid: false, error: `Puedes seleccionar como máximo ${cfg.maxSelections} opciones.` };
      }
      break;
    }
    default:
      break;
  }

  return { valid: true, error: null };
}

/**
 * Evalúa si una pregunta debe mostrarse según sus reglas de lógica condicional
 * logicRules: [{ sourceQuestionId, operator: 'equals'|'not_equals'|'contains'|'lte'|'gte'|'is_answered', targetValue }]
 */
export function isQuestionVisible(question, answersMap = {}) {
  if (!question) return false;
  const rules = Array.isArray(question.logicRules) ? question.logicRules : [];
  if (rules.length === 0) return true;

  return rules.every((rule) => {
    if (!rule || !rule.sourceQuestionId) return true;
    const sourceEntry = answersMap[rule.sourceQuestionId];
    const rawVal = sourceEntry?.value;
    const compareVal = String(rule.targetValue ?? '').trim().toLowerCase();

    if (rule.operator === 'is_answered') {
      return rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '';
    }

    if (rawVal === undefined || rawVal === null || rawVal === '') {
      return rule.operator === 'not_equals';
    }

    const strVal = Array.isArray(rawVal)
      ? rawVal.map((x) => String(x).toLowerCase()).join(', ')
      : String(rawVal).trim().toLowerCase();

    switch (rule.operator) {
      case 'equals':
        if (Array.isArray(rawVal)) {
          return rawVal.some((item) => String(item).trim().toLowerCase() === compareVal);
        }
        return strVal === compareVal;
      case 'not_equals':
        if (Array.isArray(rawVal)) {
          return !rawVal.some((item) => String(item).trim().toLowerCase() === compareVal);
        }
        return strVal !== compareVal;
      case 'contains':
        return strVal.includes(compareVal);
      case 'gte':
        return Number(rawVal) >= Number(rule.targetValue);
      case 'lte':
        return Number(rawVal) <= Number(rule.targetValue);
      default:
        return true;
    }
  });
}

/**
 * Formatea una respuesta para lectura humana en tablas, historiales y exportaciones
 */
export function formatAnswerForDisplay(question, answerEntry) {
  if (!answerEntry || answerEntry.value === undefined || answerEntry.value === null || answerEntry.value === '') {
    if (answerEntry?.fileMetadata?.name) {
      return `📎 ${answerEntry.fileMetadata.name} (${Math.round((answerEntry.fileMetadata.size || 0) / 1024)} KB)`;
    }
    return '— Sin responder —';
  }
  const val = answerEntry.value;

  if (val === '__OTHER__') {
    return `Otro: ${answerEntry.otherText || '(sin especificar)'}`;
  }
  if (Array.isArray(val)) {
    return val
      .map((item) => (item === '__OTHER__' ? `Otro: ${answerEntry.otherText || ''}` : item))
      .join(', ');
  }
  if (question?.questionType === 'matrix_grid' && typeof val === 'object') {
    return Object.entries(val)
      .map(([row, col]) => `${row}: ${Array.isArray(col) ? col.join('/') : col}`)
      .join(' | ');
  }
  if (question?.questionType === 'file_upload' || (typeof val === 'object' && val.name)) {
    const meta = answerEntry.fileMetadata || val;
    return `📎 ${meta.name || 'Archivo adjunto'}`;
  }
  if (question?.questionType === 'star_rating') {
    const n = Number(val) || 0;
    return `${'★'.repeat(n)}${'☆'.repeat(Math.max(0, (question.optionsConfig?.maxStars || 5) - n))} (${n}/${question.optionsConfig?.maxStars || 5})`;
  }
  return String(val);
}
