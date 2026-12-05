// Partie 2 : récit interactif en D3.
// Architecture (tâche 2.3) : UN état partagé, modifié par une seule fonction (changerEtat),
// et UNE fonction de mise à jour (miseAJour) qui redessine toutes les vues à partir de cet état.
// Aucune vue ne « surveille » une autre.

import {
  fmtEntier, fmt1, fmtPct, afficherErreur,
  chargerCorrespondance, joindreRecensement, ajouterMesures, echelleCouleur, classesDe
} from "./commun.js";

let lignes, geoBrut, correspondance;
try {
  [lignes, geoBrut, correspondance] = await Promise.all([
    d3.csv("../data/dataset.csv", d3.autoType),
    d3.json("../data/geographic_data.geojson"),
    chargerCorrespondance("table_correspondance.csv")
  ]);
} catch (err) {
  afficherErreur("Données introuvables : ouvrez la page avec un serveur local, depuis la racine du TP. Détail : " + err.message);
  throw err;
}

// Jointure vérifiée (même fonction que la partie 1) : arrêt avec message si une wilaya reste sans donnée.
let wilayas, national, controles;
try {
  ({wilayas, national, controles} = joindreRecensement(lignes, geoBrut, correspondance));
} catch (err) {
  afficherErreur(err.message);
  throw err;
}
ajouterMesures(wilayas, national);
console.log("Jointure :", controles);
const geo = rembobinerPourD3(geoBrut);
for (const w of wilayas) w.feature = geo.features.find(f => f.properties.adm1_pcode === w.pcode);
const nomCourt = n => n.replace("Nouakchott ", "NKC-").replace("Dakhlet Nouadhibou", "D. Nouadhibou");

// ---------------------------------------------------------------------------
// Définition des mesures affichables
// ---------------------------------------------------------------------------
const SEUIL_PETITE_POP = 15000; // seuil annoncé : avertir si la population du milieu est < 15 000 habitants

function mesureCourante(e) {
  if (e.indicateur === "occupation") {
    return e.mesure === "taux"
      ? {cle: "taux_occupation_14_64", libelle: "Taux d'occupation des 14-64 ans", unite: "%", nat: national.taux_occupation_14_64,
         pop: w => w.pop_14_64, libPop: "personnes de 14-64 ans", palette: d3.schemeBlues[5]}
      : {cle: "occupes_14_64", libelle: "Personnes de 14-64 ans en emploi", unite: "personnes", nat: national.occupes_14_64,
         pop: w => w.pop_14_64, libPop: "personnes de 14-64 ans", palette: null};
  }
  if (e.mesure === "effectif") {
    return {cle: "chomeurs_14_64", libelle: "Chômeurs de 14-64 ans (actifs − occupés)", unite: "personnes", nat: national.chomeurs_14_64,
      pop: w => w.actifs_14_64, libPop: "actifs de 14-64 ans", palette: null};
  }
  const suff = {ensemble: "", urbain: "_urbain", rural: "_rural"}[e.milieu];
  return {
    cle: "taux_chomage_14_64" + suff,
    libelle: "Taux de chômage des 14-64 ans" + {ensemble: "", urbain: ", milieu urbain", rural: ", milieu rural"}[e.milieu],
    unite: "%", nat: national["taux_chomage_14_64" + suff],
    pop: {ensemble: w => w.actifs_14_64, urbain: w => w.population_urbaine, rural: w => w.population_rurale}[e.milieu],
    libPop: {ensemble: "actifs de 14-64 ans", urbain: "habitants du milieu urbain (tous âges)", rural: "habitants du milieu rural (tous âges)"}[e.milieu],
    palette: d3.schemeOranges[5]
  };
}
const fmtVal = (v, m) => v == null ? "donnée absente" : (m.unite === "%" ? fmtPct(v) : fmtEntier(v));

// ---------------------------------------------------------------------------
// État partagé
// ---------------------------------------------------------------------------
const etat = {indicateur: "occupation", mesure: "taux", milieu: "ensemble", survol: null, selection: []};

