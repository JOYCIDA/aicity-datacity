import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList, StyleSheet, useWindowDimensions } from 'react-native';
import CarteActivite from '../components/CarteActivite';
import CarteGeo from '../components/CarteGeo';
import VueCreneau from '../components/VueCreneau';
import VueCategories from '../components/VueCategories';
import EtatChargement from '../components/EtatChargement';
import BoutonTerminer from '../components/BoutonTerminer';
import { Message, useDesign } from '../design';
import { Apparition, Squelette } from '../animations';
import { recommander, ErreurApi } from '../api/client';
import { depuisLeCentre, versActivite } from '../api/adaptateur';
import { obtenirPosition, Position, RemarquePosition } from '../utils/position';
import { POSITION_PAR_DEFAUT } from '../config';
import { formaterPrix, SEP } from '../utils/format';
import { useLangue, useTextes } from '../i18n';
import { Activite } from '../types/activite';
import { Reponses } from '../types/parcours';
import { Questions } from '../types/questions';
import { couleurs, espace, polices, rayons, tailles, typo } from '../theme';

export type Recherche = {
  activites: Activite[];
  elargie: boolean;
  rayonM: number; // rayon finalement utilisé par le backend (doublé si élargi)
  position: Position; // utilisée seulement pour la carte, jamais enregistrée
  remarquePosition: RemarquePosition | null;
};

type Vue = 'liste' | 'carte' | 'creneau' | 'categories';

// Sans limite côté backend, il peut y avoir plus de 100 résultats : au-delà de ce nombre, les points
// numérotés se chevauchent. La carte garde les premiers (mêmes numéros que la liste).
const CARTE_MAX = 20;

type Props = {
  questions: Questions;
  reponses: Reponses;
  recherche: Recherche | null; // null : pas encore chargée
  onRecherche: (r: Recherche) => void;
  onChangerDuree: (minutes: number) => void;
  onOuvrir: (activite: Activite) => void;
  onTerminer: () => void;
};

