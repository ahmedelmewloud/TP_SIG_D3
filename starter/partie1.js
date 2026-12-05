// Partie 1 : Ma carte des opportunités.
// Ouvrez cette page avec un serveur local (python -m http.server 8000 à la racine du TP),
// puis http://localhost:8000/starter/partie1.html. Gardez la console ouverte (F12).
// Paramètre d'URL facultatif : ?methode=jenks|quantile|egal (méthode de classification affichée).

import {
  fr, fmtEntier, fmt1, fmt2, fmtPct, afficherErreur,
  chargerCorrespondance, diagnostiquer, joindreRecensement, ajouterMesures,
  METHODES, echelleCouleur, seuilsDe, classesDe
} from "./commun.js";

let lignes, geoBrut, points, correspondance, bac, eds;
try {
  [lignes, geoBrut, points, correspondance, bac, eds] = await Promise.all([
    d3.csv("../data/dataset.csv", d3.autoType),
    d3.json("../data/geographic_data.geojson"),
    d3.json("../data/etablissements_enseignement_osm.geojson"),
    chargerCorrespondance("table_correspondance.csv"),
    d3.csv("../data/bac_2025_2026_wilaya.csv", d3.autoType),
    d3.csv("../data/eds_2019_2021_regions.csv", d3.autoType)
  ]);
} catch (err) {
  afficherErreur("Données introuvables : ouvrez la page avec un serveur local, depuis la racine du TP. Détail : " + err.message);
  throw err;
}
console.log("Le kit fonctionne :", lignes.length, "lignes,", geoBrut.features.length, "polygones,", points.features.length, "points.");

// ===========================================================================
// Tâche 1.2 : jointure attributaire, et sa validation
// ===========================================================================
// Prédiction (écrite avant de coder) : sans correspondance, jointure interne = 11 lignes
// (4 noms écrits autrement + la ligne Total sans polygone), jointure à gauche = 15 lignes dont 4 vides.
const clesGeo = geoBrut.features.map(f => f.properties.adm1_name);

console.group("Tâche 1.2 : diagnostic AVANT correspondance (dataset.csv, colonne wilaya)");
const diagBrut = diagnostiquer(lignes.map(d => d.wilaya), clesGeo);
console.log("Clés du tableau sans polygone :", diagBrut.sansPolygone);
console.log("Polygones sans ligne :", diagBrut.sansLigne);
const interneNaif = clesGeo.filter(k => lignes.some(d => d.wilaya === k)).length;
console.log(`Jointure interne naïve : ${interneNaif} lignes ; jointure à gauche naïve : ${clesGeo.length} lignes dont ${diagBrut.sansLigne.length} sans donnée`);
console.groupEnd();

let wilayas, national, controles;
try {
  ({wilayas, national, controles} = joindreRecensement(lignes, geoBrut, correspondance));
} catch (err) {
  afficherErreur(err.message);
  throw err;
}
console.group("Tâche 1.2 : contrôles APRÈS correspondance");
console.log(`Objets joints : ${controles.objetsJoints} (attendu 15)`);
console.log(`Polygones sans donnée : ${controles.polygonesSansDonnee} (attendu 0)`);
console.log(`Clés en double : ${controles.clesEnDouble} (attendu 0)`);
console.log(`Jointure interne : ${controles.jointureInterne} ; jointure à gauche : ${controles.jointureGauche}`);
console.log("Ligne écartée de la jointure : « Total » (agrégat national, gardé comme référence).");
console.groupEnd();

