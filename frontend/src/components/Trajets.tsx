import { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import {
  Bike,
  Bus,
  Car,
  ChevronRight,
  Footprints,
  TrainFront,
  TrainFrontTunnel,
  TramFront,
  type LucideIcon,
} from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { chargerTrajets, type EtapeTrajet, type ModeTrajet, type TrajetApi } from '../api/client';
import { useDesign } from '../design';
import { useTextes } from '../i18n';
import { couleurs, espace, rayons } from '../theme';

// Les 4 façons d'y aller, dans l'ordre affiché, avec le mode correspondant de Google Maps.
const MODES: { mode: ModeTrajet; icone: LucideIcon; google: string }[] = [
  { mode: 'TRANSPORTS', icone: TrainFrontTunnel, google: 'transit' },
  { mode: 'VOITURE', icone: Car, google: 'driving' },
  { mode: 'VELO', icone: Bike, google: 'bicycling' },
  { mode: 'PIED', icone: Footprints, google: 'walking' },
];

const ICONES_ETAPE: Record<string, LucideIcon> = {
  METRO: TrainFrontTunnel,
  RER: TrainFront,
  TRAIN: TrainFront,
  TRAM: TramFront,
  BUS: Bus,
};

// Texte lisible sur la couleur d'une ligne : foncé sur les couleurs claires (métro 1, jaune), blanc sinon.
function texteSur(fond: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(fond);
  if (!m) return '#FFFFFF';
  const n = parseInt(m[1], 16);
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? couleurs.texte : '#FFFFFF';
}

// Itinéraire Google Maps depuis la position du téléphone (pas d'origine : Google prend la position actuelle).
export function lienItineraire(lat: number, lng: number, google = 'transit') {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=${google}`;
}

// Position réelle du téléphone, seulement si l'accès est déjà autorisé (aucune nouvelle demande ici).
async function positionTelephone() {
  try {
    const { granted } = await Location.getForegroundPermissionsAsync();
    if (!granted) return null;
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { latitude: coords.latitude, longitude: coords.longitude };
  } catch {
    return null;
  }
}

type Props = {
  lat: number;
  lng: number;
  interactif: boolean; // false sur la borne : on ne part pas avec l'écran, les lignes ne s'ouvrent pas
};

// « Comment y aller » : temps en transports (avec les lignes), voiture, vélo et à pied, calculés par le
// backend depuis la position du téléphone. Sans réponse du backend, chaque mode ouvre Google Maps.
export default function Trajets({ lat, lng, interactif }: Props) {
  const t = useTextes();
  const d = useDesign();
  const [trajets, setTrajets] = useState<TrajetApi[] | null>(null);
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let annule = false;
    (async () => {
      const depart = await positionTelephone();
      let reponse: TrajetApi[] | null = null;
      if (depart) reponse = await chargerTrajets(depart, { latitude: lat, longitude: lng }).catch(() => null);
      if (!annule) {
        setTrajets(reponse && reponse.length ? reponse : null);
        setChargement(false);
      }
    })();
    return () => {
      annule = true;
    };
  }, [lat, lng]);

  const duree = (minutes: number) =>
    minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${String(minutes % 60).padStart(2, '0')}` : ''}`;

  const etapeVisible = (e: EtapeTrajet) => e.type !== 'PIED' && e.ligne;

  return (
    <View style={{ gap: d.px(espace.s) }}>
      <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte]}>
        {t.trajets.titre}
      </Text>
      {!trajets && !chargement && interactif && (
        <Text style={[d.typo('legende'), styles.secondaire]}>{t.trajets.aide}</Text>
      )}

      <View style={styles.cadre}>
        {MODES.map(({ mode, icone: Icone, google }, i) => {
          const trajet = trajets?.find((x) => x.mode === mode);
          const etapes = trajet?.etapes?.filter(etapeVisible) ?? [];
          const libelle = t.trajets[mode];
          const temps = trajet ? duree(trajet.minutes) : null;
          const contenu = (
            <>
              <Icone size={d.px(22)} color={couleurs.lien} />
              <View style={[styles.milieu, { gap: d.px(espace.xs) }]}>
                <Text style={[d.typo('corpsFort'), styles.texte]}>{libelle}</Text>
                {etapes.length > 0 && (
                  <View style={[styles.etapes, { gap: d.px(6) }]}>
                    {etapes.map((e, k) => {
                      const IconeEtape = ICONES_ETAPE[e.type] ?? Bus;
                      const fond = e.couleur ?? couleurs.texte;
                      const encre = texteSur(fond);
                      return (
                        <View
                          key={k}
                          style={[styles.ligne, { backgroundColor: fond, paddingHorizontal: d.px(8), paddingVertical: d.px(2), gap: d.px(4) }]}
                        >
                          <IconeEtape size={d.px(14)} color={encre} />
                          <Text style={[d.typo('legende'), styles.ligneTexte, { color: encre }]}>{e.ligne}</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
                {etapes[0]?.direction && (
                  <Text style={[d.typo('legende'), styles.secondaire]}>{t.trajets.direction(etapes[0].ligne!, etapes[0].direction)}</Text>
                )}
              </View>
              {temps ? (
                <Text style={[d.typo('sousTitre'), styles.texte, styles.chiffres]}>{temps}</Text>
              ) : chargement ? (
                <Text style={[d.typo('legende'), styles.secondaire]}>…</Text>
              ) : null}
              {interactif && <ChevronRight size={d.px(18)} color={couleurs.texteSecondaire} />}
            </>
          );
          const a11y = `${libelle}${temps ? `, ${temps}` : ''}${etapes.length ? `, ${etapes.map((e) => `${e.type.toLowerCase()} ${e.ligne}`).join(', ')}` : ''}`;
          const style = [styles.mode, { minHeight: d.px(56), paddingHorizontal: d.px(espace.l), paddingVertical: d.px(espace.m), gap: d.px(espace.m) }, i > 0 && styles.separe];
          return interactif ? (
            <Pressable
              key={mode}
              onPress={() => Linking.openURL(lienItineraire(lat, lng, google))}
              accessibilityRole="link"
              accessibilityLabel={`${a11y}. ${t.trajets.ouvrir}`}
              style={({ pressed }) => [...style, pressed && styles.appuye]}
            >
              {contenu}
            </Pressable>
          ) : (
            <View key={mode} style={style} accessible accessibilityLabel={a11y}>
              {contenu}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  texte: { color: couleurs.texte },
  secondaire: { color: couleurs.texteSecondaire },
  cadre: { borderWidth: 1, borderColor: couleurs.trait, borderRadius: rayons.s, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  mode: { flexDirection: 'row', alignItems: 'center' },
  separe: { borderTopWidth: 1, borderTopColor: couleurs.trait },
  milieu: { flex: 1 },
  etapes: { flexDirection: 'row', flexWrap: 'wrap' },
  ligne: { flexDirection: 'row', alignItems: 'center', borderRadius: 6 },
  ligneTexte: { color: '#FFFFFF', fontWeight: '700' },
  chiffres: { fontVariant: ['tabular-nums'] },
  appuye: { backgroundColor: couleurs.carte },
});
