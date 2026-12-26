<p align="center"><img src="docs/icone.png" width="96" alt=""></p>
<h1 align="center">Mode flou</h1>
<p align="center"><b>Partage ton écran. Garde tes données pour toi.</b><br>
Une application Mac et une extension Chrome qui floutent en direct les mots de passe, les noms, les messages et les montants.</p>

<p align="center"><img src="docs/demo.gif" alt="Un écran avec des clients, un terminal et une messagerie. Le même écran, vu par les autres, avec chaque donnée privée floutée." width="900"></p>

<p align="center"><a href="#choisir">Télécharger</a> · <a href="#installer-lapplication-mac">Installer</a> · <a href="#ce-qui-est-flouté">Ce qui est flouté</a> · <a href="#comment-ça-marche">Comment ça marche</a> · <a href="#les-limites">Les limites</a> · <a href="#in-english">In English</a></p>

## Pourquoi

Je donne des formations en partageant mon écran pendant des heures. Il suffit d'une notification, d'un presse-papiers ouvert au mauvais moment ou d'un fichier client resté sur le bureau, et tout le monde lit.

Couper le partage à chaque fois ? On oublie. Flouter la vidéo après coup ? En direct, c'est trop tard.

Alors Mode flou lit l'écran avant les autres. Il floute l'e-mail, pas la page. Le montant, pas le tableau. On continue à suivre ce que tu montres.

## Choisir

| | [**Application Mac**](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Mac.zip) | [**Extension Chrome**](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Chrome.zip) |
|---|---|---|
| Ce qu'elle floute | Tout l'écran : applications, bureau, navigateur | Les pages ouvertes dans Chrome |
| Ce que tu partages | La fenêtre « Écran flouté » | L'onglet ou la fenêtre de Chrome |
| Ton écran à toi | Ne change pas | Est flouté aussi |
| Il te faut | Un Mac à puce Apple, macOS 14 ou plus récent | Chrome 140 ou plus récent |
| Télécharger | [Mode-flou-Mac.zip](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Mac.zip) | [Mode-flou-Chrome.zip](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Chrome.zip) |
| Mode d'emploi | Juste en dessous | [Page de l'extension](extension/README.md) |

Tu ne montres que des pages web ? L'extension suffit. Tu passes d'une application à l'autre ? Prends l'application. Les deux sont gratuites.

## Installer l'application Mac

1. Télécharge [Mode-flou-Mac.zip](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Mac.zip), ouvre-le, puis glisse **Mode flou** dans tes Applications.
2. Ouvre-la. macOS la bloque la première fois, parce qu'elle n'est pas passée par le contrôle payant d'Apple. Clique « Terminé », surtout pas « Placer dans la corbeille ». Va ensuite dans Réglages Système, « Confidentialité et sécurité », descends, clique « Ouvrir quand même », puis confirme.
3. macOS demande l'autorisation d'enregistrer l'écran. Accepte, puis quitte et rouvre l'application.

Le tout premier démarrage peut prendre une minute, le temps que macOS prépare la lecture de texte.

<details>
<summary>Tu préfères la fabriquer toi-même, ou ton Mac a une puce Intel</summary>

Il faut les outils d'Apple (`xcode-select --install`, gratuit). Je ne l'ai pas essayée sur un Mac Intel.

```bash
git clone https://github.com/Atefdu13/mode-flou.git
cd mode-flou
./fabriquer.sh
open "Mode flou.app"
```

</details>

## Se servir de l'application

Ton écran à toi ne change pas. L'application en montre une copie floutée dans sa propre fenêtre, et c'est elle que tu partages.

1. Ouvre **Mode flou**. La fenêtre « Écran flouté » apparaît.
2. Dans ton logiciel de réunion, partage **cette fenêtre**, pas l'écran entier.
3. Travaille normalement. La fenêtre peut rester cachée derrière les autres, mais ne la réduis pas dans le Dock.

L'œil, en haut de l'écran, sert à arrêter, à relancer et à ouvrir ta liste de **noms à flouter**, un par ligne. Les prénoms suivis d'un nom sont déjà reconnus : garde la liste pour les entreprises, les projets et les noms que l'application rate.

> [!IMPORTANT]
> Si tu partages l'écran entier au lieu de la fenêtre « Écran flouté », rien n'est flouté.

## Ce qui est flouté

