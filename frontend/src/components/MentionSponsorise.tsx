import { Megaphone } from 'lucide-react-native';
import { View, Text, StyleSheet } from 'react-native';
import { colors } from '../theme/tokens';
import { polices, typo } from '../theme';
import { useTextes } from '../i18n';

// Offre mise en avant par l'administration à la demande d'un établissement : on le dit clairement,
// comme toute publicité (icône + texte, jamais la couleur seule).
export default function MentionSponsorise() {
  const t = useTextes();
  return (
    <View style={styles.mention} accessible accessibilityLabel={t.sponsoriseA11y}>
      <Megaphone size={14} color={colors.night} />
      <Text style={styles.texte}>{t.sponsorise}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mention: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: colors.muted,
    borderWidth: 1,
    borderColor: colors.border,
  },
  texte: { ...typo.legende, fontFamily: polices.texteMoyen, color: colors.night },
});
