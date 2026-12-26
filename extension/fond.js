// Un clic sur l'icône, ou ⌥⇧F : le mode s'allume ou se coupe partout.
// L'état est gardé dans chrome.storage.local, que chaque page écoute. Aucun appel réseau.
const COUVERTURE = {
  id: 'couverture', js: ['couverture.js'], matches: ['<all_urls>'],
  runAt: 'document_start', allFrames: true, matchOriginAsFallback: true, persistAcrossSessions: true,
};
const estActif = async () => (await chrome.storage.local.get('actif')).actif === true;

// Mode allumé : les nouvelles pages restent cachées le temps d'être floutées. Mode coupé : rien n'est ajouté.
async function reglerCouverture(actif) {
  const [inscrite] = await chrome.scripting.getRegisteredContentScripts({ ids: ['couverture'] });
  if (actif && !inscrite) await chrome.scripting.registerContentScripts([COUVERTURE]);
  if (!actif && inscrite) await chrome.scripting.unregisterContentScripts({ ids: ['couverture'] });
}

// L'icône dit la vérité page par page : « FLOU » seulement quand la page a confirmé, « ! » sinon.
const ORANGE = '#b45309', VERT = '#15803d';
async function reglerIcone(actif) {
  const nom = actif ? 'marche' : 'arret';
  const title = actif ? 'Attention : Chrome ne permet pas de flouter cette page.' : 'Mode flou coupé. Cliquer pour l’allumer.';
  await chrome.action.setIcon({ path: { 16: `icones/${nom}-16.png`, 32: `icones/${nom}-32.png` } });
  await chrome.action.setBadgeTextColor({ color: '#ffffff' });
  await chrome.action.setBadgeText({ text: actif ? '!' : '' });
  await chrome.action.setBadgeBackgroundColor({ color: ORANGE });
  await chrome.action.setTitle({ title });
  for (const { id } of await chrome.tabs.query({})) await marquerOnglet(id, null, ORANGE, title);
}

async function marquerOnglet(tabId, text, color, title) {
  try {
    await chrome.action.setBadgeText({ tabId, text });
    await chrome.action.setBadgeBackgroundColor({ tabId, color });
    await chrome.action.setTitle({ tabId, title });
  } catch { /* onglet fermé entre-temps */ }
}

// Chrome garde en réserve les pages quittées, avec leur dernière image, pour le bouton « Retour ».
// Celles d'avant l'allumage reviendraient en clair un instant : il les oublie, et « Retour » recharge la page.
// La date « since » est dans le futur : aucun fichier n'est effacé du cache, seules ces pages sont oubliées.
const oublierReserve = () => chrome.browsingData.remove({ since: Date.now() + 3600e3 }, { cache: true });

async function remettreEnOrdre() {
  const actif = await estActif();
  await reglerCouverture(actif);
  if (actif) await oublierReserve();
  await reglerIcone(actif);
}

async function basculer() {
  const actif = !(await estActif());
  if (actif) await reglerCouverture(true); // d'abord : aucune page ne doit pouvoir s'ouvrir en clair
  await chrome.storage.local.set({ actif });
  await remettreEnOrdre();
}

// Un seul changement à la fois, même si l'icône est cliquée deux fois de suite.
const enOrdre = (action) => navigator.locks.request('mode-flou', action);

chrome.action.onClicked.addListener(() => enOrdre(basculer));
chrome.runtime.onStartup.addListener(() => enOrdre(remettreEnOrdre));
chrome.storage.onChanged.addListener(({ noms }) => { if (noms) enOrdre(async () => { if (await estActif()) await oublierReserve(); }); });
chrome.runtime.onMessage.addListener((message, { tab }) => {
  if (message === 'page floutée' && tab) enOrdre(async () => { if (await estActif()) await marquerOnglet(tab.id, 'FLOU', VERT, 'Mode flou allumé. Cliquer pour le couper.'); });
});

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await enOrdre(remettreEnOrdre);
  // Les onglets déjà ouverts n'ont pas encore le moteur.
  await Promise.all((await chrome.tabs.query({})).map(async ({ id }) => {
    try {
      const target = { tabId: id, allFrames: true };
      await chrome.scripting.insertCSS({ target, files: ['contenu.css'] });
      await chrome.scripting.executeScript({ target, files: ['motifs.js', 'contenu.js'], injectImmediately: true });
    } catch { /* page interdite aux extensions */ }
  }));
  if (reason === 'install') await chrome.runtime.openOptionsPage();
});
