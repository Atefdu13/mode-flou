// Chargé dans les nouvelles pages seulement quand le mode est allumé (voir fond.js).
// Cache la page dès son premier instant ; contenu.js la découvre une fois les données floutées.
if (!globalThis.modeFlouPret) document.documentElement.setAttribute('data-mode-flou', 'attente');