Ici, par l'application. Pour l'extension, la liste est sur [sa page](extension/README.md#ce-qui-est-flouté).

| Partout | Dans certaines applications |
|---|---|
| Adresses e-mail et numéros de téléphone | **Messageries, courriel, contacts** : tous les textes et la plupart des photos |
| Mots de passe, codes reçus, clés d'API, jetons, liens qui contiennent une clé | **Gestionnaires de mots de passe et presse-papiers** (Maccy, 1Password, Bitwarden, Mots de passe) : tous les textes |
| IBAN, cartes bancaires, numéros de sécurité sociale | **Notifications et widgets** : tous les textes |
| Prénom suivi d'un nom, même absent de ta liste, et montants | **Finder, bureau, fenêtres Ouvrir et Enregistrer** : les noms de dossiers et de fichiers |
| Chemins de dossiers et noms de ta liste | **WhatsApp, Telegram, Messenger, Google Drive, Dropbox et OneDrive dans le navigateur** : pareil |

Les boutons et les menus courants restent lisibles, pour que les autres suivent.

<p align="center"><img src="docs/avant-apres.png" alt="À gauche, l'écran d'origine. À droite, le même écran avec les données floutées." width="900"></p>
<p align="center"><sub>Rendu de l'application sur un écran d'exemple. Personnes, montants et clés sont inventés. Comme ce ne sont pas de vraies applications, la messagerie et les dossiers lui ont été indiqués à la main.</sub></p>

## Comment ça marche

1. **ScreenCaptureKit** donne l'image de l'écran, jusqu'à 20 fois par seconde.
2. L'application repère les zones qui ont changé et ne relit que celles-là.
3. **Vision**, la lecture de texte intégrée à macOS, y trouve les mots et leur place. Une seconde lecture, plus rapide, rattrape les lignes que la première a sautées.
4. Un jeu de règles ([`motifs.js`](extension/motifs.js)) décide de ce qui est confidentiel. La reconnaissance de noms de macOS y ajoute les personnes ([`Noms.swift`](Sources/Noms.swift)).
5. Chaque donnée est remplacée par quelques couleurs moyennes. Les lettres n'y sont plus : ce n'est pas un flou qu'on peut défaire.

Le choix qui compte : **une image n'est jamais affichée avant d'avoir été lue.** Un flou posé par-dessus l'écran arrive toujours un peu après la donnée. Ici, c'est l'image qui attend.

Mesuré sur mon MacBook Pro : environ un dixième de seconde de retard, 400 à 550 Mo de mémoire et à peu près un cœur de processeur quand l'écran bouge. Écran immobile, presque rien.

### Vie privée

L'application n'ouvre aucune connexion et n'enregistre aucune image. Ta liste de noms reste dans un fichier texte sur ton Mac. Aucun service en ligne, aucun modèle à télécharger, aucune bibliothèque extérieure.

## Les limites

À lire avant de lui faire confiance.

- **Ce n'est pas une garantie.** Un mot mal lu peut passer. Pour les vrais secrets, ferme la fenêtre.
- Les noms de personnes ne sont pas tous reconnus, surtout les plus rares. Il faut aussi que macOS ait ses données de langue pour le français. Un prénom seul reste lisible s'il n'est pas dans ta liste. Le nom de ton compte Mac n'est pas flouté. Des noms connus ou des mots avec majuscules peuvent l'être pour rien. L'extension Chrome, elle, ne connaît que ta liste.
- Un nom ou un e-mail à moitié tapé, ou coupé par le bord d'une fenêtre, reste lisible.
- Les titres d'onglets et les favoris du navigateur restent lisibles, sauf s'ils contiennent une donnée reconnue.
- Une image aux couleurs unies peut rester visible dans une messagerie.
- Seul l'écran principal est montré.
- Le son n'est pas touché. Ce que tu dis à voix haute s'entend.
- Les règles sont pensées d'abord pour le français (téléphones, IBAN, montants en euros).
- Essayée sur un seul Mac (macOS 27), avec de fausses données, puis avec WhatsApp, Contacts, Maccy et le Finder.
- Prévus dans le code, mais pas encore essayés en vrai : les notifications, les fenêtres Ouvrir et Enregistrer, Mail, 1Password, Bitwarden, Mots de passe, Messenger, Dropbox et OneDrive. Dis-moi ce que ça donne chez toi.

## Le code

Du Swift et un fichier de règles, sans dépendance.

| Fichier | Rôle |
|---|---|
| [`Application.swift`](Sources/Application.swift) | la fenêtre, le menu, la capture |
| [`Moteur.swift`](Sources/Moteur.swift) | lire ce qui a changé, poser le flou |
| [`Reperage.swift`](Sources/Reperage.swift) | décider de ce qui est privé, selon l'application |
| [`Noms.swift`](Sources/Noms.swift) | reconnaître un prénom suivi d'un nom |
| [`Image.swift`](Sources/Image.swift) | comparer deux images |
| [`motifs.js`](extension/motifs.js) | les règles : e-mails, clés, IBAN, montants, communes à l'application et à l'extension |
| [`extension/`](extension) | l'extension Chrome |
| [`essais/`](essais) | de faux écrans, passés dans l'application puis relus pour vérifier que rien ne se lit |

Pour lancer les essais, il faut Node et Chrome :

```bash
npm install playwright-core
node essais/images.mjs
```

Une donnée qui passe, une application à ajouter ? Ouvre une [issue](https://github.com/Atefdu13/mode-flou/issues), avec un exemple inventé, jamais la vraie donnée.

## In English

**Mode flou** blurs private data live while you share your screen. Two downloads, both free: a [Mac app](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Mac.zip) for the whole screen, and a [Chrome extension](https://github.com/Atefdu13/mode-flou/releases/latest/download/Mode-flou-Chrome.zip) for web pages only.

The app reads each frame on your Mac with Apple's Vision framework, finds emails, phone numbers, passwords, API keys, amounts, chat messages, file names, people's full names and any word you list, and blurs only those spots. You share its "Écran flouté" window instead of your screen. A frame is never shown before it has been read, so private data does not flash by first. Delay is about a tenth of a second. No network, no account, no dependency.

The app is not notarized by Apple: on first launch, allow it in System Settings, Privacy & Security, Open Anyway. To build it yourself: `git clone`, then `./fabriquer.sh` (macOS 14+, Apple command line tools). The interface is in French and the rules target French formats first. Pull requests for other languages are welcome.

## Qui

[Atef Gharbi](https://atef-gharbi.com), à Marseille. Je fabrique des logiciels et des agents IA sur mesure. Fondateur de BGB Formation, cofondateur de Hacktogone.

Licence [MIT](LICENSE) : prends, modifie, partage.
