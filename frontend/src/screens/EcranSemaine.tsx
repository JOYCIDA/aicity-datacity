import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, FlatList, ScrollView, StyleSheet } from 'react-native';
import CarteActivite from '../components/CarteActivite';
import EtatChargement from '../components/EtatChargement';
import { Message, useDesign } from '../design';
import { Squelette } from '../animations';
import { chargerOffresSemaine, ErreurApi } from '../api/client';
import { versActiviteOffre } from '../api/adaptateur';
import { obtenirPosition, RemarquePosition } from '../utils/position';
import { useLangue, useTextes } from '../i18n';
import { Activite } from '../types/activite';
import { couleurs, espace, polices, rayons } from '../theme';

type Props = {
  onOuvrir: (activite: Activite) => void;
};

const JOURS = 7;

// Début du jour local (minuit) : les journées suivent l'heure de l'appareil, donc celle de Paris sur la borne.
const minuit = (t: number) => {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const jourSuivant = (t: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + 1);
  return d.getTime();
};

// « Cette semaine autour de toi » : les événements qui commencent chacun des 7 prochains jours.
// Les expositions déjà en cours ne sont pas répétées chaque jour : elles noieraient les événements datés.
export default function EcranSemaine({ onOuvrir }: Props) {
  const t = useTextes();
  const langue = useLangue();
  const d = useDesign();
  const [maintenant] = useState(() => Date.now());
  const debutsJours = useMemo(() => {
    const liste = [minuit(maintenant)];
    while (liste.length < JOURS) liste.push(jourSuivant(liste[liste.length - 1]));
    return liste;
  }, [maintenant]);
  const finSemaine = jourSuivant(debutsJours[JOURS - 1]);

  const [activites, setActivites] = useState<Activite[] | null>(null);
  const [remarque, setRemarque] = useState<RemarquePosition | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [jour, setJour] = useState(0);

  const charger = useCallback(async () => {
    setErreur(null);
    setActivites(null);
    try {
      const { position, remarque: r } = await obtenirPosition();
      const offres = await chargerOffresSemaine(position.latitude, position.longitude, finSemaine);
      setRemarque(r);
      setActivites(
        offres
          .filter((o) => {
            const debut = Date.parse(o.debut);
            const fin = o.fin ? Date.parse(o.fin) : Infinity;
            // Commence dans la semaine, et pas déjà terminé (cas d'un concert plus tôt aujourd'hui).
            return debut >= debutsJours[0] && debut < finSemaine && fin > maintenant;
          })
          .sort((a, b) => Date.parse(a.debut) - Date.parse(b.debut))
          .map((o) => versActiviteOffre(o, position, t.semaine.explication, langue)),
      );
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : t.erreurs.generique);
    }
  }, [debutsJours, finSemaine, maintenant, langue, t]);

  useEffect(() => {
    charger();
  }, [charger]);

  // Événements rangés par jour de début.
  const parJour = useMemo(
    () =>
      debutsJours.map((debut, i) => {
        const fin = i + 1 < JOURS ? debutsJours[i + 1] : finSemaine;
        return (activites ?? []).filter((a) => {
          const x = Date.parse(a.debut_iso);
          return x >= debut && x < fin;
        });
      }),
    [activites, debutsJours, finSemaine],
  );

  const libelleJour = (i: number) => {
    if (i === 0) return t.semaine.aujourdhui;
    if (i === 1) return t.semaine.demain;
    const s = new Date(debutsJours[i]).toLocaleDateString(t.locale, { weekday: 'short', day: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  };
  const dateComplete = (i: number) =>
    new Date(debutsJours[i]).toLocaleDateString(t.locale, { weekday: 'long', day: 'numeric', month: 'long' });

  const liste = parJour[jour];

  return (
    <View style={[styles.page, { padding: d.marge }]}>
      <Text accessibilityRole="header" style={[d.typo('titre'), styles.texte]}>
        {t.semaine.titre}
      </Text>
      <Text style={[d.typo('corps'), styles.secondaire, { marginTop: d.px(espace.xs) }]}>{t.semaine.sousTitre}</Text>
      {remarque && <Message type="info" texte={t.position[remarque]} />}

      {erreur ? (
        <EtatChargement message={t.semaine.chargement} erreur={erreur} onReessayer={charger} />
      ) : (
        <>
          {/* Jours de la semaine : onglets qui défilent sur téléphone. */}
          <View style={{ marginTop: d.px(espace.l) }}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityRole="tablist"
              accessibilityLabel={t.semaine.jours}
              contentContainerStyle={{ gap: d.px(8) }}
            >
              {debutsJours.map((_, i) => {
                const actif = i === jour;
                const n = activites ? parJour[i].length : null;
                return (
                  <Pressable
                    key={i}
                    onPress={() => setJour(i)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: actif }}
                    accessibilityLabel={`${dateComplete(i)}${n === null ? '' : `, ${t.semaine.nombre(n)}`}`}
                    style={({ pressed }) => [
                      styles.jour,
                      { minWidth: d.px(96), minHeight: d.px(56), paddingHorizontal: d.px(14), paddingVertical: d.px(8) },
                      actif && styles.jourActif,
                      pressed && !actif && styles.jourAppuye,
                    ]}
                  >
                    <Text numberOfLines={1} style={[d.typo('corpsFort'), styles.jourTexte, actif && styles.jourTexteActif]}>
                      {libelleJour(i)}
                    </Text>
                    <Text numberOfLines={1} style={[d.typo('legende'), styles.jourNombre, actif && styles.jourNombreActif]}>
                      {n === null ? ' ' : t.semaine.nombre(n)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {!activites ? (
            <View
              style={{ marginTop: d.px(espace.l) }}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t.semaine.chargement}
            >
              {[0, 1, 2].map((i) => (
                <Squelette key={i} style={{ height: 120, marginBottom: 12, maxWidth: 760 }} />
              ))}
            </View>
          ) : (
            <FlatList
              key={jour}
              style={[styles.panneau, { marginTop: d.px(espace.m) }]}
              data={liste}
              keyExtractor={(a) => a.id}
              renderItem={({ item }) => <CarteActivite activite={item} onPress={() => onOuvrir(item)} />}
              contentContainerStyle={styles.liste}
              ListHeaderComponent={
                <Text accessibilityRole="header" style={[d.typo('sousTitre'), styles.texte, styles.dateJour]}>
                  {dateComplete(jour).charAt(0).toUpperCase() + dateComplete(jour).slice(1)}
                </Text>
              }
              ListEmptyComponent={<Text style={[d.typo('corps'), styles.texte, styles.vide]}>{t.semaine.aucun}</Text>}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  texte: { color: couleurs.texte },
  secondaire: { color: couleurs.texteSecondaire },
  jour: {
    borderRadius: rayons.s,
    borderWidth: 1,
    borderColor: couleurs.trait,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  jourActif: { backgroundColor: couleurs.texte, borderColor: couleurs.texte },
  jourAppuye: { backgroundColor: couleurs.carte },
  jourTexte: { fontFamily: polices.titre, color: couleurs.texte },
  jourTexteActif: { color: couleurs.fond },
  jourNombre: { color: couleurs.texteSecondaire, fontVariant: ['tabular-nums'] },
  jourNombreActif: { color: couleurs.fond },
  panneau: { flex: 1 },
  // Alignée à gauche, comme le titre et les jours au-dessus.
  liste: { width: '100%', maxWidth: 760, alignSelf: 'flex-start', paddingBottom: espace.xl },
  dateJour: { paddingHorizontal: 8, paddingVertical: espace.s },
  vide: { maxWidth: 520, paddingHorizontal: 8, marginTop: espace.s },
});
