import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useFonts, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
} from '@expo-google-fonts/instrument-sans';
import EcranAccueil from './src/screens/EcranAccueil';
import EcranDuree from './src/screens/EcranDuree';
import EcranInterets from './src/screens/EcranInterets';
import EcranBudget from './src/screens/EcranBudget';
import EcranResultats, { Recherche } from './src/screens/EcranResultats';
import EcranFiche from './src/screens/EcranFiche';
import EcranSignalement from './src/screens/EcranSignalement';
import EcranFin from './src/screens/EcranFin';
import EcranSemaine from './src/screens/EcranSemaine';
import EcranCompte from './src/screens/EcranCompte';
import EcranInfo from './src/screens/EcranInfo';
import { CompteProvider, useCompte } from './src/compte';
import { INACTIVITE_FIN_MS } from './src/config';
import EtatChargement from './src/components/EtatChargement';
import KioskTopBar from './src/components/KioskTopBar';
import { Apparition } from './src/animations';
import { chargerQuestions, definirLangue, ErreurApi, OffreApi, oublierSession, QuestionApi, signalerVue } from './src/api/client';
import { obtenirPosition } from './src/utils/position';
import { versActiviteOffre, versQuestions } from './src/api/adaptateur';
import { couleurs } from './src/theme';
import { Reponses } from './src/types/parcours';
import { Activite } from './src/types/activite';
import { Langue, LangueContext, TEXTES } from './src/i18n';

type Etape =
  | 'accueil'
  | 'duree'
  | 'interets'
  | 'budget'
  | 'resultats'
  | 'fiche'
  | 'signalement'
  | 'semaine'
  | 'compte'
  | 'viePrivee'
  | 'mentions'
  | 'cgu'
  | 'fin';

// Le compte (facultatif, téléphone) est lu par toute l'appli : son fournisseur l'enveloppe.
export default function App() {
  return (
    <CompteProvider>
      <Appli />
    </CompteProvider>
  );
}

