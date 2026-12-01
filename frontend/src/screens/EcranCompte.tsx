import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { View, Text, TextInput, Pressable, Platform, Share, StyleSheet, type TextInputProps } from 'react-native';
import { AlertCircle, ChevronRight, Download, Eye, EyeOff, Heart, LogOut, ShieldCheck, Trash2, UserRound } from 'lucide-react-native';
import { Bouton, Message, Page, useDesign } from '../design';
import { ErreurApi, mesDonnees, OffreApi } from '../api/client';
import { CompteNonCitoyen, useCompte } from '../compte';
import { useLangue, useTextes } from '../i18n';
import { Choix } from '../types/questions';
import { Budget } from '../types/parcours';
import { formaterPrix } from '../utils/format';
import { couleurs, espace, polices, rayons } from '../theme';

type Props = {
  onTerminer: () => void; // retour à l'accueil
  onOuvrir: (offre: OffreApi) => void; // ouvre la fiche d'un favori
  categories: Choix<string>[]; // libellés des envies, dans la langue choisie
  budgets: Choix<Budget>[];
};

type Mode = 'connexion' | 'inscription';
type ChampTexte = ComponentRef<typeof TextInput>;
type Erreurs = Partial<Record<'email' | 'motDePasse' | 'confirmation', string>>;

// Champ de saisie avec libellé visible, aide et erreur lues par les lecteurs d'écran.
function Champ({
  libelle,
  aide,
  erreur,
  motDePasse,
  ...saisie
}: TextInputProps & { libelle: string; aide?: string; erreur?: string; motDePasse?: boolean; ref?: Ref<ChampTexte> }) {
  const d = useDesign();
  const t = useTextes();
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: d.px(espace.xs) }}>
      <Text style={[d.typo('corpsFort'), styles.libelle]}>{libelle}</Text>
      <View style={styles.saisieLigne}>
        <TextInput
          accessibilityLabel={libelle}
          accessibilityHint={[aide, erreur].filter(Boolean).join('. ') || undefined}
          placeholderTextColor={couleurs.texteSecondaire}
          secureTextEntry={motDePasse && !visible}
          autoCapitalize="none"
          autoCorrect={false}
          style={[
            styles.champ,
            { minHeight: d.px(52), fontSize: d.typo('corps').fontSize },
            motDePasse && { paddingRight: d.px(52) },
            erreur ? styles.champErreur : null,
          ]}
          {...saisie}
        />
        {motDePasse && (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? t.compte.masquer : t.compte.afficher}
            accessibilityState={{ selected: visible }}
            hitSlop={6}
            style={[styles.oeil, { width: d.px(48), height: d.px(52) }]}
          >
            {visible ? <EyeOff size={d.px(20)} color={couleurs.texte} /> : <Eye size={d.px(20)} color={couleurs.texte} />}
          </Pressable>
        )}
      </View>
      {aide && !erreur && <Text style={[d.typo('legende'), styles.aide]}>{aide}</Text>}
      {erreur && (
        <View style={styles.erreur} accessibilityRole="alert">
          <AlertCircle size={d.px(16)} color={couleurs.erreur} style={{ marginTop: d.px(2) }} />
          <Text style={[d.typo('legende'), styles.erreurTexte]}>{erreur}</Text>
        </View>
      )}
    </View>
  );
}

