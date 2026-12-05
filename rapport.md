# TP : Où sont les opportunités ?

**Nom :** Ahmed Elmaouloud · **Matricule :** 22051  
**Date :** 5 décembre 2026  
**Dépôt GitHub :** https://github.com/ahmedelmewloud/TP_SIG_D3

Pages : `starter/partie1.html` (carte) et `starter/partie2.html` (récit interactif), servies depuis la racine du TP (`python -m http.server 8000`).

## Captures

**Carte finale** (ruptures naturelles de Jenks, 5 classes) : `captures/carte.png`

![Carte finale](captures/carte.png)

**Autre classification** (quantiles, 5 classes) : `captures/carte_methode2.png`

![Autre classification](captures/carte_methode2.png)

**Récit, ordinateur** (1 280 px, étape 1 du récit guidé : Inchiri et Adrar sélectionnées) : `captures/recit_ordinateur.png`

![Récit, ordinateur](captures/recit_ordinateur.png)

**Récit, téléphone** (375 px) : `captures/recit_telephone.png`

![Récit, téléphone](captures/recit_telephone.png)

Captures supplémentaires : `captures/carte_methode3_intervalles_egaux.png`, `captures/recit_effectifs.png` (bascule en effectifs), `captures/recit_chomage_rural.png` (filtre rural, hachures et avertissement), `captures/bonus_d_points_hors_wilaya.png`.

## Ce que je remarque dans les données