/** La seule fonction qui modifie l'état. */
function changerEtat(patch) {
  Object.assign(etat, patch);
  if (etat.indicateur === "occupation" || etat.mesure === "effectif") etat.milieu = "ensemble";
  miseAJour();
}
function basculerSelection(pcode) {
  const s = etat.selection.filter(p => p !== pcode);
  if (s.length === etat.selection.length) { s.push(pcode); if (s.length > 2) s.shift(); }
  changerEtat({selection: s});
}

// ---------------------------------------------------------------------------
// Infobulle (survol, focus clavier, toucher)
// ---------------------------------------------------------------------------
const bulle = d3.select("#infobulle");
function montrerBulle(event, w) {
  const m = mesureCourante(etat);
  const v = w[m.cle], p = m.pop(w);
  bulle.html(`<b>${w.nom}</b><br>${m.libelle}&nbsp;: <b>${fmtVal(v, m)}</b>` +
    (m.unite === "%" ? `<br>Valeur nationale&nbsp;: ${fmtPct(m.nat)}` : `<br>${fmt1(100 * v / m.nat)}&nbsp;% du total national`) +
    `<br>Population concernée&nbsp;: ${p == null ? "aucune (pas de milieu rural)" : fmtEntier(p) + " " + m.libPop}` +
    (p != null && p < SEUIL_PETITE_POP ? `<br><span style="color:#9a3412">⚠ moins de ${fmtEntier(SEUIL_PETITE_POP)} habitants : chiffre fragile</span>` : ""));
  let x, y;
  if (event.type === "focus") {
    const r = event.currentTarget.getBoundingClientRect();
    x = r.right + window.scrollX; y = r.top + window.scrollY;
  } else { x = event.pageX; y = event.pageY; }
  const largeur = 260;
  bulle.style("left", Math.min(x + 12, window.scrollX + document.documentElement.clientWidth - largeur - 8) + "px")
    .style("top", (y + 12) + "px").style("opacity", 1);
}
function cacherBulle() { bulle.style("opacity", 0); }

/** Branche les mêmes événements sur les formes de toutes les vues. */
function interactif(sel) {
  return sel
    .attr("tabindex", 0).attr("role", "button").classed("forme", true)
    .attr("aria-label", w => `${w.nom}`)
    .on("pointerenter", (e, w) => { changerEtat({survol: w.pcode}); montrerBulle(e, w); })
    .on("pointermove", (e, w) => montrerBulle(e, w))
    .on("pointerleave", () => { changerEtat({survol: null}); cacherBulle(); })
    .on("focus", (e, w) => { changerEtat({survol: w.pcode}); montrerBulle(e, w); })
    .on("blur", () => { changerEtat({survol: null}); cacherBulle(); })
    .on("click", (e, w) => basculerSelection(w.pcode)) // au toucher, un tap déclenche click : il sélectionne
    .on("keydown", (e, w) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); basculerSelection(w.pcode); } });
}

// ---------------------------------------------------------------------------
// Vue 1 : carte (Equal Earth) + carton Nouakchott + cercles proportionnels en effectifs
// ---------------------------------------------------------------------------
const LC = 600, HC = 700;
const svgC = d3.select("#vue-carte").append("svg").attr("viewBox", `0 0 ${LC} ${HC}`).attr("aria-labelledby", "titre-carte");
svgC.append("defs").append("pattern")
  .attr("id", "hachures").attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)")
  .call(p => p.append("rect").attr("width", 6).attr("height", 6).attr("fill", "#fff"))
  .call(p => p.append("line").attr("y2", 6).attr("stroke", "#8a8f99").attr("stroke-width", 2));
const projection = d3.geoEqualEarth().fitExtent([[10, 30], [590, 560]], geo);
const chemin = d3.geoPath(projection);
const gPoly = svgC.append("g");
const gContours = svgC.append("g");
const gCercles = svgC.append("g");
const NKC = wilayas.filter(w => w.nom.startsWith("Nouakchott"));
const carton = {x0: 8, y0: 8, x1: 158, y1: 210};
const projCarton = d3.geoEqualEarth().fitExtent([[carton.x0 + 8, carton.y0 + 22], [carton.x1 - 8, carton.y1 - 8]],
  {type: "FeatureCollection", features: NKC.map(w => w.feature)});
