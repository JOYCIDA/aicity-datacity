import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarPlus, Navigation, Share2, Heart, Flag } from 'lucide-react-native';
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  Linking,
  Platform,
  Share,
  StyleSheet,
} from 'react-native';
import { Activite } from '../types/activite';
import { couleurs, espace, LARGEUR_LECTURE, polices, rayons } from '../theme';
import { formaterPrix, formaterDistance, SEP } from '../utils/format';
import { ICONES_CATEGORIE } from '../components/Icones';
import MentionFrancais from '../components/MentionFrancais';
import MentionSponsorise from '../components/MentionSponsorise';
import { useTextes } from '../i18n';
import { useCompte } from '../compte';
import { useDesign } from '../design';
import BoutonTerminer from '../components/BoutonTerminer';
import GaleriePhotos from '../components/GaleriePhotos';
import QrCode from '../components/QrCode';
import { creneauAgenda, evenementQr, fichierIcs, lienGoogleAgenda, nomFichierIcs } from '../utils/agenda';

type Props = {
  activite: Activite;
  onSignaler: () => void;
  onTerminer: () => void;
};

// Sur le web, le partage n'existe que si le navigateur le propose.
const PARTAGE_DISPONIBLE =
  Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');

// Une ligne d'information : libellé à gauche, valeur à droite, séparées par un trait fin.
function Ligne({ libelle, valeur }: { libelle: string; valeur: string }) {
  const d = useDesign();
  return (
    <View
      style={[styles.ligne, { paddingVertical: d.px(espace.m), gap: d.px(espace.l) }]}
      accessible
      accessibilityLabel={`${libelle} : ${valeur}`}
    >
      <Text style={[d.typo('corps'), styles.secondaire, { width: d.px(112) }]}>{libelle}</Text>
      <Text style={[d.typo('corpsFort'), styles.ligneValeur]}>{valeur}</Text>
    </View>
  );
}

