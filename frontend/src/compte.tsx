import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ajouterFavori,
  chargerFavoris,
  CompteCitoyen,
  chargerPreferences,
  connecterCitoyen,
  enregistrerPreferences,
  FavoriApi,
  PreferencesApi,
  retirerFavori,
  definirJetonCompte,
  ErreurApi,
  inscrireCitoyen,
  lireCompte,
  quandCompteExpire,
  supprimerCompte,
} from './api/client';
import { effacerJetonCompte, ecrireJetonCompte, lireJetonCompte } from './utils/stockage';

// Compte citoyen facultatif, proposé sur téléphone uniquement (jamais sur la borne publique).
// Sans compte, l'appli fonctionne comme avant : rien n'est conservé.
type EtatCompte = {
  compte: CompteCitoyen | null;
  pret: boolean; // faux tant qu'on relit le compte gardé sur l'appareil
  connecter: (email: string, motDePasse: string) => Promise<void>;
  inscrire: (email: string, motDePasse: string) => Promise<void>;
  deconnecter: () => Promise<void>;
  supprimer: (motDePasse: string) => Promise<void>;
  favoris: FavoriApi[] | null; // null tant qu'ils ne sont pas chargés (ou sans compte)
  estFavori: (offreId: string) => boolean;
  basculerFavori: (offreId: string) => Promise<void>;
  rechargerFavoris: () => Promise<void>;
  // Préférences : null sans compte ou tant qu'elles ne sont pas chargées ; vides si jamais enregistrées.
  preferences: PreferencesApi | null;
  memoriserPreferences: (p: PreferencesApi) => Promise<void>;
};

const Contexte = createContext<EtatCompte | null>(null);

// Un compte entreprise ou administrateur n'a rien à faire dans l'appli citoyen.
export class CompteNonCitoyen extends Error {}

export function CompteProvider({ children }: { children: ReactNode }) {
  const [compte, setCompte] = useState<CompteCitoyen | null>(null);
  const [pret, setPret] = useState(false);
  const [favoris, setFavoris] = useState<FavoriApi[] | null>(null);
  const [preferences, setPreferences] = useState<PreferencesApi | null>(null);

  const ouvrir = useCallback(async (token: string, utilisateur: CompteCitoyen) => {
    if (utilisateur.role !== 'CITOYEN') throw new CompteNonCitoyen();
    definirJetonCompte(token);
    await ecrireJetonCompte(token);
    setCompte(utilisateur);
  }, []);

  const deconnecter = useCallback(async () => {
    definirJetonCompte(null);
    await effacerJetonCompte();
    setCompte(null);
    setFavoris(null);
    setPreferences(null);
  }, []);

  useEffect(() => {
    quandCompteExpire(() => {
      effacerJetonCompte();
      setCompte(null);
    });
    (async () => {
      const garde = await lireJetonCompte();
      if (garde) {
        try {
          const utilisateur = await lireCompte(garde);
          if (utilisateur.role === 'CITOYEN') {
            definirJetonCompte(garde);
            setCompte(utilisateur);
          } else await effacerJetonCompte();
        } catch (e) {
          // Jeton expiré ou refusé : on l'oublie. Sans réseau, on le garde pour la prochaine fois.
          if (e instanceof ErreurApi && e.statut !== 0) await effacerJetonCompte();
        }
      }
      setPret(true);
    })();
  }, []);

  const connecter = useCallback(
    async (email: string, motDePasse: string) => {
      const { token, utilisateur } = await connecterCitoyen(email, motDePasse);
      await ouvrir(token, utilisateur);
    },
    [ouvrir],
  );

  const inscrire = useCallback(
    async (email: string, motDePasse: string) => {
      const { token, utilisateur } = await inscrireCitoyen(email, motDePasse);
      await ouvrir(token, utilisateur);
    },
    [ouvrir],
  );

  const rechargerFavoris = useCallback(async () => {
    try {
      setFavoris(await chargerFavoris());
    } catch {
      // Hors ligne : on garde la dernière liste connue.
    }
  }, []);

  // Dès qu'un compte est ouvert, ses favoris et ses préférences sont chargés.
  useEffect(() => {
    if (!compte) return;
    rechargerFavoris();
    chargerPreferences()
      .then(setPreferences)
      .catch(() => {});
  }, [compte, rechargerFavoris]);

  // Enregistre les choix d'une recherche (ou les efface avec des préférences vides).
  const memoriserPreferences = useCallback(async (p: PreferencesApi) => {
    setPreferences(await enregistrerPreferences(p));
  }, []);

  const estFavori = useCallback((offreId: string) => !!favoris?.some((f) => f.offre.id === offreId), [favoris]);

  // Ajout ou retrait, affiché tout de suite puis confirmé par le backend (annulé en cas d'échec).
  const basculerFavori = useCallback(
    async (offreId: string) => {
      const avant = favoris ?? [];
      const present = avant.some((f) => f.offre.id === offreId);
      if (present) {
        setFavoris(avant.filter((f) => f.offre.id !== offreId));
        try {
          await retirerFavori(offreId);
        } catch (e) {
          setFavoris(avant);
          throw e;
        }
      } else {
        const ajout = await ajouterFavori(offreId);
        setFavoris((liste) => [ajout, ...(liste ?? []).filter((f) => f.offre.id !== offreId)]);
      }
    },
    [favoris],
  );

  // Suppression définitive, puis on ferme le compte sur l'appareil.
  const supprimer = useCallback(
    async (motDePasse: string) => {
      await supprimerCompte(motDePasse);
      await deconnecter();
    },
    [deconnecter],
  );

  const valeur = useMemo(
    () => ({
      compte,
      pret,
      connecter,
      inscrire,
      deconnecter,
      supprimer,
      favoris,
      estFavori,
      basculerFavori,
      rechargerFavoris,
      preferences,
      memoriserPreferences,
    }),
    [compte, pret, connecter, inscrire, deconnecter, supprimer, favoris, estFavori, basculerFavori, rechargerFavoris, preferences, memoriserPreferences],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}

export function useCompte() {
  const c = useContext(Contexte);
  if (!c) throw new Error('useCompte doit être utilisé dans <CompteProvider>');
  return c;
}