const cheminCarton = d3.geoPath(projCarton);
const gCarton = svgC.append("g");
gCarton.append("rect").attr("x", carton.x0).attr("y", carton.y0).attr("width", carton.x1 - carton.x0).attr("height", carton.y1 - carton.y0)
  .attr("fill", "#fafafa").attr("stroke", "#9aa0ab");
gCarton.append("text").attr("x", carton.x0 + 6).attr("y", carton.y0 + 15).attr("font-size", 12).attr("font-weight", 600).text("Carton : Nouakchott");
const [[bx0, by0], [bx1, by1]] = chemin.bounds({type: "FeatureCollection", features: NKC.map(w => w.feature)});
svgC.append("rect").attr("x", bx0 - 3).attr("y", by0 - 3).attr("width", bx1 - bx0 + 6).attr("height", by1 - by0 + 6).attr("fill", "none").attr("stroke", "#1d2433");
svgC.append("line").attr("x1", bx0 - 3).attr("y1", by0 - 3).attr("x2", carton.x1).attr("y2", carton.y1).attr("stroke", "#9aa0ab").attr("stroke-dasharray", "3 3");
const gLegC = svgC.append("g").attr("transform", `translate(250, 585)`);
const rayon = d3.scaleSqrt().range([0, 42]); // aire du cercle proportionnelle à l'effectif

// ---------------------------------------------------------------------------
// Vue 2 : barres horizontales triées
// ---------------------------------------------------------------------------
const LB = 560, HAUT_BARRE = 27, MB = {haut: 34, droite: 70, bas: 10, gauche: 108};
const HB = MB.haut + wilayas.length * HAUT_BARRE + MB.bas;
const svgB = d3.select("#vue-barres").append("svg").attr("viewBox", `0 0 ${LB} ${HB}`).attr("aria-labelledby", "titre-barres");
const x = d3.scaleLinear().range([MB.gauche, LB - MB.droite]);
const y = d3.scaleBand().range([MB.haut, HB - MB.bas]).padding(0.2);
const gAxeX = svgB.append("g").attr("transform", `translate(0, ${MB.haut})`);
const gBarres = svgB.append("g");
const refNat = svgB.append("g").attr("class", "ref");
refNat.append("line").attr("y1", MB.haut - 4).attr("y2", HB - MB.bas).attr("stroke", "#1d2433").attr("stroke-dasharray", "4 3");
refNat.append("text").attr("y", HB - 2).attr("font-size", 11).attr("text-anchor", "middle");

// ---------------------------------------------------------------------------
// Vue 3 : nuage de points (contre-exemple)
// ---------------------------------------------------------------------------
const LN = 900, HN = 430, MN = {haut: 20, droite: 30, bas: 46, gauche: 56};
const svgN = d3.select("#vue-nuage").append("svg").attr("viewBox", `0 0 ${LN} ${HN}`).attr("aria-labelledby", "titre-nuage");
const xn = d3.scaleLinear().domain([0, d3.max(wilayas, w => w.part_universite_10_plus * 100) * 1.08]).range([MN.gauche, LN - MN.droite]).nice();
const yn = d3.scaleLinear().range([HN - MN.bas, MN.haut]);
const rn = d3.scaleSqrt().domain([0, d3.max(wilayas, w => w.pop_14_64)]).range([0, 26]);
svgN.append("g").attr("transform", `translate(0, ${HN - MN.bas})`)
  .call(d3.axisBottom(xn).ticks(8).tickFormat(v => fmt1(v) + " %"))
  .call(g => g.append("text").attr("x", LN - MN.droite).attr("y", 36).attr("fill", "#1d2433").attr("text-anchor", "end").attr("font-size", 12)
    .text("Part des 10 ans et plus de niveau Université (%)"));
const gAxeYN = svgN.append("g").attr("transform", `translate(${MN.gauche}, 0)`);
const libYN = svgN.append("text").attr("x", MN.gauche + 6).attr("y", MN.haut + 4).attr("font-size", 12);
const refN = svgN.append("line").attr("x1", MN.gauche).attr("x2", LN - MN.droite).attr("stroke", "#1d2433").attr("stroke-dasharray", "4 3");
const refNTexte = svgN.append("text").attr("x", LN - MN.droite).attr("font-size", 11).attr("text-anchor", "end");
const gPoints = svgN.append("g");
const PLACEMENT_OCC = { // [part université (%), taux (%)] du début de l'étiquette
  "Assaba": [2.5, 42.2], "Hodh Chargui": [2.5, 41.1], "Guidimagha": [2.5, 40.0], "Hodh El Gharbi": [2.5, 38.9],
  "Gorgol": [0.15, 29.6], "Brakna": [0.15, 28.2], "Tagant": [2.6, 30.8]
};

