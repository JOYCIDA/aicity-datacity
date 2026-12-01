import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/space-grotesk/700.css';
import './styles.css';
import { AuthProvider } from './auth';
import { Espace } from './composants/Espace';
import { Protegee } from './composants/Protegee';
import Bornes from './pages/Bornes';
import Connexion from './pages/Connexion';
import Entreprise from './pages/Entreprise';
import Entreprises from './pages/Entreprises';
import Imports from './pages/Imports';
import Introuvable from './pages/Introuvable';
import Journal from './pages/Journal';
import Offres from './pages/Offres';
import Signalements from './pages/Signalements';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/connexion" element={<Connexion />} />
          {/* Espace connecté : barre latérale commune à toutes ces pages */}
          <Route
            element={
              <Protegee>
                <Espace />
              </Protegee>
            }
          >
            <Route index element={<Navigate to="/entreprises" replace />} />
            <Route path="entreprises" element={<Entreprises />} />
            <Route path="entreprises/:id" element={<Entreprise />} />
            <Route path="offres" element={<Offres />} />
            <Route path="signalements" element={<Signalements />} />
            <Route path="journal" element={<Journal />} />
            <Route path="bornes" element={<Bornes />} />
            <Route path="imports" element={<Imports />} />
          </Route>
          <Route path="*" element={<Introuvable />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
