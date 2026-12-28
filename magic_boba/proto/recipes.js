// Recipe book: every drink you make, collected.
//
// Four styles for each of the nine café flavours (a plain cup, with pearls, with sparkle soda, and a layered
// drink built on it), plus the six flavours of each seasonal event (Winter Café, Sweetheart Café: plain cups, while it runs). A recipe is
// collected the first time you make it anywhere in the game: a finished cup on a sort level, or a drink a
// customer takes (campaign, Daily Brew, Winter Café or Endless). Pure data and rules; play.html draws the book.
(function (root) {
  const CLASSIC = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];
  const WINTER = ['C', 'N', 'E', 'U', 'Y', 'Z'];
  const HEARTS = ['A', 'O', 'D', 'V', 'H', 'J'];
  const STYLES = ['classic', 'pearl', 'fizz', 'layer'];
  // Drink names, per flavour: [plain, with pearls, with soda, layered].
  const NAMES = {
    T: ['Taro Dream', 'Taro Pearl Tea', 'Purple Fizz', 'Taro Twilight'],
    M: ['Matcha Calm', 'Matcha Pearl Latte', 'Matcha Spritz', 'Matcha Meadow'],
    G: ['Mango Sunshine', 'Mango Pearl Smoothie', 'Mango Sparkler', 'Mango Sunset'],
    S: ['Strawberry Cloud', 'Strawberry Pearl Milk', 'Strawberry Pop', 'Strawberry Swirl'],
    B: ['Blueberry Breeze', 'Blueberry Pearl Tea', 'Blue Lagoon Fizz', 'Blueberry Tide'],
    R: ['Brown Sugar Classic', 'Tiger Pearl Milk', 'Caramel Fizz', 'Brown Sugar Stripe'],
    L: ['Lychee Blush', 'Lychee Pearl Cooler', 'Lychee Sparkle', 'Lychee Lantern'],
    K: ['Black Tea Night', 'Classic Pearl Milk Tea', 'Black Tea Tonic', 'Midnight Layer'],
    W: ['Moon Milk', 'Moon Pearl Milk', 'Moonbeam Fizz', 'Moon Halo'],
    C: ['Hot Cocoa'], N: ['Peppermint Swirl'], E: ['Snowy Eggnog'], U: ['Spiced Plum'], Y: ['Frost Mint'], Z: ['Snowberry'],
    A: ['Strawberry Milk'], O: ['Rose Latte'], D: ['Cocoa Kiss'], V: ['Vanilla Cream'], H: ['Lavender Love'], J: ['Cherry Blossom'],
  };
  const ID = (style, f) => `${style}:${f}`;
  // The whole book, in page order: one page per café flavour, then the winter page.
  const BOOK = [
    ...CLASSIC.map((f) => ({ page: f, items: STYLES.map((s, k) => ({ id: ID(s, f), style: s, f, name: NAMES[f][k] })) })),
    { page: 'winter', items: WINTER.map((f) => ({ id: ID('classic', f), style: 'classic', f, name: NAMES[f][0], winter: true, event: 'winter' })) },
    { page: 'hearts', items: HEARTS.map((f) => ({ id: ID('classic', f), style: 'classic', f, name: NAMES[f][0], event: 'hearts' })) },
  ];
  const ALL = BOOK.flatMap((p) => p.items);
  const BY_ID = Object.fromEntries(ALL.map((r) => [r.id, r]));

  const liquid = (c) => c !== 'P' && c !== 'F';
  // What a finished drink (bottom → top) is in the book, or null.
  function classify(drink) {
    let m;
    if ((m = /^(.)\1{3,5}$/.exec(drink)) && liquid(m[1])) return BY_ID[ID('classic', m[1])] || null;  // 4 (or a tall jar's 6) of one flavour
    if ((m = /^P(.)\1\1$/.exec(drink)) && liquid(m[1])) return BY_ID[ID('pearl', m[1])] || null;
    if ((m = /^(.)\1{1,2}F{1,2}$/.exec(drink)) && drink.length === 4 && liquid(m[1])) return BY_ID[ID('fizz', m[1])] || null;
    if ((m = /^(.)\1(.)\2$/.exec(drink)) && m[1] !== m[2] && liquid(m[1]) && liquid(m[2])) return BY_ID[ID('layer', m[1])] || null;
    return null;
  }
  // A short how-to for a recipe not yet made.
  function hint(r, flavourName) {
    return r.event === 'winter' ? `Fill a cup with ${flavourName} at the Winter Café`
      : r.event === 'hearts' ? `Fill a cup with ${flavourName} at the Sweetheart Café`
      : r.style === 'classic' ? `Fill a cup with ${flavourName}`
      : r.style === 'pearl' ? `Serve ${flavourName} with pearls`
      : r.style === 'fizz' ? `Serve ${flavourName} with sparkle soda`
      : `Serve a layered drink with ${flavourName} at the bottom`;
  }
  // The drink a recipe card shows (bottom → top).
  function drinkOf(r) {
    const f = r.f;
    return r.style === 'pearl' ? 'P' + f + f + f : r.style === 'fizz' ? f + f + f + 'F' : r.style === 'layer' ? f + f + (f === 'W' ? 'K' : 'W') + (f === 'W' ? 'K' : 'W') : f.repeat(4);
  }
  // Coins for each new recipe, and for completing a café flavour's page.
  const REWARD = { recipe: 5, page: 40 };

  const api = { BOOK, ALL, BY_ID, CLASSIC, WINTER, HEARTS, classify, hint, drinkOf, REWARD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BobaRecipes = api;
})(typeof window !== 'undefined' ? window : globalThis);
