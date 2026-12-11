import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from './lib/i18n';
import Home from './pages/Home';
import Login from './pages/Login';
import Play from './pages/Play';

const Screen = lazy(() => import('./pages/screen/Screen'));
const Host = lazy(() => import('./pages/Host'));
const Gallery = lazy(() => import('./pages/backoffice/Gallery'));
const ProjectEditor = lazy(() => import('./pages/backoffice/ProjectEditor'));
const Bank = lazy(() => import('./pages/backoffice/Bank'));
const Superadmin = lazy(() => import('./pages/backoffice/Superadmin'));
const Demo = lazy(() => import('./pages/Demo'));

export default function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <Suspense fallback={<div className="h-full flex items-center justify-center opacity-60">…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/play/:code" element={<Play />} />
            <Route path="/screen/:code" element={<Screen />} />
            <Route path="/host/:code" element={<Host />} />
            <Route path="/demo" element={<Demo />} />
            <Route path="/backoffice" element={<Gallery />} />
            <Route path="/backoffice/projects/:id" element={<ProjectEditor />} />
            <Route path="/backoffice/bank" element={<Bank />} />
            <Route path="/admin" element={<Superadmin />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </I18nProvider>
  );
}