// ---------------------------------------------------------------------------
// Mise à jour : lit l'état, redessine les trois vues
// ---------------------------------------------------------------------------
const DUREE = 650;
function miseAJour() {
  const m = mesureCourante(etat);
  const valeurs = wilayas.map(w => w[m.cle]);
  const enTaux = m.unite === "%";
  const couleur = enTaux ? echelleCouleur("jenks", valeurs, m.palette) : null;
  const remplir = w => {
    if (!enTaux) return "#e6e8ec";
    const v = w[m.cle];
    return v == null ? "url(#hachures)" : couleur(v);
  };
  const estSel = w => etat.selection.includes(w.pcode);
  const estSurvol = w => etat.survol === w.pcode;
  const contour = w => estSurvol(w) ? "#000" : estSel(w) ? "#c2410c" : "#fff";
  const epaisseur = w => estSurvol(w) || estSel(w) ? 2.5 : 0.8;

  // Titres : ils changent avec la mesure (tâche 2.4)
  d3.select("#titre-carte").text(enTaux ? `${m.libelle} (%), 2023` : `${m.libelle}, 2023 (cercles proportionnels)`);
  d3.select("#note-carte").text(enTaux
    ? "Aplats, 5 classes par ruptures naturelles (Jenks) ; projection Equal Earth (aires égales)."
    : "Surface du cercle proportionnelle au nombre de personnes (d3.scaleSqrt) ; les aplats gris ne codent rien.");
  d3.select("#titre-barres").text(enTaux ? "Classement des 15 wilayas (même échelle de couleur)" : "Classement des 15 wilayas en nombre de personnes");
  d3.select("#note-barres").text(enTaux
    ? `Trait pointillé : valeur nationale (${fmtPct(m.nat)}, ligne « Total » du fichier, pas la moyenne des 15 taux).`
    : `Total national : ${fmtEntier(m.nat)} personnes.`);

  // --- Carte : polygones (clé = P-code). Entrée : 15 chemins au premier appel ; mise à jour : couleur et contour ; sortie : aucune.
  gPoly.selectAll("path").data(wilayas, w => w.pcode)
    .join(enter => enter.append("path").attr("d", w => chemin(w.feature)).call(interactif))
    .attr("fill", remplir).attr("stroke", contour).attr("stroke-width", epaisseur)
    .attr("aria-label", w => `${w.nom} : ${fmtVal(w[m.cle], m)}`);
  // Contours de survol / sélection dessinés au-dessus, sans événements (pas de .raise() sous le pointeur).
  gContours.selectAll("path").data(wilayas.filter(w => estSurvol(w) || estSel(w)), w => w.pcode)
    .join("path").attr("d", w => chemin(w.feature)).attr("fill", "none").attr("pointer-events", "none")
    .attr("stroke", contour).attr("stroke-width", 2.5);
  gCarton.selectAll("path").data(NKC, w => w.pcode)
    .join(enter => enter.append("path").attr("d", w => cheminCarton(w.feature)).call(interactif))
    .attr("fill", remplir).attr("stroke", contour).attr("stroke-width", w => epaisseur(w) + 0.7)
    .attr("aria-label", w => `${w.nom} : ${fmtVal(w[m.cle], m)}`);
  gCarton.selectAll("text.lab").data(NKC, w => w.pcode).join("text").attr("class", "lab")
    .attr("transform", w => { const [cx, cy] = cheminCarton.centroid(w.feature); return `translate(${cx + (w.nom.endsWith("Ouest") ? 8 : 0)},${cy})`; })
    .attr("text-anchor", "middle").attr("font-size", 10.5).attr("pointer-events", "none")
    .attr("paint-order", "stroke").attr("stroke", "#fff").attr("stroke-width", 2.5)
    .text(w => nomCourt(w.nom));

  // --- Carte : cercles proportionnels en effectifs (entrée : rayon 0 -> r ; sortie : r -> 0, puis suppression)
  rayon.domain([0, enTaux ? 1 : d3.max(valeurs)]);
  const donneesCercles = enTaux ? [] : wilayas.slice().sort((a, b) => d3.descending(a[m.cle], b[m.cle]));
  gCercles.selectAll("circle").data(donneesCercles, w => w.pcode)
    .join(
      enter => enter.append("circle").attr("r", 0)
        .attr("transform", w => `translate(${chemin.centroid(w.feature)})`).call(interactif),
      update => update,
      exit => exit.transition().duration(DUREE / 2).attr("r", 0).remove()
    )
    .attr("fill", etat.indicateur === "occupation" ? "#2c6fad" : "#d9480f").attr("fill-opacity", 0.6)
    .attr("stroke", w => estSurvol(w) ? "#000" : estSel(w) ? "#c2410c" : "#fff").attr("stroke-width", w => estSurvol(w) || estSel(w) ? 2.5 : 1)
    .attr("aria-label", w => `${w.nom} : ${fmtVal(w[m.cle], m)}`)
    .transition().duration(DUREE).attr("r", w => rayon(w[m.cle]));

  // --- Légende de la carte (change avec la bascule et le filtre)
  gLegC.selectAll("*").remove();
  if (enTaux) {
    const classes = classesDe(couleur, valeurs).slice().reverse();
    gLegC.append("text").attr("font-size", 12).attr("font-weight", 600).text(`${m.libelle.replace(" des 14-64 ans", "")} (%)`);
    const g = gLegC.selectAll("g").data(classes).join("g").attr("transform", (d, i) => `translate(0, ${10 + i * 19})`);
    g.append("rect").attr("width", 22).attr("height", 15).attr("fill", d => d.couleur).attr("stroke", "#9aa0ab");
    g.append("text").attr("x", 28).attr("y", 12).attr("font-size", 11.5)
      .text(d => (d.min === d.max ? fmt1(d.min) : `${fmt1(d.min)} à ${fmt1(d.max)}`) + ` (${d.n})`);
    if (valeurs.some(v => v == null)) {
      const ya = 10 + classes.length * 19;
      gLegC.append("rect").attr("y", ya).attr("width", 22).attr("height", 15).attr("fill", "url(#hachures)").attr("stroke", "#9aa0ab");
      gLegC.append("text").attr("x", 28).attr("y", ya + 12).attr("font-size", 11.5).text("pas de milieu rural (pas zéro)");
    }
  } else {
    // Légende de taille exacte (bonus A, palier 1) : mêmes rayons que la carte.
    const max = d3.max(valeurs);
    const refs = [max, max / 4, max / 16].map(v => +d3.format(".1r")(v));
    gLegC.append("text").attr("font-size", 12).attr("font-weight", 600).text("Nombre de personnes");
    const base = 10 + 2 * rayon(refs[0]) + 4;
    const g = gLegC.selectAll("g").data(refs).join("g");
    g.append("circle").attr("cx", 45).attr("cy", d => base - rayon(d)).attr("r", d => rayon(d)).attr("fill", "none").attr("stroke", "#5b6372");
    g.append("line").attr("x1", 45).attr("x2", 100).attr("y1", d => base - 2 * rayon(d)).attr("y2", d => base - 2 * rayon(d)).attr("stroke", "#9aa0ab");
    g.append("text").attr("x", 104).attr("y", d => base - 2 * rayon(d) + 4).attr("font-size", 11.5).text(d => fmtEntier(d));
  }

  // --- Barres : .data(wilayas, d => d.pcode).join()
  // Entrée : au premier appel, crée un groupe (barre + nom + valeur) par wilaya, placé à sa position de tri.
  // Mise à jour : chaque groupe garde SA wilaya (clé = P-code) ; il glisse vers son nouveau rang et sa barre change de longueur.
  // Sortie : aucune ici (les 15 wilayas restent) ; si une donnée disparaissait, son groupe serait supprimé.
  const tri = wilayas.slice().sort((a, b) => d3.descending(a[m.cle] ?? -Infinity, b[m.cle] ?? -Infinity));
  y.domain(tri.map(w => w.pcode));
  x.domain([0, d3.max(valeurs) * 1.02]).nice();
  gAxeX.transition().duration(DUREE)
    .call(d3.axisTop(x).ticks(5).tickFormat(v => enTaux ? fmt1(v) : d3.formatLocale({decimal: ",", thousands: " ", grouping: [3]}).format("~s")(v).replace("k", " k")))
    .call(g => g.select(".domain").remove());
  const groupes = gBarres.selectAll("g.barre").data(wilayas, w => w.pcode)
    .join(enter => {
      const g = enter.append("g").attr("class", "barre").attr("transform", w => `translate(0, ${y(w.pcode)})`);
      g.append("rect").attr("x", MB.gauche).attr("height", y.bandwidth()).attr("width", 0).call(interactif);
      g.append("text").attr("class", "nom").attr("x", MB.gauche - 6).attr("y", y.bandwidth() / 2).attr("dy", "0.35em")
        .attr("text-anchor", "end").attr("font-size", 12).text(w => nomCourt(w.nom));
      g.append("text").attr("class", "val").attr("y", y.bandwidth() / 2).attr("dy", "0.35em").attr("font-size", 11.5).attr("x", MB.gauche);
      return g;
    });
  groupes.transition().duration(DUREE).attr("transform", w => `translate(0, ${y(w.pcode)})`);
  groupes.select("rect")
    .attr("fill", w => enTaux ? remplir(w) : (etat.indicateur === "occupation" ? "#2c6fad" : "#d9480f"))
    .attr("stroke", w => estSurvol(w) ? "#000" : estSel(w) ? "#c2410c" : (w[m.cle] == null ? "#8a8f99" : "none"))
    .attr("stroke-width", w => estSurvol(w) || estSel(w) ? 2.5 : 1)
    .attr("aria-label", w => `${w.nom} : ${fmtVal(w[m.cle], m)}`)
    .transition().duration(DUREE)
    .attr("width", w => w[m.cle] == null ? 30 : x(w[m.cle]) - MB.gauche);
  groupes.select("text.nom").attr("font-weight", w => estSel(w) || estSurvol(w) ? 700 : 400);
  groupes.select("text.val").text(w => w[m.cle] == null ? "donnée absente" : fmtVal(w[m.cle], m).replace(" personnes", ""))
    .transition().duration(DUREE).attr("x", w => (w[m.cle] == null ? MB.gauche + 30 : x(w[m.cle])) + 4);
  refNat.style("display", enTaux ? null : "none")
    .transition().duration(DUREE).attr("transform", `translate(${x(enTaux ? m.nat : 0)}, 0)`);
  refNat.select("text").text(`Mauritanie : ${fmtPct(m.nat)}`);

  // --- Nuage (contre-exemple) : y = taux de l'indicateur choisi (toujours un taux, milieu « ensemble »)
  const cleY = etat.indicateur === "occupation" ? "taux_occupation_14_64" : "taux_chomage_14_64";
  const natY = national[cleY];
  yn.domain([d3.min(wilayas, w => w[cleY]) - 3, d3.max(wilayas, w => w[cleY]) + 3]).nice();
  d3.select("#titre-nuage").text(etat.indicateur === "occupation"
    ? "Les wilayas les plus diplômées ont-elles plus d'emploi ? (taux d'occupation, 2023)"
    : "Les wilayas les plus diplômées ont-elles moins de chômage ? (taux de chômage, 2023)");
  gAxeYN.transition().duration(DUREE).call(d3.axisLeft(yn).ticks(6).tickFormat(v => fmt1(v) + " %"));
  libYN.text(etat.indicateur === "occupation" ? "Taux d'occupation, 14-64 ans (%)" : "Taux de chômage, 14-64 ans (%)");
  refN.transition().duration(DUREE).attr("y1", yn(natY)).attr("y2", yn(natY));
  refNTexte.transition().duration(DUREE).attr("y", yn(natY) - 4).text(`Mauritanie : ${fmtPct(natY)}`);
  const pts = gPoints.selectAll("g.pt").data(wilayas.slice().sort((a, b) => b.pop_14_64 - a.pop_14_64), w => w.pcode)
    .join(enter => {
      const g = enter.append("g").attr("class", "pt");
      g.append("circle").attr("r", w => rn(w.pop_14_64)).call(interactif);
      g.append("line").attr("class", "rappel").attr("stroke", "#9aa0ab").attr("pointer-events", "none");
      g.append("text").attr("font-size", 11).attr("pointer-events", "none").attr("paint-order", "stroke")
        .attr("stroke", "#fff").attr("stroke-width", 3).text(w => nomCourt(w.nom));
      return g;
    });
  pts.transition().duration(DUREE).attr("transform", w => `translate(${xn(w.part_universite_10_plus * 100)},${yn(w[cleY])})`);
  pts.select("circle")
    .attr("fill", etat.indicateur === "occupation" ? "#2c6fad" : "#d9480f").attr("fill-opacity", 0.45)
    .attr("stroke", w => estSurvol(w) ? "#000" : estSel(w) ? "#c2410c" : "#fff").attr("stroke-width", w => estSurvol(w) || estSel(w) ? 3 : 1)
    .attr("aria-label", w => `${w.nom} : université ${fmt1(w.part_universite_10_plus * 100)} %, ${fmtPct(w[cleY])}`);
  // Étiquettes : à droite du cercle, sauf dans le groupe serré du sud-est (taux d'occupation),
  // où elles sont rangées à part avec un trait de rappel (position en coordonnées des données).
  const place = etat.indicateur === "occupation" ? PLACEMENT_OCC : {};
  const decal = w => {
    const p = place[w.nom];
    if (!p) return null;
    return [xn(p[0]) - xn(w.part_universite_10_plus * 100), yn(p[1]) - yn(w[cleY])];
  };
  pts.select("text").attr("x", w => decal(w)?.[0] ?? rn(w.pop_14_64) + 3).attr("y", w => decal(w)?.[1] ?? 0).attr("dy", "0.35em")
    .attr("font-weight", w => estSel(w) || estSurvol(w) ? 700 : 400);
  pts.select("line.rappel").attr("x2", w => decal(w) ? decal(w)[0] - 2 : 0).attr("y2", w => decal(w)?.[1] ?? 0)
    .style("display", w => decal(w) ? null : "none");

  // --- Avertissement petites populations (seuil annoncé)
  const fragiles = wilayas.filter(w => { const p = m.pop(w); return w[m.cle] != null && p != null && p < SEUIL_PETITE_POP; });
  const absentes = wilayas.filter(w => w[m.cle] == null);
  const av = d3.select("#avertissement");
  if (fragiles.length || absentes.length) {
    av.style("display", "block").html(
      (fragiles.length ? `⚠ <b>Petites populations</b> (moins de ${fmtEntier(SEUIL_PETITE_POP)} habitants dans le milieu)&nbsp;: ` +
        fragiles.map(w => `${w.nom} (${fmtPct(w[m.cle])} sur ${fmtEntier(m.pop(w))} hab.)`).join(", ") +
        ". Un taux calculé sur si peu de personnes peut varier beaucoup : ne pas en faire un titre. " : "") +
      (absentes.length ? `<br>Hachures : ${absentes.map(w => w.nom).join(", ")} n'ont pas de milieu rural dans le recensement (valeur absente, pas zéro).` : ""));
  } else av.style("display", "none");

  // --- Commandes : état visuel des boutons
  for (const [id, cle] of [["b-indicateur", "indicateur"], ["b-mesure", "mesure"], ["b-milieu", "milieu"]]) {
    d3.selectAll(`#${id} button`).attr("aria-pressed", function () { return this.dataset.v === etat[cle]; });
  }
  d3.selectAll("#b-milieu button").property("disabled", etat.indicateur !== "chomage" || etat.mesure !== "taux");

  dessinerComparaison();
}

