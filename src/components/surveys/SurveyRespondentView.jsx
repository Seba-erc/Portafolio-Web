import React, { useState, useEffect, useRef } from 'react';
import {
  isAnswerFilled,
  isQuestionVisible,
  validateQuestionAnswer
} from '../../data/questionTypesRegistry';
import {
  buildShareableSurveyUrl,
  calculateSessionProgress,
  resetRespondentSession,
  resolveSurveySessionByToken,
  sendSurveySubmissionEmail,
  submitSurveySession,
  upsertSessionAnswer
} from '../../services/surveyRepository';
import {
  exportResponsesToPDF,
  exportSessionToJsonFile,
  formatDateTime,
  generateQrSvgString
} from '../../services/exportService';
import QuestionInputRenderer from './QuestionInputRenderer';

export default function SurveyRespondentView({
  token,
  onBack,
  showToast
}) {
  const [resolution, setResolution] = useState(() => resolveSurveySessionByToken(token));
  const [answers, setAnswers] = useState(() => resolution.session?.answers || {});
  const [currentSectionIdx, setCurrentSectionIdx] = useState(
    () => resolution.session?.currentSectionIndex || 0
  );
  const [respondentMeta, setRespondentMeta] = useState({
    respondentName: resolution.session?.respondentName || '',
    respondentEmail: resolution.session?.respondentEmail || '',
    respondentPhone: resolution.session?.respondentPhone || ''
  });

  const [hasConfirmedName, setHasConfirmedName] = useState(() =>
    Boolean(resolution.session?.respondentName && resolution.session.respondentName.trim().length >= 2)
  );
  const [nameError, setNameError] = useState('');

  const [validationErrors, setValidationErrors] = useState({});
  const [saveBadge, setSaveBadge] = useState({
    state: 'saved',
    lastSavedAt: resolution.session?.lastSavedAt || new Date().toISOString()
  });
  const [isEditingSubmitted, setIsEditingSubmitted] = useState(false);
  const [showRecoveryModal, setShowRecoveryModal] = useState(false);
  const [emailDeliveryState, setEmailDeliveryState] = useState('idle'); // 'idle' | 'sending' | 'sent' | 'failed'

  const debounceTimersRef = useRef({});

  useEffect(() => {
    const res = resolveSurveySessionByToken(token);
    setResolution(res);
    if (res.allowed && res.session) {
      setAnswers(res.session.answers || {});
      setCurrentSectionIdx(res.session.currentSectionIndex || 0);
      const existingName = res.session.respondentName || '';
      setRespondentMeta({
        respondentName: existingName,
        respondentEmail: res.session.respondentEmail || '',
        respondentPhone: res.session.respondentPhone || ''
      });
      setHasConfirmedName(existingName.trim().length >= 2);
    }
  }, [token]);

  if (!resolution.allowed) {
    return (
      <section className="srv-respondent-shell container">
        <div className="srv-blocked-card">
          <div style={{ fontSize: '2.6rem', marginBottom: '0.6rem' }}>📋</div>
          <span className="srv-hero-chip">AVISO DE DISPONIBILIDAD</span>
          <h1 className="srv-auth-title" style={{ marginTop: '0.5rem' }}>
            {resolution.title || 'Encuesta no disponible'}
          </h1>
          <p className="srv-auth-subtitle" style={{ marginBottom: '1.4rem' }}>
            {resolution.message}
          </p>
          <button type="button" className="srv-btn srv-btn-primary" onClick={onBack}>
            Ir al Panel de Encuestas
          </button>
        </div>
      </section>
    );
  }

  const { survey, session, link, isResumed } = resolution;
  const accentColor = survey.themeConfig?.accentColor || '#0d9488';
  const rawSections = survey.sections?.length
    ? survey.sections
    : [{ id: 'sec_default', title: 'Preguntas', description: '' }];
  const sections = rawSections.filter((sec) => {
    const secQuestions = (survey.questions || []).filter((q) => q.sectionId === sec.id);
    if (secQuestions.length === 0) return true;
    return secQuestions.some((q) => isQuestionVisible(q, answers));
  });
  const safeSectionIdx = Math.min(currentSectionIdx, Math.max(0, sections.length - 1));
  const isSinglePage = survey.settings?.paginationMode === 'single_page';

  const recoveryUrl = buildShareableSurveyUrl(session.recoveryToken);
  const progressPercent = calculateSessionProgress(survey, answers);
  const isCompletedView = session.status === 'completed' && !isEditingSubmitted;

  const handleStartWithName = (e) => {
    e.preventDefault();
    const cleanName = respondentMeta.respondentName.trim();
    if (cleanName.length < 2) {
      setNameError('Por favor ingresa tu nombre antes de comenzar la encuesta.');
      return;
    }
    setNameError('');

    const nextMeta = {
      respondentName: cleanName,
      respondentEmail: respondentMeta.respondentEmail.trim(),
      respondentPhone: respondentMeta.respondentPhone.trim()
    };

    let updated = upsertSessionAnswer({
      sessionId: session.id,
      questionId: null,
      respondentMeta: nextMeta,
      currentSectionIndex: safeSectionIdx,
      actorType: 'participant',
      actorName: cleanName
    });

    // Autocompletar campos iniciales de Nombre y Fecha si la encuesta los incluye y están vacíos
    const todayStr = new Date().toISOString().slice(0, 10);
    const nextAnswersPatch = {};
    for (const q of survey.questions || []) {
      if (q.optionsConfig?.autoFillRespondentName && !isAnswerFilled(q, answers[q.id])) {
        nextAnswersPatch[q.id] = { value: cleanName, otherText: '', fileMetadata: null };
        updated = upsertSessionAnswer({
          sessionId: session.id,
          questionId: q.id,
          value: cleanName,
          respondentMeta: nextMeta,
          currentSectionIndex: safeSectionIdx,
          actorType: 'participant',
          actorName: cleanName
        });
      } else if (q.optionsConfig?.autoFillToday && !isAnswerFilled(q, answers[q.id])) {
        nextAnswersPatch[q.id] = { value: todayStr, otherText: '', fileMetadata: null };
        updated = upsertSessionAnswer({
          sessionId: session.id,
          questionId: q.id,
          value: todayStr,
          respondentMeta: nextMeta,
          currentSectionIndex: safeSectionIdx,
          actorType: 'participant',
          actorName: cleanName
        });
      }
    }
    if (Object.keys(nextAnswersPatch).length > 0) {
      setAnswers((prev) => ({ ...prev, ...nextAnswersPatch }));
    }

    setSaveBadge({
      state: navigator.onLine ? 'saved' : 'offline',
      lastSavedAt: updated?.lastSavedAt || new Date().toISOString()
    });
    setHasConfirmedName(true);
    showToast?.(`👋 ¡Hola, ${cleanName}! Tu progreso se guardará automáticamente.`);
  };

  const handleAnswerChange = (questionId, newEntry) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: newEntry
    }));

    if (validationErrors[questionId]) {
      setValidationErrors((prev) => {
        const copy = { ...prev };
        delete copy[questionId];
        return copy;
      });
    }

    setSaveBadge((prev) => ({
      ...prev,
      state: navigator.onLine ? 'saving' : 'offline'
    }));

    if (debounceTimersRef.current[questionId]) {
      clearTimeout(debounceTimersRef.current[questionId]);
    }

    debounceTimersRef.current[questionId] = setTimeout(() => {
      const updatedSession = upsertSessionAnswer({
        sessionId: session.id,
        questionId,
        value: newEntry.value,
        otherText: newEntry.otherText,
        fileMetadata: newEntry.fileMetadata,
        currentSectionIndex: currentSectionIdx,
        respondentMeta,
        actorType: 'participant',
        actorName: respondentMeta.respondentName || 'Participante'
      });

      setSaveBadge({
        state: navigator.onLine ? 'saved' : 'offline',
        lastSavedAt: updatedSession?.lastSavedAt || new Date().toISOString()
      });
    }, 300);
  };

  const validateQuestionsList = (questionsToValidate) => {
    const errors = {};
    for (const q of questionsToValidate) {
      if (!isQuestionVisible(q, answers)) continue;
      const check = validateQuestionAnswer(q, answers[q.id]);
      if (!check.valid) {
        errors[q.id] = check.error;
      }
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const currentSection = sections[safeSectionIdx] || sections[0];
  const questionsForCurrentView = isSinglePage
    ? survey.questions || []
    : (survey.questions || []).filter((q) => q.sectionId === currentSection.id);

  const visibleQuestionsForCurrentView = questionsForCurrentView.filter((q) =>
    isQuestionVisible(q, answers)
  );

  const handleJumpToSection = (targetIdx) => {
    if (targetIdx < 0 || targetIdx >= sections.length) return;
    if (targetIdx > safeSectionIdx && !validateQuestionsList(visibleQuestionsForCurrentView)) {
      showToast?.('⚠️ Completa las preguntas obligatorias marcadas antes de avanzar.');
      return;
    }
    setCurrentSectionIdx(targetIdx);
    upsertSessionAnswer({
      sessionId: session.id,
      questionId: null,
      currentSectionIndex: targetIdx,
      respondentMeta,
      actorType: 'participant',
      actorName: respondentMeta.respondentName
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNextSection = () => {
    if (respondentMeta.respondentName.trim().length < 2) {
      setHasConfirmedName(false);
      setNameError('Debes ingresar tu nombre para continuar.');
      return;
    }
    if (!validateQuestionsList(visibleQuestionsForCurrentView)) {
      showToast?.('⚠️ Completa las preguntas obligatorias marcadas antes de avanzar.');
      return;
    }
    const nextIdx = Math.min(sections.length - 1, safeSectionIdx + 1);
    setCurrentSectionIdx(nextIdx);
    upsertSessionAnswer({
      sessionId: session.id,
      questionId: null,
      currentSectionIndex: nextIdx,
      respondentMeta,
      actorType: 'participant',
      actorName: respondentMeta.respondentName
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePrevSection = () => {
    const prevIdx = Math.max(0, safeSectionIdx - 1);
    setCurrentSectionIdx(prevIdx);
    upsertSessionAnswer({
      sessionId: session.id,
      questionId: null,
      currentSectionIndex: prevIdx,
      respondentMeta,
      actorType: 'participant',
      actorName: respondentMeta.respondentName
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFinalSubmit = async (e) => {
    if (e) e.preventDefault();
    if (respondentMeta.respondentName.trim().length < 2) {
      setHasConfirmedName(false);
      setNameError('Es obligatorio ingresar tu nombre para enviar la encuesta.');
      return;
    }

    const allVisibleQuestions = (survey.questions || []).filter((q) => isQuestionVisible(q, answers));
    if (!validateQuestionsList(allVisibleQuestions)) {
      showToast?.('⚠️ Revisa las preguntas obligatorias pendientes antes de enviar.');
      return;
    }

    const submittedSessionSnapshot = {
      ...session,
      ...respondentMeta,
      answers,
      status: 'completed',
      submittedAt: new Date().toISOString()
    };

    const result = submitSurveySession(session.id, respondentMeta);
    if (result?.session) {
      setResolution((prev) => ({ ...prev, session: result.session }));
      setIsEditingSubmitted(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast?.(`🎉 ¡Gracias ${respondentMeta.respondentName}! Tus respuestas fueron guardadas.`);

      if (survey.settings?.notifyOnResponse !== false) {
        setEmailDeliveryState('sending');
        const mailRes = await sendSurveySubmissionEmail(survey, result.session || submittedSessionSnapshot);
        setEmailDeliveryState(mailRes.ok ? 'sent' : 'failed');
      }
    }
  };

  const handleCopyRecoveryLink = async () => {
    try {
      await navigator.clipboard.writeText(recoveryUrl);
      showToast?.('🔗 Enlace personal copiado. Úsalo para retomar desde cualquier celular o PC.');
    } catch {
      prompt('Copia tu enlace personal de recuperación:', recoveryUrl);
    }
  };

  const canEditAfterSubmit =
    Boolean(session.canEditSubmitted) && Boolean(survey.settings?.allowEditAfterSubmit ?? true);

  return (
    <section className="srv-respondent-shell container">
      {/* Barra de estado de autoguardado y continuidad */}
      <div className="srv-respondent-topbar">
        <div className="srv-respondent-topbar-left">
          <div className="srv-autosave-pill">
            {saveBadge.state === 'saving' && (
              <span className="srv-text-warning">● Guardando respuestas...</span>
            )}
            {saveBadge.state === 'saved' && (
              <span className="srv-text-success">
                ✓ Progreso guardado ({formatDateTime(saveBadge.lastSavedAt)})
              </span>
            )}
            {saveBadge.state === 'offline' && (
              <span className="srv-text-warning">⚡ Guardado local (sin red)</span>
            )}
          </div>
        </div>

        <div className="srv-respondent-topbar-right">
          {hasConfirmedName && (
            <button
              type="button"
              className="srv-btn srv-btn-ghost srv-btn-sm"
              onClick={() =>
                exportResponsesToPDF(
                  survey,
                  [{ ...session, ...respondentMeta, answers, progressPercent }],
                  {
                    completedCount: session.status === 'completed' ? 1 : 0,
                    inProgressCount: session.status === 'completed' ? 0 : 1,
                    avgProgress: progressPercent
                  }
                )
              }
              title="Descargar o imprimir documento con tus respuestas actuales"
            >
              🖨️ Guardar PDF
            </button>
          )}
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => setShowRecoveryModal(true)}
          >
            📲 Continuar en otro dispositivo
          </button>
        </div>
      </div>

      {/* PASO DE BIENVENIDA: NOMBRE OBLIGATORIO + CORREO Y TELÉFONO RESALTADOS COMO OPCIONALES */}
      {!hasConfirmedName && !isCompletedView ? (
        <div className="srv-welcome-gate-card">
          <div className="srv-welcome-accent-bar" />
          <div className="srv-welcome-gate-inner">
            <span className="srv-hero-chip">
              {survey.themeConfig?.headerBadge || 'ENCUESTA INTERACTIVA'}
            </span>
            <h1 className="srv-respondent-title">{survey.title}</h1>
            {survey.description && <p className="srv-respondent-desc">{survey.description}</p>}

            <div className="srv-welcome-features">
              <span>
                📋 {(survey.questions || []).filter((q) => q.questionType !== 'info_block').length}{' '}
                preguntas
              </span>
              <span>💾 Guardado automático</span>
              <span>📱 Compatible con celular y PC</span>
            </div>

            <form onSubmit={handleStartWithName} className="srv-name-gate-form">
              {/* Campo Obligatorio: Nombre */}
              <div className="srv-field">
                <div className="srv-label-with-badge">
                  <label htmlFor="respondentNameInput" className="srv-name-gate-label">
                    👤 Tu Nombre y Apellido
                  </label>
                  <span className="srv-req-pill">Obligatorio *</span>
                </div>
                <input
                  id="respondentNameInput"
                  type="text"
                  className="srv-input srv-input-lg"
                  placeholder="Escribe tu nombre aquí para comenzar..."
                  value={respondentMeta.respondentName}
                  onChange={(e) => {
                    setRespondentMeta((prev) => ({ ...prev, respondentName: e.target.value }));
                    if (nameError) setNameError('');
                  }}
                  autoFocus
                  required
                />
              </div>

              {/* Bloque resaltado de datos opcionales */}
              <div className="srv-optional-fields-box">
                <div className="srv-optional-box-banner">
                  <span className="srv-opt-pill-strong">✓ DATOS OPCIONALES</span>
                  <span>
                    El correo y el teléfono <strong>no son obligatorios</strong>; puedes dejarlos en
                    blanco si prefieres.
                  </span>
                </div>

                <div className="srv-field-grid-2">
                  <div className="srv-field">
                    <div className="srv-label-with-badge">
                      <label htmlFor="respondentEmailOpt">✉️ Correo electrónico</label>
                      <span className="srv-opt-pill">Opcional</span>
                    </div>
                    <input
                      id="respondentEmailOpt"
                      type="email"
                      className="srv-input"
                      placeholder="correo@ejemplo.cl (Opcional)"
                      value={respondentMeta.respondentEmail}
                      onChange={(e) =>
                        setRespondentMeta((prev) => ({ ...prev, respondentEmail: e.target.value }))
                      }
                    />
                  </div>

                  <div className="srv-field">
                    <div className="srv-label-with-badge">
                      <label htmlFor="respondentPhoneOpt">📱 Número telefónico / WhatsApp</label>
                      <span className="srv-opt-pill">Opcional</span>
                    </div>
                    <input
                      id="respondentPhoneOpt"
                      type="tel"
                      className="srv-input"
                      placeholder="+56 9 1234 5678 (Opcional)"
                      value={respondentMeta.respondentPhone}
                      onChange={(e) =>
                        setRespondentMeta((prev) => ({ ...prev, respondentPhone: e.target.value }))
                      }
                    />
                  </div>
                </div>
              </div>

              {nameError && (
                <div className="srv-validation-error" role="alert">
                  ⚠️ {nameError}
                </div>
              )}

              <button type="submit" className="srv-btn srv-btn-primary srv-btn-lg srv-w-full">
                Comenzar Encuesta →
              </button>
            </form>
          </div>
        </div>
      ) : isCompletedView ? (
        <div className="srv-thankyou-card">
          <div className="srv-thankyou-icon">✓</div>
          <span className="srv-hero-chip">RESPUESTA REGISTRADA · {respondentMeta.respondentName}</span>
          <h1 className="srv-main-title" style={{ marginTop: '0.6rem' }}>
            {survey.settings?.thankYouTitle || '¡Muchas gracias por tu participación!'}
          </h1>
          <p className="srv-main-sub" style={{ margin: '0 auto' }}>
            {survey.settings?.thankYouMessage ||
              'Tus respuestas han quedado guardadas correctamente asociadas a tu nombre.'}
          </p>

          {emailDeliveryState !== 'idle' && (
            <div className={`srv-delivery-box state-${emailDeliveryState}`}>
              {emailDeliveryState === 'sending' && (
                <span>📨 Enviando copia automática de tus respuestas por correo...</span>
              )}
              {emailDeliveryState === 'sent' && (
                <span>✅ Copia de respuestas enviada automáticamente por correo electrónico.</span>
              )}
              {emailDeliveryState === 'failed' && (
                <span>
                  ℹ️ Tus respuestas están guardadas en este navegador. Descarga el PDF o respaldo abajo para adjuntarlo por correo.
                </span>
              )}
            </div>
          )}

          <div className="srv-recovery-banner">
            <div>
              <strong>📄 Descarga tu documento respondido (PDF o respaldo):</strong>
              <div className="srv-muted" style={{ marginTop: '0.2rem' }}>
                Puedes guardar una copia en PDF lista para imprimir o enviar por correo.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="srv-btn srv-btn-primary srv-btn-sm"
                onClick={() =>
                  exportResponsesToPDF(
                    survey,
                    [{ ...session, ...respondentMeta, answers, progressPercent: 100 }],
                    { completedCount: 1, inProgressCount: 0, avgProgress: 100 }
                  )
                }
              >
                🖨️ Descargar PDF Respondido
              </button>
              <button
                type="button"
                className="srv-btn srv-btn-secondary srv-btn-sm"
                onClick={() => {
                  exportSessionToJsonFile(survey, { ...session, ...respondentMeta, answers });
                  showToast?.('📥 Archivo de respuestas (.json) descargado.');
                }}
              >
                📥 Descargar Respaldo (.json)
              </button>
            </div>
          </div>

          <div className="srv-recovery-banner">
            <div>
              <strong>🔗 Tu enlace personal para revisar o retomar tus respuestas:</strong>
              <div className="srv-link-url font-mono">{recoveryUrl}</div>
            </div>
            <button
              type="button"
              className="srv-btn srv-btn-secondary srv-btn-sm"
              onClick={handleCopyRecoveryLink}
            >
              📋 Copiar mi enlace
            </button>
          </div>

          <div className="srv-thankyou-actions">
            {canEditAfterSubmit && (
              <button
                type="button"
                className="srv-btn srv-btn-primary srv-btn-lg"
                onClick={() => setIsEditingSubmitted(true)}
              >
                ✏️ Editar mis respuestas enviadas
              </button>
            )}

            {link?.linkType !== 'personalized' && (
              <button
                type="button"
                className="srv-btn srv-btn-secondary srv-btn-lg"
                onClick={() => {
                  const fresh = resolveSurveySessionByToken(token, { forceNewGeneralSession: true });
                  setResolution(fresh);
                  setAnswers({});
                  setCurrentSectionIdx(0);
                  setRespondentMeta({ respondentName: '', respondentEmail: '', respondentPhone: '' });
                  setHasConfirmedName(false);
                }}
              >
                + Responder como otra persona
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="srv-respondent-card">
          <div className="srv-welcome-accent-bar" />

          <div className="srv-active-person-bar">
            <div className="srv-active-person-info">
              <span className="srv-person-avatar">
                {(respondentMeta.respondentName || 'U').charAt(0).toUpperCase()}
              </span>
              <div>
                <div className="srv-active-person-label">Respondiendo como:</div>
                <div className="srv-active-person-name">
                  {respondentMeta.respondentName}
                  {respondentMeta.respondentEmail && (
                    <span className="srv-muted"> · {respondentMeta.respondentEmail}</span>
                  )}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="srv-link-btn"
                onClick={() => setHasConfirmedName(false)}
              >
                ✏️ Editar mi nombre
              </button>
              <button
                type="button"
                className="srv-link-btn srv-text-danger"
                onClick={() => {
                  if (
                    window.confirm(
                      '¿Deseas borrar tus respuestas actuales y dejar el formulario completamente limpio?'
                    )
                  ) {
                    resetRespondentSession(session.id);
                    const fresh = resolveSurveySessionByToken(token, { forceNewGeneralSession: true });
                    setResolution(fresh);
                    setAnswers({});
                    setCurrentSectionIdx(0);
                    setRespondentMeta({ respondentName: '', respondentEmail: '', respondentPhone: '' });
                    setHasConfirmedName(false);
                    setValidationErrors({});
                    showToast?.('🧹 Formulario reiniciado y limpio.');
                  }
                }}
              >
                🧹 Limpiar respuestas
              </button>
            </div>
          </div>

          {(isResumed || isEditingSubmitted || session.status === 'reopened') && (
            <div className="srv-resumed-alert">
              <span>
                {isEditingSubmitted
                  ? '✏️ Estás modificando tus respuestas enviadas. Los cambios actualizarán tu registro sin duplicados.'
                  : session.status === 'reopened'
                  ? '🔓 Encuesta reabierta para que puedas actualizar tus respuestas.'
                  : '🔄 Recuperamos automáticamente tu avance previo. Continúa donde quedaste.'}
              </span>
              <button type="button" className="srv-link-btn" onClick={handleCopyRecoveryLink}>
                📋 Copiar enlace personal
              </button>
            </div>
          )}

          <header className="srv-respondent-header">
            <div className="srv-survey-badges">
              <span className="srv-hero-chip">
                {survey.themeConfig?.headerBadge || 'ENCUESTA OFICIAL'}
              </span>
              {link?.linkType === 'personalized' && (
                <span className="srv-badge success">👤 Enlace Personalizado</span>
              )}
            </div>

            <h1 className="srv-respondent-title">{survey.title}</h1>
            {survey.description && <p className="srv-respondent-desc">{survey.description}</p>}
            {survey.settings?.welcomeMessage && safeSectionIdx === 0 && (
              <div className="srv-welcome-note">{survey.settings.welcomeMessage}</div>
            )}

            {survey.settings?.showProgressBar !== false && (
              <div className="srv-progress-wrap">
                <div className="srv-progress-labels">
                  <span>
                    {!isSinglePage
                      ? `Sección ${safeSectionIdx + 1} de ${sections.length}: ${currentSection.title}`
                      : 'Progreso total completado'}
                  </span>
                  <span className="font-mono">{progressPercent}%</span>
                </div>
                <div className="srv-progress-track">
                  <div className="srv-progress-fill" style={{ width: `${progressPercent}%` }} />
                </div>
              </div>
            )}

            {!isSinglePage && sections.length > 1 && (
              <nav className="srv-respondent-stepper" aria-label="Secciones del cuestionario">
                {sections.map((sec, idx) => {
                  const secInputQs = (survey.questions || []).filter(
                    (q) => q.sectionId === sec.id && q.questionType !== 'info_block' && isQuestionVisible(q, answers)
                  );
                  const answeredInSec = secInputQs.filter((q) => isAnswerFilled(q, answers[q.id])).length;
                  const isActive = idx === safeSectionIdx;
                  const isCompleteSec = secInputQs.length > 0 && answeredInSec === secInputQs.length;

                  return (
                    <button
                      key={sec.id}
                      type="button"
                      className={`srv-stepper-pill ${isActive ? 'active' : ''} ${
                        isCompleteSec ? 'completed' : answeredInSec > 0 ? 'partial' : ''
                      }`}
                      onClick={() => handleJumpToSection(idx)}
                    >
                      <span className="srv-stepper-title">{sec.title}</span>
                      {secInputQs.length > 0 && (
                        <span className="srv-stepper-count font-mono">
                          {answeredInSec}/{secInputQs.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            )}
          </header>

          <div className="srv-questions-stack">
            {visibleQuestionsForCurrentView.map((q) => {
              const useSectionNum = Boolean(survey.themeConfig?.numberBySection) && !isSinglePage;
              const numPool = useSectionNum
                ? visibleQuestionsForCurrentView.filter((item) => item.questionType !== 'info_block')
                : (survey.questions || []).filter((item) => item.questionType !== 'info_block');
              const displayNum = numPool.findIndex((item) => item.id === q.id) + 1;

              return (
                <QuestionInputRenderer
                  key={q.id}
                  question={q}
                  questionNumber={q.questionType === 'info_block' ? undefined : displayNum}
                  showNumber={survey.themeConfig?.showQuestionNumbers !== false}
                  answerEntry={answers[q.id]}
                  validationError={validationErrors[q.id]}
                  accentColor={accentColor}
                  onChange={(newEntry) => handleAnswerChange(q.id, newEntry)}
                />
              );
            })}
          </div>

          <footer className="srv-respondent-footer">
            <div className="srv-footer-hint">
              💾 Progreso guardado bajo el nombre de <strong>{respondentMeta.respondentName}</strong>.
            </div>

            <div className="srv-footer-buttons">
              {!isSinglePage && safeSectionIdx > 0 && (
                <button
                  type="button"
                  className="srv-btn srv-btn-secondary"
                  onClick={handlePrevSection}
                >
                  ← Anterior
                </button>
              )}

              {!isSinglePage && safeSectionIdx < sections.length - 1 ? (
                <button
                  type="button"
                  className="srv-btn srv-btn-primary srv-btn-lg"
                  onClick={handleNextSection}
                >
                  Siguiente Sección ({safeSectionIdx + 2}/{sections.length}) →
                </button>
              ) : (
                <button
                  type="button"
                  className="srv-btn srv-btn-primary srv-btn-lg"
                  onClick={handleFinalSubmit}
                >
                  {isEditingSubmitted ? '💾 Guardar Cambios' : '🚀 Enviar Encuesta Completada'}
                </button>
              )}
            </div>
          </footer>
        </div>
      )}

      {showRecoveryModal && (
        <div
          className="srv-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setShowRecoveryModal(false)}
        >
          <div className="srv-modal">
            <div className="srv-modal-header">
              <div>
                <span className="srv-hero-chip">CONTINUIDAD MULTI-DISPOSITIVO</span>
                <h2 className="srv-modal-title">Continúa en tu Celular o Computador</h2>
              </div>
              <button
                type="button"
                className="srv-btn srv-btn-ghost srv-btn-sm"
                onClick={() => setShowRecoveryModal(false)}
              >
                ✕
              </button>
            </div>

            <p className="srv-modal-sub">
              Escanea este código QR o copia tu enlace personal. Podrás continuar exactamente en el{' '}
              <strong>{progressPercent}%</strong> con tus respuestas guardadas.
            </p>

            <div
              className="srv-qr-box"
              style={{ margin: '1rem auto', display: 'flex', justifyContent: 'center', width: 'fit-content' }}
              dangerouslySetInnerHTML={{ __html: generateQrSvgString(recoveryUrl, { size: 180 }) }}
            />

            <div className="srv-link-url font-mono" style={{ textAlign: 'center', marginBottom: '1rem' }}>
              {recoveryUrl}
            </div>

            <div className="srv-modal-footer">
              <button
                type="button"
                className="srv-btn srv-btn-secondary"
                onClick={() => {
                  const waText = `Mi enlace personal para continuar la encuesta "${survey.title}" (${progressPercent}% guardado):\n${recoveryUrl}`;
                  window.open(`https://wa.me/?text=${encodeURIComponent(waText)}`, '_blank');
                }}
              >
                💬 Enviar por WhatsApp
              </button>
              <button
                type="button"
                className="srv-btn srv-btn-primary"
                onClick={handleCopyRecoveryLink}
              >
                📋 Copiar Enlace Personal
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