// Q2 et Q3 : mêmes méthodes sur le bac et l'EDS (diagnostic seulement, ces fichiers ne vont pas sur la carte).
console.group("Q2 / Q3 : bac et EDS joints avec la même méthode");
const nomCorr = n => correspondance.get(n) ?? n;
const bacJoint = clesGeo.flatMap(k => bac.filter(d => nomCorr(d.wilaya) === k));
console.log(`Bac : ${bac.length} lignes -> jointure ${bacJoint.length} lignes pour 15 polygones (cardinalité n:1, clé = wilaya + annee).`);
const bac2026 = bac.filter(d => d.annee === 2026);
console.log(`Bac filtré sur annee = 2026 : ${clesGeo.filter(k => bac2026.some(d => d.wilaya === k)).length} lignes.`);
const diagEds = diagnostiquer(eds.map(d => nomCorr(d.region_eds)), clesGeo);
console.log("EDS, clés sans polygone :", diagEds.sansPolygone, "; polygones sans ligne :", diagEds.sansLigne);
console.groupEnd();

// ===========================================================================
// Tâche 1.3 : jointure spatiale (points OSM -> wilayas), n:1
// ===========================================================================
const geo = rembobinerPourD3(geoBrut);
console.log("Contrôle des anneaux : aire max d'une wilaya (sr) =", d3.max(geo.features, f => d3.geoArea(f)).toFixed(4), "(attendu < 0,1)");

function jointureSpatiale(collection) {
  const compte = new Map(collection.features.map(f => [f.properties.adm1_name, {total: 0, universites: 0}]));
  const hors = [];
  for (const p of points.features) {
    const w = collection.features.find(f => d3.geoContains(f, p.geometry.coordinates));
    if (!w) { hors.push(p); continue; }     // undefined : à compter, pas à ignorer
    const c = compte.get(w.properties.adm1_name);
    c.total += 1;
    if (p.properties.amenity === "university") c.universites += 1;
  }
  return {compte, hors};
}

// Essai SANS rembobinage : chaque anneau « entoure le reste du globe », chaque point est dans le 1er polygone testé.
const essaiBrut = jointureSpatiale(geoBrut);
console.log("Essai sans rembobinerPourD3 :", JSON.stringify(Object.fromEntries([...essaiBrut.compte].map(([k, v]) => [k, v.total]))),
  "hors :", essaiBrut.hors.length, "(absurde : tout tombe dans la première wilaya de la liste)");

const {compte: etab, hors} = jointureSpatiale(geo);
console.group("Tâche 1.3 : établissements OSM par wilaya (wilayas à 0 incluses)");
console.table(geo.features.map(f => ({wilaya: f.properties.adm1_name, ...etab.get(f.properties.adm1_name)})));
console.log(geo.features.map(f => `${f.properties.adm1_name} : ${etab.get(f.properties.adm1_name).total} établissements, ${etab.get(f.properties.adm1_name).universites} université(s)`).join(" | "));
const somme = d3.sum(etab.values(), d => d.total);
console.log(`Somme dans les wilayas : ${somme} + hors wilaya : ${hors.length} = ${somme + hors.length} (attendu 656)`);
console.log("Quelques points hors wilaya :", hors.slice(0, 6).map(p => p.geometry.coordinates.join(", ")));
console.groupEnd();
for (const w of wilayas) Object.assign(w, {etab_osm: etab.get(w.nom).total, universites_osm: etab.get(w.nom).universites});

// ===========================================================================
// Tâche 1.4 : absolu, part, taux, densité
// ===========================================================================
ajouterMesures(wilayas, national);
console.group("Tâche 1.4 : quatre mesures pour deux wilayas");
console.table(wilayas.filter(w => ["Hodh Chargui", "Inchiri"].includes(w.nom)).map(w => ({
  wilaya: w.nom,
  "chômeurs 14-64 (nb)": Math.round(w.chomeurs_14_64),
  "part des emplois du pays (%)": +w.part_emplois_pays.toFixed(2),
  "emplois pour 1 000 (14-64 ans)": +w.emplois_pour_1000.toFixed(1),
  "densité (hab./km²)": +w.densite.toFixed(2),
  "chômage recalculé (%)": +w.chomage_recalcule.toFixed(2),
  "chômage du fichier (%)": w.taux_chomage_14_64
})));
const ecartMax = d3.max(wilayas, w => Math.abs(w.chomage_recalcule - w.taux_chomage_14_64));
console.log("Écart maximal chômage recalculé / fichier sur les 15 wilayas :", ecartMax.toFixed(3), "point");
console.groupEnd();
// Indicateur retenu : taux_occupation_14_64 (occupés ÷ population de 14-64 ans, en %).
// Il répond à « où a-t-on le plus de chances d'avoir un emploi ? » : son dénominateur est toute la population
// en âge de travailler, il ne dépend donc pas de qui se déclare « en recherche » (contrairement au chômage),
// et ce n'est pas un effectif, qui foncerait seulement les wilayas peuplées.
const INDIC = "taux_occupation_14_64";
const valeurs = wilayas.map(w => w[INDIC]);

