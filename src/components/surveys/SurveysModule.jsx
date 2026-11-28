import React, { useState, useEffect, useRef } from 'react';
import { subscribeToSurveyChanges } from '../../services/surveyRepository';
import AdminDashboard from './AdminDashboard';
import SurveyEditor from './SurveyEditor';
import SurveyRespondentView from './SurveyRespondentView';
import ResponsesAnalyticsPanel from './ResponsesAnalyticsPanel';
import LinksAndQrModal from './LinksAndQrModal';
import '../../styles/surveys.css';

const SURVEY_THEME_KEY = 'survey_studio_theme_v3';

export default function SurveysModule({ currentPath, onNavigate }) {
  const [surveyTheme, setSurveyTheme] = useState(() => {
    try {
      return localStorage.getItem(SURVEY_THEME_KEY) || 'light';
    } catch {
      return 'light';
    }
  });
  const [linksModalSurveyId, setLinksModalSurveyId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');
  const [, setSyncTick] = useState(0);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeToSurveyChanges(() => {
      setSyncTick((t) => t + 1);
    });
    return unsubscribe;
  }, []);

  // Etiqueta noindex para mantener el enlace oculto frente a buscadores + tema propio
  useEffect(() => {
    try {
      localStorage.setItem(SURVEY_THEME_KEY, surveyTheme);
    } catch {
      // ignore
    }
    document.body.setAttribute('data-surveys-active-theme', surveyTheme);

    let robotsMeta = document.querySelector('meta[name="robots"]');
    const createdMeta = !robotsMeta;
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta');
      robotsMeta.name = 'robots';
      document.head.appendChild(robotsMeta);
    }
    const prevRobots = robotsMeta.content;
    robotsMeta.content = 'noindex, nofollow';

    const prevTitle = document.title;
    document.title = 'FormFlow Studio · Plataforma de Encuestas';

    return () => {
      document.body.removeAttribute('data-surveys-active-theme');
      document.title = prevTitle;
      if (createdMeta && robotsMeta.parentNode) {
        robotsMeta.parentNode.removeChild(robotsMeta);
      } else if (robotsMeta) {
        robotsMeta.content = prevRobots;
      }
    };
  }, [surveyTheme]);

  const toggleSurveyTheme = () => {
    setSurveyTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMsg('');
    }, 3600);
  };

  const cleanPath = (currentPath || '/encuestas').replace(/\/+$/, '');
  const parts = cleanPath.replace(/^\//, '').split('/');
  const subAction = parts[1] || 'dashboard';
  const paramId = parts[2] || '';
  const isRespondentRoute = (subAction === 'r' || subAction === 'responder') && Boolean(paramId);

  const handleOpenRespondentToken = (token) => {
    setLinksModalSurveyId(null);
    onNavigate(`/encuestas/r/${encodeURIComponent(token)}`);
  };

  return (
    <div className="srv-module-root" data-srv-theme={surveyTheme}>
      {/* Fondo Ambiental Exclusivo de la Plataforma de Encuestas */}
      <div className="srv-ambient-bg" aria-hidden="true">
        <div className="srv-ambient-orb orb-1" />
        <div className="srv-ambient-orb orb-2" />
        <div className="srv-ambient-orb orb-3" />
        <div className="srv-ambient-grid" />
      </div>

      {/* Barra Superior Propia e Independiente */}
      <header className="srv-studio-navbar">
        <div className="srv-studio-navbar-inner container">
          <button
            type="button"
            className="srv-studio-brand"
            onClick={() => onNavigate('/encuestas')}
          >
            <span className="srv-studio-logo">✦</span>
            <div className="srv-studio-brand-text">
              <span className="srv-studio-brand-name">FormFlow</span>
              <span className="srv-studio-brand-tag">Encuestas Interactivas</span>
            </div>
          </button>

          <div className="srv-studio-nav-right">
            {!isRespondentRoute && subAction !== 'dashboard' && (
              <button
                type="button"
                className="srv-btn srv-btn-ghost srv-btn-sm"
                onClick={() => onNavigate('/encuestas')}
              >
                📋 Todas las Encuestas
              </button>
            )}

            <button
              type="button"
              className="srv-theme-switch"
              onClick={toggleSurveyTheme}
              aria-label="Cambiar entre modo claro y modo oscuro"
            >
              <span className={`srv-theme-opt ${surveyTheme === 'light' ? 'active' : ''}`}>
                ☀️ Claro
              </span>
              <span className={`srv-theme-opt ${surveyTheme === 'dark' ? 'active' : ''}`}>
                🌙 Oscuro
              </span>
            </button>
          </div>
        </div>
      </header>

      <div className="srv-studio-content">
        {isRespondentRoute ? (
          <SurveyRespondentView
            token={paramId}
            surveyTheme={surveyTheme}
            onToggleTheme={toggleSurveyTheme}
            onBack={() => onNavigate('/encuestas')}
            showToast={showToast}
          />
        ) : subAction === 'editar' && paramId ? (
          <SurveyEditor
            surveyId={paramId}
            surveyTheme={surveyTheme}
            onToggleTheme={toggleSurveyTheme}
            onBack={() => onNavigate('/encuestas')}
            onOpenLinksModal={(id) => setLinksModalSurveyId(id)}
            onOpenResponses={(id) => onNavigate(`/encuestas/respuestas/${id}`)}
            showToast={showToast}
          />
        ) : subAction === 'respuestas' && paramId ? (
          <ResponsesAnalyticsPanel
            surveyId={paramId}
            surveyTheme={surveyTheme}
            onToggleTheme={toggleSurveyTheme}
            onBack={() => onNavigate('/encuestas')}
            onEditSurvey={(id) => onNavigate(`/encuestas/editar/${id}`)}
            onOpenLinksModal={(id) => setLinksModalSurveyId(id)}
            showToast={showToast}
          />
        ) : (
          <AdminDashboard
            surveyTheme={surveyTheme}
            onToggleTheme={toggleSurveyTheme}
            onEditSurvey={(id) => onNavigate(`/encuestas/editar/${id}`)}
            onOpenResponses={(id) => onNavigate(`/encuestas/respuestas/${id}`)}
            onOpenLinksModal={(id) => setLinksModalSurveyId(id)}
            onOpenRespondentToken={handleOpenRespondentToken}
            showToast={showToast}
          />
        )}
      </div>

      {linksModalSurveyId && (
        <LinksAndQrModal
          surveyId={linksModalSurveyId}
          onClose={() => setLinksModalSurveyId(null)}
          onOpenRespondentToken={handleOpenRespondentToken}
          showToast={showToast}
        />
      )}

      {toastMsg && (
        <div className="srv-toast" role="status">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
