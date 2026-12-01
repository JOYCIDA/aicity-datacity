import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react-native';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import AiCityLogo from '../components/AiCityLogo';
import CitySkyline from '../components/CitySkyline';
import { RETOUR_ACCUEIL_SECONDES } from '../config';
import { sombre, rayons } from '../theme';
import { useDesign } from '../design';
import { useTextes } from '../i18n';
import { useCompte } from '../compte';

type Props = {
  onAccueil: () => void;
};

export default function EcranFin({ onAccueil }: Props) {
  const t = useTextes();
  // Sur la borne, tout est agrandi pour être lu à un mètre, comme les autres écrans.
  const d = useDesign();
  const cercle = d.px(88);
  // Avec un compte ouvert, on ne prétend pas que tout est effacé.
  const { compte } = useCompte();
  const [reste, setReste] = useState(RETOUR_ACCUEIL_SECONDES);

  useEffect(() => {
    if (reste === 0) {
      onAccueil();
      return;
    }
    const minuteur = setTimeout(() => setReste(reste - 1), 1000);
    return () => clearTimeout(minuteur);
  }, [reste, onAccueil]);

  return (
    <View style={styles.ecran}>
      <ScrollView contentContainerStyle={[styles.page, { padding: d.px(16), gap: d.px(16) }]}>
        <AiCityLogo size="md" dark />

        <Text accessibilityRole="header" style={[d.typo('affiche'), styles.titre]}>
          {t.fin.titre}
        </Text>
        <Text style={[d.typo('corps'), styles.texte, { maxWidth: d.px(460) }]}>
          {compte ? t.fin.texteCompte : d.mode === 'borne' ? t.fin.texte : t.fin.texteAppli}
        </Text>

        {/* Le lecteur d'écran n'annonce pas chaque seconde : seulement le texte complet. */}
        <View
          style={[styles.compteur, { width: cercle, height: cercle, borderRadius: cercle / 2, marginTop: d.px(8) }]}
          accessible accessibilityLabel={t.fin.retourAuto(reste)}>
          <Text style={[d.typo('affiche'), styles.compteurChiffre]}>{reste}</Text>
        </View>
        <Text style={[d.typo('corps'), styles.retourAuto]} importantForAccessibility="no-hide-descendants">
          {t.fin.retourAuto(reste)}
        </Text>

        <Pressable
          onPress={onAccueil}
          accessibilityRole="button"
          accessibilityLabel={t.fin.revenir}
          style={[styles.bouton, { minHeight: d.px(64), paddingHorizontal: d.px(32), marginTop: d.px(8) }]}
        >
          <Text style={[d.typo('sousTitre'), styles.boutonTexte]}>{t.fin.revenir}</Text>
        </Pressable>

        <View style={[styles.badge, { gap: d.px(8), paddingHorizontal: d.px(16), paddingVertical: d.px(10) }]}>
          <ShieldCheck size={d.px(18)} color={sombre.primaire} />
          <Text style={[d.typo('legende'), styles.badgeTexte]}>{compte ? t.fin.badgeCompte : t.fin.badge}</Text>
        </View>
      </ScrollView>

      <CitySkyline />
    </View>
  );
}

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: sombre.fond },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  titre: { color: sombre.texte, textAlign: 'center' },
  texte: { color: sombre.texteSecondaire, textAlign: 'center' },
  compteur: {
    borderWidth: 3,
    borderColor: sombre.primaire,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compteurChiffre: { color: sombre.texte, fontVariant: ['tabular-nums'] },
  retourAuto: {
    color: sombre.texteSecondaire,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  bouton: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: rayons.s,
    backgroundColor: sombre.primaire,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boutonTexte: { color: sombre.surPrimaire },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: rayons.s,
    backgroundColor: sombre.carte,
  },
  badgeTexte: { flexShrink: 1, color: sombre.texteSecondaire },
});