// Compte facultatif, sur téléphone uniquement : se connecter, créer un compte, ou voir le compte ouvert.
export default function EcranCompte({ onTerminer, onOuvrir, categories, budgets }: Props) {
  const d = useDesign();
  const t = useTextes();
  const { compte, connecter, inscrire, deconnecter, supprimer, favoris, basculerFavori, rechargerFavoris, preferences, memoriserPreferences } =
    useCompte();
  const [messagePreferences, setMessagePreferences] = useState<{ type: 'succes' | 'erreur'; texte: string } | null>(null);
  const prefsEnregistrees = preferences && preferences.categories.length > 0 ? preferences : null;
  const libelleBudget = (b: number | null) =>
    b === null ? t.preferences.sansLimite : (budgets.find((x) => x.valeur === b)?.libelle ?? formaterPrix(b, t));
  const langue = useLangue();
  const [erreurFavori, setErreurFavori] = useState<string | null>(null);

  // À chaque ouverture de « Mon compte » : liste à jour, dans la langue choisie.
  useEffect(() => {
    if (compte) rechargerFavoris();
  }, [compte, langue, rechargerFavoris]);
  const [mode, setMode] = useState<Mode>('connexion');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [probleme, setProbleme] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [exportEnCours, setExportEnCours] = useState(false);
  const [exportOk, setExportOk] = useState(false);
  const [erreurExport, setErreurExport] = useState<string | null>(null);
  const [suppression, setSuppression] = useState(false);
  const [motDePasseSuppression, setMotDePasseSuppression] = useState('');
  const [erreurSuppression, setErreurSuppression] = useState<string | undefined>();
  const [suppressionEnCours, setSuppressionEnCours] = useState(false);
  const champMotDePasse = useRef<ChampTexte>(null);
  const champConfirmation = useRef<ChampTexte>(null);

  const changerMode = (m: Mode) => {
    setMode(m);
    setErreurs({});
    setProbleme(null);
  };

  // Mêmes règles que le backend, vérifiées avant l'envoi.
  const verifier = (): Erreurs => {
    const e: Erreurs = {};
    const adresse = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adresse) || adresse.length > 254) e.email = t.compte.erreurEmail;
    if (motDePasse.length < 8) e.motDePasse = t.compte.erreurMotDePasse;
    else if (motDePasse.length > 72) e.motDePasse = t.compte.erreurMotDePasseLong;
    if (mode === 'inscription' && confirmation !== motDePasse) e.confirmation = t.compte.erreurConfirmation;
    return e;
  };

  const envoyer = async () => {
    setProbleme(null);
    setSucces(null);
    const e = verifier();
    setErreurs(e);
    if (Object.keys(e).length > 0) return;
    setEnCours(true);
    try {
      if (mode === 'connexion') await connecter(email.trim(), motDePasse);
      else await inscrire(email.trim(), motDePasse);
      setMotDePasse('');
      setConfirmation('');
      setSucces(t.compte.bienvenue);
    } catch (err) {
      if (err instanceof CompteNonCitoyen) setProbleme(t.compte.erreurNonCitoyen);
      else if (err instanceof ErreurApi && err.statut === 401) setProbleme(t.compte.erreurIdentifiants);
      else if (err instanceof ErreurApi && err.statut === 409) setErreurs({ email: t.compte.erreurDejaPris });
      else if (err instanceof ErreurApi && err.statut === 429) setProbleme(t.compte.erreurTrop);
      else setProbleme(err instanceof ErreurApi ? err.message : t.erreurs.generique);
    } finally {
      setEnCours(false);
    }
  };

  // Export RGPD : un fichier JSON dans le navigateur, le menu de partage sur téléphone.
  const exporter = async () => {
    setExportEnCours(true);
    setExportOk(false);
    setErreurExport(null);
    try {
      const texte = JSON.stringify(await mesDonnees(), null, 2);
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([texte], { type: 'application/json' }));
        const lien = document.createElement('a');
        lien.href = url;
        lien.download = 'aicity-mes-donnees.json';
        lien.click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
        setExportOk(true);
      } else {
        await Share.share({ title: 'aicity-mes-donnees.json', message: texte });
      }
    } catch (err) {
      setErreurExport(err instanceof ErreurApi ? err.message : t.erreurs.generique);
    } finally {
      setExportEnCours(false);
    }
  };

  // Suppression définitive, confirmée par le mot de passe.
  const supprimerLeCompte = async () => {
    if (!motDePasseSuppression) {
      setErreurSuppression(t.compte.erreurMotDePasseVide);
      return;
    }
    setSuppressionEnCours(true);
    try {
      await supprimer(motDePasseSuppression);
      setSuppression(false);
      setMotDePasseSuppression('');
      setEmail('');
      setMode('connexion');
      setSucces(t.compte.supprime);
    } catch (err) {
      if (err instanceof ErreurApi && err.statut === 403) setErreurSuppression(t.compte.erreurMotDePasseFaux);
      else setErreurSuppression(err instanceof ErreurApi ? err.message : t.erreurs.generique);
    } finally {
      setSuppressionEnCours(false);
    }
  };

  // Compte ouvert : adresse, continuer, se déconnecter, récupérer ses données, supprimer le compte.
  if (compte) {
    return (
      <Page>
        <View style={[styles.entete, { gap: d.px(espace.s), marginBottom: d.px(espace.xl) }]}>
          <View style={[styles.pastille, { width: d.px(56), height: d.px(56) }]}>
            <UserRound size={d.px(28)} color={couleurs.lien} />
          </View>
          <Text accessibilityRole="header" style={[d.typo('titre'), styles.texte]}>
            {t.compte.monCompte}
          </Text>
          <Text style={[d.typo('corps'), styles.secondaire]}>{t.compte.ouvertSur(compte.email)}</Text>
        </View>
        {succes && <Message type="succes" texte={succes} />}
        <View style={{ gap: d.px(espace.m), marginTop: d.px(espace.l) }}>
          <Bouton libelle={t.compte.continuer} onPress={onTerminer} />
          <Bouton
            libelle={t.compte.seDeconnecter}
            variante="secondaire"
            icone={LogOut}
            onPress={async () => {
              await deconnecter();
              setSucces(t.compte.deconnecte);
              setProbleme(null);
              setEmail('');
              setMode('connexion');
            }}
          />
        </View>

        <View style={[styles.section, { marginTop: d.px(espace.xxl), padding: d.px(espace.l), gap: d.px(espace.s) }]}>
          <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte, { marginBottom: d.px(espace.xs) }]}>
            {t.favoris.titre}
            {favoris && favoris.length > 0 ? ` (${favoris.length})` : ''}
          </Text>
          {erreurFavori && <Message type="erreur" texte={erreurFavori} />}
          {favoris && favoris.length === 0 && <Text style={[d.typo('corps'), styles.secondaire]}>{t.favoris.vide}</Text>}
          {favoris?.map(({ offre, disponible }) => (
            <View key={offre.id} style={[styles.favori, { minHeight: d.px(56) }]}>
              <Pressable
                onPress={() => disponible && onOuvrir(offre)}
                disabled={!disponible}
                accessibilityRole="button"
                accessibilityLabel={`${t.favoris.ouvrirA11y(offre.titre)}, ${offre.lieu}${disponible ? '' : `, ${t.favoris.plusProposee}`}`}
                accessibilityState={{ disabled: !disponible }}
                style={({ pressed }) => [styles.favoriOuvrir, { paddingVertical: d.px(espace.s) }, pressed && styles.ongletAppuye]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={2} style={[d.typo('corpsFort'), disponible ? styles.texte : styles.secondaire]}>
                    {offre.titre}
                  </Text>
                  <Text numberOfLines={1} style={[d.typo('legende'), styles.secondaire]}>
                    {disponible ? offre.lieu : `${t.favoris.plusProposee} · ${offre.lieu}`}
                  </Text>
                </View>
                {disponible && <ChevronRight size={d.px(18)} color={couleurs.texteSecondaire} />}
              </Pressable>
              <Pressable
                onPress={async () => {
                  setErreurFavori(null);
                  try {
                    await basculerFavori(offre.id);
                  } catch {
                    setErreurFavori(t.favoris.erreur);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel={t.favoris.retirerA11y(offre.titre)}
                hitSlop={4}
                style={({ pressed }) => [styles.favoriRetirer, { width: d.px(48), height: d.px(48) }, pressed && styles.ongletAppuye]}
              >
                <Heart size={d.px(20)} color={couleurs.erreur} fill={couleurs.erreur} />
              </Pressable>
            </View>
          ))}
        </View>

        <View style={[styles.section, { marginTop: d.px(espace.l), padding: d.px(espace.l), gap: d.px(espace.m) }]}>
          <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
            {t.preferences.titre}
          </Text>
          <Text style={[d.typo('corps'), styles.secondaire]}>{t.preferences.texte}</Text>
          {messagePreferences && <Message type={messagePreferences.type} texte={messagePreferences.texte} />}
          {prefsEnregistrees ? (
            <>
              <View style={styles.ligneInfo}>
                <Text style={[d.typo('legende'), styles.secondaire, styles.ligneLibelle]}>{t.preferences.envies}</Text>
                <Text style={[d.typo('corpsFort'), styles.texte, { flex: 1 }]}>
                  {prefsEnregistrees.categories.map((c) => categories.find((x) => x.valeur === c)?.libelle ?? c).join(', ')}
                </Text>
              </View>
              <View style={styles.ligneInfo}>
                <Text style={[d.typo('legende'), styles.secondaire, styles.ligneLibelle]}>{t.preferences.budget}</Text>
                <Text style={[d.typo('corpsFort'), styles.texte, { flex: 1 }]}>{libelleBudget(prefsEnregistrees.budgetMax)}</Text>
              </View>
              <Pressable
                onPress={async () => {
                  setMessagePreferences(null);
                  try {
                    await memoriserPreferences({ categories: [], budgetMax: null });
                    setMessagePreferences({ type: 'succes', texte: t.preferences.effacees });
                  } catch {
                    setMessagePreferences({ type: 'erreur', texte: t.preferences.erreur });
                  }
                }}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaireBouton, { minHeight: d.px(48) }, pressed && styles.ongletAppuye]}
              >
                <Text style={[d.typo('corpsFort'), styles.texte]}>{t.preferences.effacer}</Text>
              </Pressable>
            </>
          ) : (
            <Text style={[d.typo('corps'), styles.secondaire]}>{t.preferences.aucune}</Text>
          )}
        </View>

        <View style={[styles.section, { marginTop: d.px(espace.l), padding: d.px(espace.l), gap: d.px(espace.m) }]}>
          <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
            {t.compte.mesDonneesTitre}
          </Text>
          <Text style={[d.typo('corps'), styles.secondaire]}>{t.compte.mesDonneesTexte}</Text>
          {exportOk && <Message type="succes" texte={t.compte.telechargeOk} />}
          {erreurExport && <Message type="erreur" texte={erreurExport} />}
          <Pressable
            onPress={exporter}
            disabled={exportEnCours}
            accessibilityRole="button"
            accessibilityState={{ disabled: exportEnCours, busy: exportEnCours }}
            style={({ pressed }) => [styles.secondaireBouton, { minHeight: d.px(48) }, pressed && styles.ongletAppuye]}
          >
            <Download size={d.px(18)} color={couleurs.texte} />
            <Text style={[d.typo('corpsFort'), styles.texte]}>{exportEnCours ? t.compte.telechargement : t.compte.telecharger}</Text>
          </Pressable>
        </View>

        <View
          style={[styles.section, styles.sectionDanger, { marginTop: d.px(espace.l), padding: d.px(espace.l), gap: d.px(espace.m) }]}
        >
          <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
            {t.compte.supprimerTitre}
          </Text>
          <Text style={[d.typo('corps'), styles.secondaire]}>{t.compte.supprimerTexte}</Text>
          {!suppression ? (
            <Pressable
              onPress={() => {
                setSuppression(true);
                setMotDePasseSuppression('');
                setErreurSuppression(undefined);
              }}
              accessibilityRole="button"
              style={({ pressed }) => [styles.dangerBouton, { minHeight: d.px(48) }, pressed && styles.dangerAppuye]}
            >
              <Trash2 size={d.px(18)} color={couleurs.erreur} />
              <Text style={[d.typo('corpsFort'), styles.dangerTexte]}>{t.compte.supprimer}</Text>
            </Pressable>
          ) : (
            <View style={{ gap: d.px(espace.m) }}>
              <Champ
                libelle={t.compte.supprimerMotDePasse}
                motDePasse
                value={motDePasseSuppression}
                onChangeText={(v) => {
                  setMotDePasseSuppression(v);
                  setErreurSuppression(undefined);
                }}
                erreur={erreurSuppression}
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={supprimerLeCompte}
                autoFocus
              />
              <Pressable
                onPress={supprimerLeCompte}
                disabled={suppressionEnCours}
                accessibilityRole="button"
                accessibilityState={{ disabled: suppressionEnCours, busy: suppressionEnCours }}
                style={({ pressed }) => [
                  styles.dangerPlein,
                  { minHeight: d.px(48) },
                  (pressed || suppressionEnCours) && styles.envoyerAppuye,
                ]}
              >
                <Text style={[d.typo('corpsFort'), styles.dangerPleinTexte]}>
                  {suppressionEnCours ? t.compte.enCours : t.compte.supprimerConfirmer}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSuppression(false)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.secondaireBouton, { minHeight: d.px(48) }, pressed && styles.ongletAppuye]}
              >
                <Text style={[d.typo('corpsFort'), styles.texte]}>{t.compte.annuler}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Page>
    );
  }

  const inscription = mode === 'inscription';

  return (
    <Page>
      <View style={{ gap: d.px(espace.s), marginBottom: d.px(espace.xl) }}>
        <Text accessibilityRole="header" style={[d.typo('titre'), styles.texte]}>
          {t.compte.titreConnexion}
        </Text>
        <Text style={[d.typo('corps'), styles.secondaire]}>{t.compte.sousTitre}</Text>
      </View>

      {/* Deux onglets : se connecter, ou créer un compte. */}
      <View style={[styles.onglets, { marginBottom: d.px(espace.xl) }]} accessibilityRole="tablist" accessibilityLabel={t.compte.onglets}>
        {(['connexion', 'inscription'] as Mode[]).map((m) => {
          const actif = m === mode;
          return (
            <Pressable
              key={m}
              onPress={() => changerMode(m)}
              accessibilityRole="tab"
              accessibilityState={{ selected: actif }}
              style={({ pressed }) => [
                styles.onglet,
                { minHeight: d.px(48) },
                actif && styles.ongletActif,
                pressed && !actif && styles.ongletAppuye,
              ]}
            >
              <Text style={[d.typo('corpsFort'), styles.ongletTexte, actif && styles.ongletTexteActif]}>
                {m === 'connexion' ? t.compte.ongletConnexion : t.compte.ongletInscription}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: d.px(espace.l) }}>
        {succes && <Message type="succes" texte={succes} />}
        {probleme && <Message type="erreur" texte={probleme} />}

        <Champ
          libelle={t.compte.email}
          value={email}
          onChangeText={(v) => {
            setEmail(v);
            if (erreurs.email) setErreurs((e) => ({ ...e, email: undefined }));
          }}
          erreur={erreurs.email}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => champMotDePasse.current?.focus()}
          placeholder="prenom@exemple.fr"
        />
        <Champ
          ref={champMotDePasse}
          libelle={t.compte.motDePasse}
          motDePasse
          value={motDePasse}
          onChangeText={(v) => {
            setMotDePasse(v);
            if (erreurs.motDePasse) setErreurs((e) => ({ ...e, motDePasse: undefined }));
          }}
          aide={inscription ? t.compte.motDePasseAide : undefined}
          erreur={erreurs.motDePasse}
          autoComplete={inscription ? 'new-password' : 'current-password'}
          textContentType={inscription ? 'newPassword' : 'password'}
          returnKeyType={inscription ? 'next' : 'done'}
          onSubmitEditing={() => (inscription ? champConfirmation.current?.focus() : envoyer())}
        />
        {inscription && (
          <Champ
            ref={champConfirmation}
            libelle={t.compte.confirmation}
            motDePasse
            value={confirmation}
            onChangeText={(v) => {
              setConfirmation(v);
              if (erreurs.confirmation) setErreurs((e) => ({ ...e, confirmation: undefined }));
            }}
            erreur={erreurs.confirmation}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={envoyer}
          />
        )}

        {inscription && (
          <View style={[styles.donnees, { padding: d.px(espace.m), gap: d.px(espace.s) }]}>
            <ShieldCheck size={d.px(20)} color={couleurs.lien} style={{ marginTop: d.px(2) }} />
            <Text style={[d.typo('legende'), styles.texte, styles.donneesTexte]}>{t.compte.donnees}</Text>
          </View>
        )}

        <Pressable
          onPress={envoyer}
          disabled={enCours}
          accessibilityRole="button"
          accessibilityState={{ disabled: enCours, busy: enCours }}
          style={({ pressed }) => [styles.envoyer, { minHeight: d.hauteurBouton }, (pressed || enCours) && styles.envoyerAppuye]}
        >
          <Text style={[d.typo('sousTitre'), styles.envoyerTexte]}>
            {enCours ? t.compte.enCours : inscription ? t.compte.creer : t.compte.seConnecter}
          </Text>
        </Pressable>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  texte: { color: couleurs.texte },
  secondaire: { color: couleurs.texteSecondaire },
  entete: { alignItems: 'flex-start' },
  pastille: { borderRadius: 999, backgroundColor: couleurs.carte, alignItems: 'center', justifyContent: 'center' },
  onglets: { flexDirection: 'row', padding: 4, borderRadius: rayons.s, backgroundColor: couleurs.carte, gap: 4 },
  onglet: { flex: 1, borderRadius: rayons.s - 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  ongletActif: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: couleurs.trait },
  ongletAppuye: { backgroundColor: couleurs.trait },
  ongletTexte: { color: couleurs.texteSecondaire, textAlign: 'center' },
  ongletTexteActif: { color: couleurs.texte },
  libelle: { color: couleurs.texte },
  saisieLigne: { position: 'relative', justifyContent: 'center' },
  champ: {
    borderWidth: 1,
    borderColor: couleurs.champ,
    borderRadius: rayons.s,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: espace.l,
    fontFamily: polices.texte,
    color: couleurs.texte,
  },
  champErreur: { borderColor: couleurs.erreur, borderWidth: 2 },
  oeil: { position: 'absolute', right: 2, alignItems: 'center', justifyContent: 'center' },
  aide: { color: couleurs.texteSecondaire },
  erreur: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  erreurTexte: { color: couleurs.erreur, flex: 1 },
  donnees: { flexDirection: 'row', alignItems: 'flex-start', borderRadius: rayons.s, backgroundColor: couleurs.carte },
  donneesTexte: { flex: 1 },
  envoyer: { borderRadius: rayons.s, backgroundColor: couleurs.primaire, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  envoyerAppuye: { opacity: 0.85 },
  envoyerTexte: { color: couleurs.surPrimaire },
  section: { borderRadius: rayons.s, borderWidth: 1, borderColor: couleurs.trait, backgroundColor: '#FFFFFF' },
  sectionDanger: { borderColor: '#F1C9C5' },
  ligneInfo: { flexDirection: 'row', gap: 12, alignItems: 'baseline' },
  ligneLibelle: { width: 72 },
  favori: { flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: 1, borderTopColor: couleurs.trait },
  favoriOuvrir: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: rayons.s, paddingHorizontal: 4 },
  favoriRetirer: { alignItems: 'center', justifyContent: 'center', borderRadius: rayons.s },
  secondaireBouton: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rayons.s,
    borderWidth: 1,
    borderColor: couleurs.champ,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  // Suppression : texte rouge sur blanc, puis bouton plein rouge seulement pour la confirmation finale.
  dangerBouton: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rayons.s,
    borderWidth: 1,
    borderColor: couleurs.erreur,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
  },
  dangerAppuye: { backgroundColor: '#FEF3F2' },
  dangerTexte: { color: couleurs.erreur },
  dangerPlein: { borderRadius: rayons.s, backgroundColor: couleurs.erreur, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  dangerPleinTexte: { color: '#FFFFFF' },
});
