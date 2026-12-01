import { useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { Ban, CalendarX, Clock, Euro, Flag, MapPinOff, MessageCircleQuestion, ShieldCheck, type LucideIcon } from 'lucide-react-native';
import BoutonChoix from '../components/BoutonChoix';
import { Bouton, Message, Page, useDesign } from '../design';
import { ErreurApi, signalerOffre } from '../api/client';
import { useTextes } from '../i18n';
import { Activite } from '../types/activite';
import { MotifSignalement } from '../types/signalement';
import { couleurs, espace, polices, rayons } from '../theme';

// Limite du backend (backend/src/schemas/signalement.schema.ts).
const COMMENTAIRE_MAX = 500;

const MOTIFS: { valeur: MotifSignalement; icone: LucideIcon }[] = [
  { valeur: 'HORAIRES_ERRONES', icone: Clock },
  { valeur: 'PRIX_ERRONE', icone: Euro },
  { valeur: 'LIEU_INCORRECT', icone: MapPinOff },
  { valeur: 'ANNULEE', icone: CalendarX },
  { valeur: 'CONTENU_INAPPROPRIE', icone: Ban },
  { valeur: 'AUTRE', icone: MessageCircleQuestion },
];

type Props = {
  activite: Activite;
  onRetour: () => void; // retour à la fiche
};

export default function EcranSignalement({ activite, onRetour }: Props) {
  const t = useTextes();
  const d = useDesign();
  const [motif, setMotif] = useState<MotifSignalement | undefined>();
  const [commentaire, setCommentaire] = useState('');
  const [aEssaye, setAEssaye] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoye, setEnvoye] = useState(false);
  const enCours = useRef(false); // évite un double envoi sur un double appui
  const [envoiEnCours, setEnvoiEnCours] = useState(false);

  const envoyer = async () => {
    if (enCours.current) return;
    if (!motif) {
      setAEssaye(true);
      return;
    }
    enCours.current = true;
    setEnvoiEnCours(true);
    setErreur(null);
    try {
      await signalerOffre(activite.id, motif, commentaire.trim());
      setEnvoye(true);
    } catch (e) {
      // 404 : l'offre n'est plus proposée (expirée ou retirée entre-temps).
      setErreur(e instanceof ErreurApi && e.statut === 404 ? t.signalement.introuvable : e instanceof ErreurApi ? e.message : t.erreurs.generique);
    } finally {
      enCours.current = false;
      setEnvoiEnCours(false);
    }
  };

  if (envoye) {
    return (
      <Page pied={<Bouton libelle={t.signalement.retour} onPress={onRetour} icone={null} />}>
        <View style={{ gap: d.px(espace.m) }}>
          <Text accessibilityRole="header" style={[d.typo('affiche'), styles.texte]}>
            {t.signalement.merciTitre}
          </Text>
          <Message type="succes" texte={t.signalement.merciTexte(activite.titre)} />
          <Text style={[d.typo('corps'), styles.secondaire]}>{t.signalement.merciSuite}</Text>
        </View>
      </Page>
    );
  }

  return (
    <Page
      pied={
        // L'erreur d'envoi reste visible au-dessus des boutons, même sans faire défiler.
        <View style={styles.pied}>
          {erreur && <Message type="erreur" texte={erreur} />}
          <View style={styles.boutons}>
            <Bouton libelle={t.signalement.annuler} onPress={onRetour} icone={null} variante="secondaire" />
            <Bouton
              libelle={envoiEnCours ? t.signalement.envoiEnCours : t.signalement.envoyer}
              onPress={envoyer}
              icone={null}
            />
          </View>
        </View>
      }
    >
      <View style={{ gap: d.px(espace.s), marginBottom: d.px(espace.xl) }}>
        <View style={styles.surtitre}>
          <Flag size={d.px(16)} color={couleurs.texteSecondaire} />
          <Text style={[d.typo('legende'), styles.surtitreTexte]}>{t.signalement.surtitre}</Text>
        </View>
        <Text accessibilityRole="header" style={[d.typo('affiche'), styles.texte]}>
          {t.signalement.titre}
        </Text>
        <Text style={[d.typo('corps'), styles.secondaire]}>{t.signalement.aPropos(activite.titre)}</Text>
      </View>

      <Text nativeID="question-motif" style={[d.typo('sousTitre'), styles.texte, { marginBottom: d.px(espace.s) }]}>
        {t.signalement.question}
      </Text>
      <View accessibilityRole="radiogroup" accessibilityLabelledBy="question-motif">
        {MOTIFS.map((m) => (
          <BoutonChoix
            key={m.valeur}
            libelle={t.signalement.motifs[m.valeur]}
            icone={m.icone}
            selectionne={motif === m.valeur}
            onPress={() => {
              setMotif(m.valeur);
              setErreur(null);
            }}
          />
        ))}
      </View>
      {aEssaye && !motif && <Message type="erreur" texte={t.signalement.choisir} />}

      <View style={{ marginTop: d.px(espace.xl), gap: d.px(espace.xs) }}>
        <Text nativeID="libelle-precisions" style={[d.typo('corpsFort'), styles.texte]}>
          {t.signalement.precisions}
        </Text>
        <TextInput
          value={commentaire}
          onChangeText={setCommentaire}
          multiline
          maxLength={COMMENTAIRE_MAX}
          accessibilityLabel={t.signalement.precisions}
          accessibilityLabelledBy="libelle-precisions"
          accessibilityHint={t.signalement.precisionsAide}
          placeholder={t.signalement.exemple}
          placeholderTextColor={couleurs.texteSecondaire}
          style={[styles.champ, { minHeight: d.px(112), fontSize: d.typo('corps').fontSize, padding: d.px(espace.m) }]}
        />
        <View style={styles.ligneAide}>
          <Text style={[d.typo('legende'), styles.secondaire, { flex: 1 }]}>{t.signalement.precisionsAide}</Text>
          <Text style={[d.typo('legende'), styles.secondaire, styles.chiffres]} importantForAccessibility="no">
            {commentaire.length}/{COMMENTAIRE_MAX}
          </Text>
        </View>
      </View>

      <View style={[styles.anonyme, { marginTop: d.px(espace.l) }]}>
        <ShieldCheck size={d.px(18)} color={couleurs.lien} />
        <Text style={[d.typo('legende'), styles.secondaire, { flex: 1 }]}>{t.signalement.anonyme}</Text>
      </View>

    </Page>
  );
}

const styles = StyleSheet.create({
  texte: { color: couleurs.texte },
  secondaire: { color: couleurs.texteSecondaire },
  surtitre: { flexDirection: 'row', alignItems: 'center', gap: espace.xs },
  surtitreTexte: { fontFamily: polices.texteMoyen, color: couleurs.texteSecondaire },
  champ: {
    borderWidth: 1,
    borderColor: couleurs.champ,
    borderRadius: rayons.s,
    backgroundColor: '#FFFFFF',
    fontFamily: polices.texte,
    color: couleurs.texte,
    textAlignVertical: 'top',
  },
  ligneAide: { flexDirection: 'row', gap: espace.m },
  chiffres: { fontVariant: ['tabular-nums'] },
  pied: { flex: 1, gap: espace.s },
  boutons: { flexDirection: 'row', justifyContent: 'flex-end', gap: espace.m },
  anonyme: { flexDirection: 'row', alignItems: 'center', gap: espace.s },
});
