// In-app purchases: one non-consumable ("Remove Ads") and consumable bone packs.
// Inside the iOS app it uses StoreKit 2 through @capgo/native-purchases (no server needed:
// Apple keeps the receipt, and restorePurchases/getPurchases read it back).
// In the browser a stand-in confirm sheet grants it, so the flow can be tested.
(function (root) {
  'use strict';

  // Must match the product ID created in App Store Connect (In-App Purchases → Non-Consumable).
  const PRODUCTS = { removeAds: 'com.bonepile.pupblast.removeads' };
  const FALLBACK_PRICE = '$2.99';
  // Bone packs (App Store Connect → In-App Purchases → Consumable). The starter pack is sold once per player
  // (the game hides it after it's bought) and adds a guaranteed Epic-or-better dig.
  const PACKS = {
    starter: { id: 'com.bonepile.pupblast.starter', bones: 1000, epic: 1, price: '$1.99', usd: 1.99, once: true },
    handful: { id: 'com.bonepile.pupblast.bones300', bones: 300, price: '$0.99', usd: 0.99 },
    bag: { id: 'com.bonepile.pupblast.bones1000', bones: 1000, price: '$2.99', usd: 2.99 },
    crate: { id: 'com.bonepile.pupblast.bones2000', bones: 2000, price: '$4.99', usd: 4.99, tag: 'Best value' },
  };
  // How many more bones per unit of money a pack gives than the smallest pack, in whole percent, rounded
  // down so the badge never overstates it. `priceOf(key)` is the price in the player's own currency;
  // the Epic dig in the Starter Pack is on top and not counted. 0 when it can't be worked out.
  const BASE_PACK = 'handful';
  function bonusPercent(key, priceOf) {
    const p = PACKS[key], b = PACKS[BASE_PACK];
    const price = priceOf(key), base = priceOf(BASE_PACK);
    if (!p || key === BASE_PACK || !(price > 0) || !(base > 0)) return 0;
    return Math.max(0, Math.floor(((p.bones / price) / (b.bones / base)) * 100 - 100 + 1e-9));
  }
  const packFor = (productId) => Object.keys(PACKS).find((k) => PACKS[k].id === productId) || null;

  function nativePlugin() {
    const cap = root.Capacitor;
    return cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.NativePurchases;
  }

  function createNativeStore(NP) {
    let price = FALLBACK_PRICE;
    const packPrices = {}, packValues = {};
    // Current entitlements only: excludes refunded purchases and other Apple IDs' history on shared devices.
    const ownsRemoveAds = async () => {
      const { purchases } = await NP.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
      return purchases.some((t) => t.productIdentifier === PRODUCTS.removeAds && !t.revocationDate);
    };
    let onGrant = null;
    let onPack = null;
    // A bone pack is granted (the game saves it, skipping transaction ids it has already paid out),
    // and only then finished, so a crash in between re-delivers it at the next start instead of losing it.
    // capacitor.config.json turns the plugin's auto-finish off, so a purchase or redeemed offer code that
    // arrives before the game is listening stays unfinished and is picked up here at the next start.
    const finish = async (t) => {
      try { if (t && t.transactionId) await NP.finishTransaction({ transactionId: String(t.transactionId) }); } catch (e) { /* already finished */ }
    };
    const deliver = async (t) => {
      if (!t || t.revocationDate) return false;
      if (t.productIdentifier === PRODUCTS.removeAds) {
        if (onGrant) onGrant();
        await finish(t);
        return true;
      }
      const key = packFor(t.productIdentifier);
      if (!key || !onPack) return false;
      onPack(key, String(t.transactionId || ''));
      await finish(t);
      return true;
    };
    return {
      kind: 'storekit',
      async init(grant, grantPack) {
        onGrant = grant;
        onPack = grantPack || null;
        // Purchases that finish outside the buy sheet (Ask to Buy approvals, another device).
        try {
          NP.addListener('transactionUpdated', (t) => { deliver(t); });
        } catch (e) { /* older plugin */ }
        // Packs bought but never finished (the app closed mid-purchase).
        try {
          const { transactions } = await NP.getUnfinishedTransactions();
          for (const t of transactions || []) await deliver(t);
        } catch (e) { /* older plugin or offline */ }
        try {
          const ids = [PRODUCTS.removeAds, ...Object.values(PACKS).map((p) => p.id)];
          const { products } = await NP.getProducts({ productIdentifiers: ids, productType: 'inapp' });
          for (const p of products || []) {
            if (!p || !p.priceString) continue;
            if (p.identifier === PRODUCTS.removeAds) price = p.priceString;
            const key = packFor(p.identifier);
            if (key) { packPrices[key] = p.priceString; if (typeof p.price === 'number' && p.price > 0) packValues[key] = p.price; }
          }
        } catch (e) { /* offline or products not live yet: keep the fallback prices */ }
        try { return { removeAds: await ownsRemoveAds() }; } catch (e) { return { removeAds: null }; }
      },
      price: () => price,
      packPrice: (key) => packPrices[key] || PACKS[key].price,
      // Badge value from the real store prices; the US prices until both are known (same tier, same ratio).
      packBonus: (key) => bonusPercent(key, (k) => (packValues[key] && packValues[BASE_PACK] ? packValues[k] : PACKS[k].usd)),
      // Resolves { ok } once the pack is paid for and granted; otherwise says why (cancelled, pending, error).
      async buyPack(key) {
        try {
          const t = await NP.purchaseProduct({ productIdentifier: PACKS[key].id, productType: 'inapp', quantity: 1, autoAcknowledgePurchases: false });
          if (!t || t.productIdentifier !== PACKS[key].id) return { ok: false, error: 'no transaction' };
          return { ok: await deliver(t) };
        } catch (e) {
          const m = String((e && e.message) || e);
          return { ok: false, cancelled: /cancel/i.test(m), pending: /pending/i.test(m), error: m };
        }
      },
      // Resolves { ok } when the player now owns Remove Ads; otherwise says why (cancelled, pending, error).
      async buyRemoveAds() {
        try {
          const t = await NP.purchaseProduct({ productIdentifier: PRODUCTS.removeAds, productType: 'inapp', autoAcknowledgePurchases: false });
          const ok = !!t && t.productIdentifier === PRODUCTS.removeAds;
          if (ok) await finish(t);
          return { ok };
        } catch (e) {
          const m = String((e && e.message) || e);
          return { ok: false, cancelled: /cancel/i.test(m), pending: /pending/i.test(m), error: m };
        }
      },
      // Apple's offer-code sheet. A redeemed pack arrives through transactionUpdated (deliver above).
      async redeemCode() {
        try { await NP.presentOfferCodeRedeemSheet(); return { ok: true }; } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
      },
      async restore() {
        try { await NP.restorePurchases(); return { removeAds: await ownsRemoveAds() }; } catch (e) { return { removeAds: false, error: true }; }
      },
    };
  }

  function createMockStore(doc) {
    const confirm = (title, body, yes) => new Promise((resolve) => {
      const el = doc.createElement('div');
      el.className = 'mock-ad';
      el.innerHTML = `<div class="mock-ad-card mock-store"><p class="mock-ad-tag">App Store · test purchase</p>
        <p class="mock-store-title">${title}</p><p class="mock-ad-body">${body}</p>
        <div class="mock-ad-actions"><button type="button" class="btn" data-act="yes">${yes}</button>
        <button type="button" class="btn ghost" data-act="no">Cancel</button></div></div>`;
      doc.body.appendChild(el);
      el.onclick = (e) => {
        const a = e.target.closest('[data-act]');
        if (!a) return;
        el.remove();
        resolve(a.dataset.act === 'yes');
      };
    });
    let onPack = null;
    let n = 0;
    return {
      kind: 'mock',
      async init(grant, grantPack) { onPack = grantPack || null; return { removeAds: null }; }, // null = no answer; keep the saved flag
      price: () => FALLBACK_PRICE,
      packPrice: (key) => PACKS[key].price,
      packBonus: (key) => bonusPercent(key, (k) => PACKS[k].usd),
      buyPack: (key) => confirm(`${PACKS[key].bones.toLocaleString()} bones`, `${PACKS[key].price} · StoreKit handles this in the iOS build.`, `Buy for ${PACKS[key].price}`).then((ok) => {
        if (ok && onPack) onPack(key, `mock-${Date.now()}-${n++}`);
        return { ok, cancelled: !ok };
      }),
      buyRemoveAds: () => confirm('Remove Ads', `${FALLBACK_PRICE} · StoreKit handles this in the iOS build.`, `Buy for ${FALLBACK_PRICE}`).then((ok) => ({ ok, cancelled: !ok })),
      async redeemCode() { return { ok: false, mock: true }; },
      async restore() { return { removeAds: null }; },
    };
  }

  function createStore(doc) {
    const plugin = nativePlugin();
    return plugin ? createNativeStore(plugin) : createMockStore(doc);
  }

  const Store = { PRODUCTS, PACKS, packFor, bonusPercent, createStore };

  root.PB = root.PB || {};
  root.PB.Store = Store;
  if (typeof module !== 'undefined' && module.exports) module.exports = Store;
})(typeof globalThis !== 'undefined' ? globalThis : this);
