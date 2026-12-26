// Essai de la reconnaissance seule : node essais/motifs.test.mjs
// Toutes les données sont inventées. Ce qui doit être masqué est entre « ».
import { readFileSync } from 'node:fs';
new Function(readFileSync(new URL('../motifs.js', import.meta.url), 'utf8'))();
const { trouverDonnees, preparerNoms } = globalThis;
const noms = preparerNoms('Jean Fictif\nÉlodie Inventée\nSARL Bidon & Fils\nZorglub\n\n  ');

const alea = (n, alphabet) => { let g = 7; return Array.from({ length: n }, () => alphabet[Math.floor((g = (g * 48271) % 2147483647) / 2147483647 * alphabet.length)]).join(''); };
const B62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const cle = alea(40, B62), hexa = alea(40, '0123456789abcdef');

const A_MASQUER = {
  courriels: ['Écris à «jean.fictif@exemple.fr» demain', '<«a+b_c@sous.domaine.example»>', 'Contact:«contact@société-fictive.fr»', '«j***@exemple.com»'],
  telephones: ['Tél. «06 12 34 56 78»', '«0612345678»', '«06.12.34.56.78»', '«06-12-34-56-78»', '«01 23 45 67 89».', '«+33 6 12 34 56 78»', '«+33 (0)6 12 34 56 78»', '«0033612345678»', 'wa «33612345678»', '«+216 20 123 456»', '«+1 (555) 123-4567»', '«555-123-4567»', '‪«+33 6 12 34 56 78»‬', '«06 12 34 56 78»'],
  motsdepasse: ['Mot de passe : «Azerty!2026»', 'mdp=«toto123»', 'le mot de passe est «soleil»', 'Le mot de passe est «bonjour»', 'login atef mdp «Soleil2024»', 'password «hunter22» ok', 'the password is «hunter»', 'Code de vérification : «KDJE»', 'MDP: «Soleil#2026»', 'essai «Soleil#2026»', 'password: "«hunter2»"', 'Le mot de passe est «Bonjour-1»', 'Mot de passe\n«Soleil#2026»', 'Password\n\n  «abc12345»', 'Code d’accès : «4821»', 'PIN : «0000»', 'clé secrète : «abcdef»', 'voici «Azerty!2026» pour entrer', '(«Tr0ub4dor&3»)'],
  codes: ['Votre code est «123 456»', 'Votre code de vérification : «482913»', '«482913» est votre code de vérification', '«4829» is your code', 'Code : «771204»', 'G-«123456» est votre code de validation Google'],
  cles: ['«sk-proj-abcdEFGH1234ijkl»', '«sk-ant-api03-xxxxYYYY1111»', '«sk_live_abcdefgh12345678»', '«ghp_abcdefghij1234567890»', '«AKIAABCDEFGHIJKL1234»', '«eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc-DEF_123»', '«123456789:' + alea(35, B62) + '»', 'valeur «' + cle + '»', 'commit «' + hexa + '»', 'id «123e4567-e89b-12d3-a456-426614174000»', 'OPENAI_API_KEY=«sk-abcdefghijklmnop»', '«-----BEGIN PRIVATE KEY-----\nMIIabc\n-----END PRIVATE KEY-----»', '"api_key": "«abc123def»"'],
  adresses: ['«https://exemple.fr/page?token=abcd1234»', 'voir «exemple.fr/retour?api_key=abcd1234&x=1»', '«https://utilisateur:motdepasse@exemple.fr/»', '«postgres://u:p@h:5432/base»', '«https://hooks.exemple.com/services/T000/B000/xyz»', '«https://exemple.fr/d/' + cle + '/edit»', '«https://us02web.exemple.us/j/81234567890?pwd=AbCd1234»'],
  banque: ['IBAN «FR76 3000 1000 0100 0000 0000 123»', '«FR7630001000010000000000123»', '«GB29 NWBK 6016 1331 9268 19»', 'carte «4111 1111 1111 1111»', '«4111111111111111»', '«4111-1111-1111-1111»', '«3782 822463 10005»', 'NIR «1 85 05 78 006 084 36»', '«185057800608436»'],
  montants: ['Total : «1 500 €»', '«1 500,00 €» HT', '«1500€»', '«€1,500.00»', '«$20»/mois', '«12 k€»', '«1,2 M€»', '«35 euros»', '«-35,00 €»', '«1 250,00»', '«99 USD»', 'EUR'.replace('EUR', '«EUR 45»'), '«1 500\n€»', 'soit «1 500 HT» par jour', '«980 TTC»', 'chapitre 3 HTML', '«1 595 €»21 h', '«1 500\n      \n€»', '«1 234,56 €»', '«1.234,56 €»'],
  noms: ['Bonjour «Jean Fictif», ça va ?', '«FICTIF Jean»', '«JEAN   FICTIF»', '«Elodie Inventee»', '«élodie-inventée»', '«E\u0301lodie Invente\u0301e»', 'chez «SARL Bidon & Fils».', '«Zorglub»', '«Jean\nFictif»'],
};
const A_LAISSER = ['Réunion le 25/12/2026 à 14h30', '01.02.2026 12:30', 'Version 1.64.1 du 2026-12-25T20:48:00', 'npx modern-web-guidance@latest', 'playwright@1.64.1', 'Mot de passe oublié ?', 'Mot de passe\nSe connecter', '1 500 stagiaires formés', 'Taux 12,50 %', '45 % de réussite', 'Code postal : la suite', 'Claude Code en 2026', 'article-2026-comment-creer-un-agent-ia', 'chromium-1248-chrome-mac-arm64', 'IMG_20261225_204800.jpg', 'https://exemple.fr/blog/article-2026?page=2', 'exemple.fr/contact', 'anticonstitutionnellement', 'getElementsByTagNameAndClassName', 'RS6738 PRODUIRE DU TEXTE AVEC UNE IA', 'Jean Autre et Paul Fictif', 'Zorglubiens', 'Le fictif jean bleu', 'Erreur 404', 'act_120210000000000', 'chapitre 3, page 12', 'Le mot de passe est trop court', 'Votre mot de passe est incorrect', 'le mot de passe est obligatoire', 'Password is too weak', 'Mot de passe oublié ?', 'Mot de passe : 8 caractères minimum', 'ISBN 978-0-9885937-1-8', 'ISBN 0-13-790395-2', 'X509Certificate#', 'Code de conduite : les règles', 'De Kant au code : que font des philosophes', 'The password is required', 'passphrase is limited to 1024 bytes', 'Jeopardy![82]', 'code Insee 75056', '2024-2028', 'Watson et 1929-2017', 'main 3 Branches 168 Tags', 'if (!reponse1.ok) { throw new Error(x) }', 'parseHTMLDocumentFromURLString', 'Q4%20Rapport', 'C++11 et Java 21', 'https://exemple.fr/Page1?x=A&y=2', '5 à 7 jours', 'iPhone 17 Pro', 'ratio 16:9', 'mardi 25 décembre 2026'];
// « Le fictif jean bleu » contient bien les deux mots dans l'ordre inverse : masqué, c'est voulu.
A_LAISSER.splice(A_LAISSER.indexOf('Le fictif jean bleu'), 1);
const EN_FRAPPE = ['«jean@»', '«jean@exe»', '«06 12 3»', '«+33 6 12»', '«FR76 3000»', '«123456»', '«sk-ab»', 'bonjour', '12 rue', '2026'];