// ===========================================================================
// Tâche 1.5 : classifications (5 classes, palette séquentielle à une teinte)
// ===========================================================================
const K = 5;
const COULEURS = d3.schemeBlues[K];
console.group("Tâche 1.5 : seuils et effectifs par classe, " + K + " classes");
for (const m of Object.keys(METHODES)) {
  const e = echelleCouleur(m, valeurs, COULEURS);
  console.log(METHODES[m], "seuils :", seuilsDe(e).map(v => +v.toFixed(2)),
    "wilayas par classe :", classesDe(e, valeurs).map(c => c.n));
}
console.groupEnd();

// ===========================================================================
// Tâche 1.6 : la carte
// ===========================================================================
const L = 900, H = 720;
const svg = d3.select("#carte").append("svg")
  .attr("viewBox", `0 0 ${L} ${H}`)
  .attr("role", "img")
  .attr("aria-labelledby", "titre-carte");

// Motif hachuré pour une donnée absente (jamais une couleur de la palette).
svg.append("defs").append("pattern")
  .attr("id", "hachures").attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6)
  .attr("patternTransform", "rotate(45)")
  .call(p => p.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"))
  .call(p => p.append("line").attr("y2", 6).attr("stroke", "#8a8f99").attr("stroke-width", 2));

// Projection à aires égales (Equal Earth), cadrée sur le pays dans la partie gauche du SVG.
const projection = d3.geoEqualEarth().fitExtent([[20, 20], [600, 700]], geo);
const chemin = d3.geoPath(projection);

const gCarte = svg.append("g");
const gEtiquettes = svg.append("g").attr("class", "etiquettes");

// Carton : Nouakchott (3 wilayas de quelques centaines de km² chacune), en haut à droite.
const NKC = geo.features.filter(f => f.properties.adm1_name.startsWith("Nouakchott"));
const zoneNKC = {type: "FeatureCollection", features: NKC};
const carton = {x0: 640, y0: 40, x1: 880, y1: 300};
const projCarton = d3.geoEqualEarth().fitExtent([[carton.x0 + 10, carton.y0 + 26], [carton.x1 - 10, carton.y1 - 10]], zoneNKC);
const cheminCarton = d3.geoPath(projCarton);
const gCarton = svg.append("g");

const parNom = new Map(wilayas.map(w => [w.nom, w]));
const valeur = f => parNom.get(f.properties.adm1_name)?.[INDIC] ?? null;

function dessiner(methode) {
  const couleur = echelleCouleur(methode, valeurs, COULEURS);
  const remplir = f => { const v = valeur(f); return v == null ? "url(#hachures)" : couleur(v); };

  gCarte.selectAll("path").data(geo.features, f => f.properties.adm1_pcode)
    .join("path")
    .attr("d", chemin)
    .attr("fill", remplir)
    .attr("stroke", "#fff").attr("stroke-width", 0.8)
    .selectAll("title").data(f => [f]).join("title")
    .text(f => `${f.properties.adm1_name} : ${fmtPct(valeur(f))}`);

  // Carton Nouakchott
  gCarton.selectAll("rect.cadre").data([0]).join("rect").attr("class", "cadre")
    .attr("x", carton.x0).attr("y", carton.y0).attr("width", carton.x1 - carton.x0).attr("height", carton.y1 - carton.y0)
    .attr("fill", "#fafafa").attr("stroke", "#9aa0ab");
  gCarton.selectAll("text.titre-carton").data([0]).join("text").attr("class", "titre-carton")
    .attr("x", carton.x0 + 8).attr("y", carton.y0 + 18).attr("font-size", 13).attr("font-weight", 600)
    .text("Carton : Nouakchott (3 wilayas)");
  gCarton.selectAll("path").data(NKC, f => f.properties.adm1_pcode).join("path")
    .attr("d", cheminCarton).attr("fill", remplir).attr("stroke", "#fff").attr("stroke-width", 1.5);
  gCarton.selectAll("text.lab").data(NKC, f => f.properties.adm1_pcode).join("text").attr("class", "lab")
    .attr("transform", f => { const [x, y] = cheminCarton.centroid(f); return `translate(${x + (f.properties.adm1_name.endsWith("Ouest") ? 10 : 0)},${y})`; })
    .attr("text-anchor", "middle").attr("font-size", 12)
    .attr("fill", "#1d2433").attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
    .call(t => t.selectAll("tspan").data(f => [f.properties.adm1_name.replace("Nouakchott ", "NKC-"), fmtPct(valeur(f))])
      .join("tspan").attr("x", 0).attr("dy", (d, i) => i ? "1.15em" : "-0.2em").attr("font-weight", (d, i) => i ? 600 : 400).text(d => d));

  // Repère du carton sur la carte principale
  const [[bx0, by0], [bx1, by1]] = chemin.bounds(zoneNKC);
  gCarton.selectAll("rect.repere").data([0]).join("rect").attr("class", "repere")
    .attr("x", bx0 - 3).attr("y", by0 - 3).attr("width", bx1 - bx0 + 6).attr("height", by1 - by0 + 6)
    .attr("fill", "none").attr("stroke", "#1d2433").attr("stroke-width", 1);
  gCarton.selectAll("line.rappel").data([0]).join("line").attr("class", "rappel")
    .attr("x1", bx1 + 3).attr("y1", by0 - 3).attr("x2", carton.x0).attr("y2", carton.y1)
    .attr("stroke", "#9aa0ab").attr("stroke-dasharray", "3 3");

  // Étiquettes directes (nom + valeur) des wilayas hors Nouakchott
  const autres = geo.features.filter(f => !f.properties.adm1_name.startsWith("Nouakchott"));
  const decalage = {"Trarza": [10, 6], "Dakhlet Nouadhibou": [8, 0], "Gorgol": [0, -2], "Guidimagha": [6, 8], "Inchiri": [2, 0]};
  gEtiquettes.selectAll("text").data(autres, f => f.properties.adm1_pcode).join("text")
    .attr("transform", f => {
      const [x, y] = chemin.centroid(f), [dx, dy] = decalage[f.properties.adm1_name] ?? [0, 0];
      return `translate(${x + dx},${y + dy})`;
    })
    .attr("text-anchor", "middle").attr("font-size", 12).attr("paint-order", "stroke")
    .attr("stroke", f => { const c = couleur(valeur(f)); return c === COULEURS[K - 1] || c === COULEURS[K - 2] ? "#08306b" : "#fff"; })
    .attr("stroke-width", 3)
    .attr("fill", f => { const c = couleur(valeur(f)); return c === COULEURS[K - 1] || c === COULEURS[K - 2] ? "#fff" : "#1d2433"; })
    .call(t => t.selectAll("tspan")
      .data(f => [f.properties.adm1_name, fmtPct(valeur(f))].concat(f.properties.adm1_name === "Adrar" ? ["au nord aussi, mais", "le plus bas du pays"] : []))
      .join("tspan").attr("x", 0).attr("dy", (d, i) => i ? "1.15em" : 0).attr("font-weight", (d, i) => i === 1 ? 600 : 400)
      .attr("font-style", (d, i) => i > 1 ? "italic" : null).text(d => d));

  dessinerLegende(couleur, methode);
  document.querySelectorAll("#methodes button").forEach(b => b.setAttribute("aria-pressed", b.dataset.methode === methode));
}

// Légende : bornes réelles de chaque classe, unité, méthode, effectif, valeur nationale, donnée absente si besoin.
const gLegende = svg.append("g").attr("transform", "translate(640, 340)");
function dessinerLegende(couleur, methode) {
  const classes = classesDe(couleur, valeurs).slice().reverse(); // la classe la plus forte en haut
  gLegende.selectAll("*").remove();
  gLegende.append("text").attr("font-size", 14).attr("font-weight", 600).text("Taux d'occupation, 14-64 ans (%)");
  gLegende.append("text").attr("y", 18).attr("font-size", 12).attr("fill", "#5b6372").text(`Classes : ${METHODES[methode].replace(/ \(.*\)/, "")}, 5 classes`);
  const lignesLeg = gLegende.selectAll("g.cl").data(classes).join("g").attr("class", "cl")
    .attr("transform", (d, i) => `translate(0, ${34 + i * 26})`);
  lignesLeg.append("rect").attr("width", 30).attr("height", 20).attr("fill", d => d.couleur).attr("stroke", "#9aa0ab");
  lignesLeg.append("text").attr("x", 40).attr("y", 15).attr("font-size", 13)
    .text(d => d.n === 0 ? "classe vide" : (d.min === d.max ? `${fmt1(d.min)}` : `${fmt1(d.min)} à ${fmt1(d.max)}`) + ` (${d.n} wilaya${d.n > 1 ? "s" : ""})`);
  let y = 34 + classes.length * 26 + 6;
  if (wilayas.some(w => w[INDIC] == null)) {
    gLegende.append("rect").attr("y", y).attr("width", 30).attr("height", 20).attr("fill", "url(#hachures)").attr("stroke", "#9aa0ab");
    gLegende.append("text").attr("x", 40).attr("y", y + 15).attr("font-size", 13).text("donnée absente (pas zéro)");
    y += 26;
  }
  gLegende.append("text").attr("y", y + 14).attr("font-size", 12).attr("fill", "#5b6372")
    .text(`Valeur nationale : ${fmtPct(national[INDIC])} (ligne « Total »)`);
  gLegende.append("text").attr("y", y + 30).attr("font-size", 12).attr("fill", "#5b6372")
    .text("Bornes = plus petite et plus grande valeur");
  gLegende.append("text").attr("y", y + 46).attr("font-size", 12).attr("fill", "#5b6372")
    .text("observées dans la classe.");
}

// Annotations (bonus C, palier 1) : deux chiffres du fichier, lisibles sans survol.
function annoter(nom, texte, tx, ty) {
  const f = geo.features.find(f => f.properties.adm1_name === nom);
  const [x, y] = chemin.centroid(f);
  const g = svg.append("g").attr("class", "annotation");
  g.append("line").attr("x1", x).attr("y1", y - 14).attr("x2", tx + 30).attr("y2", ty + 34).attr("stroke", "#1d2433");
  g.append("circle").attr("cx", x).attr("cy", y - 14).attr("r", 2.5).attr("fill", "#1d2433");
  g.append("text").attr("x", tx).attr("y", ty).attr("font-size", 12.5).attr("fill", "#1d2433")
    .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 3)
    .selectAll("tspan").data(texte).join("tspan").attr("x", tx).attr("dy", (d, i) => i ? "1.2em" : 0)
    .attr("font-weight", (d, i) => i === 0 ? 600 : 400).text(d => d);
}
const inchiri = parNom.get("Inchiri"), adrar = parNom.get("Adrar");
annoter("Inchiri", [`Inchiri : ${fmtPct(inchiri[INDIC])}, le taux le plus haut,`, `mais il porte sur ${fmtEntier(inchiri.pop_14_64)} personnes`, "de 14-64 ans seulement (0,7 % du pays)."], 15, 250);

