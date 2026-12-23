// Interface text in other languages. English is the source: T('Level {n}', { n: 5 }) looks the
// English template up in the current language's table and fills in {names}. Missing entries fall
// back to English, so a new string never breaks the game. The language follows the phone unless the
// player picks one in Settings (settings.lang: 'auto' | 'en' | 'es').
(function (root) {
  const ES = {
    // title
    'Sort the words that belong together': 'Agrupa las palabras que van juntas',
    'Play': 'Jugar', 'Daily puzzle': 'Reto diario', 'Weekly trip': 'Viaje semanal', 'Trips & postcards': 'Viajes y postales',
    'Get the free iPhone app': 'Descarga la app gratis para iPhone', 'Settings': 'Ajustes', 'Back': 'Atrás', 'Trips': 'Viajes',
    '{chapter} · Level {n}': '{chapter} · Nivel {n}', 'Every trip finished. More on the way!': '¡Todos los viajes terminados! Pronto habrá más.',
    'Unlocks after level {n}': 'Se abre tras el nivel {n}', 'Solved today': 'Resuelto hoy', 'Solved · {k}-day streak': 'Resuelto · racha de {k} días',
    'Keep your {k}-day streak': 'Mantén tu racha de {k} días', '{theme}: done! New trip Monday': '{theme}: ¡hecho! Nuevo viaje el lunes',
    '{theme} · {step} of {total}': '{theme} · {step} de {total}',
    // trips
    'levels done': 'niveles hechos', 'gold stamps': 'sellos de oro', 'best daily streak': 'mejor racha diaria', 'weekly trips': 'viajes semanales',
    'Locked': 'Cerrado', 'In the app': 'En la app',
    // level
    'Level {n} · {c} categories': 'Nivel {n} · {c} categorías', '{date} · {c} categories': '{date} · {c} categorías',
    'Weekly trip · {step} of {total} · {c} categories': 'Viaje semanal · {step} de {total} · {c} categorías',
    ' · 1 slip': ' · 1 fallo', ' · {n} slips': ' · {n} fallos', '{n} words': '{n} palabras', '3 words': '3 palabras',
    'Category card goes here': 'Aquí va una carta de categoría', 'Only a category card starts a pile': 'Solo una carta de categoría empieza un montón',
    'Undo': 'Deshacer', 'Hint': 'Pista', 'AD': 'ANUNCIO',
    'Deck, {n} cards. Draw.': 'Mazo, {n} cartas. Robar.', 'Deck empty. Turn the drawn cards over.': 'Mazo vacío. Da la vuelta a las cartas robadas.',
    'Face-down card': 'Carta boca abajo', 'Category card: {name}, {n} words': 'Carta de categoría: {name}, {n} palabras',
    'Empty tray. Place a category card here.': 'Bandeja vacía. Pon aquí una carta de categoría.',
    'Tray {name}: {n} of {total} filed': 'Bandeja {name}: {n} de {total} colocadas',
    'Empty pile. Only a category card can start it.': 'Montón vacío. Solo una carta de categoría puede empezarlo.',
    'Open this tray with a category card first.': 'Primero abre esta bandeja con una carta de categoría.',
    'A category card needs an empty tray.': 'Una carta de categoría necesita una bandeja vacía.',
    'Only a category card can start an empty pile.': 'Solo una carta de categoría puede empezar un montón vacío.',
    'A category card goes in an empty tray or an empty pile.': 'Una carta de categoría va en una bandeja vacía o en un montón vacío.',
    'Only the cards on top of a pile can move.': 'Solo se mueven las cartas de arriba de un montón.',
    'No hint this time': 'Esta vez no hay pista',
    'Went back 1 move to where it can still be won.': 'Has vuelto 1 jugada atrás, a donde aún se puede ganar.',
    'Went back {n} moves to where it can still be won.': 'Has vuelto {n} jugadas atrás, a donde aún se puede ganar.',
    'Dealing the cards…': 'Repartiendo las cartas…',
    // coach
    'Now tap an <b>empty tray</b> to open the category.': 'Ahora toca una <b>bandeja vacía</b> para abrir la categoría.',
    'Words go on an open category. Pick up the <b>category card</b> first.': 'Las palabras van en una categoría abierta. Coge primero la <b>carta de categoría</b>.',
    'Tap a <b>category card</b> to pick it up.': 'Toca una <b>carta de categoría</b> para cogerla.',
    'Tap its tray. A wrong guess bounces back and counts as a slip.': 'Toca su bandeja. Si te equivocas, vuelve atrás y cuenta como fallo.',
    'Pick up a word that belongs, then tap its tray.': 'Coge una palabra que encaje y toca su bandeja.',
    'Clear a pile to turn the card underneath. Tap the deck for more cards.': 'Vacía un montón para destapar la carta de debajo. Toca el mazo para robar más.',
    'Every tray is in use. Finish a category and its tray frees up for the next one.': 'Todas las bandejas están ocupadas. Completa una categoría y su bandeja quedará libre.',
    'Words can also wait on a word of the <b>same category</b>: pick one up, then tap that pile.': 'Una palabra también puede esperar sobre otra de la <b>misma categoría</b>: cógela y toca ese montón.',
    'Undo is always free. Stuck? Tap <b>Hint</b>.': 'Deshacer siempre es gratis. ¿Atascado? Toca <b>Pista</b>.',
    // win
    'Lovely!': '¡Precioso!', 'Well sorted!': '¡Bien ordenado!', 'Splendid!': '¡Espléndido!', 'Neatly done!': '¡Muy limpio!', 'Bravo!': '¡Bravo!',
    'Plain stamp · {n} slips. Fewer than 3 earns silver.': 'Sello sencillo · {n} fallos. Con menos de 3 ganas plata.',
    'Silver stamp · 1 slip. No slips earns gold.': 'Sello de plata · 1 fallo. Sin fallos ganas oro.',
    'Silver stamp · {n} slips. No slips earns gold.': 'Sello de plata · {n} fallos. Sin fallos ganas oro.',
    'Gold stamp · no slips!': 'Sello de oro · ¡sin fallos!', 'Plain stamp · {n} slips': 'Sello sencillo · {n} fallos',
    'Silver stamp · 1 slip': 'Sello de plata · 1 fallo', 'Silver stamp · {n} slips': 'Sello de plata · {n} fallos',
    'Tricky ones: ': 'Las trampas: ', 'SORTED': 'HECHO', 'SILVER': 'PLATA', 'GOLD': 'ORO', '{n} of 10 stamps': '{n} de 10 sellos',
    'Next level': 'Siguiente nivel', 'Next trip': 'Siguiente viaje', 'Back to trips': 'Volver a los viajes', 'Home': 'Inicio',
    'Share result': 'Compartir resultado', 'Remind me each day': 'Recuérdamelo cada día', 'Continue the trips': 'Seguir con los viajes',
    'Next weekly level': 'Siguiente nivel semanal', 'Daily puzzle solved!': '¡Reto diario resuelto!',
    '{theme}: trip done!': '{theme}: ¡viaje completado!', '{theme}: {n} of {total}': '{theme}: {n} de {total}', 'Level {n}': 'Nivel {n}',
    '{n} weekly trip stamped': '{n} viaje semanal sellado', '{n} weekly trips stamped': '{n} viajes semanales sellados',
    'New theme every Monday': 'Tema nuevo cada lunes', 'New theme Monday': 'Tema nuevo el lunes', '{n} to go': 'faltan {n}',
    '{k}-day streak': 'Racha de {k} días', 'Streak started': 'Racha empezada', 'Solve today to start a streak': 'Resuélvelo hoy para empezar una racha',
    'A new puzzle every day': 'Un reto nuevo cada día',
    'All {n} stamped! A new trip comes on Monday.': '¡Los {n} sellados! El lunes llega un viaje nuevo.',
    'No weekly trip right now. Try again later.': 'Ahora no hay viaje semanal. Vuelve a intentarlo más tarde.',
    'No daily puzzle today. Try again later.': 'Hoy no hay reto diario. Vuelve a intentarlo más tarde.',
    // stuck
    'No moves left': 'No quedan jugadas',
    "Every pile is blocked. Go back to the last spot this level could still be won from. It's free.": 'Todos los montones están bloqueados. Vuelve al último punto desde el que aún se podía ganar. Es gratis.',
    'Go back': 'Volver atrás', 'Extra tray': 'Bandeja extra', '(watch an ad)': '(con un anuncio)', 'Start the level again': 'Empezar el nivel de nuevo',
    // settings
    'Sound': 'Sonido', 'Vibration': 'Vibración', 'Extra large words': 'Palabras extragrandes', 'Daily puzzle reminder': 'Aviso del reto diario',
    "One note a day, only if you haven't played it yet.": 'Un aviso al día, solo si aún no lo has jugado.',
    "Around {time}, only if you haven't played it yet.": 'Hacia las {time}, solo si aún no lo has jugado.',
    'Remove Ads': 'Quitar anuncios', 'No ads between levels. Hints and extra trays become free.': 'Sin anuncios entre niveles. Pistas y bandejas extra gratis.',
    'Restore purchases': 'Restaurar compras', 'Ad privacy choices': 'Privacidad de anuncios', 'Done': 'Hecho', 'Privacy': 'Privacidad',
    'Help & contact': 'Ayuda y contacto', 'Language': 'Idioma', 'Automatic': 'Automático',
    'Ads removed. Thank you!': 'Anuncios quitados. ¡Gracias!', 'Synced with your other devices': 'Sincronizado con tus otros dispositivos',
    "We'll remind you around {time}.": 'Te avisaremos hacia las {time}.',
    'Notifications are off for Kindred. You can allow them in iPhone Settings.': 'Las notificaciones de Kindred están desactivadas. Puedes activarlas en Ajustes del iPhone.',
    'Copied to clipboard': 'Copiado al portapapeles', 'Nothing to restore': 'No hay nada que restaurar',
    "The store isn't available right now. Please try again later.": 'La tienda no está disponible ahora. Inténtalo más tarde.',
    'Purchases restored.': 'Compras restauradas.', 'Your purchase is waiting for approval.': 'Tu compra está pendiente de aprobación.',
    "The purchase couldn't be verified.": 'No se pudo verificar la compra.',
    // age
    'A quick question': 'Una pregunta rápida', 'What year were you born?': '¿En qué año naciste?', 'Year you were born': 'Año de nacimiento',
    'Year': 'Año', 'Continue': 'Continuar',
    'We ask once, so the ads in the game are right for your age. Your answer stays on this device.': 'Lo preguntamos una vez para que los anuncios sean adecuados para tu edad. Tu respuesta se queda en este dispositivo.',
    // web edition
    '90 more levels in the app': '90 niveles más en la app',
    "You've finished the free trip. Kindred for iPhone has 10 trips, 100 levels, a postcard for every trip, and the daily puzzle and weekly trip wherever you go.": 'Has terminado el viaje gratis. Kindred para iPhone tiene 10 viajes, 100 niveles, una postal por viaje y el reto diario y el viaje semanal allá donde vayas.',
    'Get it on the App Store': 'Descárgala en el App Store', 'Not now': 'Ahora no',
    // share and reminders
    'Kindred daily, {date}': 'Kindred, reto del {date}', 'Plain stamp': 'Sello sencillo', 'Silver stamp': 'Sello de plata', 'Gold stamp': 'Sello de oro',
    '1 slip': '1 fallo', '{n} slips': '{n} fallos', 'Kindred weekly trip: {theme}': 'Kindred, viaje semanal: {theme}', '{n} of {total} gold': '{n} de {total} de oro',
    "Keep your {k}-day streak going. Today's puzzle is waiting.": 'Mantén tu racha de {k} días. El reto de hoy te espera.',
    "Today's daily puzzle is ready. A few minutes, one stamp.": 'El reto de hoy ya está listo. Unos minutos, un sello.',
  };
  const MONTHS = { es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'] };
  const DOW = { es: ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'] };
  const TABLES = { es: ES };
  const LANGS = { en: 'English', es: 'Español' };
  let lang = 'en';
  function detect(pref) {
    if (pref && pref !== 'auto' && LANGS[pref]) return pref;
    const nav = typeof navigator !== 'undefined' ? navigator.languages || [navigator.language] : [];
    const list = (typeof window !== 'undefined' && Array.isArray(window.__KINDRED_LANGS__) && window.__KINDRED_LANGS__.length ? window.__KINDRED_LANGS__ : nav) || [];
    for (const l of list) { const k = String(l || '').slice(0, 2).toLowerCase(); if (LANGS[k]) return k; }
    return 'en';
  }
  function setLang(pref) { lang = detect(pref); if (typeof document !== 'undefined') document.documentElement.lang = lang; return lang; }
  function T(key, vars) {
    const t = (TABLES[lang] && TABLES[lang][key]) || key;
    return vars ? t.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m)) : t;
  }
  // static text in the page: swap every text node and label that exactly matches an English string
  function translatePage(rootEl) {
    if (lang === 'en' || typeof document === 'undefined') return;
    const tbl = TABLES[lang];
    const walk = document.createTreeWalker(rootEl || document.body, NodeFilter.SHOW_TEXT);
    const nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) { const k = n.nodeValue.trim(); if (k && tbl[k]) n.nodeValue = n.nodeValue.replace(k, tbl[k]); }
    for (const el of (rootEl || document).querySelectorAll('[aria-label]')) { const k = el.getAttribute('aria-label'); if (tbl[k]) el.setAttribute('aria-label', tbl[k]); }
  }
  const api = { T, setLang, translatePage, LANGS, lang: () => lang, months: () => MONTHS[lang], dow: () => DOW[lang], ES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.I18n = api;
    // pick the language before the level and deck scripts load: ?lang=es (testing), then the saved
    // Settings choice, then the phone's languages
    let pref = 'auto';
    try {
      const q = new URLSearchParams(location.search).get('lang');
      const sv = root.__KINDRED_SAVE__ || JSON.parse(localStorage.getItem('kindred.save.v1') || 'null');
      pref = q || (sv && sv.settings && sv.settings.lang) || 'auto';
    } catch (e) {}
    setLang(pref);
  }
})(typeof window !== 'undefined' ? window : globalThis);