// ---------------------------------------------------------------------------
// Tableau de comparaison (deux wilayas + Mauritanie)
// ---------------------------------------------------------------------------
function dessinerComparaison() {
  const sel = etat.selection.map(p => wilayas.find(w => w.pcode === p));
  const zone = d3.select("#tableau-comparaison");
  if (!sel.length) { zone.html(`<p class="vide">Aucune wilaya sélectionnée.</p>`); return; }
  const lignesT = [
    ["Taux d'occupation 14-64 ans", w => fmtPct(w.taux_occupation_14_64)],
    ["Taux de chômage 14-64 ans", w => fmtPct(w.taux_chomage_14_64)],
    ["Taux d'activité 14-64 ans", w => fmtPct(w.taux_activite_14_64)],
    ["Chômage urbain / rural", w => `${fmtPct(w.taux_chomage_14_64_urbain)} / ${fmtPct(w.taux_chomage_14_64_rural)}`],
    ["Personnes en emploi (14-64)", w => fmtEntier(w.occupes_14_64)],
    ["Chômeurs (14-64)", w => fmtEntier(w.chomeurs_14_64)],
    ["Population de 14-64 ans", w => fmtEntier(w.pop_14_64)],
    ["Niveau Université (10 ans et +)", w => fmtPct(w.part_universite_10_plus * 100)],
  ];
  const cols = [...sel, {...national, nom: "Mauritanie (Total)"}];
  zone.html(`<table><thead><tr><th>Indicateur (RGPH 2023)</th>${cols.map(w => `<th>${w.nom}</th>`).join("")}</tr></thead><tbody>` +
    lignesT.map(([lib, f]) => `<tr><td>${lib}</td>${cols.map(w => `<td>${f(w)}</td>`).join("")}</tr>`).join("") +
    `</tbody></table>` + (sel.length === 1 ? `<p class="vide">Sélectionnez une deuxième wilaya pour comparer.</p>` : ""));
}