// Pas d'échelle graphique ni de flèche du nord : le nord est en haut (convention), et l'échelle d'Equal Earth
// varie avec la latitude et la direction ; une barre unique serait fausse aux bords et n'aide pas à lire un taux.
svg.append("text").attr("x", 20).attr("y", H - 8).attr("font-size", 11).attr("fill", "#5b6372")
  .text("Projection : Equal Earth (aires égales). Limites : COD-AB v03, ANSADE / OCHA, 2024.");

// Bascule de méthode (tâche 1.5) : l'URL ?methode= permet de reproduire chaque capture.
const methodeInitiale = new URLSearchParams(location.search).get("methode");
const methode0 = methodeInitiale in METHODES ? methodeInitiale : "jenks";
d3.select("#methodes").selectAll("button").data(Object.keys(METHODES)).join("button")
  .attr("type", "button").attr("data-methode", m => m)
  .text(m => METHODES[m].replace(/ \(.*\)/, ""))
  .on("click", (e, m) => { dessiner(m); history.replaceState(null, "", "?methode=" + m); });
dessiner(methode0);

// Bonus D, palier 1 : les établissements OSM qui ne tombent dans aucune wilaya (affichage facultatif).
const gHors = svg.append("g").attr("class", "hors").style("display", "none");
gHors.selectAll("circle").data(hors).join("circle")
  .attr("transform", p => `translate(${projection(p.geometry.coordinates)})`)
  .attr("r", 3).attr("fill", "#c2410c").attr("stroke", "#fff").attr("stroke-width", 0.6)
  .append("title").text(p => `${p.properties.nom ?? "(sans nom)"} : ${p.geometry.coordinates.join(", ")} (hors wilaya)`);
