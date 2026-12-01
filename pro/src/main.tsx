import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/instrument-sans/400.css';
import '@fontsource/instrument-sans/500.css';
import '@fontsource/instrument-sans/600.css';
import '@fontsource/space-grotesk/700.css';
import './styles.css';
import { AuthProvider } from './auth';
import { EspaceAdmin, EspacePro } from './composants/EspacePro';
import { Protegee } from './composants/Protegee';
import Connexion from './pages/Connexion';
import DetailOffre from './pages/DetailOffre';
import Inscription from './pages/Inscription';
import Introuvable from './pages/Introuvable';
import MesOffres from './pages/MesOffres';
import ModifierOffre from './pages/ModifierOffre';
import MonCompte from './pages/MonCompte';
import NouvelleOffre from './pages/NouvelleOffre';
import MotDePasseOublie from './pages/MotDePasseOublie';
import TableauDeBord from './pages/TableauDeBord';
import ViePrivee from './pages/ViePrivee';
import AdminEntreprise from './pages/admin/Entreprise';
import AdminEntreprises from './pages/admin/Entreprises';
import AdminOffres from './pages/admin/Offres';
import AdminSignalements from './pages/admin/Signalements';
import AdminJournal from './pages/admin/Journal';
import AdminBornes from './pages/admin/Bornes';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/connexion" element={<Connexion />} />
          <Route path="/inscription" element={<Inscription />} />
          <Route path="/mot-de-passe-oublie" element={<MotDePasseOublie />} />
          <Route path="/vie-privee" element={<ViePrivee />} />
          {/* Espace connecté : barre latérale commune à toutes ces pages */}
          <Route
            element={
              <Protegee>
                <EspacePro />
              </Protegee>
            }
          >
            <Route index element={<TableauDeBord />} />
            <Route path="offres" element={<MesOffres />} />
            <Route path="offres/nouvelle" element={<NouvelleOffre />} />
            <Route path="offres/:id" element={<DetailOffre />} />
            <Route path="offres/:id/modifier" element={<ModifierOffre />} />
            <Route path="compte" element={<MonCompte />} />
          </Route>
          {/* Espace administrateur : même mise en page, réservé au rôle ADMIN */}
          <Route
            path="admin"
            element={
              <Protegee role="ADMIN">
                <EspaceAdmin />
              </Protegee>
            }
          >
            <Route index element={<Navigate to="entreprises" replace />} />
            <Route path="entreprises" element={<AdminEntreprises />} />
            <Route path="entreprises/:id" element={<AdminEntreprise />} />
            <Route path="offres" element={<AdminOffres />} />
            <Route path="signalements" element={<AdminSignalements />} />
            <Route path="journal" element={<AdminJournal />} />
            <Route path="bornes" element={<AdminBornes />} />
          </Route>
          <Route path="*" element={<Introuvable />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