// ---------------------------------------------------------------------------
// Commandes et récit guidé (bonus C, palier 2)
// ---------------------------------------------------------------------------
d3.selectAll("#b-indicateur button").on("click", function () { changerEtat({indicateur: this.dataset.v}); });
d3.selectAll("#b-mesure button").on("click", function () { changerEtat({mesure: this.dataset.v}); });
d3.selectAll("#b-milieu button").on("click", function () { changerEtat({milieu: this.dataset.v}); });

const pc = nom => wilayas.find(w => w.nom === nom).pcode;
const ETAPES = [
  {etat: {indicateur: "occupation", mesure: "taux", milieu: "ensemble", selection: [pc("Inchiri"), pc("Adrar")]},
   texte: "En taux, le nord-ouest minier et portuaire domine : 56,9 % des 14-64 ans en emploi en Inchiri. Mais l'Adrar, au nord lui aussi, a le taux le plus bas du pays (28,6 %)."},
  {etat: {indicateur: "occupation", mesure: "effectif", milieu: "ensemble", selection: [pc("Inchiri"), pc("Hodh Chargui")]},
   texte: "En effectifs, tout s'inverse : Inchiri compte 11 715 personnes en emploi, Hodh Chargui 122 676, dix fois plus. Les barres gardent leur wilaya et glissent vers leur nouveau rang."},
  {etat: {indicateur: "chomage", mesure: "taux", milieu: "rural", selection: [pc("Tiris Zemmour"), pc("Gorgol")]},
   texte: "Chômage rural : Tiris Zemmour affiche 2,0 %, le plus bas, mais sur 10 720 ruraux seulement (avertissement). Nouakchott n'a pas de milieu rural : hachures, pas zéro."},
  {etat: {indicateur: "occupation", mesure: "taux", milieu: "ensemble", selection: []},
   texte: "À vous : changez l'indicateur, la mesure ou le milieu, et comparez deux wilayas de votre choix."}
];
d3.selectAll(".etapes button").on("click", function () {
  const i = +this.dataset.etape;
  d3.selectAll(".etapes button").attr("aria-pressed", function () { return +this.dataset.etape === i; });
  d3.select("#texte-etape").text(ETAPES[i].texte);
  changerEtat({...ETAPES[i].etat, survol: null});
});

// État initial : les taux d'occupation, sans sélection (choix éditorial annoncé dans l'encadré « contexte »).
// Paramètres d'URL facultatifs pour reproduire une capture : ?etape=0..3
const etapeURL = new URLSearchParams(location.search).get("etape");
if (etapeURL != null && ETAPES[+etapeURL]) document.querySelector(`.etapes button[data-etape="${+etapeURL}"]`).click();
else miseAJour();

document.getElementById("etat").textContent =
  `Jointure vérifiée : ${controles.objetsJoints} wilayas jointes, ${controles.polygonesSansDonnee} sans donnée, ${controles.clesEnDouble} clé en double.`;