d3.select("#voir-hors").on("change", e => gHors.style("display", e.target.checked ? null : "none"));
d3.select("#nb-hors").text(hors.length);
if (new URLSearchParams(location.search).has("hors")) { d3.select("#voir-hors").property("checked", true); gHors.style("display", null); }

// Tableau des wilayas (lecture précise, et la jointure spatiale de la tâche 1.3)
d3.select("#tableau tbody").selectAll("tr")
  .data(wilayas.slice().sort((a, b) => d3.descending(a[INDIC], b[INDIC])), w => w.pcode)
  .join("tr")
  .html(w => `<th scope="row">${w.nom}</th><td>${fmt2(w[INDIC])}</td><td>${fmtEntier(w.occupes_14_64)}</td>` +
    `<td>${fmtEntier(w.pop_14_64)}</td><td>${fmt2(w.taux_chomage_14_64)}</td><td>${fmt1(w.densite)}</td>` +
    `<td>${w.etab_osm}</td><td>${w.universites_osm}</td>`);
d3.select("#tableau tfoot").html(`<tr><th scope="row">Mauritanie (ligne Total)</th><td>${fmt2(national[INDIC])}</td>` +
  `<td>${fmtEntier(national.occupes_14_64)}</td><td>${fmtEntier(national.pop_14_64)}</td><td>${fmt2(national.taux_chomage_14_64)}</td>` +
  `<td>${fmt1(national.population / d3.sum(wilayas, w => w.area_sqkm))}</td><td>${somme} (+${hors.length} hors wilaya)</td>` +
  `<td>${d3.sum(etab.values(), d => d.universites)}</td></tr>`);

document.getElementById("etat").textContent =
  `Jointure vérifiée : ${controles.objetsJoints} wilayas jointes, ${controles.polygonesSansDonnee} sans donnée, ` +
  `${controles.clesEnDouble} clé en double. Établissements OSM : ${somme} dans une wilaya + ${hors.length} hors wilaya = ${somme + hors.length}.`;
