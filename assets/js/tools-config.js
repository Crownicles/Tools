const toolsConfig = [
    {
        id: 'ckwalide',
        title: 'Ckwalidé',
        description: "Outil principal pour trouver les identifiants (IDs) des objets, familiers et lieux. Indispensable pour les testeurs et les joueurs.",
        path: 'generators/ckwalide.html',
        category: 'Principal',
        tags: ['Populaire', 'Recherche', 'IDs'],
        icon: '🔍',
        status: 'active'
    },
    {
        id: 'pet-food',
        title: 'Simulateur de nourriture (familiers)',
        description: 'Simule la courbe de probabilité de recherche de nourriture selon le délai de nourrissage et la force.',
        path: 'generators/pet-food-simulator.html',
        category: 'Simulation',
        tags: ['Familiers', 'Probabilité', 'Mathématiques'],
        icon: '🍖',
        status: 'active'
    },
        {
        id: 'pet-exploration',
        title: 'Simulateur pour les expéditions (familiers)',
        description: 'Simule les expéditions.',
        path: 'generators/expedition-simulator.html',
        category: 'Simulation',
        tags: ['Familiers', 'Probabilité', 'Mathématiques'],
        icon: '📊',
        status: 'legacy'
    },
    {
        id: 'item-explorer',
        title: 'Explorateur d\'Objets',
        description: 'Comparaison avancée d\'objets, filtrage et analyse statistique. Idéal pour l\'équilibrage des items.',
        path: 'generators/item-explorer/index.html',
        category: 'Développement',
        tags: ['Équilibrage', 'Objets', 'Statistiques'],
        icon: '⚔️',
        status: 'active'
    },
    {
        id: 'map-visualizer',
        title: 'Visualiseur de carte',
        description: 'Visualise les emplacements et liens de carte. Utile pour les développeurs et agréable pour explorer.',
        path: 'generators/map-visualizer/index.html',
        category: 'Visualisation',
        tags: ['Carte', 'Graphe', 'Visuel'],
        icon: '🗺️',
        status: 'active'
    },
    {
        id: 'campaign-visualizer',
        title: 'Crownicles Campaign Visualizer',
        description: 'Visualiseur et analyseur de Core/resources/campaign.json (avec traductions fr optionnelles). Charge depuis GitHub ou fichier local.',
        path: 'generators/campaign-visualizer.html',
        category: 'Visualisation',
        tags: ['campaign', 'GitHub', 'visualisation', 'missions'],
        icon: '🏰',
        status: 'legacy'
    },
    {
        id: 'expedition-risk-visualizer',
        title: 'Visualiseur de Risque d\'Expédition',
        description: 'Visualise la distribution des risques générés pour les expéditions selon le terrain.',
        path: 'generators/expedition-risk-visualizer.html',
        category: 'Simulation',
        tags: ['Expéditions', 'Expedition', 'Risques', 'Probabilité'],
        icon: '🎲',
        status: 'active'
    },
    {
        id: 'expedition-biome-visualizer',
        title: 'Biomes d\'expédition',
        description: 'Compare la couverture des biomes par zone, détecte les mappings et loots manquants, et visualise les redirections forcées des événements.',
        path: 'generators/expedition-biome-visualizer/index.html',
        category: 'Développement',
        tags: ['Expéditions', 'Biomes', 'Carte', 'Équilibrage', 'GitHub'],
        icon: '🧭',
        status: 'active'
    },
    {
        id: 'pet-preferences-visualizer',
        title: 'Préférences des Familiers',
        description: 'Visualise les lieux aimés et détestés par chaque familier pour les expéditions.',
        path: 'generators/pet-preferences-visualizer.html',
        category: 'Simulation',
        tags: ['Familiers', 'Expéditions', 'Expedition', 'Préférences'],
        icon: '🐾',
        status: 'active'
    },
    {
        id: 'tournament-explorer',
        title: 'Résultats de tournois',
        description: 'Analyse des résultats CSV des tournois. Taux de victoire, matchups et top performers.',
        path: 'generators/tournament-results-explorer.html',
        category: 'Développement',
        tags: ['Données', 'Tournois', 'Analyse'],
        icon: '🏆',
        status: 'active'
    },
    {
        id: 'class-balancing',
        title: 'Équilibrage des classes',
        description: 'Visualiser et ajuster les changements de statistiques des classes pour l\'équilibrage.',
        path: 'generators/classBalancing.html',
        category: 'Développement',
        tags: ['Classes', 'Stats', 'Équilibrage'],
        icon: '⚖️',
        status: 'active'
    },
    {
        id: 'items-csv',
        title: 'Items JSON → CSV',
        description: 'Convertit les fichiers JSON d\'objets en CSV pour une utilisation dans Excel.',
        path: 'generators/itemCSVGenerator.html',
        category: 'Développement',
        tags: ['Convertisseur', 'JSON', 'CSV'],
        icon: '📄',
        status: 'active'
    },
    {
        id: 'missions',
        title: 'Générateur de missions',
        description: 'Génère les fichiers JSON pour les missions. Outil ancien mais toujours utile.',
        path: 'generators/missions.html',
        category: 'Générateurs',
        tags: ['Générateur', 'JSON'],
        icon: '📜',
        status: 'legacy'
    },
    {
        id: 'monsters',
        title: 'Générateur de monstres',
        description: 'Génère les fichiers JSON pour les monstres. Outil ancien mais toujours utile.',
        path: 'generators/monsters.html',
        category: 'Générateurs',
        tags: ['Générateur', 'JSON', 'Monstres'],
        icon: '👾',
        status: 'legacy'
    },
    {
        id: 'events',
        title: 'Générateur d\'événements',
        description: 'Génère les fichiers JSON pour les événements. Actuellement pas à jour (à mettre à jour).',
        path: 'generators/events.html',
        category: 'Générateurs',
        tags: ['Générateur', 'JSON', 'Événements'],
        icon: '📅',
        status: 'obsolete'
    },
    {
        id: 'event-editor',
        title: 'Éditeur d\'événements',
        description: 'Visualise et édite les big events (texte principal, choix avec emojis, conséquences de chaque sortie) depuis GitHub, puis exporte un fichier .patch appliquable sur la codebase.',
        path: 'generators/event-editor.html',
        category: 'Visualisation',
        tags: ['Événements', 'GitHub', 'Édition', 'patch', 'Visualisation'],
        icon: '📜',
        status: 'legacy'
    },
    {
        id: 'events-balance',
        title: 'Équilibrage des événements',
        description: 'Analyse l\'équilibrage des big events en supposant que le joueur connaît les meilleurs choix : valeur attendue par event, détection des events trop rentables ou trop punitifs, et rentabilité des routes/localisations.',
        path: 'generators/events-balance.html',
        category: 'Développement',
        tags: ['Équilibrage', 'Événements', 'GitHub', 'Statistiques', 'Routes'],
        icon: '⚖️',
        status: 'legacy'
    },
    {
        id: 'map-graph',
        title: 'Graphe de la carte',
        description: 'Vue en graphe des nœuds de la carte.',
        path: 'generators/mapGraph.html',
        category: 'Visualisation',
        tags: ['Carte', 'Nœuds'],
        icon: '🕸️',
        status: 'obsolete'
    },
    {
        id: 'mission-p2p',
        title: 'Mission Lieu-à-Lieu',
        description: 'Aide à la génération de missions type lieu-à-lieu.',
        path: 'generators/mission-place-to-place.html',
        category: 'Développement',
        tags: ['Missions', 'Carte'],
        icon: '📍',
        status: 'active'
    },
    {
        id: 'small-events-balance',
        title: 'Équilibrage Mini-Événements',
        description: 'Analyse la distribution des raretés, probabilités théoriques et propriétés de chaque mini-événement depuis les JSONs de ressources.',
        path: 'generators/small-events-balance.html',
        category: 'Développement',
        tags: ['Équilibrage', 'Probabilités', 'Mini-événements', 'Analyse'],
        icon: '🎲',
        status: 'active'
    },
    {
        id: 'game-economy-dashboard',
        title: 'Dashboard Économie du Jeu',
        description: 'Vue globale de l\'économie : distribution des items par rareté/nature, récompenses des missions, progression de campagne, classes et ligues.',
        path: 'generators/game-economy-dashboard.html',
        category: 'Développement',
        tags: ['Économie', 'Items', 'Missions', 'Campagne', 'Classes', 'Ligues'],
        icon: '💰',
        status: 'active'
    },
    {
        id: 'cooking-recipe-visualizer',
        title: 'Visualiseur de Recettes de Cuisine',
        description: 'Explore les recettes de cuisine : potions, nourritures, matériaux. Visualise les slots, les sources de découverte et les ingrédients.',
        path: 'generators/cooking-recipe-visualizer.html',
        category: 'Visualisation',
        tags: ['Cuisine', 'Recettes', 'Slots', 'Potions', 'Matériaux'],
        icon: '🍳',
        status: 'legacy'
    },
    {
        id: 'cooking-slot-explorer',
        title: 'Explorateur des Slots de Cuisine',
        description: 'Rejoue l\'algorithme de rotation du four : slots proposés jour par jour, couverture des recettes, grades, XP et constantes d\'équilibrage éditables.',
        path: 'generators/cooking-slot-explorer.html',
        category: 'Développement',
        tags: ['Cuisine', 'Slots', 'Équilibrage', 'Rotation', 'Simulation'],
        icon: '🔥',
        status: 'legacy'
    },
    {
        id: 'king-guard-visualizer',
        title: 'Visualiseur des Gardes du roi',
        description: 'Rejoue l\'ancienne génération aléatoire des gardes du roi de /fight (remplacée en jeu par une bibliothèque de gardes) : niveau, classe, équipement, familier, stats finales, distributions et constantes éditables.',
        path: 'generators/king-guard-visualizer.html',
        category: 'Simulation',
        tags: ['Combat', 'Gardes', 'Équilibrage', 'Familiers', 'Équipement', 'Simulation'],
        icon: '💂',
        status: 'obsolete'
    },
    {
        id: 'material-explorer',
        title: 'Explorateur de Matériaux',
        description: 'Visualise, compare et analyse les matériaux : utilisation en recettes, sources (compost/craft), et détail des upgrades d\'items.',
        path: 'generators/material-explorer/index.html',
        category: 'Visualisation',
        tags: ['Matériaux', 'Upgrades', 'Recettes', 'Comparaison', 'Analyse'],
        icon: '⚒️',
        status: 'legacy'
    },
    {
        id: 'city-explorer',
        title: 'Explorateur de Villes',
        description: 'Visualise chaque ville, ses boutiques, son auberge (plats, chambres, prix) et la disponibilité du forgeron. Comparaison côte à côte.',
        path: 'generators/city-explorer.html',
        category: 'Visualisation',
        tags: ['Villes', 'Auberges', 'Boutiques', 'Comparaison', 'Services'],
        icon: '🏘️',
        status: 'active'
    },
    {
        id: 'map-builder',
        title: 'Map Builder',
        description: "Éditeur visuel des coordonnées de carte (continent principal + îles). Synchronise automatiquement avec Crownicles et ouvre des PRs (mapCoords, rendus images, fonds).",
        path: 'generators/map-builder/index.html',
        category: 'Développement',
        tags: ['Carte', 'Éditeur', 'PR', 'GitHub', 'Coords'],
        icon: '🗺️',
        status: 'legacy'
    },
    {
        id: 'material-loot-balance',
        title: 'Équilibrage Loot de Matériaux',
        description: 'Simule et équilibre les pools de loot de matériaux par catégorie d\'upgrade. Affiche distributions, probabilités et impact des changements.',
        path: 'generators/material-loot-balance.html',
        category: 'Développement',
        tags: ['Matériaux', 'Loot', 'Upgrades', 'Équilibrage', 'Probabilités'],
        icon: '🎁',
        status: 'legacy'
    },
    {
        id: 'lore-graph',
        title: 'Graphe du lore',
        description: 'Tous les personnages nommés de Crownicles, leurs lieux et leurs relations sous forme de graphe interactif. Utile pour réécrire l\'histoire et concevoir des quêtes.',
        path: 'generators/lore-graph/index.html',
        category: 'Visualisation',
        tags: ['Lore', 'Personnages', 'Graphe', 'Quêtes', 'Écriture'],
        icon: '📜',
        status: 'active'
    },
    {
        id: 'event-rewrites',
        title: 'Réécriture des big events',
        description: 'Compare les big events avant et après réécriture, ou entre deux branches GitHub du jeu : textes, conditions et conséquences des issues, contexte du lieu, notes de l\'auteur et validation.',
        path: 'generators/event-rewrites/index.html',
        category: 'Visualisation',
        tags: ['Events', 'Lore', 'Écriture', 'Karma', 'Comparaison', 'Branches'],
        icon: '✍️',
        status: 'active'
    },
    {
        id: 'music-player',
        title: 'Musiques et sons',
        description: 'Écoute les musiques de chaque lieu, enchaînées comme dans l\'application, et les sons de l\'interface, avec le changelog et les anciennes versions.',
        path: 'generators/music-player.html',
        category: 'Principal',
        tags: ['Musique', 'Sons', 'Application', 'Écoute'],
        icon: '🎵',
        status: 'active'
    }
];
