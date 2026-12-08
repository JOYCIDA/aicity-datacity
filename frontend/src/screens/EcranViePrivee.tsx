import { View, Text, StyleSheet } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { Bouton, Page, useDesign } from '../design';
import { useTextes } from '../i18n';
import { couleurs, espace } from '../theme';

type Props = {
  onRetour: () => void; // retour à l'accueil
};

// « Données et vie privée » : ce que l'appli utilise et ce qu'elle ne fait jamais.
// Chaque phrase doit rester vraie côté serveur (backend/) : à mettre à jour si le backend change.
export default function EcranViePrivee({ onRetour }: Props) {
  const t = useTextes();
  const d = useDesign();
  return (
    <Page pied={<Bouton libelle={t.viePrivee.retour} onPress={onRetour} icone={null} variante="secondaire" />}>
      <View style={{ gap: d.px(espace.l) }}>
        <View style={[styles.entete, { gap: d.px(espace.s) }]}>
          <ShieldCheck size={d.px(28)} color={couleurs.lien} />
          <Text accessibilityRole="header" style={[d.typo('affiche'), styles.texte, styles.titre]}>
            {t.viePrivee.titre}
          </Text>
        </View>
        <Text style={[d.typo('corps'), styles.secondaire]}>{t.viePrivee.intro}</Text>

        {t.viePrivee.sections.map((s) => (
          <View key={s.titre} style={{ gap: d.px(espace.xs) }}>
            <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
              {s.titre}
            </Text>
            <Text style={[d.typo('corps'), styles.secondaire]}>{s.texte}</Text>
          </View>
        ))}

        <Text style={[d.typo('legende'), styles.secondaire]}>{t.viePrivee.edition}</Text>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  entete: { flexDirection: 'row', alignItems: 'center' },
  titre: { flexShrink: 1 },
  texte: { color: couleurs.texte },
  secondaire: { color: couleurs.texteSecondaire },
});
