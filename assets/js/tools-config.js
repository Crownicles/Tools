const toolsConfig = [
	{
		id: "ckwalide",
		title: "Ckwalidé",
		description: "Recherche instantanée des identifiants du jeu (objets, familiers, lieux, événements, missions, recettes, monstres…), à copier d’un clic.",
		path: "generators/ckwalide.html",
		category: "Principal",
		tags: ["Populaire", "Recherche", "IDs"],
		icon: "🔍",
		status: "active"
	},
	{
		id: "pet-food",
		title: "Recherche de nourriture",
		description: "Calcule la chance qu’un familier trouve à manger selon le temps depuis son dernier repas, et dit s’il vaut mieux l’envoyer ou y aller soi-même.",
		path: "generators/pet-food-simulator.html",
		category: "Simulation",
		tags: ["Familiers", "Probabilité", "Mathématiques"],
		icon: "🍖",
		status: "active"
	},
	{
		id: "pet-exploration",
		title: "Simulateur d’expéditions",
		description: "Choisis un familier et une expédition pour voir ses chances de réussir et ce qu’il en rapporte en moyenne, avec les règles actuelles du jeu.",
		path: "generators/expedition-simulator.html",
		category: "Simulation",
		tags: ["Familiers", "Probabilité", "Mathématiques"],
		icon: "🗺️",
		status: "active"
	},
	{
		id: "item-explorer",
		title: "Explorateur d’objets",
		description: "Compare les armes, armures, objets et potions du jeu, et essaie d’autres valeurs pour les équilibrer.",
		path: "generators/item-explorer/index.html",
		category: "Développement",
		tags: ["Équilibrage", "Objets", "Statistiques"],
		icon: "⚔️",
		status: "active"
	},
	{
		id: "map-visualizer",
		title: "Carte du monde",
		description: "Explore la carte illustrée du jeu : tous les lieux du continent et des îles, les chemins qui les relient et la durée de chaque trajet.",
		path: "generators/map-visualizer/index.html",
		category: "Visualisation",
		tags: ["Carte", "Graphe", "Visuel"],
		icon: "🗺️",
		status: "active"
	},
	{
		id: "campaign-visualizer",
		title: "Campagne",
		description: "Toutes les missions de la campagne dans l’ordre, avec leur texte en jeu, leurs récompenses, des filtres par thème et un graphique de progression.",
		path: "generators/campaign-visualizer.html",
		category: "Visualisation",
		tags: ["campaign", "GitHub", "visualisation", "missions"],
		icon: "🏰",
		status: "active"
	},
	{
		id: "expedition-risk-visualizer",
		title: "Risque d’expédition",
		description: "Compare les chances de tomber sur une expédition tranquille ou mortelle selon le terrain, avec les réglages lus dans le code du jeu.",
		path: "generators/expedition-risk-visualizer.html",
		category: "Simulation",
		tags: ["Expéditions", "Expedition", "Risques", "Probabilité"],
		icon: "🎲",
		status: "active"
	},
	{
		id: "expedition-biome-visualizer",
		title: "Biomes d’expédition",
		description: "Montre sur la carte les biomes de chaque lieu, leurs matériaux, leurs expéditions et les événements qui envoient le joueur ailleurs, et signale les données manquantes.",
		path: "generators/expedition-biome-visualizer/index.html",
		category: "Développement",
		tags: ["Expéditions", "Biomes", "Carte", "Équilibrage", "GitHub"],
		icon: "🧭",
		status: "active"
	},
	{
		id: "pet-preferences-visualizer",
		title: "Préférences des familiers",
		description: "Montre les terrains que chaque familier aime ou déteste en expédition, et quels familiers envoyer sur chacun.",
		path: "generators/pet-preferences-visualizer.html",
		category: "Simulation",
		tags: ["Familiers", "Expéditions", "Expedition", "Préférences"],
		icon: "🐾",
		status: "active"
	},
	{
		id: "tournament-explorer",
		title: "Résultats de tournois",
		description: "Taux de victoire des classes et des familiers, et résultats contre chaque adversaire, à partir du CSV d’un tournoi simulé avec /test aitournament.",
		path: "generators/tournament-results-explorer.html",
		category: "Développement",
		tags: ["Données", "Tournois", "Analyse"],
		icon: "🏆",
		status: "active"
	},
	{
		id: "class-balancing",
		title: "Équilibrage des classes",
		description: "Modifie les statistiques des classes, compare-les au jeu au niveau de ton choix et télécharge les fichiers.",
		path: "generators/classBalancing.html",
		category: "Développement",
		tags: ["Classes", "Stats", "Équilibrage"],
		icon: "⚖️",
		status: "active"
	},
	{
		id: "items-csv",
		title: "Objets du jeu en CSV",
		description: "Affiche les armes, armures, potions et objets d’une branche du jeu dans un tableau à filtrer et trier, puis l’exporte en CSV pour Excel ou Google Sheets.",
		path: "generators/itemCSVGenerator.html",
		category: "Développement",
		tags: ["Convertisseur", "JSON", "CSV"],
		icon: "📄",
		status: "active"
	},
	{
		id: "missions",
		title: "Générateur de missions",
		description: "Crée une mission ou modifie une mission du jeu, puis copie son JSON et ses textes dans toutes les langues.",
		path: "generators/missions.html",
		category: "Générateurs",
		tags: ["Générateur", "JSON"],
		icon: "📜",
		status: "active"
	},
	{
		id: "monsters",
		title: "Générateur de monstres",
		description: "Règle un monstre, compare-le à ceux du jeu et récupère les fichiers à ajouter.",
		path: "generators/monsters.html",
		category: "Générateurs",
		tags: ["Générateur", "JSON", "Monstres"],
		icon: "👾",
		status: "active"
	},
	{
		id: "events",
		title: "Générateur d’événements",
		description: "Écris un nouvel événement, ses choix et leurs issues, et récupère les fichiers prêts à ajouter au jeu.",
		path: "generators/events.html",
		category: "Générateurs",
		tags: ["Générateur", "JSON", "Événements"],
		icon: "📅",
		status: "active"
	},
	{
		id: "event-editor",
		title: "Éditeur d’événements",
		description: "Écris et modifie les événements du jeu (textes, choix, conditions, conséquences, emojis), puis exporte un patch à appliquer au code.",
		path: "generators/event-editor.html",
		category: "Générateurs",
		tags: ["Événements", "GitHub", "Édition", "patch", "Visualisation"],
		icon: "📜",
		status: "active"
	},
	{
		id: "events-balance",
		title: "Équilibrage des événements",
		description: "Ce que rapporte chaque événement selon le joueur et ses choix, ceux qui sont trop généreux ou trop durs, et les lieux, routes et boucles les plus rentables.",
		path: "generators/events-balance.html",
		category: "Développement",
		tags: ["Équilibrage", "Événements", "GitHub", "Statistiques", "Routes"],
		icon: "⚖️",
		status: "active"
	},
	{
		id: "map-graph",
		title: "Graphe de la carte",
		description: "Les lieux du jeu et leurs liens en graphe, avec les durées, les événements et les monstres de chaque lieu.",
		path: "generators/mapGraph.html",
		category: "Visualisation",
		tags: ["Carte", "Nœuds"],
		icon: "🕸️",
		status: "active"
	},
	{
		id: "mission-p2p",
		title: "Mission lieu à lieu",
		description: "Calcule la variante d’une mission qui va d’un lieu à un autre, ou relit une variante existante, avec la route la plus courte et le texte affiché en jeu.",
		path: "generators/mission-place-to-place.html",
		category: "Développement",
		tags: ["Missions", "Carte"],
		icon: "📍",
		status: "active"
	},
	{
		id: "small-events-balance",
		title: "Équilibrage des mini-événements",
		description: "La chance de tomber sur chaque mini-événement selon le lieu et la situation du joueur, avec sa rareté, ses conditions, ses réglages et ses textes.",
		path: "generators/small-events-balance.html",
		category: "Développement",
		tags: ["Équilibrage", "Probabilités", "Mini-événements", "Analyse"],
		icon: "🎲",
		status: "active"
	},
	{
		id: "game-economy-dashboard",
		title: "Économie du jeu",
		description: "Ce que rapportent les missions, la campagne et les ligues, ce que coûtent les villes, et la force des objets et des classes, lus dans les fichiers du jeu.",
		path: "generators/game-economy-dashboard.html",
		category: "Développement",
		tags: ["Économie", "Items", "Missions", "Campagne", "Classes", "Ligues"],
		icon: "💰",
		status: "active"
	},
	{
		id: "cooking-recipe-visualizer",
		title: "Recettes de cuisine",
		description: "Toutes les recettes de cuisine : ingrédients, résultat, XP gagnée, emplacements du fourneau qui les proposent et façons de les apprendre.",
		path: "generators/cooking-recipe-visualizer.html",
		category: "Visualisation",
		tags: ["Cuisine", "Recettes", "Fourneau", "Potions", "Matériaux"],
		icon: "🍳",
		status: "active"
	},
	{
		id: "cooking-slot-explorer",
		title: "Emplacements du fourneau",
		description: "Montre les recettes que le fourneau propose à un joueur, jour par jour et relance après relance, avec la couverture des recettes, les grades, l’XP et un équilibrage modifiable.",
		path: "generators/cooking-slot-explorer.html",
		category: "Développement",
		tags: ["Cuisine", "Fourneau", "Équilibrage", "Rotation", "Simulation"],
		icon: "🔥",
		status: "active"
	},
	{
		id: "king-guard-visualizer",
		title: "Gardes du roi",
		description: "Explore les 1 710 gardes du roi que /combat envoie quand personne n’est disponible : équipement, familier, stats, cotes, avantages entre classes et choix de l’adversaire pour un joueur donné.",
		path: "generators/king-guard-visualizer.html",
		category: "Visualisation",
		tags: ["Combat", "Gardes", "Équilibrage", "Familiers", "Équipement"],
		icon: "💂",
		status: "active"
	},
	{
		id: "material-explorer",
		title: "Matériaux",
		description: "Où trouver chaque matériau, à quoi il sert, et ce que coûte l’amélioration de chaque arme et armure.",
		path: "generators/material-explorer/index.html",
		category: "Visualisation",
		tags: ["Matériaux", "Upgrades", "Recettes", "Comparaison", "Analyse"],
		icon: "⚒️",
		status: "active"
	},
	{
		id: "city-explorer",
		title: "Villes",
		description: "Chaque ville avec ses boutiques, ses services, son auberge (plats du jour et chambres) et le prix de ses logements, à comparer deux par deux.",
		path: "generators/city-explorer.html",
		category: "Visualisation",
		tags: ["Villes", "Auberges", "Boutiques", "Comparaison", "Services"],
		icon: "🏘️",
		status: "active"
	},
	{
		id: "map-builder",
		title: "Éditeur de carte",
		description: "Place les lieux et les chemins du jeu sur leurs cartes, fabrique les images montrées aux joueurs et les propose par pull request.",
		path: "generators/map-builder/index.html",
		category: "Développement",
		tags: ["Carte", "Éditeur", "PR", "GitHub", "Coords"],
		icon: "🗺️",
		status: "active"
	},
	{
		id: "material-loot-balance",
		title: "Butin de matériaux",
		description: "Les matériaux que le forgeron demande pour améliorer chaque arme et chaque armure, les biomes et les boss qui les donnent, et l’équilibre de la demande.",
		path: "generators/material-loot-balance.html",
		category: "Développement",
		tags: ["Matériaux", "Loot", "Upgrades", "Équilibrage", "Probabilités"],
		icon: "🎁",
		status: "active"
	},
	{
		id: "lore-graph",
		title: "Graphe du lore",
		description: "Les personnages et les lieux de Crownicles et ce qui les relie, en graphe interactif : lore actuel ou proposition de refonte, fiches, sources et personnages encore à relier pour de nouvelles quêtes.",
		path: "generators/lore-graph/index.html",
		category: "Visualisation",
		tags: ["Lore", "Personnages", "Graphe", "Quêtes", "Écriture"],
		icon: "📜",
		status: "active"
	},
	{
		id: "event-rewrites",
		title: "Réécriture des events",
		description: "Relis les events réécrits : textes, conditions et effets de chaque issue, avant et après, entre deux branches du jeu.",
		path: "generators/event-rewrites/index.html",
		category: "Visualisation",
		tags: ["Events", "Lore", "Écriture", "Karma", "Comparaison", "Branches"],
		icon: "✍️",
		status: "active"
	},
	{
		id: "music-player",
		title: "Musiques et sons",
		description: "Écoute les musiques de chaque lieu, enchaînées comme dans l’application, et tous les sons avec leurs variantes, dans la dernière version ou une ancienne.",
		path: "generators/music-player.html",
		category: "Principal",
		tags: ["Musique", "Sons", "Application", "Écoute"],
		icon: "🎵",
		status: "active"
	}
];
