# Mode flou pour Chrome

Un clic sur l'œil floute les données confidentielles affichées dans Chrome. Un autre clic rend les pages telles quelles.

<p align="center"><img src="../docs/extension.png" alt="À gauche, un tableau de clients. À droite, le même tableau avec les noms, les adresses, les téléphones et les montants floutés." width="900"></p>
<p align="center"><sub>Rendu de l'extension sur une page d'exemple. Personnes et montants sont inventés, et leurs noms étaient dans la liste.</sub></p>

## Installer

Il faut Chrome 140 ou plus récent, sur Mac, Windows ou Linux. Essayée seulement sur Mac.

1. Télécharge [Mode-flou-Chrome.zip](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Chrome.zip) et ouvre-le. Range le dossier à un endroit où il restera : si tu l'effaces, l'extension disparaît.
2. Ouvre `chrome://extensions` et allume « Mode développeur », en haut à droite. Laisse-le allumé.
3. Clique « Charger l'extension non empaquetée » et choisis le dossier `Mode-flou-Chrome`.
4. Une page s'ouvre : écris les noms à flouter, un par ligne.
5. Clique la pièce de puzzle, puis l'épingle à côté de « Mode flou ».

À refaire dans chaque profil Chrome.

## S'en servir

- Un clic sur l'œil, ou `Alt+Maj+F` (`⌥⇧F` sur Mac) : le flou s'allume ou se coupe dans tous les onglets.
- Pastille verte « FLOU » : la page est floutée.
- Pastille orange « ! » : Chrome interdit de flouter cette page.
- Changer les noms : clic droit sur l'œil, puis « Options ».

Le flou se voit aussi sur ton écran à toi. Tu partages donc ce que tu veux : l'onglet, la fenêtre de Chrome ou l'écran.

## Ce qui est flouté

- Adresses e-mail, téléphones, IBAN, cartes, numéros de sécurité sociale, montants.
- Mots de passe, codes, clés, jetons, adresses web qui contiennent une clé.
- Les noms de ta liste.
- WhatsApp Web et Telegram Web : chaque nom, chaque message et chaque photo. Les menus, boutons, heures et dates restent nets.
- Page entière : PDF.
- Zone entière : Google Docs, Google Sheets, tableaux blancs et graphiques dessinés.

## Ce qui n'est pas flouté

- **Tout ce qui est hors de Chrome** : autres applications, bureau, notifications. Pour ça, prends l'[application Mac](../README.md).
- **Ce que Chrome affiche lui-même** : barre d'adresse, suggestions quand tu cliques dans un champ, aperçu au survol d'un onglet, menu du clic droit, alertes, fenêtres des autres extensions.
- **Le texte dans une image ou une vidéo.**
- **Ce qui ne se devine pas** : un nom absent de ta liste, un montant sans € ni centimes, une adresse postale, une phrase privée.
- **Le début d'une donnée que tu tapes dans une zone libre**, le temps de la reconnaître : un e-mail jusqu'au « @ », un nom jusqu'à sa dernière lettre. Colle-la plutôt : elle est floutée d'un coup.

Navigation privée : l'extension n'y agit que si tu l'autorises dans `chrome://extensions`.

Barre d'adresse : pour la cacher sur Mac, passe Chrome en plein écran et décoche, dans le menu Présentation, « Toujours afficher la barre d'outils en plein écran ».

## Vie privée

Rien ne sort de l'ordinateur. La liste de noms reste dans ce Chrome. Dans les détails de l'extension, Chrome affiche « Lire et modifier toutes vos données sur tous les sites Web » : c'est ce qui permet de flouter.

## Pour qui reprend le code

- [`motifs.js`](motifs.js) reconnaît les données dans un texte. L'application Mac utilise le même fichier. Il contient aussi les mots de l'interface de WhatsApp et Telegram : un mot absent de cette liste est flouté.
- [`contenu.js`](contenu.js) floute la page. [`fond.js`](fond.js) gère l'icône. `reglages.*` est la page des noms.
- [`couverture.js`](couverture.js) cache les nouvelles pages tant qu'elles ne sont pas floutées, mode allumé seulement.
- L'autorisation `browsingData` sert à une chose : à l'allumage, Chrome oublie les pages gardées en réserve pour « Retour », qui reviendraient en clair un instant. Aucun fichier n'est effacé.
- Essais sur Mac, avec de fausses données et dans des Chrome séparés : `npm install playwright-core sharp`, puis `sh extension/essais/tout.sh`.
