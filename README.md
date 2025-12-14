# 🌾 Concepteur de Champ Agricole (Farm Field Designer)

Un outil interactif de conception de champs agricoles permettant aux agriculteurs de planifier visuellement le placement de leurs cultures et arbres fruitiers.

![Next.js](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-4-38bdf8)

## ✨ Fonctionnalités

### 🎨 Conception de Champ

- **Forme personnalisable** : Créez des champs rectangulaires ou dessinez des formes personnalisées
- **Outils de dessin** : Main levée, polygone, rectangle, ellipse
- **Taille configurable** : Jusqu'à 1000m × 1000m
- **Grille métrique** : Visualisation précise en mètres

### 🌱 Gestion des Plantes

- **5 types de plantes** avec leurs espaces requis :
  - 🫒 Olivier (10m × 10m)
  - 🍎 Pommier (5m × 5m)
  - 🍊 Oranger (6m × 6m)
  - 🍇 Vigne (3m × 3m)
  - 🌽 Maïs (2m × 2m)
- **Glisser-déposer** : Placez les plantes intuitivement
- **Détection de collision** : Évite le chevauchement des plantes
- **Menu contextuel** : Clic droit pour déplacer ou supprimer

### 🪄 Remplissage Automatique

- Spécifiez les quantités souhaitées pour chaque type de plante
- Algorithme intelligent de placement (plus grandes plantes en premier)
- Calcul automatique de la surface nécessaire
- Indicateur de capacité du champ

### 🔍 Navigation

- **Zoom** : 10% à 300% (Ctrl + molette)
- **Défilement** : Navigation fluide sur les grands champs
- **Règles** : Affichage des dimensions en mètres

## 🚀 Démarrage

### Prérequis

- Node.js 18+
- npm ou yarn

### Installation

```bash
# Cloner le projet
git clone <url-du-repo>
cd farm-sim

# Installer les dépendances
npm install

# Lancer le serveur de développement
npm run dev
```

Ouvrez [http://localhost:3000](http://localhost:3000) dans votre navigateur.

## 🛠️ Technologies

- **Next.js 15** - Framework React
- **TypeScript** - Typage statique
- **Tailwind CSS 4** - Styles utilitaires
- **HTML5 Canvas** - Rendu graphique

## 📁 Structure du Projet

```
src/
├── app/
│   ├── layout.tsx      # Layout principal
│   ├── page.tsx        # Page d'accueil
│   └── globals.css     # Styles globaux
├── components/
│   ├── FarmDesigner.tsx    # Composant principal
│   ├── FarmCanvas.tsx      # Canvas du champ
│   ├── PlantSidebar.tsx    # Barre latérale des plantes
│   ├── FieldConfigPanel.tsx # Configuration du champ
│   └── AutofillPanel.tsx   # Panneau de remplissage auto
└── types/
    └── farm.ts         # Types TypeScript
```

## 🎯 Utilisation

1. **Configurer le champ** : Cliquez sur "⚙️ Paramètres" pour définir la taille et la forme
2. **Placer des plantes** : Glissez-déposez depuis la barre latérale gauche
3. **Gérer les plantes** : Clic droit sur une plante pour la déplacer ou supprimer
4. **Remplissage auto** : Cliquez sur "🪄 Remplissage auto" pour un placement automatique
5. **Zoomer** : Utilisez Ctrl + molette ou les boutons de zoom

## 📝 Licence

MIT

## 👤 Auteur

Développé avec ❤️ pour les agriculteurs
