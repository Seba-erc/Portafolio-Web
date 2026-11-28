import React, { useState, useEffect, Suspense, lazy } from 'react';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import Hero from './components/sections/Hero';
import Skills from './components/sections/Skills';
import Projects from './components/sections/Projects';
import Certificates from './components/sections/Certificates';
import ProjectDetails from './components/sections/ProjectDetails';
import FloatingButtons from './components/ui/FloatingButtons';
import InteractiveBackground from './components/ui/InteractiveBackground';
import { projectsData } from './data/projectsData';
import './styles/background.css';

const SurveysModule = lazy(() => import('./components/surveys/SurveysModule'));

function App() {
  const [activeProject, setActiveProject] = useState(null);
  const [currentPathname, setCurrentPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const syncRouteFromLocation = () => {
      const pathname = window.location.pathname;
      setCurrentPathname(pathname);
      const path = pathname.replace(/^\//, '');
      if (path && !path.startsWith('encuestas')) {
        const project = projectsData.find((p) => p.urlSlug === path);
        setActiveProject(project || null);
      } else {
        setActiveProject(null);
      }
    };

    syncRouteFromLocation();
    window.addEventListener('popstate', syncRouteFromLocation);

    const hashTimer = window.location.hash
      ? setTimeout(() => {
          const target = document.querySelector(window.location.hash);
          if (target) target.scrollIntoView();
        }, 300)
      : null;

    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      if (hashTimer) clearTimeout(hashTimer);
    };
  }, []);

  const [wasInProject, setWasInProject] = useState(false);

  useEffect(() => {
    if (activeProject) {
      setWasInProject(true);
    } else if (wasInProject) {
      setTimeout(() => {
        const section = document.getElementById('proyectos');
        if (section) {
          const y = section.getBoundingClientRect().top + window.scrollY - 80;
          window.scrollTo({ top: y, behavior: 'auto' });
        }
      }, 50);
      setWasInProject(false);
    }
  }, [activeProject, wasInProject]);

  const handleViewProject = (project) => {
    setActiveProject(project);
    setCurrentPathname(`/${project.urlSlug}`);
    window.history.pushState({}, '', `/${project.urlSlug}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBackToHome = () => {
    setActiveProject(null);
    setCurrentPathname('/');
    window.history.pushState({}, '', '/');
  };

  const handleNavigateRoute = (newPath) => {
    setActiveProject(null);
    setCurrentPathname(newPath);
    window.history.pushState({}, '', newPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isSurveysRoute = currentPathname.replace(/^\//, '').startsWith('encuestas');

  // Ruta oculta /encuestas completamente independiente del portafolio principal
  if (isSurveysRoute) {
    return (
      <Suspense
        fallback={
          <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui' }}>
            Cargando plataforma de encuestas...
          </div>
        }
      >
        <SurveysModule currentPath={currentPathname} onNavigate={handleNavigateRoute} />
      </Suspense>
    );
  }

  return (
    <>
      <InteractiveBackground />

      {activeProject ? (
        <main>
          <ProjectDetails project={activeProject} onBack={handleBackToHome} />
        </main>
      ) : (
        <>
          <Navbar />
          <main>
            <Hero />
            <Skills />
            <Projects onViewMore={handleViewProject} />
            <Certificates />
          </main>
        </>
      )}

      <Footer />
      <FloatingButtons />
    </>
  );
}

export default App;
