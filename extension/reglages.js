// La liste est enregistrée à chaque touche, dans ce Chrome seulement.
const champ = document.querySelector('#noms');
const etat = document.querySelector('#etat');
const { noms = '' } = await chrome.storage.local.get('noms');
champ.value = noms;

// Chrome n'attribue pas le raccourci si une autre extension l'a déjà : on n'affiche que le vrai.
const [{ shortcut }] = await chrome.commands.getAll();
if (shortcut) {
  document.querySelector('#raccourci kbd').textContent = shortcut;
  document.querySelector('#raccourci').hidden = false;
}

champ.addEventListener('input', async () => {
  await chrome.storage.local.set({ noms: champ.value });
  etat.textContent = 'Enregistré';
});
