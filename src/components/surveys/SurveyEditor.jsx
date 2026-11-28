import React, { useState, useEffect, useRef } from 'react';
import {
  QUESTION_CATEGORIES,
  createNewQuestion,
  getQuestionTypeById,
  getQuestionTypes,
  isQuestionVisible
} from '../../data/questionTypesRegistry';
import { getSurveyById, updateSurvey } from '../../services/surveyRepository';
import QuestionInputRenderer from './QuestionInputRenderer';
import { ArrowLeft } from '../ui/Icons';

export default function SurveyEditor({
  surveyId,
  onBack,
  onOpenLinksModal,
  onOpenResponses,
  showToast
}) {
  const initialSurvey = getSurveyById(surveyId);
  const [survey, setSurvey] = useState(initialSurvey);
  const [activeTab, setActiveTab] = useState('builder'); // 'builder' | 'settings' | 'preview'
  const [activeSectionId, setActiveSectionId] = useState(initialSurvey?.sections?.[0]?.id || 'sec_1');
  const [selectedQuestionId, setSelectedQuestionId] = useState(initialSurvey?.questions?.[0]?.id || null);
  const [previewDevice, setPreviewDevice] = useState('desktop'); // 'desktop' | 'mobile'
  const [previewAnswers, setPreviewAnswers] = useState({});
  const [saveState, setSaveState] = useState({ status: 'saved', time: new Date().toLocaleTimeString('es-CL') });
  const [draggedQuestionId, setDraggedQuestionId] = useState(null);

  const autoSaveTimerRef = useRef(null);
  const isFirstMount = useRef(true);

  useEffect(() => {
    const loaded = getSurveyById(surveyId);
    if (loaded) {
      setSurvey(loaded);
      setActiveSectionId(loaded.sections?.[0]?.id || 'sec_1');
      setSelectedQuestionId(loaded.questions?.[0]?.id || null);
    }
  }, [surveyId]);

  // Autoguardado automático cada vez que cambia el estado de la encuesta en el editor
  useEffect(() => {
    if (!survey) return;
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    setSaveState((prev) => ({ ...prev, status: 'saving' }));
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    autoSaveTimerRef.current = setTimeout(() => {
      const saved = updateSurvey(survey.id, {
        title: survey.title,
        description: survey.description,
        category: survey.category,
        status: survey.status,
        sections: survey.sections,
        questions: survey.questions,
        settings: survey.settings,
        themeConfig: survey.themeConfig
      });
      if (saved) {
        setSaveState({
          status: 'saved',
          time: new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        });
      }
    }, 650);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [survey]);

  if (!survey) {
    return (
      <section className="container" style={{ padding: '4rem 1.5rem' }}>
        <p>Encuesta no encontrada.</p>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          Volver al Panel
        </button>
      </section>
    );
  }

  const allQuestionTypes = getQuestionTypes();
  const sections = survey.sections || [];
  const questions = survey.questions || [];
  const selectedQuestion = questions.find((q) => q.id === selectedQuestionId) || null;

  // Actualizar campos raíz de la encuesta
  const patchSurvey = (patch) => {
    setSurvey((prev) => ({ ...prev, ...patch }));
  };

  const patchSettings = (patch) => {
    setSurvey((prev) => ({
      ...prev,
      settings: { ...(prev.settings || {}), ...patch }
    }));
  };

  const patchTheme = (patch) => {
    setSurvey((prev) => ({
      ...prev,
      themeConfig: { ...(prev.themeConfig || {}), ...patch }
    }));
  };

  // Gestión de Secciones / Páginas
  const handleAddSection = () => {
    const newSec = {
      id: `sec_${Date.now()}`,
      title: `Sección ${sections.length + 1}: Nueva Página`,
      description: '',
      orderIndex: sections.length
    };
    patchSurvey({ sections: [...sections, newSec] });
    setActiveSectionId(newSec.id);
    showToast?.('📑 Nueva sección/página agregada');
  };

  const handleUpdateSection = (secId, patch) => {
    patchSurvey({
      sections: sections.map((s) => (s.id === secId ? { ...s, ...patch } : s))
    });
  };

  const handleDeleteSection = (secId) => {
    if (sections.length <= 1) {
      showToast?.('⚠️ La encuesta debe tener al menos una sección.');
      return;
    }
    const fallbackSecId = sections.find((s) => s.id !== secId)?.id;
    patchSurvey({
      sections: sections.filter((s) => s.id !== secId),
      questions: questions.map((q) => (q.sectionId === secId ? { ...q, sectionId: fallbackSecId } : q))
    });
    if (activeSectionId === secId) setActiveSectionId(fallbackSecId);
    showToast?.('🗑️ Sección eliminada (sus preguntas se movieron a la sección principal)');
  };

  // Gestión de Preguntas
  const handleAddQuestionOfType = (typeId, targetSectionId = activeSectionId) => {
    const secId = targetSectionId || sections[0]?.id || 'sec_1';
    const newQ = createNewQuestion(typeId, secId, questions.length);
    const nextQuestions = [...questions, newQ];
    patchSurvey({ questions: nextQuestions });
    setSelectedQuestionId(newQ.id);
    showToast?.(`+ Pregunta "${getQuestionTypeById(typeId).label}" agregada`);
  };

  const handleUpdateQuestion = (qId, patch) => {
    patchSurvey({
      questions: questions.map((q) => (q.id === qId ? { ...q, ...patch } : q))
    });
  };

  const handleUpdateQuestionConfig = (qId, configPatch) => {
    patchSurvey({
      questions: questions.map((q) =>
        q.id === qId
          ? { ...q, optionsConfig: { ...(q.optionsConfig || {}), ...configPatch } }
          : q
      )
    });
  };

  const handleDuplicateQuestion = (q) => {
    const copy = JSON.parse(JSON.stringify(q));
    copy.id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    copy.title = `${q.title} (Copia)`;
    const idx = questions.findIndex((item) => item.id === q.id);
    const next = [...questions];
    next.splice(idx + 1, 0, copy);
    patchSurvey({ questions: next.map((item, i) => ({ ...item, orderIndex: i })) });
    setSelectedQuestionId(copy.id);
    showToast?.('📋 Pregunta duplicada');
  };

  const handleDeleteQuestion = (qId) => {
    if (questions.length <= 1) {
      showToast?.('⚠️ La encuesta debe contener al menos una pregunta.');
      return;
    }
    const next = questions.filter((q) => q.id !== qId);
    patchSurvey({ questions: next });
    if (selectedQuestionId === qId) {
      setSelectedQuestionId(next[0]?.id || null);
    }
    showToast?.('🗑️ Pregunta eliminada');
  };

  const handleMoveQuestion = (qId, direction) => {
    const idx = questions.findIndex((q) => q.id === qId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= questions.length) return;

    const next = [...questions];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    patchSurvey({ questions: next.map((item, i) => ({ ...item, orderIndex: i })) });
  };

  // Drag and Drop para reordenar preguntas
  const handleDragStart = (qId) => {
    setDraggedQuestionId(qId);
  };

  const handleDropOnQuestion = (targetQuestionId, targetSectionId) => {
    if (!draggedQuestionId || draggedQuestionId === targetQuestionId) return;
    const sourceIdx = questions.findIndex((q) => q.id === draggedQuestionId);
    const targetIdx = questions.findIndex((q) => q.id === targetQuestionId);
    if (sourceIdx === -1 || targetIdx === -1) return;

    const next = [...questions];
    const [moved] = next.splice(sourceIdx, 1);
    moved.sectionId = targetSectionId || moved.sectionId;
    next.splice(targetIdx, 0, moved);

    patchSurvey({ questions: next.map((item, i) => ({ ...item, orderIndex: i })) });
    setDraggedQuestionId(null);
    showToast?.('⠿ Orden de preguntas actualizado');
  };

  // Publicar o crear nueva versión formal
  const handlePublishOrVersion = () => {
    const nextStatus = 'published';
    const hasExistingResponses = (survey.sessions || []).length > 0;
    const updated = updateSurvey(
      survey.id,
      {
        ...survey,
        status: nextStatus
      },
      {
        createNewVersionIfAnswered: hasExistingResponses,
        versionNote: `Publicación manual desde el editor visual`
      }
    );
    if (updated) {
      setSurvey(getSurveyById(survey.id));
      showToast?.(
        hasExistingResponses
          ? `🚀 Publicada como Versión v${updated.currentVersion} (conservando integridad de respuestas previas)`
          : '🚀 Encuesta publicada y lista para compartir'
      );
    }
  };

  return (
    <section className="srv-editor-shell container">
      {/* Barra Superior Fija del Editor */}
      <header className="srv-editor-topbar card">
        <div className="srv-editor-topbar-left">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <ArrowLeft /> Panel
          </button>
          <div className="srv-editor-title-meta">
            <div className="srv-editor-title-row">
              <strong>{survey.title || 'Encuesta sin título'}</strong>
              <span className="tag">v{survey.currentVersion || 1}</span>
              <span
                className={`badge ${
                  survey.status === 'published' ? 'badge-success' : 'badge-warning'
                }`}
              >
                {survey.status === 'published' ? '● Publicada' : '● Borrador'}
              </span>
            </div>
            <div className="srv-autosave-indicator">
              {saveState.status === 'saving' ? (
                <span className="srv-text-warning">⟳ Guardando cambios automáticamente...</span>
              ) : (
                <span className="srv-text-success">✓ Guardado automático en BD ({saveState.time})</span>
              )}
            </div>
          </div>
        </div>

        {/* Pestañas Centrales del Editor */}
        <div className="srv-editor-mode-tabs" role="tablist">
          <button
            type="button"
            className={`srv-mode-tab ${activeTab === 'builder' ? 'active' : ''}`}
            onClick={() => setActiveTab('builder')}
          >
            🛠️ Constructor ({questions.length})
          </button>
          <button
            type="button"
            className={`srv-mode-tab ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            ⚙️ Configuración y Versiones
          </button>
          <button
            type="button"
            className={`srv-mode-tab ${activeTab === 'preview' ? 'active' : ''}`}
            onClick={() => setActiveTab('preview')}
          >
            👁️ Vista Previa
          </button>
        </div>

        {/* Acciones Derecha */}
        <div className="srv-editor-topbar-right">
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => onOpenLinksModal(survey.id)}
          >
            🔗 Enlaces / QR
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => onOpenResponses(survey.id)}
          >
            📊 Respuestas
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-primary srv-btn-sm"
            onClick={handlePublishOrVersion}
          >
            {survey.status === 'published' ? '🚀 Guardar Versión' : '🚀 Publicar Encuesta'}
          </button>
        </div>
      </header>

      {/* =====================================================================
          VISTA 1: CONSTRUCTOR VISUAL DRAG & DROP + INSPECTOR
         ===================================================================== */}
      {activeTab === 'builder' && (
        <div className="srv-builder-grid">
          {/* Panel Izquierdo: Catálogo de 16 Tipos de Preguntas */}
          <aside className="srv-palette card">
            <div className="srv-palette-header">
              <h3 className="srv-sidebar-title">Tipos de Preguntas (16)</h3>
              <p className="srv-sidebar-hint">Haz clic para insertar en la sección activa</p>
            </div>

            <div className="srv-palette-categories">
              {QUESTION_CATEGORIES.map((cat) => {
                const catTypes = allQuestionTypes.filter((t) => t.category === cat.id);
                return (
                  <div key={cat.id} className="srv-palette-group">
                    <div className="srv-palette-group-title">{cat.label}</div>
                    <div className="srv-palette-buttons">
                      {catTypes.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className="srv-palette-btn"
                          title={t.description}
                          onClick={() => handleAddQuestionOfType(t.id)}
                        >
                          <span className="srv-palette-icon">{t.icon}</span>
                          <span className="srv-palette-label">{t.shortLabel}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Lienzo Central: Encabezado, Secciones y Tarjetas Drag & Drop */}
          <div className="srv-canvas">
            {/* Tarjeta de Título y Descripción General */}
            <div className="srv-canvas-header-card card">
              <div className="srv-field-grid-2">
                <div className="srv-field">
                  <label>Título de la Encuesta</label>
                  <input
                    type="text"
                    className="srv-input srv-input-lg"
                    value={survey.title}
                    onChange={(e) => patchSurvey({ title: e.target.value })}
                    placeholder="Título principal de la encuesta..."
                  />
                </div>
                <div className="srv-field">
                  <label>Categoría / Etiqueta</label>
                  <input
                    type="text"
                    className="srv-input"
                    value={survey.category || ''}
                    onChange={(e) => patchSurvey({ category: e.target.value })}
                    placeholder="Ej: Clientes, UX, Académico..."
                  />
                </div>
              </div>
              <div className="srv-field" style={{ marginTop: '0.75rem' }}>
                <label>Descripción / Instrucciones Generales</label>
                <textarea
                  className="srv-textarea"
                  rows={2}
                  value={survey.description || ''}
                  onChange={(e) => patchSurvey({ description: e.target.value })}
                  placeholder="Describe el propósito de la encuesta..."
                />
              </div>
            </div>

            {/* Barra de Secciones / Páginas */}
            <div className="srv-sections-bar">
              <div className="srv-sections-tabs">
                {sections.map((sec, idx) => (
                  <button
                    key={sec.id}
                    type="button"
                    className={`srv-section-tab ${activeSectionId === sec.id ? 'active' : ''}`}
                    onClick={() => setActiveSectionId(sec.id)}
                  >
                    <span>Pág. {idx + 1}:</span> {sec.title}
                  </button>
                ))}
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddSection}>
                + Nueva Sección / Página
              </button>
            </div>

            {/* Secciones y sus Preguntas */}
            {sections.map((sec, secIdx) => {
              const secQuestions = questions.filter((q) => q.sectionId === sec.id);
              const isCurrentSec = activeSectionId === sec.id;

              return (
                <div
                  key={sec.id}
                  className={`srv-section-block card ${isCurrentSec ? 'active-section' : ''}`}
                  onClick={() => setActiveSectionId(sec.id)}
                >
                  <div className="srv-section-block-head">
                    <div className="srv-section-inputs">
                      <span className="eyebrow" style={{ marginBottom: '0.25rem' }}>
                        SECCIÓN {secIdx + 1} DE {sections.length}
                      </span>
                      <input
                        type="text"
                        className="srv-input srv-section-title-input"
                        value={sec.title}
                        onChange={(e) => handleUpdateSection(sec.id, { title: e.target.value })}
                        placeholder="Título de la sección..."
                      />
                      <input
                        type="text"
                        className="srv-input srv-input-sm"
                        value={sec.description || ''}
                        onChange={(e) => handleUpdateSection(sec.id, { description: e.target.value })}
                        placeholder="Subtítulo o instrucciones de esta sección (opcional)..."
                      />
                    </div>
                    {sections.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm srv-text-danger"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteSection(sec.id);
                        }}
                      >
                        🗑️ Eliminar sección
                      </button>
                    )}
                  </div>

                  {/* Lista de Preguntas con Drag and Drop */}
                  <div className="srv-questions-list">
                    {secQuestions.length === 0 ? (
                      <div className="srv-empty-section">
                        <p>Esta sección aún no tiene preguntas.</p>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleAddQuestionOfType('single_choice', sec.id)}
                        >
                          + Agregar pregunta aquí
                        </button>
                      </div>
                    ) : (
                      secQuestions.map((q) => {
                        const globalIdx = questions.findIndex((item) => item.id === q.id);
                        const qType = getQuestionTypeById(q.questionType);
                        const isSelected = selectedQuestionId === q.id;
                        const hasLogic = Array.isArray(q.logicRules) && q.logicRules.length > 0;

                        return (
                          <div
                            key={q.id}
                            draggable
                            onDragStart={() => handleDragStart(q.id)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleDropOnQuestion(q.id, sec.id)}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedQuestionId(q.id);
                            }}
                            className={`srv-q-editor-card ${isSelected ? 'selected' : ''} ${
                              draggedQuestionId === q.id ? 'dragging' : ''
                            }`}
                          >
                            <div className="srv-q-editor-top">
                              <div className="srv-q-drag-handle" title="Arrastra para reordenar">
                                ⠿ <span className="font-mono">P{globalIdx + 1}</span>
                              </div>

                              <div className="srv-q-badges">
                                <span className="tag">
                                  {qType.icon} {qType.label}
                                </span>
                                {q.isRequired && <span className="badge badge-warning">Obligatoria *</span>}
                                {q.allowOther && <span className="tag">+ Opción «Otro»</span>}
                                {hasLogic && (
                                  <span className="badge badge-success">
                                    🔀 Condicional ({q.logicRules.length})
                                  </span>
                                )}
                              </div>

                              <div className="srv-q-quick-btns">
                                <button
                                  type="button"
                                  className="srv-icon-btn"
                                  title="Subir pregunta"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveQuestion(q.id, 'up');
                                  }}
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  className="srv-icon-btn"
                                  title="Bajar pregunta"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleMoveQuestion(q.id, 'down');
                                  }}
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  className="srv-icon-btn"
                                  title="Duplicar pregunta"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDuplicateQuestion(q);
                                  }}
                                >
                                  📋
                                </button>
                                <button
                                  type="button"
                                  className="srv-icon-btn danger"
                                  title="Eliminar pregunta"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteQuestion(q.id);
                                  }}
                                >
                                  🗑️
                                </button>
                              </div>
                            </div>

                            {/* Edición directa del enunciado */}
                            <div className="srv-q-inline-fields">
                              <input
                                type="text"
                                className="srv-input srv-q-title-input"
                                value={q.title}
                                onChange={(e) => handleUpdateQuestion(q.id, { title: e.target.value })}
                                placeholder="Escribe el enunciado de la pregunta..."
                              />

                              {/* Si es de opciones (single_choice, multiple_choice, checkboxes, dropdown), mostrar editor rápido de opciones */}
                              {['single_choice', 'multiple_choice', 'checkboxes', 'dropdown'].includes(
                                q.questionType
                              ) && (
                                <div className="srv-options-inline-editor">
                                  {(q.optionsConfig?.options || []).map((opt, optIdx) => (
                                    <div key={optIdx} className="srv-option-edit-row">
                                      <span className="srv-opt-bullet">
                                        {q.questionType === 'single_choice'
                                          ? '○'
                                          : q.questionType === 'dropdown'
                                          ? `${optIdx + 1}.`
                                          : '☐'}
                                      </span>
                                      <input
                                        type="text"
                                        className="srv-input srv-input-sm"
                                        value={opt}
                                        onChange={(e) => {
                                          const nextOpts = [...(q.optionsConfig?.options || [])];
                                          nextOpts[optIdx] = e.target.value;
                                          handleUpdateQuestionConfig(q.id, { options: nextOpts });
                                        }}
                                      />
                                      <button
                                        type="button"
                                        className="srv-icon-btn"
                                        title="Quitar opción"
                                        onClick={() => {
                                          const nextOpts = (q.optionsConfig?.options || []).filter(
                                            (_, i) => i !== optIdx
                                          );
                                          handleUpdateQuestionConfig(q.id, {
                                            options: nextOpts.length ? nextOpts : ['Opción 1']
                                          });
                                        }}
                                      >
                                        ✕
                                      </button>
                                    </div>
                                  ))}

                                  <div className="srv-option-add-row">
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => {
                                        const curr = q.optionsConfig?.options || [];
                                        handleUpdateQuestionConfig(q.id, {
                                          options: [...curr, `Opción ${curr.length + 1}`]
                                        });
                                      }}
                                    >
                                      + Agregar opción
                                    </button>
                                    <label className="srv-toggle-chip">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(q.allowOther)}
                                        onChange={(e) =>
                                          handleUpdateQuestion(q.id, { allowOther: e.target.checked })
                                        }
                                      />
                                      <span>Habilitar opción «Otro» con respuesta libre</span>
                                    </label>
                                  </div>
                                </div>
                              )}

                              {/* Editor rápido para Matrices (Filas × Columnas) */}
                              {q.questionType === 'matrix_grid' && (
                                <div className="srv-matrix-inline-editor">
                                  <div className="srv-field-grid-2">
                                    <div>
                                      <label className="srv-mini-label">
                                        Filas (Criterios, uno por línea)
                                      </label>
                                      <textarea
                                        className="srv-textarea srv-input-sm"
                                        rows={3}
                                        value={(q.optionsConfig?.rows || []).join('\n')}
                                        onChange={(e) =>
                                          handleUpdateQuestionConfig(q.id, {
                                            rows: e.target.value.split('\n').filter((x) => x.trim() !== '')
                                          })
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className="srv-mini-label">
                                        Columnas (Escala, una por línea)
                                      </label>
                                      <textarea
                                        className="srv-textarea srv-input-sm"
                                        rows={3}
                                        value={(q.optionsConfig?.columns || []).join('\n')}
                                        onChange={(e) =>
                                          handleUpdateQuestionConfig(q.id, {
                                            columns: e.target.value
                                              .split('\n')
                                              .filter((x) => x.trim() !== '')
                                          })
                                        }
                                      />
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Panel Derecho: Inspector de Propiedades y Lógica Condicional */}
          <aside className="srv-inspector card">
            {!selectedQuestion ? (
              <div className="srv-empty-mini">
                Selecciona cualquier pregunta del lienzo para configurar sus validaciones, imágenes y lógica
                condicional.
              </div>
            ) : (
              <div className="srv-inspector-body">
                <div className="srv-inspector-head">
                  <span className="eyebrow" style={{ marginBottom: '0.2rem' }}>
                    PROPIEDADES DE PREGUNTA
                  </span>
                  <h4 className="srv-sidebar-title">{selectedQuestion.title}</h4>
                </div>

                {/* Cambiar tipo de pregunta */}
                <div className="srv-field">
                  <label>Tipo de Pregunta</label>
                  <select
                    className="srv-select"
                    value={selectedQuestion.questionType}
                    onChange={(e) => {
                      const newDef = getQuestionTypeById(e.target.value);
                      handleUpdateQuestion(selectedQuestion.id, {
                        questionType: newDef.id,
                        optionsConfig: {
                          ...JSON.parse(JSON.stringify(newDef.defaultConfig || {})),
                          ...(selectedQuestion.optionsConfig || {})
                        }
                      });
                    }}
                  >
                    {allQuestionTypes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.icon} {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Cambiar de sección */}
                <div className="srv-field">
                  <label>Sección / Página</label>
                  <select
                    className="srv-select"
                    value={selectedQuestion.sectionId}
                    onChange={(e) =>
                      handleUpdateQuestion(selectedQuestion.id, { sectionId: e.target.value })
                    }
                  >
                    {sections.map((s, i) => (
                      <option key={s.id} value={s.id}>
                        Pág. {i + 1}: {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Switches principales */}
                {selectedQuestion.questionType !== 'info_block' && (
                  <div className="srv-inspector-switches">
                    <label className="srv-toggle-row">
                      <span>Pregunta obligatoria (*)</span>
                      <input
                        type="checkbox"
                        checked={Boolean(selectedQuestion.isRequired)}
                        onChange={(e) =>
                          handleUpdateQuestion(selectedQuestion.id, { isRequired: e.target.checked })
                        }
                      />
                    </label>

                    {getQuestionTypeById(selectedQuestion.questionType).supportsOther && (
                      <label className="srv-toggle-row">
                        <span>Incluir opción «Otro»</span>
                        <input
                          type="checkbox"
                          checked={Boolean(selectedQuestion.allowOther)}
                          onChange={(e) =>
                            handleUpdateQuestion(selectedQuestion.id, { allowOther: e.target.checked })
                          }
                        />
                      </label>
                    )}
                  </div>
                )}

                {/* Descripción, Instrucciones e Imagen de apoyo */}
                <div className="srv-field">
                  <label>Subtítulo / Texto explicativo</label>
                  <input
                    type="text"
                    className="srv-input srv-input-sm"
                    value={selectedQuestion.description || ''}
                    onChange={(e) =>
                      handleUpdateQuestion(selectedQuestion.id, { description: e.target.value })
                    }
                    placeholder="Texto de ayuda debajo del título..."
                  />
                </div>

                <div className="srv-field">
                  <label>Instrucciones adicionales (💡)</label>
                  <input
                    type="text"
                    className="srv-input srv-input-sm"
                    value={selectedQuestion.instructions || ''}
                    onChange={(e) =>
                      handleUpdateQuestion(selectedQuestion.id, { instructions: e.target.value })
                    }
                    placeholder="Ej: Selecciona máximo 2 alternativas..."
                  />
                </div>

                <div className="srv-field">
                  <label>URL de Imagen Ilustrativa (Opcional)</label>
                  <input
                    type="url"
                    className="srv-input srv-input-sm"
                    value={selectedQuestion.imageUrl || ''}
                    onChange={(e) =>
                      handleUpdateQuestion(selectedQuestion.id, { imageUrl: e.target.value })
                    }
                    placeholder="https://... o /images/..."
                  />
                </div>

                {/* Ajustes específicos según tipo */}
                {selectedQuestion.questionType === 'star_rating' && (
                  <div className="srv-field-grid-2">
                    <div className="srv-field">
                      <label>Máx. Estrellas</label>
                      <input
                        type="number"
                        min={3}
                        max={10}
                        className="srv-input srv-input-sm"
                        value={selectedQuestion.optionsConfig?.maxStars || 5}
                        onChange={(e) =>
                          handleUpdateQuestionConfig(selectedQuestion.id, {
                            maxStars: Number(e.target.value)
                          })
                        }
                      />
                    </div>
                  </div>
                )}

                {selectedQuestion.questionType === 'linear_scale' && (
                  <div className="srv-inspector-subbox">
                    <div className="srv-field-grid-2">
                      <div className="srv-field">
                        <label>Mínimo</label>
                        <input
                          type="number"
                          min={0}
                          max={1}
                          className="srv-input srv-input-sm"
                          value={selectedQuestion.optionsConfig?.min ?? 1}
                          onChange={(e) =>
                            handleUpdateQuestionConfig(selectedQuestion.id, {
                              min: Number(e.target.value)
                            })
                          }
                        />
                      </div>
                      <div className="srv-field">
                        <label>Máximo</label>
                        <input
                          type="number"
                          min={3}
                          max={10}
                          className="srv-input srv-input-sm"
                          value={selectedQuestion.optionsConfig?.max ?? 10}
                          onChange={(e) =>
                            handleUpdateQuestionConfig(selectedQuestion.id, {
                              max: Number(e.target.value)
                            })
                          }
                        />
                      </div>
                    </div>
                    <div className="srv-field">
                      <label>Etiqueta extremo izquierdo</label>
                      <input
                        type="text"
                        className="srv-input srv-input-sm"
                        value={selectedQuestion.optionsConfig?.minLabel || ''}
                        onChange={(e) =>
                          handleUpdateQuestionConfig(selectedQuestion.id, { minLabel: e.target.value })
                        }
                      />
                    </div>
                    <div className="srv-field">
                      <label>Etiqueta extremo derecho</label>
                      <input
                        type="text"
                        className="srv-input srv-input-sm"
                        value={selectedQuestion.optionsConfig?.maxLabel || ''}
                        onChange={(e) =>
                          handleUpdateQuestionConfig(selectedQuestion.id, { maxLabel: e.target.value })
                        }
                      />
                    </div>
                  </div>
                )}

                {/* LÓGICA CONDICIONAL */}
                <div className="srv-logic-box">
                  <div className="srv-logic-head">
                    <strong>🔀 Lógica Condicional</strong>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => {
                        const previousQuestions = questions.filter((q) => q.id !== selectedQuestion.id);
                        if (previousQuestions.length === 0) {
                          showToast?.('Agrega otra pregunta antes para crear una condición.');
                          return;
                        }
                        const nextRules = [
                          ...(selectedQuestion.logicRules || []),
                          {
                            id: `rule_${Date.now()}`,
                            sourceQuestionId: previousQuestions[0].id,
                            operator: 'equals',
                            targetValue: ''
                          }
                        ];
                        handleUpdateQuestion(selectedQuestion.id, { logicRules: nextRules });
                      }}
                    >
                      + Regla
                    </button>
                  </div>
                  <p className="srv-sidebar-hint">
                    Muestra esta pregunta únicamente si se cumplen las siguientes condiciones:
                  </p>

                  {(selectedQuestion.logicRules || []).length === 0 ? (
                    <div className="srv-logic-empty">Visible siempre (sin restricciones condicionales).</div>
                  ) : (
                    (selectedQuestion.logicRules || []).map((rule, rIdx) => (
                      <div key={rule.id || rIdx} className="srv-logic-rule-card">
                        <div className="srv-field">
                          <label>Si la pregunta:</label>
                          <select
                            className="srv-select srv-input-sm"
                            value={rule.sourceQuestionId}
                            onChange={(e) => {
                              const next = [...selectedQuestion.logicRules];
                              next[rIdx] = { ...rule, sourceQuestionId: e.target.value };
                              handleUpdateQuestion(selectedQuestion.id, { logicRules: next });
                            }}
                          >
                            {questions
                              .filter((q) => q.id !== selectedQuestion.id)
                              .map((q, i) => (
                                <option key={q.id} value={q.id}>
                                  P{i + 1}: {q.title.slice(0, 38)}
                                </option>
                              ))}
                          </select>
                        </div>

                        <div className="srv-field-grid-2">
                          <select
                            className="srv-select srv-input-sm"
                            value={rule.operator}
                            onChange={(e) => {
                              const next = [...selectedQuestion.logicRules];
                              next[rIdx] = { ...rule, operator: e.target.value };
                              handleUpdateQuestion(selectedQuestion.id, { logicRules: next });
                            }}
                          >
                            <option value="equals">Es igual a</option>
                            <option value="not_equals">Es distinta de</option>
                            <option value="contains">Contiene</option>
                            <option value="lte">Menor o igual a (≤)</option>
                            <option value="gte">Mayor o igual a (≥)</option>
                            <option value="is_answered">Fue respondida</option>
                          </select>

                          {rule.operator !== 'is_answered' && (
                            <input
                              type="text"
                              className="srv-input srv-input-sm"
                              placeholder="Valor esperado..."
                              value={rule.targetValue || ''}
                              onChange={(e) => {
                                const next = [...selectedQuestion.logicRules];
                                next[rIdx] = { ...rule, targetValue: e.target.value };
                                handleUpdateQuestion(selectedQuestion.id, { logicRules: next });
                              }}
                            />
                          )}
                        </div>

                        <button
                          type="button"
                          className="srv-link-btn srv-text-danger"
                          onClick={() => {
                            const next = selectedQuestion.logicRules.filter((_, i) => i !== rIdx);
                            handleUpdateQuestion(selectedQuestion.id, { logicRules: next });
                          }}
                        >
                          ✕ Eliminar condición
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* =====================================================================
          VISTA 2: CONFIGURACIÓN AVANZADA, APARIENCIA Y SISTEMA DE VERSIONADO
         ===================================================================== */}
      {activeTab === 'settings' && (
        <div className="srv-settings-grid">
          <div className="srv-panel-box card">
            <h3 className="srv-box-title">📅 Disponibilidad, Acceso y Permisos</h3>
            <div className="srv-field-grid-2" style={{ marginTop: '1rem' }}>
              <div className="srv-field">
                <label>Fecha y hora de inicio</label>
                <input
                  type="datetime-local"
                  className="srv-input"
                  value={survey.settings?.startsAt || ''}
                  onChange={(e) => patchSettings({ startsAt: e.target.value || null })}
                />
              </div>
              <div className="srv-field">
                <label>Fecha y hora de cierre</label>
                <input
                  type="datetime-local"
                  className="srv-input"
                  value={survey.settings?.endsAt || ''}
                  onChange={(e) => patchSettings({ endsAt: e.target.value || null })}
                />
              </div>
            </div>

            <div className="srv-settings-toggles" style={{ marginTop: '1rem' }}>
              <div className="srv-toggle-row" style={{ cursor: 'default' }}>
                <div>
                  <strong>👤 Nombre obligatorio al responder</strong>
                  <p className="srv-sidebar-hint">
                    Todo participante debe introducir su nombre antes de responder la encuesta.
                  </p>
                </div>
                <span className="srv-badge success">Siempre Activo</span>
              </div>

              <label className="srv-toggle-row">
                <div>
                  <strong>Permitir edición después del envío</strong>
                  <p className="srv-sidebar-hint">
                    El participante podrá reingresar a su enlace personal y actualizar respuestas enviadas.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(survey.settings?.allowEditAfterSubmit)}
                  onChange={(e) => patchSettings({ allowEditAfterSubmit: e.target.checked })}
                />
              </label>

              <label className="srv-toggle-row">
                <div>
                  <strong>Permitir múltiples respuestas en Enlace General</strong>
                  <p className="srv-sidebar-hint">
                    Permite iniciar una nueva respuesta para otra persona desde el mismo equipo.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(survey.settings?.allowMultipleResponses ?? true)}
                  onChange={(e) => patchSettings({ allowMultipleResponses: e.target.checked })}
                />
              </label>

              <label className="srv-toggle-row">
                <div>
                  <strong>Mostrar barra de progreso porcentual</strong>
                  <p className="srv-sidebar-hint">
                    Muestra el porcentaje de avance calculado en vivo en la parte superior.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(survey.settings?.showProgressBar ?? true)}
                  onChange={(e) => patchSettings({ showProgressBar: e.target.checked })}
                />
              </label>
            </div>

            <div className="srv-field" style={{ marginTop: '1rem' }}>
              <label>Modo de Paginación</label>
              <select
                className="srv-select"
                value={survey.settings?.paginationMode || 'sections'}
                onChange={(e) => patchSettings({ paginationMode: e.target.value })}
              >
                <option value="sections">Dividir por Secciones / Páginas</option>
                <option value="single_page">Mostrar toda la encuesta en una sola página</option>
              </select>
            </div>
          </div>

          <div className="srv-panel-box card">
            <h3 className="srv-box-title">🎨 Personalización de Apariencia y Mensajes</h3>
            <div className="srv-field-grid-2" style={{ marginTop: '1rem' }}>
              <div className="srv-field">
                <label>Color de Acento Principal</label>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="color"
                    value={survey.themeConfig?.accentColor || '#7c6cff'}
                    onChange={(e) => patchTheme({ accentColor: e.target.value })}
                    style={{ width: '42px', height: '38px', border: 'none', background: 'transparent' }}
                  />
                  <input
                    type="text"
                    className="srv-input font-mono"
                    value={survey.themeConfig?.accentColor || '#7c6cff'}
                    onChange={(e) => patchTheme({ accentColor: e.target.value })}
                  />
                </div>
              </div>

              <div className="srv-field">
                <label>Insignia Superior (Header Badge)</label>
                <input
                  type="text"
                  className="srv-input"
                  value={survey.themeConfig?.headerBadge || 'ENCUESTA OFICIAL'}
                  onChange={(e) => patchTheme({ headerBadge: e.target.value })}
                />
              </div>
            </div>

            <div className="srv-field" style={{ marginTop: '0.85rem' }}>
              <label>Mensaje de Bienvenida</label>
              <textarea
                className="srv-textarea"
                rows={2}
                value={survey.settings?.welcomeMessage || ''}
                onChange={(e) => patchSettings({ welcomeMessage: e.target.value })}
              />
            </div>

            <div className="srv-field" style={{ marginTop: '0.85rem' }}>
              <label>Título de Finalización (Al enviar)</label>
              <input
                type="text"
                className="srv-input"
                value={survey.settings?.thankYouTitle || ''}
                onChange={(e) => patchSettings({ thankYouTitle: e.target.value })}
              />
            </div>

            <div className="srv-field" style={{ marginTop: '0.85rem' }}>
              <label>Mensaje de Finalización</label>
              <textarea
                className="srv-textarea"
                rows={2}
                value={survey.settings?.thankYouMessage || ''}
                onChange={(e) => patchSettings({ thankYouMessage: e.target.value })}
              />
            </div>

            {/* Historial de Versiones de la Encuesta */}
            <div className="srv-versions-box" style={{ marginTop: '1.25rem' }}>
              <div className="srv-logic-head">
                <strong>🗂️ Historial de Versionado (Integridad de Registros)</strong>
                <span className="tag">Versión Activa: v{survey.currentVersion || 1}</span>
              </div>
              <p className="srv-sidebar-hint">
                Cada vez que publicas cambios sobre una encuesta con respuestas, se genera una nueva instantánea
                para conservar intacta la estructura de los envíos anteriores.
              </p>
              <div className="srv-versions-list">
                {(survey.versions || []).map((v) => (
                  <div key={v.id} className="srv-version-row">
                    <span className="tag">v{v.versionNumber}</span>
                    <span>{v.changeSummary}</span>
                    <span className="srv-muted">{new Date(v.createdAt).toLocaleDateString('es-CL')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          VISTA 3: PREVISUALIZACIÓN INTERACTIVA (ESCRITORIO Y CELULAR 390PX)
         ===================================================================== */}
      {activeTab === 'preview' && (
        <div className="srv-preview-container">
          <div className="srv-preview-toolbar card">
            <div>
              <strong>Modo Vista Previa Interactiva</strong>
              <span className="srv-muted" style={{ marginLeft: '0.75rem' }}>
                Prueba la lógica condicional y el diseño responsive antes de publicar.
              </span>
            </div>
            <div className="srv-device-switcher">
              <button
                type="button"
                className={`srv-filter-tab ${previewDevice === 'desktop' ? 'active' : ''}`}
                onClick={() => setPreviewDevice('desktop')}
              >
                💻 Computador (Escritorio)
              </button>
              <button
                type="button"
                className={`srv-filter-tab ${previewDevice === 'mobile' ? 'active' : ''}`}
                onClick={() => setPreviewDevice('mobile')}
              >
                📱 Celular (390 px)
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setPreviewAnswers({})}
              >
                ↺ Limpiar respuestas de prueba
              </button>
            </div>
          </div>

          <div className={`srv-preview-stage ${previewDevice === 'mobile' ? 'is-mobile-frame' : ''}`}>
            <div className="srv-respondent-card card">
              <div className="srv-respondent-header">
                <span className="eyebrow" style={{ color: survey.themeConfig?.accentColor }}>
                  {survey.themeConfig?.headerBadge || 'VISTA PREVIA'}
                </span>
                <h2>{survey.title}</h2>
                <p className="srv-muted">{survey.description}</p>
              </div>

              <div className="srv-questions-stack">
                {questions
                  .filter((q) => isQuestionVisible(q, previewAnswers))
                  .map((q, idx) => (
                    <QuestionInputRenderer
                      key={q.id}
                      question={q}
                      questionNumber={idx + 1}
                      showNumber={survey.themeConfig?.showQuestionNumbers !== false}
                      answerEntry={previewAnswers[q.id]}
                      accentColor={survey.themeConfig?.accentColor || '#7c6cff'}
                      onChange={(entry) =>
                        setPreviewAnswers((prev) => ({
                          ...prev,
                          [q.id]: entry
                        }))
                      }
                    />
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