1. **Les unités ne sont pas homogènes dans `dataset.csv`.** Les taux d'activité, d'occupation et de chômage sont en % (0 à 100 : `taux_chomage_14_64` = 26,43 pour le pays), alors que `taux_analphabetisme_15_plus`, `taux_scolarisation_6_11`, `part_universite_10_plus` et `part_femmes` sont des proportions (0 à 1 : 0,3069 pour l'analphabétisme national). Les effectifs ne sont pas entiers (4 927 532,31 habitants) : ils ont été pondérés par la source.
2. **16 lignes pour 15 wilayas.** La première ligne, `Total`, est l'agrégat national ; ce n'est pas une wilaya. Quatre noms sont écrits autrement que dans le GeoJSON (`Guidimakha` contre `Guidimagha`, `Nouakchott-Nord` avec un tiret contre `Nouakchott Nord`).
3. **Des cellules vides qui ne sont pas des zéros.** `population_rurale` et `taux_chomage_14_64_rural` sont vides pour les trois wilayas de Nouakchott, qui n'ont pas de milieu rural dans le recensement.
4. **Des sources de dates et de natures différentes.** Le recensement date de 2023 (dénombrement du 25 décembre 2023 au 8 janvier 2024 ; données mesurées mais déclarées). L'EDS couvre 2019-2021 ; c'est la seule **enquête** (estimations sur échantillon, sans intervalle de confiance) et elle n'a que 14 régions, avec « Tiris Zemour et Inchiri » fusionnées. Le bac couvre 2025 et 2026, avec une ligne par wilaya et par année. Les données OSM viennent d'un export de 2026 et sont collaboratives.
5. **Des valeurs extrêmes sur de petites populations.** Inchiri a le taux d'occupation le plus haut (56,86 %), mais sur 20 603 personnes de 14 à 64 ans. Le chômage rural de Tiris Zemmour (2,02 %) porte sur 10 720 ruraux. Inchiri compte aussi seulement 37 % de femmes (`part_femmes` = 0,3737).

Réponses aux questions de vérification de la tâche 0 :
- **Unités** : `taux_chomage_14_64` est en pourcentage (de 0 à 100 ; 26,43 pour le pays) ; `taux_analphabetisme_15_plus` est une proportion (de 0 à 1 ; 0,3069 pour le pays). Il faut le multiplier par 100 avant de l'afficher en %.
- **Lignes** : `dataset.csv` compte 16 lignes, alors que la Mauritanie a 15 wilayas. La ligne en trop est `Total` : c'est la valeur nationale, pas une wilaya.
- **Années** : `dataset.csv` vient du recensement de 2023 ; `eds_2019_2021_regions.csv` vient de l'EDS 2019-2021, et c'est **la seule enquête** (sur un échantillon, avec 14 régions seulement) ; le bac couvre les sessions 2025 et 2026 ; les établissements OSM viennent d'un export de 2026.

## Thèse initiale

> **En 2023, le taux d'occupation des 14-64 ans (`taux_occupation_14_64`) est plus élevé dans les wilayas du nord (Inchiri, Tiris Zemmour, Dakhlet Nouadhibou, Adrar) que dans les wilayas du sud-est (Hodh Chargui, Hodh El Gharbi, Assaba, Guidimagha, Gorgol).**

- Colonne : `taux_occupation_14_64` (`dataset.csv`, RGPH 2023).
- Critère de réfutation : la thèse est fausse si au moins une wilaya du nord a un taux plus bas qu'une wilaya du sud-est, ou si la moyenne pondérée du nord n'est pas plus élevée que celle du sud-est. Sur la carte, il suffirait d'une wilaya du nord en couleur claire et d'une wilaya du sud-est plus foncée qu'elle.

Écrire la thèse avant la carte protège du biais de confirmation : sans critère fixé d'avance, on aurait tendance à ne voir sur la carte que ce qui la confirme.

## Jointures (prédictions, diagnostic, validation)

**Prédictions (avant le code).** Entre `geographic_data.geojson` (`adm1_name`, 15 polygones) et `dataset.csv` (`wilaya`, 16 lignes), sans correction :
- jointure interne : **11 lignes**. Quatre noms sont écrits autrement, et la ligne `Total` n'a pas de polygone ;
- jointure à gauche : **15 lignes**, dont 4 sans donnée.

La console (`partie1.js`) et `tools/audit_join.py` donnent exactement ces chiffres : interne 11, à gauche 15 dont 4 sans donnée. Mes prédictions étaient justes.

**Diagnostic (Set, dans les deux sens).**
- Clés du tableau sans polygone : `Total`, `Guidimakha`, `Nouakchott-Ouest`, `Nouakchott-Nord`, `Nouakchott-Sud`.
- Polygones sans ligne : `Guidimagha`, `Nouakchott Nord`, `Nouakchott Ouest`, `Nouakchott Sud`.

**Correction sans modifier les fichiers** : `starter/table_correspondance.csv` (6 lignes).

| nom_source | nom_geo | Raison |
|---|---|---|
| Guidimakha | Guidimagha | orthographe (k / g) |
| Nouakchott-Nord | Nouakchott Nord | ponctuation (tiret) |
| Nouakchott-Ouest | Nouakchott Ouest | ponctuation (tiret) |
| Nouakchott-Sud | Nouakchott Sud | ponctuation (tiret) |
| Hodh Echargui | Hodh Chargui | orthographe (EDS) |
| Hodh Gharbi | Hodh El Gharbi | article omis (EDS) |

J'ai converti 4 noms pour le recensement, plus 2 pour l'EDS. La ligne **`Total` est retirée de la jointure** : c'est l'agrégat national, pas une wilaya. Je la garde à part comme valeur nationale de référence (trait de référence, légende, tableau de comparaison). L'ajouter aux wilayas doublerait toute somme. « Tiris Zemour et Inchiri » n'est **pas** converti : c'est une région fusionnée (voir Q3).

**Jointure** : `joindreRecensement()` dans `starter/commun.js` fait une jointure à gauche (gauche = les 15 polygones). Chaque objet reçoit le P-code, le nom, la surface et toutes les colonnes de sa ligne. Le code s'arrête avec un message visible dans la page s'il reste une wilaya sans donnée ou une clé en double.

**Validation** : `python tools/audit_join.py --table-de-correspondance starter/table_correspondance.csv` donne, pour le recensement, 15 lignes en jointure interne, 15 en jointure à gauche, 0 sans donnée et 0 doublon. Seule la ligne `Total` reste signalée, comme prévu. La console affiche les trois contrôles : 15 objets joints, 0 polygone sans donnée, 0 clé en double.

**Interpréter.** Sans diagnostic, la jointure interne aurait donné une carte de 11 wilayas. Guidimagha et les trois Nouakchott (1,8 million d'habitants, plus du tiers du pays) auraient disparu sans aucun message d'erreur. Une jointure naïve qui garde `Total` aurait par ailleurs compté le pays deux fois dans toute somme.

### Jointure spatiale (tâche 1.3)

Après `rembobinerPourD3`, l'aire maximale d'une wilaya vaut 0,0064 sr (bien moins que 0,1). Comptage avec `d3.geoContains` (identique à l'audit) :

| Wilaya | Établissements OSM | dont `university` |
|---|---:|---:|
| Adrar | 24 | 0 |
| Assaba | 41 | 0 |
| Brakna | 32 | 0 |
| Dakhlet Nouadhibou | 12 | 0 |
| Gorgol | 20 | 0 |
| Guidimagha | 30 | 0 |
| Hodh Chargui | 21 | 1 |
| Hodh El Gharbi | 14 | 0 |
| Inchiri | 2 | 0 |
| Nouakchott Nord | 98 | 0 |
| Nouakchott Ouest | 115 | 14 |
| Nouakchott Sud | 141 | 4 |
| Tagant | 15 | 0 |
| Tiris Zemmour | 10 | 0 |
| Trarza | 14 | 1 |
| **Hors de toute wilaya** | **67** | 1 |
| **Total** | **656** | 21 |

La somme est conservée : 589 + 67 = 656.

Les points hors wilaya se trouvent sur la rive sénégalaise du fleuve (par exemple −16,43 ; 16,20 et le village de Walaldé vers −14,20 ; 16,50), au Mali (Gogui, −9,33 ; 15,69 ; région de Kayes vers −12,1 ; 14,7) et sur la presqu'île de Nouadhibou (−17,05 ; 20,91 : l'École nationale d'enseignement maritime, hors du trait de côte simplifié). L'export HOT couvre un rectangle qui déborde sur les pays voisins.

**Sans rembobinage**, le comptage donne Adrar 632, Assaba 24, toutes les autres wilayas 0, et 0 point hors wilaya. Pour d3-geo, chaque anneau antihoraire entoure tout le reste du globe : presque chaque point est « contenu » dans le premier polygone testé (Adrar). C'est absurde.

**Interpréter.** Ces comptes mesurent surtout l'activité des cartographes bénévoles. Nouakchott concentre 354 points sur 589, alors que le Hodh Chargui (626 000 habitants) n'en a que 21. Pour trancher, il faudrait la liste officielle des établissements (annuaire statistique du ministère de l'Éducation) et la comparer à OSM wilaya par wilaya, ce qui mesurerait le taux de couverture d'OSM.

## Indicateur choisi

Les quatre mesures sont calculées dans `ajouterMesures()`. Exemple pour deux wilayas (console de `partie1.html`) :

| Mesure (dénominateur) | Hodh Chargui | Inchiri |
|---|---:|---:|
| Chômeurs = actifs − occupés (aucun : nombre absolu) | 28 659 | 2 593 |
| Part des emplois du pays (occupés du pays, ligne Total) | 12,08 % | 1,15 % |
| Emplois pour 1 000 personnes de 14-64 ans (population de 14-64 ans) | 372,7 | 568,6 |
| Densité (surface `area_sqkm`) | 3,4 hab./km² | 0,9 hab./km² |
| Chômage recalculé / fichier | 18,94 / 18,94 % | 18,12 / 18,12 % |

L'écart maximal entre le chômage recalculé et `taux_chomage_14_64`, sur les 15 wilayas, est de 0,005 point (arrondis).

**Choix : `taux_occupation_14_64`** (occupés ÷ population de 14-64 ans, en %).
1. Il répond à la question « où a-t-on le plus de chances d'avoir un emploi ? » : son dénominateur est toute la population en âge de travailler.
2. Contrairement au chômage, il ne dépend pas de qui se déclare « en recherche d'emploi ».
3. Contrairement à un effectif ou à une part, il ne fonce pas les wilayas simplement parce qu'elles sont peuplées.

## Classification

Indicateur : `taux_occupation_14_64`, 15 wilayas, 5 classes, palette `d3.schemeBlues[5]` (séquentielle, une seule teinte, lisible en niveaux de gris).

| Méthode | Seuils (scaleThreshold : seuil[i−1] ≤ x < seuil[i]) | Wilayas par classe (de la plus claire à la plus foncée) |
|---|---|---|
| Ruptures naturelles (Jenks) | 32,10 · 36,88 · 43,86 · 56,86 | 1 · 6 · 4 · 3 · 1 |
| Quantiles | 33,25 · 34,49 · 37,22 · 43,93 | 3 · 3 · 3 · 3 · 3 |
| Intervalles égaux | 34,22 · 39,88 · 45,54 · 51,20 | 6 · 5 · 2 · 1 · 1 |

Wilayas dont la couleur change selon la méthode :
- **Nouakchott-Ouest (44,21 %)** est dans la classe la plus foncée avec les quantiles, mais seulement dans la 4ᵉ avec Jenks.
- **Hodh Chargui (37,27 %)** et **Guidimagha (37,19 %)** sont dans la même classe avec Jenks, mais dans deux classes différentes avec les quantiles, qui coupent à 37,22 entre deux valeurs distantes de 0,08 point.
- **L'Adrar (28,56 %)** est seul dans sa classe avec Jenks ; les quantiles le regroupent avec Brakna et Tagant.

**Choix : Jenks, 5 classes.** Les valeurs ont un vrai saut entre 37,7 % (Assaba) et 43,9 % (Dakhlet Nouadhibou), et Jenks place une limite de classe exactement dans ce vide. Le lecteur voit donc deux groupes réels : le nord-ouest d'un côté, le reste du pays de l'autre. Les quantiles imposent 3 wilayas par classe et séparent des valeurs presque égales. Les intervalles égaux écrasent 11 wilayas dans les deux classes claires à cause de la seule valeur extrême d'Inchiri. La légende affiche les bornes réelles de chaque classe et le nombre de wilayas, ce qui rend visibles les deux classes à une seule wilaya (Inchiri, Adrar).

Contrôles : chaque wilaya a une seule couleur et aucune classe n'est vide. La légende écrit les valeurs extrêmes **observées** dans chaque classe, donc une valeur égale à un seuil apparaît bien dans la classe annoncée (Brakna = 32,10, premier seuil de Jenks, tombe dans la 2ᵉ classe, « 32,1 à 34,7 »).

**Interpréter (seuil du ministre).** Un ministre choisirait des intervalles égaux : seule Inchiri ressort et 13 wilayas paraissent « dans la moyenne ». Un journaliste critique choisirait des quantiles avec un seuil autour de 34,5 % : 6 wilayas, dont Nouakchott-Nord, tombent dans les deux classes « basses ». Ma légende donne la méthode, les bornes réelles, l'effectif de chaque classe et la valeur nationale (36,2 %), et la page offre une bascule entre les trois méthodes : le lecteur peut juger par lui-même.

## Choix de mise en page

- **Titre** (un message, vrai avec les trois méthodes puisqu'il cite des chiffres) : « En emploi : plus de 4 adultes sur 10 dans le nord-ouest minier et portuaire, moins de 4 sur 10 partout ailleurs ». Les quatre wilayas concernées dépassent 43 % ; la wilaya suivante est Assaba à 37,7 %.
- **Sous-titre** : indicateur, définition, population (14-64 ans), unité (%), année (RGPH 2023) et valeur nationale (36,2 %).
- **Légende** : bornes réelles, unité, méthode, effectif par classe, valeur nationale. L'entrée « donnée absente » (hachures) ne s'affiche que si une valeur manque, ce qui n'arrive pas pour le taux d'occupation.
- **Projection** : Equal Earth (aires égales), nommée sur la carte.
- **Hiérarchie** : aplats en avant, limites blanches fines, étiquettes directes (nom et valeur) avec un halo pour la lisibilité.
- **Nouakchott** : un carton en haut à droite (3 wilayas de 219 à 624 km²), relié à un repère sur la carte principale.
- **Annotations** : Inchiri (record, mais 20 603 personnes seulement) et Adrar (au nord aussi, mais le plus bas du pays).
- **Source et auteur** sous la carte. Un tableau dépliable donne les valeurs exactes et la jointure spatiale.
- **Pas d'échelle graphique ni de flèche du nord** : le nord est en haut par convention, et l'échelle d'Equal Earth varie avec la latitude ; une barre unique serait fausse aux bords et n'aide pas à lire un taux.
- **Usage de l'IA** : la mise en page a été produite avec l'IA (voir le journal). Proposition refusée : une première version des étiquettes en blanc sur les classes foncées, qui devenaient illisibles parce qu'une règle CSS `svg text { fill }` écrasait la couleur ; elle a été remplacée par un halo. J'ai aussi refusé une annotation de l'Adrar placée sur le Hodh Chargui, qui chevauchait son étiquette.

## Interprétation (Observation, Comparaison, Interprétation, Hypothèse, Preuve, Limite)

- **Observation.** En 2023, le taux d'occupation des 14-64 ans est de 56,9 % en Inchiri, 47,5 % au Tiris Zemmour, 44,2 % à Nouakchott-Ouest et 43,9 % à Dakhlet Nouadhibou. Partout ailleurs, il est compris entre 28,6 % (Adrar) et 37,7 % (Assaba).
- **Comparaison.** C'est 7,6 à 20,6 points de plus que la moyenne nationale (36,2 %). L'Adrar, au nord lui aussi, est 7,7 points sous cette moyenne et 8,7 points sous le Hodh Chargui (37,3 %).
- **Interprétation.** Cela suggère que les chances d'occuper un emploi sont plus élevées dans quelques wilayas du nord-ouest, mais que « le nord » n'est pas un bloc homogène.
- **Hypothèse.** Une explication possible serait la présence d'activités minières et portuaires, qui attirent des actifs (Inchiri ne compte que 37 % de femmes et son taux d'activité des hommes atteint 84,2 %). Pour la tester, il faudrait l'emploi par secteur et par wilaya, ainsi que les migrations internes.
- **Preuve.** `dataset.csv`, colonnes `taux_occupation_14_64`, `taux_activite_14_64_hommes` et `part_femmes`, ligne `Total` pour la valeur nationale ; carte `captures/carte.png`.
- **Limite.** Ce sont des moyennes par wilaya (MAUP) et des réponses déclarées au recensement. Les taux les plus élevés portent sur de petites populations (Inchiri : 20 603 personnes de 14-64 ans, 0,7 % du pays). L'emploi déclaré ne dit rien de la qualité de l'emploi (informel, temps partiel).

## Interactions justifiées

| Interaction | Question du lecteur à laquelle elle répond | Ce qu'elle révèle | Ce qu'elle peut cacher ou fausser |
|---|---|---|---|
| Survol ou focus clavier (carte, barres, nuage) : infobulle et surlignage dans les autres vues | « Combien exactement, et sur combien de personnes ? » | La valeur, la valeur nationale, la population concernée ; un avertissement sous 15 000 habitants | Elle n'apparaît qu'à la demande ; sur téléphone, il n'y a pas de survol (un tap sélectionne) |
| Clic ou Entrée : sélection de deux wilayas et tableau de comparaison | « Inchiri et Hodh Chargui ont-ils vraiment des situations opposées ? » | Les taux et les effectifs côte à côte avec la Mauritanie : un taux élevé sur peu de personnes face à un taux moyen sur beaucoup | Le choix des deux wilayas revient au lecteur : il peut ne comparer que des cas qui confirment son idée |
| Bascule taux / effectifs (cercles `scaleSqrt`, barres qui glissent) | « Où sont la plupart des personnes en emploi ou au chômage ? » | Le classement s'inverse : Nouakchott-Sud et Nord et le Hodh Chargui passent en tête ; Inchiri tombe en dernier | Les cercles de Nouakchott se chevauchent ; un effectif ne dit rien des chances individuelles |
| Filtre milieu (urbain / rural) pour le chômage | « Le chômage est-il un phénomène urbain ? » | Le chômage rural (19,5 %) est plus bas que l'urbain (31,0 %) ; Nouakchott apparaît hachurée (pas de milieu rural) | Des taux ruraux très bas sur moins de 11 000 habitants (Tiris Zemmour 2,0 %, Inchiri 3,6 %), signalés par un avertissement |
| Récit guidé en 4 étapes | « Par où commencer ? » | Le message se lit en trois clics, chaque étape avec un chiffre du fichier | Il impose un ordre de lecture et donc un cadrage ; la dernière étape rend la main au lecteur |
| Nuage université × taux, lié aux autres vues | « Les wilayas plus diplômées ont-elles plus d'emploi ? » | Une association faible, portée par Nouakchott-Ouest et Inchiri ; Nouakchott-Nord et Sud contredisent l'idée | 15 points seulement, risque d'erreur écologique, lecture causale tentante |

Sans aucune interaction, le message principal reste lisible : titre, étiquettes directes au bout des barres, trait national, encadré du contre-exemple et conclusion sont visibles d'emblée. Le récit guidé est l'interaction qui change le moins de conclusions (ses quatre états sont déjà accessibles par les commandes) : il guide la lecture, il ne révèle rien de nouveau.

**Architecture.** Une seule fonction modifie l'état (`changerEtat`, à laquelle `basculerSelection` délègue). Une seule fonction le lit pour redessiner les trois vues (`miseAJour`), plus `dessinerComparaison` qu'elle appelle. Aucune vue ne surveille l'autre. Trois clics successifs ne cassent rien : le troisième remplace la sélection la plus ancienne.

**Choix éditorial (tâche 2.1).** La page s'ouvre sur le taux d'occupation, trié par ordre décroissant, en bleus neutres. Elle le dit dans l'encadré « contexte » : c'est l'indicateur qui ne dépend pas de la déclaration de recherche d'emploi.

**Six étapes du récit.**
1. **Question** : où a-t-on le plus de chances d'avoir un emploi, et où toucher le plus de personnes sans emploi ?
2. **Contexte** : 36,2 % des 14-64 ans en emploi ; quatre chiffres du chômage (26,4 %, 14,04 %, 12,1 %, 10,3 %) qui ne mesurent pas la même chose.
3. **Première observation** : carte et barres du taux d'occupation ; le nord-ouest est en tête.
4. **Exploration** : infobulle, comparaison, bascule vers les effectifs, chômage par milieu.
5. **Contre-exemple** : l'Adrar, le passage aux effectifs et le nuage université × emploi.
6. **Conclusion** : la réponse dépend de la question (chances contre nombre de personnes), sans affirmation causale.

Disposition : sur ordinateur, la carte et les barres sont côte à côte, puis viennent la comparaison et le nuage pleine largeur. Sur téléphone (moins de 820 px), tout passe en une colonne.

**Que montre le classement que la carte cache, et inversement ?** Le classement montre les écarts exacts (Inchiri 56,9 % contre 47,5 % pour la deuxième wilaya) et rend Nouakchott aussi visible que l'Adrar. La carte montre la géographie (le nord-ouest contigu, le sud-est homogène autour de 37 %), mais donne à l'Adrar et au Tiris Zemmour une surface énorme pour 0,3 hab./km².

**Valeur nationale.** Elle vient de la ligne `Total` (36,22 %). La moyenne simple des 15 taux vaut 38,04 % : elle donnerait à Inchiri (20 603 personnes) le même poids qu'à Nouakchott-Sud (396 872 personnes). Ce n'est pas le taux national.

**Transitions.** Celle des barres qui glissent vers leur nouveau rang (même clé, le P-code) aide à suivre une même wilaya quand on bascule en effectifs. La croissance des cercles depuis un rayon nul n'apporte guère d'information : elle signale seulement le changement de représentation.

## Ma thèse mise à l'épreuve

- **Ce que je pensais.** En 2023, le taux d'occupation des 14-64 ans est plus élevé dans les wilayas du nord (Inchiri, Tiris Zemmour, Dakhlet Nouadhibou, Adrar) que dans celles du sud-est.
- **La vue qui l'a testée.** Les barres triées et le nuage de `partie2.html`, puis la bascule en effectifs.
- **Observation.** L'Adrar a le taux le plus bas du pays (28,56 %), sous les cinq wilayas du sud-est (34,18 % à 37,68 %). En moyenne pondérée, le nord atteint 43,1 % (102 116 occupés pour 236 769 personnes) contre 36,7 % au sud-est (437 855 pour 1 193 842). En effectifs, les quatre wilayas du nord ne comptent que 10,1 % des emplois du pays.
- **Interprétation.** Ma thèse est **nuancée** : vraie en moyenne et pour trois wilayas du nord-ouest, fausse pour l'Adrar. Elle répond à la question des chances individuelles, pas à celle du volume.
- **Hypothèse.** L'opposition pertinente serait plutôt « wilayas minières et portuaires du nord-ouest » contre « reste du pays » que nord contre sud-est. Il faudrait l'emploi par secteur pour la tester.
- Le test aurait pu donner l'inverse : un Adrar au-dessus de 37 % et un Hodh Chargui sous 30 % auraient confirmé la thèse sans réserve.

## Réponses Q1 à Q20

**Q1.** Avec une jointure interne naïve, Guidimagha et les trois Nouakchott disparaissent de la carte : leur emplacement reste blanc ou vide, ce qu'on peut confondre avec la mer ou une absence de données. Une « moyenne nationale » calculée sur les 11 wilayas restantes ignorerait 1,81 million d'habitants sur 4,93. Sur les taux d'occupation, elle passerait de 38,04 % (moyenne des 15) à 38,28 %. C'est plus dangereux qu'un message d'erreur parce que rien ne signale le problème : le chiffre a l'air normal (fichiers `dataset.csv` et `geographic_data.geojson`, audit : 11 lignes en jointure interne).

**Q2.** `bac_2025_2026_wilaya.csv` donne **30 lignes** pour 15 polygones (cardinalité n:1 : 2 lignes par wilaya). Sur une carte, chaque wilaya serait dessinée deux fois, et la couleur visible serait celle de la dernière ligne, au hasard de l'ordre du fichier. Une somme compterait deux sessions : 53 148 + 64 532 = 117 680 inscrits, qui ne correspondent à aucune session. Pour rendre la clé unique, on utilise la clé composée `wilaya + annee`, ou on filtre avant la jointure (`annee === 2026` donne 15 lignes, vérifié dans la console).

**Q3.** L'EDS fusionne **« Tiris Zemour et Inchiri »** en une seule région d'enquête (787 femmes et 383 hommes interrogés). Les noms des deux Hodh diffèrent aussi (`Hodh Echargui`, `Hodh Gharbi`), mais une correspondance suffit pour eux. Je n'ai pas le droit d'attribuer la même valeur aux deux wilayas : c'est la valeur de l'ensemble, dominé par le Tiris Zemmour (79 129 habitants contre 29 483 pour l'Inchiri en 2023). Deux solutions honnêtes :
- (a) dessiner une seule forme fusionnée (union des deux polygones) étiquetée « Tiris Zemmour + Inchiri », dont le coût est une unité de carte différente des autres et une géométrie à fabriquer ;
- (b) laisser les deux wilayas hachurées, avec la mention « valeur disponible seulement pour la région fusionnée » et la valeur en annotation, dont le coût est de perdre la couleur pour deux wilayas.

Une troisième option serait d'agréger toutes les sources aux 14 régions de l'EDS, ce qui fait perdre du détail partout.

**Q4.** Années : chômage, recensement 2023 (dénombrement de fin 2023 à début 2024) ; internet, EDS 2019-2021 ; bac, sessions 2025 et 2026. Le sous-titre doit le dire, par exemple : « Chômage : RGPH 2023 ; internet : EDS 2019-2021 (enquête, femmes de 15 à 49 ans) ; bac : session 2026 ». Une population de 2022 ne peut pas servir de dénominateur à des admis de 2025. C'est une projection, trois ans plus tôt, sur un autre découpage (13 unités, Nouakchott d'un seul tenant), et les admis se rapportent aux candidats ou à une classe d'âge, pas à la population totale.

**Q5.** `taux_chomage_14_64` est en % (26,43 pour le pays) et `taux_analphabetisme_15_plus` est une proportion (0,3069), soit un facteur 100 entre les deux. Sur un même axe, l'analphabétisme paraîtrait nul (0,3 sur une échelle de 0 à 40). Écrire « % » dans les deux légendes sans rien convertir afficherait « 0,31 % d'analphabètes » au lieu de 30,7 %. Il faut multiplier les proportions par 100 avant tout affichage.

**Q6.** Ce ne sont pas des zéros, et ce ne sont pas les mêmes absences. « 0 université dans OSM » veut dire qu'aucun bénévole n'en a cartographié : l'absence ne prouve rien (Dakhlet Nouadhibou a 0 université dans une wilaya, alors que l'École nationale d'enseignement maritime y est cartographiée mais tombe hors du polygone simplifié). Le chômage rural de Nouakchott est vide parce que le milieu rural n'existe pas dans ces wilayas : la valeur est sans objet. Sur une carte, il faut des **hachures**, jamais une couleur de la palette ni du gris clair qui ressemble à une petite valeur, avec une entrée de légende explicite (« pas de milieu rural, pas zéro », ou « 0 cartographié dans OSM »). Dans le code, je teste `v == null` avant tout calcul et toute couleur (`fmtPct`, `remplir`, tri des barres avec `?? -Infinity`).

**Q7.** Non. La wilaya qui a le plus de personnes en emploi est **Nouakchott-Sud** (`occupes_14_64` = 137 683), mais son `taux_occupation_14_64` (34,69 %) est sous la moyenne nationale. Les chances d'être en emploi sont les plus fortes en **Inchiri** (56,86 %), qui n'a que 11 715 personnes en emploi, soit le plus petit effectif du pays.

**Q8.** En aplats, le nombre de chômeurs fonce Nouakchott-Sud (77 419) et Nouakchott-Nord (71 672), que l'on voit à peine, et le Hodh Chargui (28 659), immense. L'œil lit la surface colorée : une grande wilaya foncée « pèse » visuellement plus, et une wilaya peuplée aura toujours beaucoup de chômeurs, même avec un taux faible (le Hodh Chargui a le 2ᵉ taux de chômage le plus bas). Un nombre absolu se représente par des **symboles proportionnels** (cercles dont l'aire suit l'effectif, `d3.scaleSqrt`), comme dans la bascule « effectifs » de la partie 2.

**Q9.** Avec 15 wilayas et 5 classes, les quantiles mettent **toujours 3 wilayas** dans la classe la plus foncée, quelles que soient les valeurs. Des valeurs très proches peuvent être séparées (Guidimagha 37,19 % et Hodh Chargui 37,27 % tombent dans deux classes différentes), et une valeur extrême est noyée avec deux autres (Inchiri 56,9 % dans la même classe que Nouakchott-Ouest, 44,2 %). Les intervalles égaux font l'inverse : la valeur extrême d'Inchiri étire le domaine, et 11 wilayas tiennent dans les deux classes les plus claires (6 + 5), les deux classes foncées ne contenant qu'une wilaya chacune.

**Q10.** Sur `taux_occupation_14_64` :
- les **intervalles égaux** (6 · 5 · 2 · 1 · 1) suggèrent « quelques wilayas exceptionnelles, un pays homogène » ;
- les **quantiles** (3 · 3 · 3 · 3 · 3) colorent 6 wilayas en clair, dont Nouakchott-Nord, et 6 en foncé, et suggèrent « un pays coupé en deux ».

Sur le chômage, Jenks à 2 classes donne 10 contre 5 wilayas « en difficulté » (de 28,87 % à 37,84 %), alors qu'un découpage à la médiane donnerait 7 contre 8. Aucune n'est fausse : chaque méthode applique correctement sa règle. C'est la légende qui rend la carte honnête ou trompeuse, selon qu'elle annonce la méthode, les bornes et l'effectif des classes.

**Q11.** Wilayas au chômage le plus bas : Inchiri 18,12 %, Hodh Chargui 18,94 %, Guidimagha 19,37 %, Assaba 19,43 %, Hodh El Gharbi 19,72 % (national 26,43 %).
- Hodh Chargui : chômage −7,49 points, occupation seulement +1,05 point (37,27 contre 36,22).
- Guidimagha : chômage −7,06 points, occupation +0,97 point.

Le premier écart est bien plus grand parce que le **taux d'activité** y est bas (45,98 % et 46,13 %, contre 49,24 % au niveau national). Moins de personnes se déclarent actives, le dénominateur du chômage rétrécit, et le chômage baisse sans que l'emploi augmente. **Inchiri fait exception** : chômage −8,31 points, occupation +20,64 points, parce que son taux d'activité est très élevé (69,44 % ; 84,15 % chez les hommes). Un chômage faible ne signifie donc pas un marché du travail solide : il peut traduire un retrait de l'activité.

**Q12.** Tiris Zemmour : chômage urbain 35,23 %, rural 2,02 %, ensemble 25,60 %. Tagant : urbain 32,52 %, rural 27,32 %, ensemble 28,87 %. La valeur unique de la wilaya cache un écart de 33 points entre la ville (Zouérate) et le reste ; elle est une moyenne pondérée par les actifs de chaque milieu. Une valeur unique pour tout le pays (26,43 %) cacherait de même l'écart urbain / rural (31,04 % contre 19,48 %) et l'écart entre wilayas (18,12 % à 37,84 %).

**Q13.** Deux taux voisins peuvent concerner des populations très différentes, et l'importance d'un problème dépend aussi du nombre de personnes touchées. Exemple : chômage du **Hodh Chargui** 18,94 % et de l'**Inchiri** 18,12 % (0,8 point d'écart), pour **28 659** chômeurs contre **2 593**, soit un facteur 11. Autre exemple en occupation : Tagant 32,59 % et Nouakchott-Nord 33,41 %, avec 20 052 et 128 620 personnes en emploi (facteur 6,4). L'infobulle affiche donc la population concernée et la part du total national.

**Q14 (tâche 2.4 faite).** La page s'ouvre sur les **taux d'occupation**, en bleus, triés par ordre décroissant. Un lecteur qui ne touche à rien retient « le nord-ouest d'abord ». Si elle s'ouvrait sur les effectifs de chômeurs, il retiendrait « Nouakchott d'abord » (45 % des chômeurs). Une palette rouge sur le chômage dramatiserait toutes les wilayas ; un tri alphabétique masquerait l'écart d'Inchiri. L'état initial est donc un choix éditorial : je l'annonce dans l'encadré « contexte » et le récit guidé montre les deux mesures.

**Q15 (tâche 2.4 faite).** Filtre rural : le taux le plus bas est celui du **Tiris Zemmour, 2,02 %**, qui repose sur **10 720 habitants ruraux** (tous âges ; les actifs ruraux sont encore moins nombreux). Inchiri suit avec 3,62 % sur 10 527 habitants. Je ne le mettrais pas en titre : la page affiche un avertissement sous 15 000 habitants. Pour l'EDS, les plus petits effectifs d'enquête sont 643 femmes à Dakhlet Nouadhibou, 247 hommes en Adrar, 252 au Tagant et 283 au Trarza : un pourcentage chez les hommes de l'Adrar repose sur 247 personnes interrogées, sans intervalle de confiance fourni. Je ne le mettrais pas non plus en titre.

**Q16.** Plus forte part de niveau université : Nouakchott-Ouest 13,80 %, Nouakchott-Nord 5,79 %, Inchiri 5,54 %, Nouakchott-Sud 4,55 %, Dakhlet Nouadhibou 3,73 %. Leurs taux de chômage vont de 18,12 % (Inchiri, le plus bas) à 35,99 % (Nouakchott-Sud, parmi les plus hauts) : pas de relation simple. Sur les 15 wilayas, la corrélation de Pearson entre `part_universite_10_plus` et `taux_chomage_14_64` vaut 0,12, et celle de rang (Spearman) 0,42 : les wilayas plus diplômées auraient plutôt **plus** de chômage déclaré. On ne peut pas en déduire que « former plus » augmenterait ou réduirait le chômage (erreur écologique, facteurs de confusion). Il faudrait des données individuelles (chômage par niveau de diplôme dans chaque wilaya), idéalement suivies dans le temps, ou une expérience ou évaluation d'un programme de formation.

**Q17.** Densité (`population ÷ area_sqkm`) : Nouakchott-Nord 2 810 hab./km², Nouakchott-Sud 1 836, Nouakchott-Ouest 328, contre 0,3 en Adrar et au Tiris Zemmour. La ville peut expliquer à la fois un fort niveau d'études (les universités y sont : 18 des 20 universités OSM situées dans une wilaya sont à Nouakchott ; les diplômés y migrent) et un fort chômage déclaré (marché du travail salarié où l'on « cherche » un emploi, alors qu'en milieu rural on travaille plus souvent dans l'agriculture ou l'élevage familial : chômage urbain 31,04 % contre 19,48 % en rural). Le logarithme de la densité est corrélé à la part universitaire (r = 0,43) et au chômage (r = 0,25) : la densité est un facteur de confusion plausible.

**Q18.** Problèmes avant même de répondre :
1. les années diffèrent (2019-2021 contre 2023) ;
2. les régions sont fusionnées (« Tiris Zemour et Inchiri » : seulement 13 wilayas comparables) ;
3. une enquête (estimations) est comparée à un recensement ;
4. les populations diffèrent (femmes de 15 à 49 ans contre ensemble des 14-64 ans) ;
5. 13 points seulement.

Avec ces réserves, la corrélation sur les 13 wilayas est faible (r = 0,38). Elle est portée par Nouakchott-Ouest (71,6 % d'usage d'internet, 44,2 % d'occupation) et Dakhlet Nouadhibou, et contredite par Nouakchott-Nord (58,9 % ; 33,4 %) et l'Adrar (39,0 % ; 28,6 %). On ne peut pas conclure que les deux vont ensemble.

**Q19.** Une interaction qui ne pourrait que confirmer ma thèse serait un filtre « wilayas du nord-ouest contre sud-est » qui exclut d'office l'Adrar, ou un filtre « population de plus de 50 000 habitants » qui retire Inchiri et Tiris Zemmour selon l'effet recherché. Autre exemple : afficher seulement le taux de chômage, où le sud-est paraît favorisé. Une interaction permet vraiment de trouver un contre-exemple si elle montre toutes les unités, si elle peut produire le résultat inverse (la bascule en effectifs inverse le classement), et si son état par défaut n'est pas choisi pour arranger la conclusion.

**Q20.** Le titre ne peut citer que **26,4 %** (`dataset.csv`, ligne `Total`, `taux_chomage_14_64`), puisque la carte utilise ce fichier. Le sous-titre doit dire : « chômage déclaré au recensement RGPH 2023 (fin 2023), personnes de 14 à 64 ans, chômeurs ÷ actifs ; définition différente de celle du BIT ». On ne peut pas comparer la carte au chiffre national d'une autre source : 14,04 % (enquête BIT, T3 2026), 12,1 % (ILOSTAT, 15 ans et plus, 2025) et 10,3 % (modèle de la Banque mondiale, 2025) ne mesurent pas la même chose, à la même date, sur la même population.

## Recommandation (250 à 350 mots)

**Note à l'organisme public de l'emploi et de la formation : quelles inégalités géographiques traiter en priorité ?**

Le recensement de 2023 (`dataset.csv`) conduit à deux priorités différentes selon que l'on vise les chances d'emploi ou le nombre de personnes.

**1. Le volume : Nouakchott-Nord, Nouakchott-Sud et le Hodh Chargui.** En effectifs (partie 2, bascule « effectifs »), Nouakchott-Nord et Nouakchott-Sud comptent environ 149 000 chômeurs déclarés de 14 à 64 ans. Leur taux de chômage (`taux_chomage_14_64` : 35,8 % et 36,0 %) et leur taux d'occupation (33,4 % et 34,7 %) sont tous deux moins favorables que la moyenne nationale (26,4 % et 36,2 %). Le Hodh Chargui a un taux moyen, mais c'est la troisième wilaya pour le nombre de personnes en emploi (122 676) et il compte 28 659 chômeurs.

**2. Les faibles chances d'emploi : Adrar, Brakna, Tagant.** La carte (partie 1, `taux_occupation_14_64`) montre que l'Adrar (28,6 %), le Brakna (32,1 %) et le Tagant (32,6 %) ont les taux d'occupation les plus bas. Les effectifs y sont faibles (11 876 personnes en emploi dans l'Adrar) : agir là, c'est choisir l'équité territoriale plutôt que le volume, et ce choix doit être assumé.

**Ce que ces chiffres ne disent pas.** Un chômage bas ne signale pas toujours un marché sain : au Hodh Chargui et au Guidimagha, il reflète surtout un faible taux d'activité (46 %). Rien ici ne permet d'affirmer qu'une offre de formation réduirait le chômage : les wilayas les plus diplômées n'ont pas moins de chômage déclaré (nuage de points, partie 2).

**Limites qui pourraient changer la recommandation.** Le chômage du recensement est déclaratif et deux fois plus élevé que celui de l'enquête BIT (14,04 %, 2026). Les moyennes par wilaya masquent les écarts entre villes et campagnes.

**Avant d'agir**, il faudrait vérifier ces écarts avec l'enquête emploi trimestrielle par wilaya, obtenir le chômage par niveau de diplôme et par secteur, et mener des entretiens de terrain sur les causes du faible taux d'activité.

## Journal IA

L'ensemble du TP (code, captures et rédaction de ce rapport) a été produit avec l'assistant **Claude Code (modèle Claude Opus 5.5, Anthropic)**, à ma demande. Je le déclare ici pour toutes les tâches, y compris celles marquées « Sans IA » ou « IA : indices seulement » dans l'énoncé (tâches 0, 1.1, 1.4, 1.7, 2.1, 2.5) : pour ces tâches, l'usage dépasse ce que l'énoncé autorise.

| Tâche | Outil | Demande (résumée) | Ce que j'ai gardé | Comment je l'ai vérifié | Modifié ou rejeté, et pourquoi |
|---|---|---|---|---|---|
| Toutes | Claude Code (Opus 5.5) | « Fais toutes les tâches du TP » | Code de `commun.js`, `partie1.js`, `partie2.js`, table de correspondance, brouillon du rapport | Exécution dans Chrome : aucune erreur en console ; chiffres comparés à `tools/audit_join.py` et à un script Python indépendant (sommes, seuils, corrélations) | Relecture complète du rapport à faire par moi |
| 1.2 | idem | Jointure à gauche vérifiée | `joindreRecensement()` avec arrêt si une wilaya n'a pas de donnée | Audit : 15/15, 0 doublon ; console : 15, 0, 0 | — |
| 1.3 | idem | Jointure spatiale `d3.geoContains` | Comptes par wilaya | Identiques à l'audit (589 + 67 = 656) ; essai sans rembobinage : Adrar 632 (absurde, comme attendu) | — |
| 1.5 | idem | Trois classifications | Seuils Jenks, quantiles, intervalles égaux | Recalculés en Python (mêmes seuils et effectifs) | — |
| 1.6 | idem | Mise en page de la carte | Carton, légende, annotations | Captures relues | **Rejeté** : étiquettes blanches sur les classes foncées, rendues illisibles par une règle CSS `svg text {fill}` ; **modifié** : annotations de l'Adrar et de l'Inchiri qui débordaient de la carte ou chevauchaient d'autres étiquettes |
| 2.2 | idem | Trait de référence | Valeur de la ligne `Total` (36,22 %) | Comparée à la moyenne des 15 taux (38,04 %) | **Rejeté** : recalculer la valeur nationale comme moyenne simple des 15 taux (non pondérée, fausse) |
| 2.3 | idem | Surlignage au survol | Couche de contours séparée, sans événements | Tests de survol, clic et clavier | **Rejeté** : `.raise()` sur la forme survolée (déplacer le nœud sous le pointeur peut relancer `pointerenter` en boucle) |
| 2.5, Q1-Q20, Recommandation | idem | Rédaction | Brouillons avec chiffres | Chaque chiffre recalculé depuis `dataset.csv` ; corrélations recalculées en Python | Aucun chiffre ne vient de l'IA hors des fichiers ; les hypothèses (mines, ports) sont présentées comme non prouvées |

**Fonctions clés expliquées.**
- `joindreRecensement` : retire `Total`, renomme les clés grâce à la table de correspondance, puis attache à chacun des 15 polygones sa ligne (jointure à gauche). Elle s'arrête s'il reste une wilaya sans donnée ou une clé en double.
- `jointureSpatiale` : pour chaque point OSM, cherche le polygone qui le contient (`d3.geoContains`, après rembobinage des anneaux), incrémente les comptes de cette wilaya et garde à part les points qui ne tombent dans aucune.
- `echelleCouleur` et `classesDe` : construisent l'échelle (`scaleThreshold` avec `seuilsJenks`, `scaleQuantile` ou `scaleQuantize`) sur les valeurs non nulles, puis listent pour la légende le minimum, le maximum et l'effectif réels de chaque classe.
- Projection : `d3.geoEqualEarth().fitExtent(...)` cadre le pays dans le SVG avec une projection à aires égales ; une seconde projection est cadrée sur les trois polygones de Nouakchott pour le carton.
- `changerEtat` et `miseAJour` : la première est la seule à modifier l'état partagé (indicateur, mesure, milieu, survol, sélection) ; la seconde redessine la carte, les barres, le nuage, la légende et le tableau à partir de cet état. Les `.join()` utilisent le P-code comme clé.

