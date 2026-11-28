import React, { useState, useRef } from 'react';
import {
  buildShareableSurveyUrl,
  deleteSurveySession,
  getAuditLogsForSurvey,
  getSurveyById,
  importSurveySessionPayload,
  reopenSurveySession,
  upsertSessionAnswer
} from '../../services/surveyRepository';
import {
  exportResponsesToCSV,
  exportResponsesToExcel,
  exportResponsesToPDF,
  formatDateTime,
  translateSessionStatus
} from '../../services/exportService';
import { formatAnswerForDisplay, getQuestionTypeById } from '../../data/questionTypesRegistry';
import QuestionInputRenderer from './QuestionInputRenderer';
import { ArrowLeft } from '../ui/Icons';

export default function ResponsesAnalyticsPanel({
  surveyId,
  onBack,
  onEditSurvey,
  onOpenLinksModal,
  showToast
}) {
  const [, setRefreshTick] = useState(0);
  const [activeTab, setActiveTab] = useState('participants'); // 'participants' | 'analytics' | 'audit'
  const [searchParticipant, setSearchParticipant] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'completed' | 'in_progress' | 'pending_links'

  // Participante seleccionado para ver/editar respuestas o ver historial
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [adminEditMode, setAdminEditMode] = useState(false);
  const [adminAuditNote, setAdminAuditNote] = useState('');
  const [confirmDeleteSession, setConfirmDeleteSession] = useState(null);
  const importInputRef = useRef(null);

  const survey = getSurveyById(surveyId);
  const auditLogs = survey ? getAuditLogsForSurvey(survey.id) : [];

  if (!survey) return null;

  const sessions = survey.sessions || [];
  const links = survey.links || [];
  const inputQuestions = (survey.questions || []).filter((q) => q.questionType !== 'info_block');

  const completedCount = sessions.filter((s) => s.status === 'completed').length;
  const inProgressCount = sessions.filter(
    (s) => s.status === 'in_progress' || s.status === 'reopened'
  ).length;
  const avgProgress =
    sessions.length > 0
      ? Math.round(sessions.reduce((acc, s) => acc + Number(s.progressPercent || 0), 0) / sessions.length)
      : 0;

  // Enlaces personalizados que aún no han iniciado sesión
  const respondedLinkIds = new Set(sessions.map((s) => s.linkId));
  const pendingPersonalizedLinks = links.filter(
    (l) => l.linkType === 'personalized' && !respondedLinkIds.has(l.id)
  );

  const filteredSessions = sessions.filter((s) => {
    if (statusFilter === 'completed' && s.status !== 'completed') return false;
    if (statusFilter === 'in_progress' && s.status !== 'in_progress' && s.status !== 'reopened') return false;
    if (!searchParticipant.trim()) return true;
    const q = searchParticipant.toLowerCase();
    return (
      (s.respondentName || '').toLowerCase().includes(q) ||
      (s.respondentEmail || '').toLowerCase().includes(q) ||
      (s.respondentPhone || '').toLowerCase().includes(q) ||
      (s.recoveryToken || '').toLowerCase().includes(q)
    );
  });

  const selectedSession = sessions.find((s) => s.id === selectedSessionId) || null;
  const selectedSessionLogs = selectedSession
    ? auditLogs.filter((l) => l.sessionId === selectedSession.id)
    : [];

  const refresh = () => setRefreshTick((t) => t + 1);

  // Cuando el Administrador modifica la respuesta de un participante, queda diferenciado como actorType: 'admin'
  const handleAdminAnswerUpdate = (questionId, newEntry) => {
    if (!selectedSession) return;
    upsertSessionAnswer({
      sessionId: selectedSession.id,
      questionId,
      value: newEntry.value,
      otherText: newEntry.otherText,
      fileMetadata: newEntry.fileMetadata,
      actorType: 'admin',
      actorName: 'Sebastián Reinoso (Admin)',
      auditNote: adminAuditNote.trim() || 'Respuesta editada por el Administrador desde el Panel de Respuestas'
    });
    refresh();
    showToast?.('🛡️ Respuesta actualizada y registrada en el historial de auditoría como Administrador');
  };

  const handleReopenSession = (session) => {
    reopenSurveySession(session.id, 'Encuesta reabierta desde el Panel de Administración');
    refresh();
    showToast?.(`🔓 Encuesta de ${session.respondentName || 'Participante'} reabierta para edición`);
  };

  const handleDeleteSessionConfirmed = () => {
    if (!confirmDeleteSession) return;
    deleteSurveySession(confirmDeleteSession.id);
    if (selectedSessionId === confirmDeleteSession.id) {
      setSelectedSessionId(null);
    }
    setConfirmDeleteSession(null);
    refresh();
    showToast?.('🗑️ Respuesta eliminada');
  };

  const handleImportJsonFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const imported = importSurveySessionPayload(parsed);
        setSelectedSessionId(imported.id);
        refresh();
        showToast?.(`✅ Respuestas de "${imported.respondentName}" importadas correctamente.`);
      } catch (err) {
        showToast?.(`⚠️ Error al importar: ${err.message || 'Archivo JSON inválido'}`);
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const getSectionTitle = (secId) => {
    if (!survey.sections || survey.sections.length <= 1) return '';
    return survey.sections.find((s) => s.id === secId)?.title || '';
  };

  return (
    <section className="srv-responses-shell container">
      {/* Barra Superior */}
      <header className="srv-editor-topbar card">
        <div className="srv-editor-topbar-left">
          <button type="button" className="btn btn-ghost btn-sm" onClick={onBack}>
            <ArrowLeft /> Volver
          </button>
          <div>
            <div className="srv-editor-title-row">
              <strong>Respuestas y Analítica: {survey.title}</strong>
              <span className="tag">v{survey.currentVersion || 1}</span>
            </div>
            <div className="srv-muted" style={{ fontSize: '0.8rem' }}>
              {sessions.length} sesiones registradas · {completedCount} completadas · {inProgressCount} en proceso ·{' '}
              {pendingPersonalizedLinks.length} enlaces pendientes
            </div>
          </div>
        </div>

        {/* Botones de Exportación e Importación: JSON, Excel, CSV y PDF */}
        <div className="srv-editor-topbar-right">
          <input
            ref={importInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonFile}
            hidden
          />
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => importInputRef.current?.click()}
            title="Importar archivo de respuestas (.json) enviado por un participante"
          >
            📤 Importar (.json)
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => {
              exportResponsesToExcel(survey, sessions, auditLogs);
              showToast?.('📥 Libro Excel (.xls) con Respuestas y Auditoría descargado');
            }}
          >
            📥 Excel (.xls)
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => {
              exportResponsesToCSV(survey, sessions);
              showToast?.('📄 Archivo CSV descargado');
            }}
          >
            📄 CSV
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() =>
              exportResponsesToPDF(survey, sessions, {
                completedCount,
                inProgressCount,
                avgProgress
              })
            }
          >
            🖨️ PDF
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => onEditSurvey?.(survey.id)}
          >
            ✏️ Editor
          </button>
          <button
            type="button"
            className="srv-btn srv-btn-primary srv-btn-sm"
            onClick={() => onOpenLinksModal(survey.id)}
          >
            🔗 Compartir / QR
          </button>
        </div>
      </header>

      {/* KPIs de la Encuesta */}
      <div className="srv-kpi-grid">
        <div className="srv-kpi-card card">
          <div className="srv-kpi-label">Total Participantes</div>
          <div className="srv-kpi-value">{sessions.length}</div>
          <div className="srv-kpi-meta">Sesiones únicas sin duplicados</div>
        </div>
        <div className="srv-kpi-card card">
          <div className="srv-kpi-label">Encuestas Completadas</div>
          <div className="srv-kpi-value srv-text-success">{completedCount}</div>
          <div className="srv-kpi-meta">
            Tasa: {sessions.length ? Math.round((completedCount / sessions.length) * 100) : 0}%
          </div>
        </div>
        <div className="srv-kpi-card card">
          <div className="srv-kpi-label">En Proceso / Incompletas</div>
          <div className="srv-kpi-value srv-text-warning">{inProgressCount}</div>
          <div className="srv-kpi-meta">Autoguardadas en tiempo real</div>
        </div>
        <div className="srv-kpi-card card">
          <div className="srv-kpi-label">Progreso Promedio</div>
          <div className="srv-kpi-value">{avgProgress}%</div>
          <div className="srv-kpi-meta">{auditLogs.length} eventos en auditoría</div>
        </div>
      </div>

      {/* Pestañas de Navegación del Panel de Respuestas */}
      <div className="srv-toolbar card">
        <div className="srv-filter-tabs" role="tablist">
          <button
            type="button"
            className={`srv-filter-tab ${activeTab === 'participants' ? 'active' : ''}`}
            onClick={() => setActiveTab('participants')}
          >
            👥 Participantes Individuales ({sessions.length})
          </button>
          <button
            type="button"
            className={`srv-filter-tab ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            📊 Estadísticas y Gráficos ({inputQuestions.length})
          </button>
          <button
            type="button"
            className={`srv-filter-tab ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            📜 Historial de Modificaciones ({auditLogs.length})
          </button>
        </div>

        {activeTab === 'participants' && (
          <div className="srv-participants-filters">
            <input
              type="search"
              className="srv-input srv-input-sm"
              placeholder="🔍 Buscar participante, correo o token..."
              value={searchParticipant}
              onChange={(e) => setSearchParticipant(e.target.value)}
            />
            <select
              className="srv-select srv-input-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Todos los estados ({sessions.length})</option>
              <option value="completed">● Completadas ({completedCount})</option>
              <option value="in_progress">⏳ En proceso / Incompletas ({inProgressCount})</option>
            </select>
          </div>
        )}
      </div>

      {/* =====================================================================
          PESTAÑA 1: TABLA Y VISOR/EDITOR INDIVIDUAL DE PARTICIPANTES
         ===================================================================== */}
      {activeTab === 'participants' && (
        <div className="srv-participants-layout">
          <div className="srv-participants-table-wrap card">
            <div className="srv-table-responsive">
              <table className="srv-admin-table">
                <thead>
                  <tr>
                    <th>Participante</th>
                    <th>Modalidad / Token</th>
                    <th>Estado &amp; Progreso</th>
                    <th>Creación / Últ. Modificación</th>
                    <th>Último Editor</th>
                    <th style={{ textAlign: 'right' }}>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSessions.map((ses) => {
                    const isSelected = selectedSessionId === ses.id;
                    return (
                      <tr
                        key={ses.id}
                        className={isSelected ? 'selected-row' : ''}
                        onClick={() => setSelectedSessionId(ses.id)}
                      >
                        <td>
                          <div className="srv-cell-primary">
                            {ses.respondentName || 'Participante Anónimo'}
                          </div>
                          <div className="srv-cell-sub">
                            {ses.respondentEmail || 'Sin correo'}
                            {ses.respondentPhone ? ` · ${ses.respondentPhone}` : ''}
                          </div>
                        </td>
                        <td>
                          <span className="tag">
                            {ses.linkType === 'personalized' ? '👤 Personalizado' : '🌐 General'}
                          </span>
                          <div className="srv-cell-sub font-mono">{ses.recoveryToken}</div>
                        </td>
                        <td>
                          <div className="srv-status-progress-cell">
                            <span
                              className={`badge ${
                                ses.status === 'completed' ? 'badge-success' : 'badge-warning'
                              }`}
                            >
                              {translateSessionStatus(ses.status)} · {ses.progressPercent || 0}%
                            </span>
                            <div className="srv-mini-progress-track">
                              <div
                                className="srv-mini-progress-fill"
                                style={{ width: `${ses.progressPercent || 0}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="srv-cell-sub">Creado: {formatDateTime(ses.startedAt)}</div>
                          <div className="srv-cell-primary" style={{ fontSize: '0.8rem' }}>
                            Modif: {formatDateTime(ses.lastSavedAt)}
                          </div>
                        </td>
                        <td>
                          {ses.lastModifiedBy === 'admin' ? (
                            <span className="badge" style={{ borderColor: '#7c6cff', color: '#c9c2ff' }}>
                              🛡️ Administrador
                            </span>
                          ) : (
                            <span className="badge">👤 Participante</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <div className="srv-table-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => {
                                setSelectedSessionId(ses.id);
                                setAdminEditMode(false);
                              }}
                            >
                              👁️ Ver / Editar
                            </button>
                            {ses.status === 'completed' && (
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleReopenSession(ses)}
                                title="Reabrir encuesta para permitir nuevas modificaciones"
                              >
                                🔓 Reabrir
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm srv-text-danger"
                              onClick={() => setConfirmDeleteSession(ses)}
                              title="Eliminar respuesta"
                            >
                              🗑️
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Lista de enlaces personalizados pendientes (aún sin iniciar) */}
            {pendingPersonalizedLinks.length > 0 && (
              <div className="srv-pending-invites-box">
                <h4>✉️ Enlaces Personalizados Pendientes de Ingreso ({pendingPersonalizedLinks.length})</h4>
                <div className="srv-pending-invites-list">
                  {pendingPersonalizedLinks.map((pLink) => (
                    <div key={pLink.id} className="srv-pending-invite-chip">
                      <span>
                        <strong>{pLink.recipientName}</strong> ({pLink.recipientEmail || pLink.token})
                      </span>
                      <button
                        type="button"
                        className="srv-link-btn"
                        onClick={async () => {
                          await navigator.clipboard.writeText(buildShareableSurveyUrl(pLink.token));
                          showToast?.(`📋 Enlace de ${pLink.recipientName} copiado`);
                        }}
                      >
                        📋 Copiar enlace
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Cajón / Panel Derecho: Detalle Individual del Participante + Edición Admin + Historial */}
          {selectedSession && (
            <aside className="srv-participant-drawer card">
              <div className="srv-drawer-header">
                <div>
                  <span className="eyebrow">EXPEDIENTE INDIVIDUAL · v{selectedSession.surveyVersion || 1}</span>
                  <h3>{selectedSession.respondentName || 'Participante Anónimo'}</h3>
                  <div className="srv-cell-sub">
                    {selectedSession.respondentEmail || 'Sin correo'} · {selectedSession.deviceInfo}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setSelectedSessionId(null)}
                >
                  ✕
                </button>
              </div>

              <div className="srv-drawer-toolbar">
                <label className="srv-toggle-chip">
                  <input
                    type="checkbox"
                    checked={adminEditMode}
                    onChange={(e) => setAdminEditMode(e.target.checked)}
                  />
                  <span>🛡️ Habilitar Edición como Administrador</span>
                </label>

                {selectedSession.status === 'completed' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleReopenSession(selectedSession)}
                  >
                    🔓 Reabrir Encuesta
                  </button>
                )}
              </div>

              {adminEditMode && (
                <div className="srv-admin-audit-note-box">
                  <label>Nota de auditoría del Administrador (se guardará en el historial):</label>
                  <input
                    type="text"
                    className="srv-input srv-input-sm"
                    placeholder="Ej: Corrección solicitada por el participante vía telefónica..."
                    value={adminAuditNote}
                    onChange={(e) => setAdminAuditNote(e.target.value)}
                  />
                </div>
              )}

              <div className="srv-drawer-answers-list">
                {inputQuestions.map((q, idx) => {
                  const ans = (selectedSession.answers || {})[q.id];
                  return (
                    <div key={q.id} className="srv-drawer-answer-item">
                      {adminEditMode ? (
                        <QuestionInputRenderer
                          question={q}
                          questionNumber={idx + 1}
                          answerEntry={ans}
                          onChange={(newEntry) => handleAdminAnswerUpdate(q.id, newEntry)}
                        />
                      ) : (
                        <div className="srv-readonly-answer">
                          {getSectionTitle(q.sectionId) && (
                            <div className="srv-readonly-sec-badge">{getSectionTitle(q.sectionId)}</div>
                          )}
                          <div className="srv-readonly-q">
                            <span className="font-mono">P{idx + 1}.</span> {q.title}
                          </div>
                          <div className="srv-readonly-val">{formatAnswerForDisplay(q, ans)}</div>
                          {ans?.updatedAt && (
                            <div className="srv-readonly-meta">
                              Modificado: {formatDateTime(ans.updatedAt)} por{' '}
                              <strong>
                                {ans.modifiedBy === 'admin' ? '🛡️ Administrador' : '👤 Participante'}
                              </strong>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mini Historial de Auditoría del Participante */}
              <div className="srv-drawer-audit">
                <h4>📜 Historial de Modificaciones de este Participante ({selectedSessionLogs.length})</h4>
                {selectedSessionLogs.map((log) => (
                  <div key={log.id} className="srv-audit-mini-row">
                    <div className="srv-audit-mini-top">
                      <span
                        className={`badge ${
                          log.actorType === 'admin' ? 'badge-warning' : 'badge-success'
                        }`}
                      >
                        {log.actorType === 'admin' ? '🛡️ Admin' : '👤 Participante'}: {log.actorName}
                      </span>
                      <span className="srv-muted">{formatDateTime(log.createdAt)}</span>
                    </div>
                    <div className="srv-audit-mini-question">{log.questionTitle}</div>
                    <div className="srv-audit-diff">
                      <span className="old">
                        Antes: {typeof log.previousValue === 'object' ? JSON.stringify(log.previousValue) : String(log.previousValue ?? '—')}
                      </span>
                      <span>→</span>
                      <span className="new">
                        Ahora: {typeof log.newValue === 'object' ? JSON.stringify(log.newValue) : String(log.newValue ?? '—')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </aside>
          )}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 2: ESTADÍSTICAS, PORCENTAJES Y GRÁFICOS VISUALES
         ===================================================================== */}
      {activeTab === 'analytics' && (
        <div className="srv-analytics-grid">
          {inputQuestions.map((q, idx) => {
            const qType = getQuestionTypeById(q.questionType);
            const answeredSessions = sessions.filter((s) => (s.answers || {})[q.id]?.value !== undefined);

            // Cálculo para preguntas de opciones
            const isChoiceType = [
              'single_choice',
              'multiple_choice',
              'checkboxes',
              'dropdown',
              'yes_no'
            ].includes(q.questionType);

            const isNumericRating = ['star_rating', 'linear_scale', 'number'].includes(q.questionType);

            let optionCounts = [];
            if (isChoiceType) {
              const baseOpts =
                q.questionType === 'yes_no'
                  ? [q.optionsConfig?.yesLabel || 'Sí', q.optionsConfig?.noLabel || 'No']
                  : q.optionsConfig?.options || [];
              const countsMap = new Map();
              baseOpts.forEach((o) => countsMap.set(o, 0));
              if (q.allowOther) countsMap.set('__OTHER__', 0);

              answeredSessions.forEach((s) => {
                const v = s.answers[q.id]?.value;
                if (Array.isArray(v)) {
                  v.forEach((item) => countsMap.set(item, (countsMap.get(item) || 0) + 1));
                } else if (v !== undefined && v !== '') {
                  countsMap.set(v, (countsMap.get(v) || 0) + 1);
                }
              });

              optionCounts = Array.from(countsMap.entries()).map(([label, count]) => ({
                label: label === '__OTHER__' ? 'Opción «Otro» (personalizada)' : label,
                count,
                percent: answeredSessions.length
                  ? Math.round((count / answeredSessions.length) * 100)
                  : 0
              }));
            }

            let numericAvg = null;
            if (isNumericRating) {
              const nums = answeredSessions
                .map((s) => Number(s.answers[q.id]?.value))
                .filter((n) => !Number.isNaN(n));
              numericAvg = nums.length
                ? (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1)
                : '0.0';
            }

            return (
              <div key={q.id} className="srv-chart-card card">
                <div className="srv-chart-head">
                  <div>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.25rem' }}>
                      <span className="tag">
                        P{idx + 1} · {qType.label}
                      </span>
                      {getSectionTitle(q.sectionId) && (
                        <span className="tag">{getSectionTitle(q.sectionId)}</span>
                      )}
                    </div>
                    <h3 className="srv-chart-title">{q.title}</h3>
                  </div>
                  <span className="srv-muted">{answeredSessions.length} respuestas</span>
                </div>

                {isChoiceType && (
                  <div className="srv-bars-list">
                    {optionCounts.map((item) => (
                      <div key={item.label} className="srv-bar-row">
                        <div className="srv-bar-labels">
                          <span>{item.label}</span>
                          <span className="font-mono">
                            {item.count} ({item.percent}%)
                          </span>
                        </div>
                        <div className="srv-bar-track">
                          <div
                            className="srv-bar-fill"
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {isNumericRating && (
                  <div className="srv-rating-summary">
                    <div className="srv-rating-big">
                      {numericAvg}
                      {q.questionType === 'star_rating' && <span className="srv-star-gold"> ★</span>}
                    </div>
                    <div className="srv-muted">
                      Promedio calculado sobre {answeredSessions.length} respuestas válidas
                    </div>
                  </div>
                )}

                {!isChoiceType && !isNumericRating && (
                  <div className="srv-text-responses-list">
                    {answeredSessions.length === 0 ? (
                      <div className="srv-muted">Sin respuestas registradas todavía.</div>
                    ) : (
                      answeredSessions.map((s) => (
                        <div key={s.id} className="srv-text-response-item">
                          <strong>{s.respondentName || 'Anónimo'}:</strong>{' '}
                          <span>{formatAnswerForDisplay(q, s.answers[q.id])}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* =====================================================================
          PESTAÑA 3: HISTORIAL DE MODIFICACIONES (AUDITORÍA DIFERENCIADA)
         ===================================================================== */}
      {activeTab === 'audit' && (
        <div className="srv-audit-card card">
          <div className="srv-panel-box-head">
            <div>
              <h3 className="srv-box-title">📜 Registro Maestro de Auditoría y Trazabilidad</h3>
              <p className="srv-box-desc">
                Todas las modificaciones realizadas por el <strong>Administrador</strong> quedan diferenciadas de
                aquellas efectuadas por el <strong>Participante</strong>.
              </p>
            </div>
          </div>

          <div className="srv-table-responsive">
            <table className="srv-admin-table">
              <thead>
                <tr>
                  <th>Fecha y Hora</th>
                  <th>Rol / Autor</th>
                  <th>Acción</th>
                  <th>Pregunta / Elemento</th>
                  <th>Valor Anterior</th>
                  <th>Valor Nuevo</th>
                  <th>Detalle / Dispositivo</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td>
                      {log.actorType === 'admin' ? (
                        <span className="badge badge-warning">🛡️ ADMIN · {log.actorName}</span>
                      ) : (
                        <span className="badge badge-success">👤 PARTICIPANTE · {log.actorName}</span>
                      )}
                    </td>
                    <td>
                      <span className="tag">{log.action}</span>
                    </td>
                    <td>{log.questionTitle || 'Sesión general'}</td>
                    <td className="srv-cell-sub">
                      {typeof log.previousValue === 'object'
                        ? JSON.stringify(log.previousValue)
                        : String(log.previousValue ?? '—')}
                    </td>
                    <td className="srv-cell-primary">
                      {typeof log.newValue === 'object'
                        ? JSON.stringify(log.newValue)
                        : String(log.newValue ?? '—')}
                    </td>
                    <td className="srv-cell-sub">{log.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Confirmación Eliminar Respuesta */}
      {confirmDeleteSession && (
        <div
          className="srv-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setConfirmDeleteSession(null)}
        >
          <div className="srv-modal card">
            <h2 className="srv-modal-title">¿Eliminar respuesta de {confirmDeleteSession.respondentName || 'Participante'}?</h2>
            <p className="srv-modal-sub" style={{ margin: '0.85rem 0 1.25rem' }}>
              Esta acción eliminará el registro de respuestas y su historial asociado.
            </p>
            <div className="srv-modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmDeleteSession(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ backgroundColor: '#ef4444' }}
                onClick={handleDeleteSessionConfirmed}
              >
                🗑️ Confirmar Eliminación
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