function Appli() {
  const { compte, preferences, memoriserPreferences } = useCompte();
  // Préférences déjà enregistrées une fois (une recherche a toujours au moins une envie).
  const prefs = compte && preferences && preferences.categories.length > 0 ? preferences : null;
  const [budgetRepris, setBudgetRepris] = useState(false);
  const [policesPretes] = useFonts({
    SpaceGrotesk_700Bold,
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
  });
  const [etape, setEtape] = useState<Etape>('accueil');
  const [reponses, setReponses] = useState<Reponses>({ interets: [] });
  const [activiteChoisie, setActiviteChoisie] = useState<Activite | null>(null);
  // Écran d'où la fiche a été ouverte : Retour y ramène.
  const [origineFiche, setOrigineFiche] = useState<'resultats' | 'accueil' | 'semaine' | 'compte'>('resultats');
  const [recherche, setRecherche] = useState<Recherche | null>(null);
  const [langue, setLangue] = useState<Langue>('FR');
  // Questions brutes du backend (FR et EN) ; on n'affiche que la langue choisie.
  const [questionsApi, setQuestionsApi] = useState<QuestionApi[] | null>(null);
  const [erreurQuestions, setErreurQuestions] = useState<unknown>(null);
  const questions = useMemo(
    () => (questionsApi ? versQuestions(questionsApi, langue) : null),
    [questionsApi, langue],
  );

  const chargerLesQuestions = useCallback(async () => {
    setErreurQuestions(null);
    try {
      const api = await chargerQuestions();
      versQuestions(api, 'FR'); // vérifie que les 3 questions sont bien là
      setQuestionsApi(api);
    } catch (e) {
      setErreurQuestions(e);
    }
  }, []);

  useEffect(() => {
    chargerLesQuestions();
  }, [chargerLesQuestions]);

  // Fin de session : on efface tout ce que le citoyen a donné (réponses, résultats, jeton).
  const terminer = useCallback(() => {
    oublierSession();
    setReponses({ interets: [] });
    setRecherche(null);
    setActiviteChoisie(null);
    setEtape('fin');
  }, []);
  const retourAccueil = useCallback(() => setEtape('accueil'), []);
  // « Revenir au début » : même effacement que Terminer, mais sans passer par l'écran de fin.
  const recommencer = useCallback(() => {
    oublierSession();
    setReponses({ interets: [] });
    setRecherche(null);
    setActiviteChoisie(null);
    setEtape('accueil');
  }, []);

  // Borne laissée seule : sans aucun toucher pendant INACTIVITE_FIN_MS, la session se termine.
  const minuteur = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enParcours = etape !== 'accueil' && etape !== 'fin';
  // Pages d'information du pied de l'accueil (pas besoin des questions pour les afficher).
  const pageInfo = etape === 'viePrivee' || etape === 'mentions' || etape === 'cgu' ? etape : null;
  const relancerMinuteur = useCallback(() => {
    if (minuteur.current) clearTimeout(minuteur.current);
    if (enParcours) minuteur.current = setTimeout(terminer, INACTIVITE_FIN_MS);
  }, [enParcours, terminer]);
  useEffect(() => {
    relancerMinuteur();
    return () => {
      if (minuteur.current) clearTimeout(minuteur.current);
    };
  }, [etape, relancerMinuteur]);

  if (!policesPretes) return null;

  const t = TEXTES[langue];

  const changerLangue = (l: Langue) => {
    definirLangue(l);
    setLangue(l);
    // Les résultats affichés sont dans l'ancienne langue : on les recharge.
    setRecherche(null);
    if (etape === 'fiche') setEtape(origineFiche);
  };

  // Écran précédent pour le bouton Retour de la barre du haut (aucun sur l'accueil).
  const PRECEDENT: Partial<Record<Etape, Etape>> = {
    duree: 'accueil',
    interets: 'duree',
    budget: 'interets',
    resultats: 'budget',
    fiche: origineFiche,
    signalement: 'fiche',
    semaine: 'accueil',
    compte: 'accueil',
    viePrivee: 'accueil',
    mentions: 'accueil',
    cgu: 'accueil',
  };
  const precedent = PRECEDENT[etape];

  // Carte « À découvrir » de l'accueil : la position (demandée ici, comme pour une recherche) donne le trajet.
  const ouvrirDecouverte = async (offre: OffreApi) => {
    const { position } = await obtenirPosition();
    setActiviteChoisie(versActiviteOffre(offre, position, t.decouverte.explication, langue));
    setOrigineFiche('accueil');
    setEtape('fiche');
    signalerVue(offre.id); // compte une vue pour l'entreprise
  };

  // Favori ouvert depuis « Mon compte » : même calcul du trajet, Retour ramène au compte.
  const ouvrirFavori = async (offre: OffreApi) => {
    const { position } = await obtenirPosition();
    setActiviteChoisie(versActiviteOffre(offre, position, t.favoris.explication, langue));
    setOrigineFiche('compte');
    setEtape('fiche');
    signalerVue(offre.id);
  };

  const basculerInteret = (valeur: string) => {
    const interets = reponses.interets.includes(valeur)
      ? reponses.interets.filter((i) => i !== valeur)
      : [...reponses.interets, valeur];
    setReponses({ ...reponses, interets });
  };

  return (
    <LangueContext.Provider value={langue}>
      <SafeAreaProvider>
        <SafeAreaView
          style={{ flex: 1, backgroundColor: couleurs.fond }}
          // Chaque toucher relance le minuteur d'inactivité, sans gêner les boutons.
          onStartShouldSetResponderCapture={() => {
            relancerMinuteur();
            return false;
          }}
        >
          <StatusBar style="light" />
          {/* Pas de barre sur l'accueil : il a déjà son grand logo et son grand choix de langue. */}
          {etape !== 'accueil' && (
            <KioskTopBar
              showBack={precedent !== undefined}
              // L'écran de fin a déjà son grand logo : pas de doublon en haut.
              showLogo={etape !== 'fin'}
              onBack={() => precedent && setEtape(precedent)}
              onRecommencer={enParcours ? recommencer : undefined}
              lang={langue}
              onLangChange={changerLangue}
            />
          )}

          {/* Chaque changement d'écran rejoue l'apparition (clé = étape). */}
          <Apparition key={etape} style={{ flex: 1 }}>

            {etape === 'accueil' && (
              <EcranAccueil
                categories={questions?.categories ?? null}
                erreur={
                  erreurQuestions === null
                    ? null
                    : erreurQuestions instanceof ErreurApi
                      ? erreurQuestions.message
                      : t.erreurs.generique
                }
                onReessayer={chargerLesQuestions}
                langue={langue}
                onLangue={changerLangue}
                onDecouvrir={ouvrirDecouverte}
                onSemaine={() => setEtape('semaine')}
                onCompte={() => setEtape('compte')}
                onInfo={(page) => setEtape(page)}
                onRaccourci={(categorie) => {
                  // Avec un compte : le budget habituel est repris (il reste modifiable).
                  setReponses({ ...reponses, interets: [categorie], ...(prefs ? { budget: prefs.budgetMax } : {}) });
                  setBudgetRepris(!!prefs);
                  setEtape('duree');
                }}
              />
            )}

            {enParcours && !pageInfo && !questions && (
              <View style={{ padding: 16 }}>
                <EtatChargement
                  message={t.chargementQuestions}
                  erreur={
                    erreurQuestions === null
                      ? null
                      : erreurQuestions instanceof ErreurApi
                        ? erreurQuestions.message
                        : t.erreurs.generique
                  }
                  onReessayer={chargerLesQuestions}
                />
              </View>
            )}

            {etape === 'duree' && questions && (
              <EcranDuree
                choix={questions.durees}
                valeur={reponses.duree}
                onChoisir={(duree) => setReponses({ ...reponses, duree })}
                onSuivant={() => setEtape('interets')}
              />
            )}

            {etape === 'interets' && questions && (
              <EcranInterets
                choix={questions.categories}
                valeurs={reponses.interets}
                onBasculer={basculerInteret}
                onAjouter={(codes) =>
                  setReponses({ ...reponses, interets: [...new Set([...reponses.interets, ...codes])] })
                }
                onSuivant={() => setEtape('budget')}
                habituelles={prefs?.categories ?? []}
              />
            )}

            {etape === 'budget' && questions && (
              <EcranBudget
                choix={questions.budgets}
                saisieLibre={questions.budgetLibre}
                valeur={reponses.budget}
                onChoisir={(budget) => {
                  setReponses({ ...reponses, budget });
                  setBudgetRepris(false);
                }}
                repris={budgetRepris}
                onSuivant={() => {
                  // Avec un compte : les choix de cette recherche deviennent les préférences.
                  if (compte) {
                    memoriserPreferences({ categories: reponses.interets, budgetMax: reponses.budget ?? null }).catch(() => {});
                  }
                  setRecherche(null);
                  setEtape('resultats');
                }}
              />
            )}

            {etape === 'resultats' && questions && (
              <EcranResultats
                questions={questions}
                reponses={reponses}
                recherche={recherche}
                onRecherche={setRecherche}
                onChangerDuree={(duree) => {
                  setReponses({ ...reponses, duree });
                  setRecherche(null);
                }}
                onOuvrir={(activite) => {
                  setOrigineFiche('resultats');
                  setActiviteChoisie(activite);
                  signalerVue(activite.id); // compte une vue pour l'entreprise
                  setEtape('fiche');
                }}
                onTerminer={terminer}
              />
            )}

            {etape === 'semaine' && (
              <EcranSemaine
                onOuvrir={(activite) => {
                  setOrigineFiche('semaine');
                  setActiviteChoisie(activite);
                  signalerVue(activite.id); // compte une vue pour l'entreprise
                  setEtape('fiche');
                }}
              />
            )}

            {etape === 'fiche' && activiteChoisie && (
              <EcranFiche
                activite={activiteChoisie}
                onSignaler={() => setEtape('signalement')}
                onTerminer={terminer}
              />
            )}

            {etape === 'signalement' && activiteChoisie && (
              <EcranSignalement
                activite={activiteChoisie}
                onRetour={() => setEtape('fiche')}
              />
            )}

            {etape === 'compte' && <EcranCompte
                onTerminer={retourAccueil}
                onOuvrir={ouvrirFavori}
                categories={questions?.categories ?? []}
                budgets={questions?.budgets ?? []}
              />}
            {pageInfo && <EcranInfo page={pageInfo} onRetour={retourAccueil} />}
            {etape === 'fin' && <EcranFin onAccueil={retourAccueil} />}
          </Apparition>
        </SafeAreaView>
      </SafeAreaProvider>
    </LangueContext.Provider>
  );
}