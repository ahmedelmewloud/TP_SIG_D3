// Fonctions communes aux parties 1 et 2 : format français, jointure vérifiée, classification.
// Les pages chargent d3, jenks.js et geo_utils.js avant ce module (variables globales d3, seuilsJenks, rembobinerPourD3).

// ---------------------------------------------------------------------------
// Nombres en français (espace fine insécable pour les milliers, virgule décimale)
// ---------------------------------------------------------------------------
export const fr = d3.formatLocale({decimal: ",", thousands: " ", grouping: [3], currency: ["", " €"]});
export const fmtEntier = fr.format(",.0f");
export const fmt1 = fr.format(",.1f");
export const fmt2 = fr.format(",.2f");
/** Un taux en % (0-100). Une valeur absente n'est jamais écrite « 0 ». */
export const fmtPct = v => (v == null ? "donnée absente" : fmt1(v) + " %");

/** Affiche un message d'erreur lisible dans la page (et pas seulement dans la console). */
export function afficherErreur(message) {
  const boite = document.getElementById("erreur");
  boite.style.display = "block";
  boite.textContent = message;
  const etat = document.getElementById("etat");
  if (etat) etat.style.display = "none";
}

// ---------------------------------------------------------------------------
// Tâche 1.2 : jointure attributaire recensement -> polygones
// ---------------------------------------------------------------------------

/** Lit la table de correspondance (nom_source -> nom_geo) en Map. */
export async function chargerCorrespondance(chemin = "table_correspondance.csv") {
  const t = await d3.csv(chemin);
  return new Map(t.map(d => [d.nom_source, d.nom_geo]));
}

/** Diagnostic dans les deux sens, avec des Set : clés sans polygone et polygones sans ligne. */
export function diagnostiquer(clesTable, clesGeo) {
  const sTable = new Set(clesTable), sGeo = new Set(clesGeo);
  return {
    sansPolygone: [...sTable].filter(k => !sGeo.has(k)),
    sansLigne: [...sGeo].filter(k => !sTable.has(k))
  };
}

/**
 * Jointure À GAUCHE : gauche = les 15 polygones, droite = les lignes du recensement.
 * La ligne « Total » n'est pas une wilaya : elle est retirée de la jointure et gardée à part
 * comme valeur nationale de référence (elle sert au trait de référence, jamais à une moyenne).
 * Cardinalité attendue : 1:1. Toute wilaya sans donnée ou toute clé en double ARRÊTE le script
 * avec un message, au lieu de produire une carte silencieusement fausse.
 */
export function joindreRecensement(lignes, geo, correspondance) {
  const national = lignes.find(d => d.wilaya === "Total");
  const wilayasTable = lignes
    .filter(d => d.wilaya !== "Total")
    .map(d => ({...d, nom: correspondance.get(d.wilaya) ?? d.wilaya}));

  // Contrôle des doublons AVANT l'index : d3.index lève une erreur sur une clé en double,
  // on préfère un message qui dit laquelle.
  const comptes = d3.rollup(wilayasTable, v => v.length, d => d.nom);
  const doublons = [...comptes].filter(([, n]) => n > 1).map(([k]) => k);

  const parNom = new Map(wilayasTable.map(d => [d.nom, d]));
  const wilayas = geo.features.map(f => {
    const ligne = parNom.get(f.properties.adm1_name) ?? null; // à gauche : null si pas de partenaire
    return {
      pcode: f.properties.adm1_pcode,
      nom: f.properties.adm1_name,
      area_sqkm: f.properties.area_sqkm,
      feature: f,
      ...(ligne ?? {}),
      aDesDonnees: ligne !== null
    };
  });

  const sansDonnee = wilayas.filter(w => !w.aDesDonnees).map(w => w.nom);
  const interne = wilayas.filter(w => w.aDesDonnees).length;
  const controles = {
    objetsJoints: wilayas.length,
    polygonesSansDonnee: sansDonnee.length,
    clesEnDouble: doublons.length,
    jointureInterne: interne,
    jointureGauche: wilayas.length
  };
  if (sansDonnee.length || doublons.length) {
    throw new Error(`Jointure invalide : ${sansDonnee.length} wilaya(s) sans donnée (${sansDonnee.join(", ")}), ` +
      `${doublons.length} clé(s) en double (${doublons.join(", ")}). Vérifiez starter/table_correspondance.csv.`);
  }
  return {wilayas, national, controles};
}

// ---------------------------------------------------------------------------
// Tâche 1.4 : quatre mesures (nombre absolu, part, taux, densité)
// ---------------------------------------------------------------------------
export function ajouterMesures(wilayas, national) {
  for (const w of wilayas) {
    w.chomeurs_14_64 = w.actifs_14_64 - w.occupes_14_64;                  // nombre absolu (personnes)
    w.part_emplois_pays = 100 * w.occupes_14_64 / national.occupes_14_64; // part (% des emplois du pays)
    w.emplois_pour_1000 = 1000 * w.occupes_14_64 / w.pop_14_64;           // taux (pour 1 000 personnes de 14-64 ans)
    w.densite = w.population / w.area_sqkm;                               // densité (hab./km²)
    w.chomage_recalcule = 100 * w.chomeurs_14_64 / w.actifs_14_64;        // contrôle du fichier
  }
  national.chomeurs_14_64 = national.actifs_14_64 - national.occupes_14_64;
  return wilayas;
}

// ---------------------------------------------------------------------------
// Tâche 1.5 : classification
// ---------------------------------------------------------------------------
export const METHODES = {
  jenks: "ruptures naturelles (Jenks)",
  quantile: "quantiles (même nombre de wilayas par classe)",
  egal: "intervalles égaux"
};

/** Échelle de couleur pour une méthode. Les valeurs absentes (null) sont exclues du calcul des seuils. */
export function echelleCouleur(methode, valeurs, couleurs) {
  const v = valeurs.filter(x => x != null);
  const k = couleurs.length;
  if (methode === "quantile") return d3.scaleQuantile().domain(v).range(couleurs);
  if (methode === "egal") return d3.scaleQuantize().domain(d3.extent(v)).range(couleurs);
  return d3.scaleThreshold().domain(seuilsJenks(v, k)).range(couleurs);
}

/** Seuils (k-1 valeurs) d'une échelle, quelle que soit la méthode. */
export function seuilsDe(echelle) {
  if (echelle.quantiles) return echelle.quantiles();
  if (echelle.thresholds) return echelle.thresholds();
  return echelle.domain();
}

/**
 * Classes [min réel, max réel, effectif] pour la légende : on affiche les valeurs RÉELLES
 * extrêmes de chaque classe (pas des bornes théoriques), ce qui évite toute ambiguïté
 * pour une valeur égale à un seuil (règle de scaleThreshold : seuil[i-1] <= x < seuil[i]).
 */
export function classesDe(echelle, valeurs) {
  const v = valeurs.filter(x => x != null);
  return echelle.range().map(c => {
    const dans = v.filter(x => echelle(x) === c);
    return {couleur: c, min: d3.min(dans), max: d3.max(dans), n: dans.length};
  });
}
