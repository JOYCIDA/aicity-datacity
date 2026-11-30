import { useRef, useState, type ComponentRef, type Ref } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, type TextInputProps } from 'react-native';
import { AlertCircle, Eye, EyeOff, LogOut, ShieldCheck, UserRound } from 'lucide-react-native';
import { Bouton, Message, Page, useDesign } from '../design';
import { ErreurApi } from '../api/client';
import { CompteNonCitoyen, useCompte } from '../compte';
import { useTextes } from '../i18n';
import { couleurs, espace, polices, rayons } from '../theme';

type Props = {
  onTerminer: () => void; // retour à l'accueil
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
export default function EcranCompte({ onTerminer }: Props) {
  const d = useDesign();
  const t = useTextes();
  const { compte, connecter, inscrire, deconnecter } = useCompte();
  const [mode, setMode] = useState<Mode>('connexion');
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreurs, setErreurs] = useState<Erreurs>({});
  const [probleme, setProbleme] = useState<string | null>(null);
  const [succes, setSucces] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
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

  // Compte ouvert : rappel de l'adresse, continuer ou se déconnecter.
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
              setSucces(null);
              setProbleme(null);
              setEmail('');
              setMode('connexion');
            }}
          />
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
});
