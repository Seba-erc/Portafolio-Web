import React, { useState } from 'react';
import {
  buildShareableSurveyUrl,
  createSurveyLink,
  deleteSurveyLink,
  getSurveyById,
  updateSurveyLink
} from '../../services/surveyRepository';
import { formatDateTime, generateQrSvgString, translateSessionStatus } from '../../services/exportService';

export default function LinksAndQrModal({ surveyId, onClose, onOpenRespondentToken, showToast }) {
  const [, setRefreshTick] = useState(0);
  const survey = getSurveyById(surveyId);

  const [newRecipientName, setNewRecipientName] = useState('');
  const [newRecipientEmail, setNewRecipientEmail] = useState('');
  const [newRecipientPhone, setNewRecipientPhone] = useState('');
  const [newExpiresAt, setNewExpiresAt] = useState('');
  const [newAllowEdit, setNewAllowEdit] = useState(true);

  const [activeQrLink, setActiveQrLink] = useState(null);

  if (!survey) return null;

  const links = survey.links || [];
  const sessions = survey.sessions || [];

  const generalLinks = links.filter((l) => l.linkType === 'general');
  const personalizedLinks = links.filter((l) => l.linkType === 'personalized');

  const triggerRefresh = () => setRefreshTick((t) => t + 1);

  const handleCreatePersonalized = (e) => {
    e.preventDefault();
    if (!newRecipientName.trim()) {
      showToast?.('Ingresa el nombre del destinatario para el enlace personalizado.');
      return;
    }
    const created = createSurveyLink(survey.id, {
      linkType: 'personalized',
      recipientName: newRecipientName.trim(),
      recipientEmail: newRecipientEmail.trim(),
      recipientPhone: newRecipientPhone.trim(),
      expiresAt: newExpiresAt || null,
      allowEditAfterSubmit: newAllowEdit,
      isActive: true
    });
    setNewRecipientName('');
    setNewRecipientEmail('');
    setNewRecipientPhone('');
    setNewExpiresAt('');
    triggerRefresh();
    setActiveQrLink(created);
    showToast?.(`🔗 Enlace único creado para ${created.recipientName}`);
  };

  const handleCreateGeneral = () => {
    const created = createSurveyLink(survey.id, {
      linkType: 'general',
      label: `Enlace General #${generalLinks.length + 1}`,
      isActive: true,
      allowEditAfterSubmit: true
    });
    triggerRefresh();
    setActiveQrLink(created);
    showToast?.('🌐 Nuevo enlace general generado.');
  };

  const handleCopyUrl = async (token, label = '') => {
    const url = buildShareableSurveyUrl(token);
    try {
      await navigator.clipboard.writeText(url);
      showToast?.(`📋 Enlace copiado: ${label || url}`);
    } catch {
      prompt('Copia este enlace:', url);
    }
  };

  const handleShareWhatsApp = (link) => {
    const url = buildShareableSurveyUrl(link.token);
    const greeting = link.recipientName ? `Hola ${link.recipientName}, te` : 'Hola, te';
    const text = `${greeting} comparto el enlace de acceso a la encuesta "${survey.title}". Tu progreso se guarda automáticamente y puedes continuar desde cualquier dispositivo:\n\n${url}`;
    const phoneDigits = (link.recipientPhone || '').replace(/\D/g, '');
    const waUrl = phoneDigits
      ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleShareEmail = (link) => {
    const url = buildShareableSurveyUrl(link.token);
    const subject = `Invitación a encuesta: ${survey.title}`;
    const greeting = link.recipientName ? `Estimado/a ${link.recipientName},` : 'Hola,';
    const body = `${greeting}\n\nTe invitamos a responder la encuesta "${survey.title}".\n\nAccede desde tu enlace único (guarda tu progreso automáticamente en tiempo real):\n${url}\n\nSaludos cordiales,\nSebastián Reinoso · sebadev.cl`;
    window.location.href = `mailto:${encodeURIComponent(link.recipientEmail || '')}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;
  };

  const handleToggleActive = (link) => {
    updateSurveyLink(link.id, { isActive: !link.isActive });
    triggerRefresh();
    showToast?.(link.isActive ? '⏸️ Enlace desactivado temporalmente' : '✅ Enlace reactivado');
  };

  const handleToggleEditPermission = (link) => {
    updateSurveyLink(link.id, { allowEditAfterSubmit: !link.allowEditAfterSubmit });
    triggerRefresh();
    showToast?.(
      !link.allowEditAfterSubmit
        ? '🔓 Edición posterior al envío autorizada'
        : '🔒 Edición posterior al envío bloqueada'
    );
  };

  const handleUpdateExpiration = (link, newDate) => {
    updateSurveyLink(link.id, { expiresAt: newDate || null });
    triggerRefresh();
    showToast?.('📅 Fecha de vencimiento actualizada');
  };

  const handleDownloadQrSvg = (link) => {
    const url = buildShareableSurveyUrl(link.token);
    const svg = generateQrSvgString(url, { size: 512 });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `qr-${survey.slug}-${link.token}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const selectedQrTarget = activeQrLink || personalizedLinks[0] || generalLinks[0];
  const selectedQrUrl = selectedQrTarget ? buildShareableSurveyUrl(selectedQrTarget.token) : '';
  const qrSvgMarkup = selectedQrTarget ? generateQrSvgString(selectedQrUrl, { size: 175 }) : '';

  return (
    <div className="srv-modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="srv-modal srv-modal-xl card">
        <div className="srv-modal-header">
          <div>
            <span className="eyebrow">Distribución Segura &amp; Tokens</span>
            <h2 className="srv-modal-title">Enlaces Personalizados, Enlace General y Código QR</h2>
            <p className="srv-modal-sub">
              Encuesta: <strong>{survey.title}</strong> · Estado:{' '}
              <span className={survey.status === 'published' ? 'srv-text-success' : 'srv-text-warning'}>
                {survey.status === 'published' ? '● Publicada' : '● Borrador (Publícala para recibir respuestas)'}
              </span>
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            ✕ Cerrar
          </button>
        </div>

        <div className="srv-links-layout">
          {/* Columna Izquierda: Enlace General + Creación de Enlaces Personalizados */}
          <div className="srv-links-main">
            {/* 1. ENLACE GENERAL */}
            <div className="srv-panel-box">
              <div className="srv-panel-box-head">
                <div>
                  <h3 className="srv-box-title">🌐 Modalidad 1: Enlace General</h3>
                  <p className="srv-box-desc">
                    Comparte el mismo enlace con múltiples personas. Cada participante obtiene sus respuestas
                    separadas y un enlace privado de recuperación multi-dispositivo.
                  </p>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleCreateGeneral}>
                  + Nuevo Enlace General
                </button>
              </div>

              <div className="srv-links-list">
                {generalLinks.map((gLink) => {
                  const gUrl = buildShareableSurveyUrl(gLink.token);
                  const gSessions = sessions.filter((s) => s.linkId === gLink.id);
                  return (
                    <div key={gLink.id} className={`srv-link-card ${!gLink.isActive ? 'inactive' : ''}`}>
                      <div className="srv-link-top">
                        <div>
                          <div className="srv-link-label">
                            {gLink.label || 'Enlace General Público'}
                            <span className={`badge ${gLink.isActive ? 'badge-success' : 'badge-warning'}`}>
                              {gLink.isActive ? 'Activo' : 'Inactivo'}
                            </span>
                          </div>
                          <div className="srv-link-url font-mono">{gUrl}</div>
                        </div>
                        <div className="srv-link-stats">
                          <span>👥 {gSessions.length} respuestas separadas</span>
                          <span>👁️ {gLink.accessCount || 0} visitas</span>
                        </div>
                      </div>

                      <div className="srv-link-controls">
                        <div className="srv-link-toggles">
                          <label className="srv-toggle-chip">
                            <input
                              type="checkbox"
                              checked={gLink.isActive}
                              onChange={() => handleToggleActive(gLink)}
                            />
                            <span>Enlace Activo</span>
                          </label>
                          <label className="srv-toggle-chip">
                            <input
                              type="checkbox"
                              checked={gLink.allowEditAfterSubmit}
                              onChange={() => handleToggleEditPermission(gLink)}
                            />
                            <span>Permitir edición post-envío</span>
                          </label>
                          <div className="srv-inline-date">
                            <span>Vence:</span>
                            <input
                              type="datetime-local"
                              className="srv-input srv-input-xs"
                              value={(gLink.expiresAt || '').slice(0, 16)}
                              onChange={(e) => handleUpdateExpiration(gLink, e.target.value)}
                            />
                          </div>
                        </div>

                        <div className="srv-link-actions">
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleCopyUrl(gLink.token, gLink.label)}
                          >
                            📋 Copiar
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleShareWhatsApp(gLink)}
                          >
                            💬 WhatsApp
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleShareEmail(gLink)}
                          >
                            ✉️ Correo
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setActiveQrLink(gLink)}
                          >
                            📱 QR
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => onOpenRespondentToken(gLink.token)}
                          >
                            🚀 Abrir
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. ENLACES PERSONALIZADOS */}
            <div className="srv-panel-box">
              <div className="srv-panel-box-head">
                <div>
                  <h3 className="srv-box-title">👤 Modalidad 2: Enlaces Personalizados (Por Persona)</h3>
                  <p className="srv-box-desc">
                    Genera un enlace único para una persona específica, asociado exclusivamente a su expediente de
                    respuestas para que pueda continuar desde cualquier dispositivo sin duplicados.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreatePersonalized} className="srv-create-link-form">
                <input
                  type="text"
                  className="srv-input"
                  placeholder="Nombre de la persona (Ej: Javiera Morales) *"
                  value={newRecipientName}
                  onChange={(e) => setNewRecipientName(e.target.value)}
                  required
                />
                <input
                  type="email"
                  className="srv-input"
                  placeholder="Correo electrónico (opcional)"
                  value={newRecipientEmail}
                  onChange={(e) => setNewRecipientEmail(e.target.value)}
                />
                <input
                  type="tel"
                  className="srv-input"
                  placeholder="WhatsApp / Teléfono (+56 9...)"
                  value={newRecipientPhone}
                  onChange={(e) => setNewRecipientPhone(e.target.value)}
                />
                <input
                  type="datetime-local"
                  className="srv-input"
                  title="Fecha de vencimiento (opcional)"
                  value={newExpiresAt}
                  onChange={(e) => setNewExpiresAt(e.target.value)}
                />
                <label className="srv-toggle-chip">
                  <input
                    type="checkbox"
                    checked={newAllowEdit}
                    onChange={(e) => setNewAllowEdit(e.target.checked)}
                  />
                  <span>Permitir editar tras enviar</span>
                </label>
                <button type="submit" className="btn btn-primary btn-sm">
                  + Generar Enlace Único
                </button>
              </form>

              <div className="srv-links-list">
                {personalizedLinks.length === 0 ? (
                  <div className="srv-empty-mini">
                    Aún no has creado enlaces personalizados para esta encuesta.
                  </div>
                ) : (
                  personalizedLinks.map((pLink) => {
                    const pUrl = buildShareableSurveyUrl(pLink.token);
                    const linkedSession = sessions.find((s) => s.linkId === pLink.id);
                    const statusLabel = linkedSession
                      ? `${translateSessionStatus(linkedSession.status)} (${linkedSession.progressPercent || 0}%)`
                      : 'Pendiente de ingreso (0%)';
                    const statusBadgeClass =
                      linkedSession?.status === 'completed'
                        ? 'badge-success'
                        : linkedSession
                        ? 'badge-warning'
                        : '';

                    return (
                      <div key={pLink.id} className={`srv-link-card ${!pLink.isActive ? 'inactive' : ''}`}>
                        <div className="srv-link-top">
                          <div>
                            <div className="srv-link-label">
                              <strong>{pLink.recipientName || 'Destinatario'}</strong>
                              {pLink.recipientEmail && <span className="srv-muted">({pLink.recipientEmail})</span>}
                              {pLink.recipientPhone && <span className="srv-muted">· {pLink.recipientPhone}</span>}
                              <span className={`badge ${statusBadgeClass}`}>{statusLabel}</span>
                            </div>
                            <div className="srv-link-url font-mono">{pUrl}</div>
                          </div>
                          <div className="srv-link-stats">
                            {linkedSession?.lastSavedAt && (
                              <span>Últ. guardado: {formatDateTime(linkedSession.lastSavedAt)}</span>
                            )}
                          </div>
                        </div>

                        <div className="srv-link-controls">
                          <div className="srv-link-toggles">
                            <label className="srv-toggle-chip">
                              <input
                                type="checkbox"
                                checked={pLink.isActive}
                                onChange={() => handleToggleActive(pLink)}
                              />
                              <span>{pLink.isActive ? 'Activo' : 'Desactivado'}</span>
                            </label>
                            <label className="srv-toggle-chip">
                              <input
                                type="checkbox"
                                checked={pLink.allowEditAfterSubmit}
                                onChange={() => handleToggleEditPermission(pLink)}
                              />
                              <span>Edición posterior</span>
                            </label>
                            <div className="srv-inline-date">
                              <span>Vence:</span>
                              <input
                                type="datetime-local"
                                className="srv-input srv-input-xs"
                                value={(pLink.expiresAt || '').slice(0, 16)}
                                onChange={(e) => handleUpdateExpiration(pLink, e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="srv-link-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleCopyUrl(pLink.token, pLink.recipientName)}
                            >
                              📋 Copiar
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleShareWhatsApp(pLink)}
                            >
                              💬 WhatsApp
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleShareEmail(pLink)}
                            >
                              ✉️ Email
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setActiveQrLink(pLink)}
                            >
                              📱 QR
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onOpenRespondentToken(pLink.token)}
                            >
                              🚀 Probar
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm srv-text-danger"
                              onClick={() => {
                                deleteSurveyLink(pLink.id);
                                triggerRefresh();
                                showToast?.('🗑️ Enlace eliminado');
                              }}
                              title="Eliminar enlace"
                            >
                              🗑️
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Columna Derecha: Código QR Escaneable & Resumen */}
          <aside className="srv-qr-sidebar">
            <div className="srv-qr-card card">
              <div className="srv-qr-badge">CÓDIGO QR OFICIAL (ISO 18004)</div>
              <h4 className="srv-qr-title">
                {selectedQrTarget?.recipientName
                  ? `QR Personal: ${selectedQrTarget.recipientName}`
                  : selectedQrTarget?.label || 'Enlace General'}
              </h4>
              <div
                className="srv-qr-box"
                dangerouslySetInnerHTML={{ __html: qrSvgMarkup }}
                aria-label="Código QR de la encuesta"
              />
              <div className="srv-qr-url font-mono">{selectedQrUrl}</div>
              <div className="srv-qr-actions">
                <button
                  type="button"
                  className="btn btn-primary btn-sm srv-w-full"
                  onClick={() => selectedQrTarget && handleCopyUrl(selectedQrTarget.token)}
                >
                  📋 Copiar Enlace del QR
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm srv-w-full"
                  onClick={() => selectedQrTarget && handleDownloadQrSvg(selectedQrTarget)}
                >
                  ⬇ Descargar QR (.SVG Vectorial)
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
