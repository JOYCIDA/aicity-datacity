import { View, Text, StyleSheet } from 'react-native';
import { FileText, Scale, ShieldCheck } from 'lucide-react-native';
import { Bouton, Page, useDesign } from '../design';
import { useTextes } from '../i18n';
import { couleurs, espace } from '../theme';

// Les pages d'information du pied de l'accueil.
export type PageInfo = 'viePrivee' | 'mentions' | 'cgu';

const ICONES = { viePrivee: ShieldCheck, mentions: Scale, cgu: FileText };

type Props = {
  page: PageInfo;
  onRetour: () => void; // retour à l'accueil
};

// Une page de texte : titre, introduction, sections, ligne finale.
// Chaque phrase doit rester vraie (serveur, hébergement, contact) : à mettre à jour si cela change.
export default function EcranInfo({ page, onRetour }: Props) {
  const t = useTextes();
  const d = useDesign();
  const contenu = t[page];
  const Icone = ICONES[page];
  return (
    <Page pied={<Bouton libelle={t.viePrivee.retour} onPress={onRetour} icone={null} variante="secondaire" />}>
      <View style={{ gap: d.px(espace.l) }}>
        <View style={[styles.entete, { gap: d.px(espace.s) }]}>
          <Icone size={d.px(28)} color={couleurs.lien} />
          <Text accessibilityRole="header" style={[d.typo('affiche'), styles.texte, styles.titre]}>
            {contenu.titre}
          </Text>
        </View>
        <Text style={[d.typo('corps'), styles.secondaire]}>{contenu.intro}</Text>

        {contenu.sections.map((s) => (
          <View key={s.titre} style={{ gap: d.px(espace.xs) }}>
            <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
              {s.titre}
            </Text>
            <Text selectable style={[d.typo('corps'), styles.secondaire]}>{s.texte}</Text>
          </View>
        ))}

        <Text style={[d.typo('legende'), styles.secondaire]}>{contenu.edition}</Text>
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