export default function EcranFiche({ activite, onSignaler, onTerminer }: Props) {
  const t = useTextes();
  const d = useDesign();
  // Favoris : seulement avec un compte ouvert (compte facultatif, sur téléphone).
  const { compte, estFavori, basculerFavori } = useCompte();
  const favori = estFavori(activite.id);
  const [messageFavori, setMessageFavori] = useState<string | null>(null);
  const basculer = async () => {
    setMessageFavori(null);
    try {
      await basculerFavori(activite.id);
      setMessageFavori(favori ? t.favoris.retire : t.favoris.ajoute);
    } catch {
      setMessageFavori(t.favoris.erreur);
    }
  };
  const large = d.mode === 'bureau';
  const IconeCategorie = ICONES_CATEGORIE[activite.categorie];
  const itineraire = `https://www.google.com/maps/dir/?api=1&destination=${activite.lat},${activite.lng}&travelmode=walking`;
  const hauteurPhoto = large ? 420 : d.mode === 'borne' ? 640 : 280;
  // Sur téléphone et borne, la photo va d'un bord à l'autre ; le texte garde une marge.
  const marge = large ? 0 : d.px(espace.xl);
  // Paragraphes limités à une largeur de lecture confortable (~70 caractères).
  const lecture = { maxWidth: d.px(LARGEUR_LECTURE) };

  // Créneau calculé une fois à l'ouverture de la fiche : départ maintenant, arrivée après le trajet.
  const creneau = useMemo(() => creneauAgenda(activite), [activite]);
  const heure = (x: Date) => x.toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit' });
  const libelleCreneau = `${creneau.debut.toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long' })}, ${heure(creneau.debut)} – ${heure(creneau.fin)}`;

  const ajouterAgenda = () => {
    if (Platform.OS === 'web') {
      // Fichier .ics : le téléphone ou l'ordinateur propose de l'ouvrir dans son agenda.
      const blob = new Blob([fichierIcs(activite, creneau, t.fiche.agendaNote)], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const lien = document.createElement('a');
      lien.href = url;
      lien.download = nomFichierIcs(activite);
      document.body.appendChild(lien);
      lien.click();
      lien.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } else {
      Linking.openURL(lienGoogleAgenda(activite, creneau, t.fiche.agendaNote));
    }
  };

  const partager = async () => {
    try {
      await Share.share({
        title: activite.titre,
        message: `${t.fiche.partageMessage(activite.titre, activite.lieu, activite.horaires)} ${itineraire}`,
        url: activite.source_url ?? itineraire,
      });
    } catch {
      // Partage annulé ou indisponible : rien à faire.
    }
  };

  const action = (
    <View style={[large && styles.actionLarge, { padding: large ? d.px(espace.xl) : 0, gap: d.px(espace.l) }]}>
      <View style={{ gap: d.px(espace.xs) }}>
        <Text style={[d.typo('titre'), styles.texte]}>{formaterPrix(activite.prix, t)}</Text>
        <Text style={[d.typo('corps'), styles.secondaire]}>
          {t.aPied(activite.trajet_min)}
          {SEP}
          {formaterDistance(activite.distance_m, t)}
        </Text>
      </View>
      {/* Sur la borne, personne ne part avec l'écran : l'itinéraire passe sur le téléphone par QR code. */}
      {d.mode === 'borne' ? (
        <View style={[styles.qr, { padding: d.px(espace.l), gap: d.px(espace.l) }]}>
          <QrCode valeur={itineraire} taille={d.px(168)} accessibilityLabel={t.fiche.qrA11y} />
          <View style={[styles.qrTextes, { gap: d.px(espace.xs) }]}>
            <View style={[styles.qrTitre, { gap: d.px(espace.s) }]}>
              <Navigation size={d.px(20)} color={couleurs.lien} />
              <Text style={[d.typo('sousTitre'), styles.texte]}>{t.fiche.qrTitre}</Text>
            </View>
            <Text style={[d.typo('corps'), styles.secondaire]}>{t.fiche.qrTexte}</Text>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={() => Linking.openURL(itineraire)}
          accessibilityRole="link"
          accessibilityLabel={t.fiche.yAllerA11y}
          style={({ pressed }) => [styles.yAller, { minHeight: d.px(56), gap: d.px(espace.s) }, pressed && styles.appuye]}
        >
          <Navigation size={d.px(20)} color={couleurs.surPrimaire} />
          <Text style={[d.typo('sousTitre'), styles.yAllerTexte]}>{t.fiche.yAller}</Text>
        </Pressable>
      )}
      {d.mode === 'borne' ? (
        <View style={[styles.qr, { padding: d.px(espace.l), gap: d.px(espace.l) }]}>
          <QrCode valeur={evenementQr(activite, creneau)} taille={d.px(168)} accessibilityLabel={t.fiche.qrAgendaA11y} />
          <View style={[styles.qrTextes, { gap: d.px(espace.xs) }]}>
            <View style={[styles.qrTitre, { gap: d.px(espace.s) }]}>
              <CalendarPlus size={d.px(20)} color={couleurs.lien} />
              <Text style={[d.typo('sousTitre'), styles.texte]}>{t.fiche.qrAgendaTitre}</Text>
            </View>
            <Text style={[d.typo('corps'), styles.secondaire]}>{t.fiche.qrAgendaTexte(libelleCreneau)}</Text>
          </View>
        </View>
      ) : (
        <Pressable
          onPress={ajouterAgenda}
          accessibilityRole="button"
          accessibilityLabel={`${t.fiche.agendaA11y} (${libelleCreneau})`}
          style={({ pressed }) => [styles.secondaireBouton, { minHeight: d.px(48), gap: d.px(espace.s) }, pressed && styles.appuye]}
        >
          <CalendarPlus size={d.px(18)} color={couleurs.texte} />
          <Text style={[d.typo('corpsFort'), styles.texte]}>{t.fiche.agenda}</Text>
        </Pressable>
      )}
      {compte && (
        <Pressable
          onPress={basculer}
          accessibilityRole="button"
          accessibilityState={{ selected: favori }}
          accessibilityLabel={favori ? t.favoris.retirer : t.favoris.ajouter}
          style={({ pressed }) => [styles.secondaireBouton, { minHeight: d.px(48), gap: d.px(espace.s) }, pressed && styles.appuye]}
        >
          <Heart size={d.px(18)} color={favori ? couleurs.erreur : couleurs.texte} fill={favori ? couleurs.erreur : 'none'} />
          <Text style={[d.typo('corpsFort'), styles.texte]}>{favori ? t.favoris.retirer : t.favoris.ajouter}</Text>
        </Pressable>
      )}
      {messageFavori && (
        <Text accessibilityLiveRegion="polite" style={[d.typo('legende'), styles.secondaire, { textAlign: 'center' }]}>
          {messageFavori}
        </Text>
      )}
      {PARTAGE_DISPONIBLE && (
        <Pressable
          onPress={partager}
          accessibilityRole="button"
          accessibilityLabel={t.fiche.partager}
          style={({ pressed }) => [styles.secondaireBouton, { minHeight: d.px(48), gap: d.px(espace.s) }, pressed && styles.appuye]}
        >
          <Share2 size={d.px(18)} color={couleurs.texte} />
          <Text style={[d.typo('corpsFort'), styles.texte]}>{t.fiche.partager}</Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <ScrollView style={styles.ecran} contentContainerStyle={[styles.page, large && { padding: d.px(espace.xxl) }]}>
      <View style={[styles.colonne, large && styles.colonneLarge]}>
        <View>
          {activite.photos.length > 1 ? (
            <GaleriePhotos
              photos={activite.photos}
              alt={activite.photo_alt}
              titre={activite.titre}
              hauteur={hauteurPhoto}
              arrondi={large}
            />
          ) : activite.photo_url ? (
            <Image
              source={{ uri: activite.photo_url }}
              resizeMode="cover"
              accessibilityLabel={activite.photo_alt ?? t.fiche.photo(activite.titre)}
              style={[styles.photo, large && styles.photoLarge, { height: hauteurPhoto }]}
            />
          ) : (
            <View style={[styles.photo, large && styles.photoLarge, styles.sansPhoto, { height: hauteurPhoto }]}>
              {IconeCategorie && <IconeCategorie size={d.px(56)} color={couleurs.texteSecondaire} />}
            </View>
          )}
          {activite.photo_credit && (
            <Text style={[d.typo('legende'), styles.credit, { marginHorizontal: marge, marginTop: d.px(espace.s) }]}>
              {t.fiche.credit(activite.photo_credit)}
            </Text>
          )}
        </View>

        <View style={[large && styles.corpsLarge, { paddingHorizontal: marge, marginTop: d.px(espace.xl) }]}>
          <View style={styles.principal}>
            <View style={[styles.categorie, { gap: d.px(espace.s), marginBottom: d.px(espace.s) }]}>
              <Text style={[d.typo('legende'), styles.categorieTexte]}>{activite.categorieLibelle}</Text>
              {activite.non_traduit && <MentionFrancais />}
              {activite.sponsorise && <MentionSponsorise />}
            </View>
            <Text accessibilityRole="header" style={[d.typo('affiche'), styles.texte, lecture]}>
              {activite.titre}
            </Text>
            <Text style={[d.typo('corps'), styles.secondaire, { marginTop: d.px(espace.s) }]}>{activite.lieu}</Text>

            <View style={[styles.pourquoi, lecture, { marginTop: d.px(espace.xl), padding: d.px(espace.l), gap: d.px(espace.xs) }]}>
              <Text style={[d.typo('corpsFort'), styles.pourquoiTitre]}>{t.fiche.pourquoi}</Text>
              <Text style={[d.typo('corps'), styles.texte]}>{activite.explication}</Text>
            </View>

            {!large && <View style={{ marginTop: d.px(espace.xl) }}>{action}</View>}

            <View style={[styles.lignes, lecture, { marginTop: d.px(espace.xxl) }]}>
              <Ligne libelle={t.fiche.lieu} valeur={activite.adresse ?? activite.lieu} />
              <Ligne libelle={t.fiche.horaire} valeur={activite.horaires} />
            </View>

            {activite.description && (
              <View style={[lecture, { marginTop: d.px(espace.xxl), gap: d.px(espace.s) }]}>
                <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
                  {t.fiche.description}
                </Text>
                <Text style={[d.typo('corps'), styles.texte]}>{activite.description}</Text>
              </View>
            )}

            <View style={[styles.pied, { marginTop: d.px(espace.xxl), gap: d.px(espace.m) }]}>
              {activite.source_url && (
                <Pressable
                  onPress={() => Linking.openURL(activite.source_url!)}
                  accessibilityRole="link"
                  accessibilityLabel={t.fiche.voirSur(activite.source)}
                  style={styles.lien}
                >
                  <Text style={[d.typo('corpsFort'), styles.lienTexte]}>{t.fiche.voirSur(activite.source)}</Text>
                  <ArrowUpRight size={d.px(18)} color={couleurs.texte} />
                </Pressable>
              )}
              <Pressable onPress={onSignaler} accessibilityRole="button" accessibilityLabel={t.fiche.signaler} style={styles.lien}>
                <Flag size={d.px(18)} color={couleurs.texte} />
                <Text style={[d.typo('corpsFort'), styles.lienTexte]}>{t.fiche.signaler}</Text>
              </Pressable>
              <Text style={[d.typo('legende'), styles.secondaire]}>{t.sourceMaj(activite.source, activite.date_maj)}</Text>
              <BoutonTerminer onPress={onTerminer} />
            </View>
          </View>

          {large && <View style={styles.cote}>{action}</View>}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: couleurs.fond },
  page: { paddingBottom: espace.xxxl },
  colonne: { width: '100%' },
  colonneLarge: { maxWidth: 1120, alignSelf: 'center' },
  photo: { width: '100%', backgroundColor: couleurs.carte },
  photoLarge: { borderRadius: rayons.m },
  sansPhoto: { alignItems: 'center', justifyContent: 'center' },
  credit: { color: couleurs.texteSecondaire, textAlign: 'right' },
  corpsLarge: { flexDirection: 'row', alignItems: 'flex-start', gap: espace.xxxl },
  principal: { flex: 1 },
  cote: { width: 340 },
  categorie: { flexDirection: 'row', alignItems: 'center' },
  categorieTexte: { fontFamily: polices.texteMoyen, color: couleurs.texteSecondaire },
  secondaire: { color: couleurs.texteSecondaire },
  texte: { color: couleurs.texte },
  pourquoi: { backgroundColor: couleurs.carte, borderRadius: rayons.s },
  pourquoiTitre: { fontFamily: polices.titre, color: couleurs.texte },
  lignes: { borderTopWidth: 1, borderColor: couleurs.trait },
  ligne: { flexDirection: 'row', borderBottomWidth: 1, borderColor: couleurs.trait },
  ligneValeur: { flex: 1, color: couleurs.texte, fontVariant: ['tabular-nums'] },
  actionLarge: { borderWidth: 1, borderColor: couleurs.trait, borderRadius: rayons.m, backgroundColor: '#FFFFFF' },
  yAller: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rayons.s,
    backgroundColor: couleurs.primaire,
    paddingHorizontal: espace.xl,
  },
  yAllerTexte: { color: couleurs.surPrimaire },
  qr: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: couleurs.trait, borderRadius: rayons.s, backgroundColor: '#FFFFFF' },
  qrTextes: { flex: 1 },
  qrTitre: { flexDirection: 'row', alignItems: 'center' },
  secondaireBouton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: rayons.s,
    borderWidth: 1,
    borderColor: couleurs.trait,
    paddingHorizontal: espace.xl,
  },
  appuye: { opacity: 0.85 },
  pied: { alignItems: 'flex-start' },
  lien: { flexDirection: 'row', alignItems: 'center', gap: espace.xs, minHeight: 44 },
  lienTexte: { color: couleurs.texte, textDecorationLine: 'underline' },
});
