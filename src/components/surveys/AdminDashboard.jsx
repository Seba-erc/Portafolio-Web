import React, { useState } from 'react';
import {
  createSurvey,
  deleteSurvey,
  duplicateSurvey,
  getGlobalKpis,
  getPendingSyncCount,
  listSurveys,
  setSurveyStatus,
  syncAllToSupabaseCloud
} from '../../services/surveyRepository';
import {
  getSupabaseConfig,
  isSupabaseConfigured,
  saveSupabaseConfig,
  testSupabaseConnection
} from '../../services/supabaseClient';
import { formatDateTime } from '../../services/exportService';

export default function AdminDashboard({
  onEditSurvey,
  onOpenResponses,
  onOpenLinksModal,
  onOpenRespondentToken,
  showToast
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [, setRefreshTick] = useState(0);
  const [quickCode, setQuickCode] = useState('');

  // Modal Crear Nueva Encuesta
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Producto & UX');
  const [newTemplate, setNewTemplate] = useState('satisfaction');

  // Modal Confirmación Eliminar
  const [confirmDeleteSurvey, setConfirmDeleteSurvey] = useState(null);

  // Modal Configuración de Base de Datos PostgreSQL (Supabase)
  const [showDbModal, setShowDbModal] = useState(false);
  const currentSbConfig = getSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(currentSbConfig.url);
  const [sbKey, setSbKey] = useState(currentSbConfig.anonKey);
  const [dbTestStatus, setDbTestStatus] = useState(null);
  const [testingDb, setTestingDb] = useState(false);

  const surveys = listSurveys({ search, status: statusFilter });
  const kpis = getGlobalKpis();
  const cloudActive = isSupabaseConfigured();
  const pendingSync = getPendingSyncCount();

  const refresh = () => setRefreshTick((t) => t + 1);

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    const title = newTitle.trim() || 'Nueva Encuesta Personalizada';
    const created = createSurvey({ title, category: newCategory, template: newTemplate });
    setShowCreateModal(false);
    setNewTitle('');
    showToast?.(`✨ Encuesta "${created.title}" creada. ¡Lista para editar!`);
    onEditSurvey(created.id);
  };

  const handleDuplicate = (survey) => {
    const copy = duplicateSurvey(survey.id);
    refresh();
    showToast?.(`📋 Encuesta duplicada: "${copy.title}"`);
  };

  const handleTogglePublish = (survey) => {
    const nextStatus = survey.status === 'published' ? 'draft' : 'published';
    setSurveyStatus(survey.id, nextStatus);
    refresh();
    showToast?.(
      nextStatus === 'published'
        ? `🚀 Encuesta "${survey.title}" publicada y disponible`
        : `📝 Encuesta guardada como Borrador`
    );
  };

  const handleToggleArchive = (survey) => {
    const nextStatus = survey.status === 'archived' ? 'draft' : 'archived';
    setSurveyStatus(survey.id, nextStatus);
    refresh();
    showToast?.(nextStatus === 'archived' ? '🗄️ Encuesta archivada' : '♻️ Encuesta restaurada');
  };

  const handleConfirmDelete = () => {
    if (!confirmDeleteSurvey) return;
    deleteSurvey(confirmDeleteSurvey.id);
    setConfirmDeleteSurvey(null);
    refresh();
    showToast?.('🗑️ Encuesta eliminada permanentemente');
  };

  const handleQuickCodeOpen = (e) => {
    e.preventDefault();
    const clean = quickCode.trim();
    if (!clean) return;
    const token = clean.includes('/r/') ? clean.split('/r/').pop().split(/[?#]/)[0] : clean;
    onOpenRespondentToken(token);
  };

  const handleTestAndSaveSupabase = async (e) => {
    e.preventDefault();
    setTestingDb(true);
    setDbTestStatus(null);
    const result = await testSupabaseConnection(sbUrl, sbKey);
    saveSupabaseConfig(sbUrl, sbKey);
    if (result.ok) {
      await syncAllToSupabaseCloud();
    }
    setTestingDb(false);
    setDbTestStatus(result);
    refresh();
    showToast?.(result.ok ? '☁️ Conectado y sincronizado con Supabase PostgreSQL' : '⚙️ Configuración guardada');
  };

  return (
    <section className="srv-dashboard container">
      {/* Barra de estado rápida */}
      <div className="srv-admin-topbar">
        <div className="srv-admin-topbar-left">
          <span className="srv-pill-open">✨ Editor Abierto · Crea y comparte encuestas sin registro</span>
          <button
            type="button"
            className="srv-db-pill"
            onClick={() => setShowDbModal(true)}
            title="Configurar conexión a Supabase PostgreSQL"
          >
            {cloudActive ? '☁️ PostgreSQL Cloud Conectado' : '💾 Autoguardado Persistente Activo'}
            {pendingSync > 0 && ` · ${pendingSync} pendientes`}
          </button>
        </div>

        <div className="srv-admin-topbar-right">
          <button
            type="button"
            className="srv-btn srv-btn-secondary srv-btn-sm"
            onClick={() => setShowDbModal(true)}
          >
            🗄️ Conectar Base de Datos
          </button>
        </div>
      </div>

      {/* Hero Banner Atractivo */}
      <div className="srv-hero-banner">
        <div className="srv-hero-banner-content">
          <span className="srv-hero-chip">PLATAFORMA INTERACTIVA DE ENCUESTAS</span>
          <h1 className="srv-main-title">Crea, Comparte y Analiza Encuestas en Tiempo Real</h1>
          <p className="srv-main-sub">
            Diseña formularios profesionales con 16 tipos de preguntas, lógica condicional, enlaces personalizados,
            códigos QR y guardado automático multi-dispositivo.
          </p>
        </div>

        <div className="srv-hero-banner-actions">
          <button
            type="button"
            className="srv-btn srv-btn-primary srv-btn-lg"
            onClick={() => setShowCreateModal(true)}
          >
            ✨ + Crear Nueva Encuesta
          </button>

          <form onSubmit={handleQuickCodeOpen} className="srv-quick-code-bar">
            <input
              type="text"
              className="srv-input srv-input-sm"
              placeholder="¿Tienes un código de encuesta? Pégalo aquí..."
              value={quickCode}
              onChange={(e) => setQuickCode(e.target.value)}
            />
            <button type="submit" className="srv-btn srv-btn-secondary srv-btn-sm">
              Responder →
            </button>
          </form>
        </div>
      </div>

      {/* Tarjetas de Estadísticas Globales (KPIs) */}
      <div className="srv-kpi-grid">
        <div className="srv-kpi-card">
          <div className="srv-kpi-icon-wrap purple">📋</div>
          <div>
            <div className="srv-kpi-label">Encuestas Publicadas</div>
            <div className="srv-kpi-value">{kpis.activeSurveys}</div>
            <div className="srv-kpi-meta">{kpis.draftSurveys} en borrador</div>
          </div>
        </div>
        <div className="srv-kpi-card">
          <div className="srv-kpi-icon-wrap green">✅</div>
          <div>
            <div className="srv-kpi-label">Respuestas Completadas</div>
            <div className="srv-kpi-value srv-text-success">{kpis.completedSessions}</div>
            <div className="srv-kpi-meta">Guardadas con nombre</div>
          </div>
        </div>
        <div className="srv-kpi-card">
          <div className="srv-kpi-icon-wrap amber">⏳</div>
          <div>
            <div className="srv-kpi-label">En Proceso (Autoguardadas)</div>
            <div className="srv-kpi-value srv-text-warning">{kpis.inProgressSessions}</div>
            <div className="srv-kpi-meta">Listas para continuar</div>
          </div>
        </div>
        <div className="srv-kpi-card">
          <div className="srv-kpi-icon-wrap blue">🔗</div>
          <div>
            <div className="srv-kpi-label">Enlaces Personalizados</div>
            <div className="srv-kpi-value">{kpis.pendingInvites}</div>
            <div className="srv-kpi-meta">Pendientes de responder</div>
          </div>
        </div>
      </div>

      {/* Barra de Búsqueda y Filtros */}
      <div className="srv-toolbar">
        <div className="srv-search-box">
          <span className="srv-search-icon">🔍</span>
          <input
            type="search"
            className="srv-input"
            placeholder="Buscar encuesta por título, categoría o descripción..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="srv-filter-tabs" role="tablist">
          {[
            { id: 'all', label: 'Todas' },
            { id: 'published', label: '● Publicadas' },
            { id: 'draft', label: '📝 Borradores' },
            { id: 'closed', label: '🔒 Cerradas' },
            { id: 'archived', label: '🗄️ Archivadas' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`srv-filter-tab ${statusFilter === tab.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de Encuestas */}
      <div className="srv-surveys-grid">
        {surveys.length === 0 ? (
          <div className="srv-empty-state">
            <div style={{ fontSize: '2.4rem', marginBottom: '0.5rem' }}>📝</div>
            <h3>No hay encuestas en esta categoría</h3>
            <p className="srv-muted" style={{ marginBottom: '1.2rem' }}>
              Crea una encuesta nueva en segundos o cambia el filtro seleccionado.
            </p>
            <button
              type="button"
              className="srv-btn srv-btn-primary"
              onClick={() => setShowCreateModal(true)}
            >
              + Crear Nueva Encuesta
            </button>
          </div>
        ) : (
          surveys.map((survey) => {
            const st = survey.stats || {};
            const totalExpected =
              (st.completedCount || 0) + (st.inProgressCount || 0) + (st.pendingPersonalizedCount || 0);
            const completionRatio =
              totalExpected > 0 ? Math.round(((st.completedCount || 0) / totalExpected) * 100) : 0;
            const defaultToken = survey.links?.[0]?.token || survey.slug;

            return (
              <article key={survey.id} className="srv-survey-item">
                <div className="srv-survey-item-main">
                  <div className="srv-survey-badges">
                    <span
                      className={`srv-badge ${
                        survey.status === 'published'
                          ? 'success'
                          : survey.status === 'draft'
                          ? 'warning'
                          : 'neutral'
                      }`}
                    >
                      ●{' '}
                      {survey.status === 'published'
                        ? 'Publicada'
                        : survey.status === 'draft'
                        ? 'Borrador'
                        : survey.status === 'closed'
                        ? 'Cerrada'
                        : 'Archivada'}
                    </span>
                    <span className="srv-tag">{survey.category || 'General'}</span>
                    <span className="srv-tag">v{survey.currentVersion || 1}</span>
                    <span className="srv-meta-text">
                      {(survey.questions || []).filter((q) => q.questionType !== 'info_block').length} preguntas ·{' '}
                      {(survey.sections || []).length} secciones
                    </span>
                  </div>

                  <h2 className="srv-survey-title">{survey.title}</h2>
                  <p className="srv-survey-desc">{survey.description}</p>

                  <div className="srv-survey-progress-box">
                    <div className="srv-survey-counts">
                      <span className="srv-count-pill completed">
                        ✓ {st.completedCount || 0} completadas
                      </span>
                      <span className="srv-count-pill in-progress">
                        ⏳ {st.inProgressCount || 0} en proceso
                      </span>
                      <span className="srv-count-pill pending">
                        ✉️ {st.pendingPersonalizedCount || 0} pendientes
                      </span>
                    </div>
                    <div className="srv-mini-progress-track" title={`Tasa de avance: ${completionRatio}%`}>
                      <div className="srv-mini-progress-fill" style={{ width: `${completionRatio}%` }} />
                    </div>
                  </div>

                  <div className="srv-survey-timestamps">
                    <span>Última edición: {formatDateTime(survey.updatedAt)}</span>
                    <span> · 👤 Nombre obligatorio al responder</span>
                  </div>
                </div>

                <div className="srv-survey-item-actions">
                  <button
                    type="button"
                    className="srv-btn srv-btn-primary srv-btn-sm"
                    onClick={() => onOpenRespondentToken(defaultToken)}
                  >
                    ✍️ Responder Encuesta
                  </button>
                  <button
                    type="button"
                    className="srv-btn srv-btn-secondary srv-btn-sm"
                    onClick={() => onEditSurvey(survey.id)}
                  >
                    🛠️ Editar Preguntas
                  </button>
                  <button
                    type="button"
                    className="srv-btn srv-btn-secondary srv-btn-sm"
                    onClick={() => onOpenLinksModal(survey.id)}
                  >
                    🔗 Compartir / QR ({st.totalLinks || 1})
                  </button>
                  <button
                    type="button"
                    className="srv-btn srv-btn-secondary srv-btn-sm"
                    onClick={() => onOpenResponses(survey.id)}
                  >
                    📊 Ver Respuestas ({st.totalSessions || 0})
                  </button>

                  <div className="srv-secondary-actions-row">
                    <button
                      type="button"
                      className="srv-btn srv-btn-ghost srv-btn-sm"
                      onClick={() => handleTogglePublish(survey)}
                    >
                      {survey.status === 'published' ? '⏸️ Borrador' : '🚀 Publicar'}
                    </button>
                    <button
                      type="button"
                      className="srv-btn srv-btn-ghost srv-btn-sm"
                      onClick={() => handleDuplicate(survey)}
                    >
                      📋 Duplicar
                    </button>
                    <button
                      type="button"
                      className="srv-btn srv-btn-ghost srv-btn-sm"
                      onClick={() => handleToggleArchive(survey)}
                    >
                      {survey.status === 'archived' ? '♻️ Restaurar' : '🗄️ Archivar'}
                    </button>
                    <button
                      type="button"
                      className="srv-btn srv-btn-ghost srv-btn-sm srv-text-danger"
                      onClick={() => setConfirmDeleteSurvey(survey)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Modal: Crear Nueva Encuesta */}
      {showCreateModal && (
        <div className="srv-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowCreateModal(false)}>
          <div className="srv-modal">
            <div className="srv-modal-header">
              <div>
                <span className="srv-hero-chip">NUEVO FORMULARIO</span>
                <h2 className="srv-modal-title">Crear Nueva Encuesta</h2>
              </div>
              <button
                type="button"
                className="srv-btn srv-btn-ghost srv-btn-sm"
                onClick={() => setShowCreateModal(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="srv-auth-form">
              <div className="srv-field">
                <label>Título de la Encuesta *</label>
                <input
                  type="text"
                  className="srv-input"
                  placeholder="Ej: Encuesta de Satisfacción Clientes 2026"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <div className="srv-field">
                <label>Categoría / Tema</label>
                <input
                  type="text"
                  className="srv-input"
                  placeholder="Ej: Clientes, Educación, Eventos, Equipo..."
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
              </div>

              <div className="srv-field">
                <label>Punto de Partida</label>
                <select
                  className="srv-select"
                  value={newTemplate}
                  onChange={(e) => setNewTemplate(e.target.value)}
                >
                  <option value="satisfaction">⭐ Plantilla de Satisfacción (Estrellas + Opciones + Comentario)</option>
                  <option value="blank">📄 En blanco (Empezar desde cero)</option>
                </select>
              </div>

              <div className="srv-modal-footer">
                <button
                  type="button"
                  className="srv-btn srv-btn-ghost"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancelar
                </button>
                <button type="submit" className="srv-btn srv-btn-primary">
                  Crear y Abrir Editor →
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirmación de Eliminación */}
      {confirmDeleteSurvey && (
        <div
          className="srv-modal-backdrop"
          onClick={(e) => e.target === e.currentTarget && setConfirmDeleteSurvey(null)}
        >
          <div className="srv-modal">
            <div className="srv-modal-header">
              <h2 className="srv-modal-title">¿Eliminar esta encuesta?</h2>
            </div>
            <p className="srv-modal-sub" style={{ marginBottom: '1.25rem' }}>
              Se eliminará <strong>"{confirmDeleteSurvey.title}"</strong> y sus respuestas registradas. Si prefieres
              conservar los datos ocultándola de la lista principal, usa la opción <strong>Archivar</strong>.
            </p>
            <div className="srv-modal-footer">
              <button
                type="button"
                className="srv-btn srv-btn-secondary"
                onClick={() => setConfirmDeleteSurvey(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="srv-btn srv-btn-danger"
                onClick={handleConfirmDelete}
              >
                🗑️ Eliminar definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Conexión Base de Datos PostgreSQL (Supabase) */}
      {showDbModal && (
        <div className="srv-modal-backdrop" onClick={(e) => e.target === e.currentTarget && setShowDbModal(false)}>
          <div className="srv-modal">
            <div className="srv-modal-header">
              <div>
                <span className="srv-hero-chip">PERSISTENCIA EN LA NUBE</span>
                <h2 className="srv-modal-title">Conexión a Supabase PostgreSQL</h2>
              </div>
              <button
                type="button"
                className="srv-btn srv-btn-ghost srv-btn-sm"
                onClick={() => setShowDbModal(false)}
              >
                ✕
              </button>
            </div>

            <p className="srv-modal-sub">
              Tus encuestas y respuestas ya se guardan automáticamente. Para sincronizarlas además con una base de
              datos <strong>PostgreSQL en Supabase</strong>, pega tu URL y Anon Key.
            </p>

            <form onSubmit={handleTestAndSaveSupabase} className="srv-auth-form" style={{ marginTop: '1rem' }}>
              <div className="srv-field">
                <label>Supabase Project URL</label>
                <input
                  type="url"
                  className="srv-input font-mono"
                  placeholder="https://xyzcompany.supabase.co"
                  value={sbUrl}
                  onChange={(e) => setSbUrl(e.target.value)}
                />
              </div>

              <div className="srv-field">
                <label>Supabase Anon Key</label>
                <input
                  type="password"
                  className="srv-input font-mono"
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                />
              </div>

              {dbTestStatus && (
                <div className={`srv-info-block ${dbTestStatus.ok ? 'style-highlight' : 'style-warning'}`}>
                  {dbTestStatus.ok ? '✅ ' : 'ℹ️ '}
                  {dbTestStatus.message}
                </div>
              )}

              <div className="srv-modal-footer">
                <button
                  type="button"
                  className="srv-btn srv-btn-ghost"
                  onClick={() => {
                    saveSupabaseConfig('', '');
                    setSbUrl('');
                    setSbKey('');
                    setDbTestStatus(null);
                    refresh();
                  }}
                >
                  Limpiar
                </button>
                <button type="submit" className="srv-btn srv-btn-primary" disabled={testingDb}>
                  {testingDb ? 'Conectando...' : 'Guardar y Sincronizar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