let essais = 0; const rates = [];
const verifier = (famille, attendu, saisie) => {
  essais++;
  const texte = attendu.replace(/[«»]/g, ''); const zones = []; let retrait = 0;
  for (const r of attendu.matchAll(/«([^»]*)»/g)) { zones.push([r.index - retrait, r.index - retrait + r[1].length]); retrait += 2; }
  const obtenu = trouverDonnees(texte, noms, saisie);
  if (JSON.stringify(obtenu) !== JSON.stringify(zones)) rates.push(`${famille} : ${JSON.stringify(attendu)} -> ${JSON.stringify(obtenu.map(([d, f]) => texte.slice(d, f)))}`);
};
for (const [famille, liste] of Object.entries(A_MASQUER)) for (const t of liste) verifier(famille, t);
for (const t of A_LAISSER) verifier('à laisser', t);
for (const t of EN_FRAPPE) verifier('en frappe', t, true);

// Temps : un gros texte, et les pires cas (une seule suite interminable) ne doivent pas figer la page.
const chrono = (nom, texte, max, n = noms) => { const t = performance.now(); trouverDonnees(texte, n, true); const ms = performance.now() - t; essais++; if (ms > max) rates.push(`temps ${nom} : ${ms.toFixed(0)} ms (max ${max})`); return `${nom} ${ms.toFixed(0)} ms`; };
const gros = 'Le 25 décembre, Marie a payé 1 250,00 € à contact@exemple.fr au 06 12 34 56 78 pour une formation de deux jours. '.repeat(900);
const mille = preparerNoms(Array.from({ length: 1000 }, (_, i) => `Prenom${i} Nom${i}`).join('\n'));
const temps = [chrono('100 Ko', gros, 60), chrono('100 Ko et 1000 noms', gros, 80, mille), chrono('1 Mo de lettres', 'a'.repeat(1e6), 150), chrono('1 Mo de chiffres', '1'.repeat(1e6), 150), chrono('200 Ko en base64', alea(2e5, B62 + '+/'), 150), chrono('200 Ko de chiffres espacés', '12 '.repeat(7e4), 200), chrono('200 Ko de points', '1.'.repeat(1e5), 200), chrono('200 Ko a.a.a', 'a.'.repeat(1e5), 200), chrono('200 Ko a-1', 'a-1'.repeat(7e4), 200), chrono('200 Ko « code »', 'code '.repeat(4e4), 200)];

console.log(rates.length ? 'RATÉS\n' + rates.join('\n') : 'Tout est bon', `\n${essais - rates.length}/${essais} — ${temps.join(' · ')}`);
process.exit(rates.length ? 1 : 0);
