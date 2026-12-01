import { useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { couleurs, polices, rayons } from '../theme';
import { useDesign } from '../design';
import { useTextes } from '../i18n';

type Props = {
  photos: string[]; // la couverture d'abord
  alt: string | null; // description de la couverture
  titre: string;
  hauteur: number;
  arrondi: boolean;
};

// Photos d'une offre : on fait glisser du doigt, ou on utilise les flèches (souris, clavier, borne).
export default function GaleriePhotos({ photos, alt, titre, hauteur, arrondi }: Props) {
  const t = useTextes();
  const d = useDesign();
  const defilement = useRef<ScrollViewInstance>(null);
  const [largeur, setLargeur] = useState(0);
  const [index, setIndex] = useState(0);
  const total = photos.length;

  const aller = (i: number) => {
    const cible = Math.max(0, Math.min(total - 1, i));
    setIndex(cible);
    defilement.current?.scrollTo({ x: cible * largeur, animated: true });
  };

  const surDefilement = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (largeur > 0) setIndex(Math.max(0, Math.min(total - 1, Math.round(e.nativeEvent.contentOffset.x / largeur))));
  };

  const libelle = (i: number) => (i === 0 && alt ? alt : t.fiche.photoNumero(i + 1, total, titre));
  const bouton = d.px(44);

  return (
    <View
      style={[styles.cadre, arrondi && styles.arrondi, { height: hauteur }]}
      onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
    >
      <ScrollView
        ref={defilement}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={surDefilement}
        scrollEventThrottle={32}
        accessibilityLabel={t.fiche.photosGalerie(total)}
      >
        {photos.map((url, i) => (
          <Image
            key={url}
            source={{ uri: url }}
            resizeMode="cover"
            accessibilityLabel={libelle(i)}
            style={{ width: largeur, height: hauteur, backgroundColor: couleurs.carte }}
          />
        ))}
      </ScrollView>

      {index > 0 && (
        <Pressable
          onPress={() => aller(index - 1)}
          accessibilityRole="button"
          accessibilityLabel={t.fiche.photoPrecedente}
          style={({ pressed }) => [styles.fleche, { left: d.px(12), width: bouton, height: bouton, borderRadius: bouton / 2, marginTop: -bouton / 2 }, pressed && styles.appui]}
        >
          <ChevronLeft size={d.px(24)} color={couleurs.texte} />
        </Pressable>
      )}
      {index < total - 1 && (
        <Pressable
          onPress={() => aller(index + 1)}
          accessibilityRole="button"
          accessibilityLabel={t.fiche.photoSuivante}
          style={({ pressed }) => [styles.fleche, { right: d.px(12), width: bouton, height: bouton, borderRadius: bouton / 2, marginTop: -bouton / 2 }, pressed && styles.appui]}
        >
          <ChevronRight size={d.px(24)} color={couleurs.texte} />
        </Pressable>
      )}

      <View
        style={[styles.compteur, { right: d.px(12), bottom: d.px(12), paddingHorizontal: d.px(10), paddingVertical: d.px(4) }]}
        accessibilityLiveRegion="polite"
        accessibilityLabel={t.fiche.photoNumero(index + 1, total, titre)}
      >
        <Text style={[d.typo('legende'), styles.compteurTexte]}>
          {index + 1} / {total}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cadre: { width: '100%', overflow: 'hidden', backgroundColor: couleurs.carte },
  arrondi: { borderRadius: rayons.m },
  fleche: {
    position: 'absolute',
    top: '50%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 253, 248, 0.92)',
  },
  appui: { opacity: 0.8 },
  compteur: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(8, 43, 56, 0.82)' },
  compteurTexte: { color: '#FFFDF8', fontFamily: polices.texteMoyen, fontVariant: ['tabular-nums'] },
});