export default function EcranResultats({
  questions,
  reponses,
  recherche,
  onRecherche,
  onChangerDuree,
  onOuvrir,
  onTerminer,
}: Props) {
  const t = useTextes();
  const langue = useLangue();
  // Grand écran (ordinateur, borne) : carte et liste côte à côte, comme la maquette.
  const d = useDesign();
  const large = useWindowDimensions().width >= 900;
  // Borne (écran vertical) : carte en haut, liste dessous ; ordinateur : côte à côte.
  const borne = d.mode === 'borne';
  const [vue, setVue] = useState<Vue>('liste');
  // Sur grand écran, la liste est toujours à côté de la carte : pas d'onglet Liste.
  const onglets: Vue[] = large ? ['carte', 'creneau', 'categories'] : ['liste', 'carte', 'creneau', 'categories'];
  const vueAffichee: Vue = large && vue === 'liste' ? 'carte' : vue;
  const [erreur, setErreur] = useState<string | null>(null);

  const charger = useCallback(async () => {
    setErreur(null);
    try {
      let { position, remarque } = await obtenirPosition();
      const criteres = {
        tempsLibreMinutes: reponses.duree!,
        budgetMax: reponses.budget === undefined ? null : reponses.budget,
        categories: reponses.interets,
      };
      let r = await recommander({ ...position, ...criteres });
      // Petite couronne (Villejuif, Saint-Denis…) : les activités sont dans Paris, rien à moins de 2 km.
      // Plutôt qu'un écran vide, on cherche autour du centre de Paris, et on le dit.
      if (r.resultats.length === 0 && remarque === null) {
        const auCentre = await recommander({ ...POSITION_PAR_DEFAUT, ...criteres });
        if (auCentre.resultats.length > 0) {
          r = auCentre;
          position = POSITION_PAR_DEFAUT;
          remarque = 'rienAutour';
        }
      }
      onRecherche({
        activites: r.resultats.map((x) => (remarque === null ? versActivite(x, langue) : depuisLeCentre(versActivite(x, langue)))),
        elargie: r.elargie,
        rayonM: r.rayonM,
        position,
        remarquePosition: remarque,
      });
    } catch (e) {
      setErreur(e instanceof ErreurApi ? e.message : t.erreurs.generique);
    }
  }, [reponses, onRecherche, langue, t]);

  useEffect(() => {
    if (!recherche) charger();
  }, [recherche, charger]);

  const libelleBudget =
    reponses.budget === undefined
      ? undefined
      : questions.budgets.find((b) => b.valeur === reponses.budget)?.libelle ??
        t.resultats.jusqua(formaterPrix(reponses.budget, t));
  const resume = [questions.durees.find((d) => d.valeur === reponses.duree)?.libelle, libelleBudget]
    .filter(Boolean)
    .join(SEP);

  const n = recherche?.activites.length ?? 0;
  // Aucun résultat : on propose la durée suivante parmi celles du backend.
  const dureeSuivante = questions.durees.find((d) => reponses.duree !== undefined && d.valeur > reponses.duree);

  const liste = recherche && (
    <View style={[styles.panneau, large && !borne && styles.colonneListe, borne && styles.listeBorne]}>
      <FlatList
        data={recherche.activites}
        keyExtractor={(a) => a.id}
        renderItem={({ item, index }) => (
          // Cartes en cascade : 70 ms d'écart entre chacune.
          <Apparition delai={index * 70}>
            <CarteActivite activite={item} numero={index + 1} vedette={index === 0} onPress={() => onOuvrir(item)} />
          </Apparition>
        )}
        contentContainerStyle={styles.liste}
        ListFooterComponent={
          <Text style={styles.sources}>
            {t.resultats.sources([...new Set(recherche.activites.map((a) => a.source))].join(' / '))}
          </Text>
        }
      />
    </View>
  );

  const carte = recherche && (
    <View style={[styles.zoneCarte, large && styles.zoneCarteLarge]}>
      {n > CARTE_MAX && <Text style={[d.typo('legende'), styles.noteCarte]}>{t.carte.premieres(CARTE_MAX)}</Text>}
      <View style={styles.cadreCarte}>
        <CarteGeo position={recherche.position} activites={recherche.activites.slice(0, CARTE_MAX)} onOuvrir={onOuvrir} />
      </View>
    </View>
  );

  return (
    <View style={[styles.page, { padding: d.marge }]}>
      {erreur ? (
        <EtatChargement message={t.resultats.chargement} erreur={erreur} onReessayer={charger} />
      ) : !recherche ? (
        // Squelette de la page pendant la recherche : on devine déjà la forme des résultats.
        <View accessible accessibilityLabel={t.resultats.chargement} accessibilityRole="progressbar">
          <Squelette style={{ width: '60%', height: 32, marginBottom: 12 }} />
          <Squelette style={{ width: '35%', height: 18, marginBottom: 24 }} />
          {[0, 1, 2].map((i) => (
            <Squelette key={i} style={{ height: 120, marginBottom: 12, maxWidth: 760 }} />
          ))}
        </View>
      ) : (
        <>
          <View style={styles.entete}>
            <Text accessibilityRole="header" style={[d.typo('titre'), styles.titre]}>
              {n === 0 ? t.resultats.aucune : t.resultats.trouvees(n)}
            </Text>
            <BoutonTerminer onPress={onTerminer} />
          </View>
          <Text style={[d.typo('corps'), styles.resume]}>{resume}</Text>
          {recherche.remarquePosition && <Message type="info" texte={t.position[recherche.remarquePosition]} />}
          {recherche.elargie && n > 0 && <Message type="info" texte={t.resultats.elargie} />}

          {n === 0 ? (
            <View>
              <Text style={styles.vide}>{dureeSuivante ? t.resultats.aucunTemps : t.resultats.aucunChoix}</Text>
              {dureeSuivante && (
                <Pressable
                  onPress={() => onChangerDuree(dureeSuivante.valeur)}
                  accessibilityRole="button"
                  accessibilityLabel={t.resultats.plusDeTemps(dureeSuivante.libelle)}
                  style={styles.bouton}
                >
                  <Text style={styles.boutonTexte}>{t.resultats.plusDeTemps(dureeSuivante.libelle)}</Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              <View style={[styles.bascule, !large && styles.basculeEtroite]} accessibilityRole="tablist" accessibilityLabel={t.carte.vue}>
                {onglets.map((v) => (
                  <Pressable
                    key={v}
                    onPress={() => setVue(v)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: vueAffichee === v }}
                    style={[
                      styles.basculeBouton,
                      { minHeight: d.px(44), paddingHorizontal: large ? d.px(16) : 2 },
                      !large && styles.basculeBoutonEtroit,
                      vueAffichee === v && styles.basculeActif,
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[large ? d.typo('corpsFort') : d.typo('legende'), styles.basculeTexte, vueAffichee === v && styles.basculeTexteActif]}
                    >
                      {t.carte[v]}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {vueAffichee === 'liste' && liste}
              {vueAffichee === 'carte' &&
                (borne ? (
                  <View style={styles.empile}>
                    <View style={styles.carteHaute}>{carte}</View>
                    {liste}
                  </View>
                ) : large ? (
                  <View style={styles.deuxColonnes}>
                    {carte}
                    {liste}
                  </View>
                ) : (
                  carte
                ))}
              {vueAffichee === 'creneau' && (
                <VueCreneau
                  activites={recherche.activites}
                  tempsLibreMinutes={reponses.duree!}
                  onOuvrir={onOuvrir}
                />
              )}
              {vueAffichee === 'categories' && (
                <VueCategories position={recherche.position} rayonM={recherche.rayonM} />
              )}
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  // Titre et « Terminer » sur la même ligne, même sur téléphone : le titre passe à la ligne, pas le bouton.
  entete: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: espace.l },
  titre: { flexShrink: 1, color: couleurs.texte },
  resume: { color: couleurs.texteSecondaire, marginTop: espace.xs },
  deuxColonnes: { flex: 1, flexDirection: 'row', gap: 16, marginTop: 16 },
  empile: { flex: 1, gap: 16, marginTop: 16 },
  carteHaute: { height: '42%' },
  listeBorne: { marginTop: 0 },
  zoneCarte: { flex: 1, marginTop: 16 },
  zoneCarteLarge: { marginTop: 0 },
  cadreCarte: { flex: 1 },
  noteCarte: { color: couleurs.texteSecondaire, marginBottom: espace.s },
  panneau: { flex: 1, marginTop: 16 },
  // flexBasis plutôt que flex: 0 (qui donne une largeur nulle sur le web).
  colonneListe: { flexGrow: 0, flexShrink: 0, flexBasis: 460, marginTop: 0 },
  liste: { width: '100%', maxWidth: 760, alignSelf: 'center' },
  sources: { ...typo.legende, color: couleurs.texteSecondaire, marginTop: espace.l },
  bascule: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignSelf: 'flex-start',
    gap: 4,
    padding: 4,
    marginTop: 16,
    borderRadius: rayons.s,
    backgroundColor: couleurs.carte,
  },
  basculeBouton: {
    minHeight: tailles.zoneMin,
    minWidth: 88,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Téléphone : les 4 onglets se partagent toute la largeur, sur une seule ligne.
  basculeEtroite: { alignSelf: 'stretch', flexWrap: 'nowrap', gap: 2 },
  basculeBoutonEtroit: { flex: 1, minWidth: 0 },
  basculeActif: { backgroundColor: '#FFFFFF', borderColor: couleurs.trait },
  basculeTexte: { fontFamily: polices.texteMoyen, color: couleurs.texteSecondaire },
  basculeTexteActif: { fontFamily: polices.titre, color: couleurs.texte },
  vide: { ...typo.corps, color: couleurs.texte, marginTop: espace.xl },
  bouton: {
    alignSelf: 'flex-start',
    minHeight: tailles.zoneMin + 12,
    justifyContent: 'center',
    backgroundColor: couleurs.primaire,
    paddingHorizontal: 24,
    borderRadius: rayons.s,
    marginTop: 16,
  },
  boutonTexte: { ...typo.sousTitre, color: couleurs.surPrimaire },
});
