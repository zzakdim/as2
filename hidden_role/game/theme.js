// All words and names of the current theme. Changing the theme means changing this file (and the
// colors at the top of index.html); the engine only knows leader/friend/loyal and crown/eagle.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HRTheme = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const pl = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const T = {
    title: 'Scheming Napoleon',
    tagline: 'Paris, 1815. He has slipped back from exile, and he is sitting at this table.',
    leader: 'Napoleon', friend: 'Bonapartist', friends: 'Bonapartists', loyal: 'Royalist', loyals: 'Royalists',
    keeper: 'Keeper', crown: 'crown', eagle: 'eagle',
    letters(a) { // ['eagle','crown'] -> "1 crown, 1 eagle"
      const e = a.filter((x) => x === 'eagle').length, c = a.length - e;
      return [c && pl(c, 'crown'), e && pl(e, 'eagle')].filter(Boolean).join(', ');
    },
    // names and choices for the settings screen
    groups: { teams: 'Teams', keeper: 'Choosing the Keeper', letters: 'Letters', talk: 'Talking', arrest: 'Arrests', win: 'Winning' },
    settings: {
      friends: ['Bonapartists besides Napoleon'],
      friendsKnow: ['Bonapartists know each other', { true: 'Yes', false: 'No' }],
      leaderKnows: ['Napoleon knows his friends', { true: 'Yes', false: 'No' }],
      choose: ['How the Keeper is chosen', { point: 'All point at once', propose: 'One proposes, all vote' }],
      repeat: ['Same Keeper twice in a row', { true: 'Allowed', false: 'Not allowed' }],
      dealt: ['Letters dealt each round'],
      hands: ['People who handle the letters'],
      eagles: ['Eagles in the deck', (v) => v + '%'],
      witness: ['Someone sees the burned letters', { secret: 'Secretly', named: 'Openly', off: 'Nobody' }],
      claims: ['Claims shown on phones', { true: 'Yes', false: 'Only out loud' }],
      talk: ['Talking time', (v) => (v ? (v < 120 ? v + ' s' : v / 60 + ' min') : 'No clock')],
      warrants: ['Arrest warrants'],
      arrestOut: ['A wrongly arrested player', { true: 'Leaves the game', false: "Can't be Keeper" }],
      rounds: ['Rounds until the Royalists win', (v) => v || 'No limit'],
      crownsToWin: ['Crowns that win for Royalists', (v) => v || 'Off'],
      eaglesToWin: ['Eagles that win for Bonapartists', (v) => v || 'Off'],
      unmaskAt: ['Eagles before Napoleon can reveal himself', (v) => v || "He can't"],
      hint: ['Each eagle clears one Royalist for Napoleon', { true: 'Yes', false: 'No' }],
    },
    notes: {
      dealt: 'Letters dealt went up, so one is left to seal.',
      unmask: "Napoleon can't win by naming friends he already knows, so that's off.",
      secretWin: 'The Bonapartists needed a way to win, so 5 eagles now wins for them.',
      crownWin: 'With no last round, 5 crowns now wins for the Royalists.',
      eagleWin: 'With no last round, 5 eagles now wins for the Bonapartists.',
    },
    // The rules of this table in plain sentences, built from its settings (r is resolved, no 'auto').
    describe(r, n) {
      const out = [];
      out.push(['Teams', `One player is secretly Napoleon and ${r.friends === 1 ? 'one is a Bonapartist' : r.friends + ' are Bonapartists'}. The other ${n - 1 - r.friends} are Royalists. ` +
        (r.friends > 1 && r.friendsKnow ? 'Bonapartists know Napoleon and each other. ' : 'Bonapartists know who Napoleon is. ') + (r.leaderKnows ? 'Napoleon knows them too.' : "He doesn't know who they are.")]);
      out.push(['The Keeper', (r.choose === 'point' ? 'Everyone points at someone at the same moment. Most votes becomes Keeper; a tie goes to whoever has been Keeper least.'
        : 'The chair moves round the table. The chair proposes a Keeper and everyone votes. After two failed votes, the next pick stands.') + (r.repeat ? '' : " The last Keeper can't be Keeper again right away.")]);
      const pass = r.hands === 1 ? `The Keeper secretly gets ${r.dealt} letters, each a crown or an eagle. They seal one and burn the rest.`
        : `The Keeper secretly gets ${r.dealt} letters, burns one and hands the rest to someone they choose. ${r.hands === 3 ? 'That player burns one and hands them on again. ' : ''}The last to hold them seals one.`;
      out.push(['The letters', pass + ' Everyone sees which one was sealed.']);
      if (r.witness !== 'off') out.push(['The witness', (r.witness === 'secret' ? "One random player's phone secretly shows what was burned. They can say so, stay quiet or lie, and anyone can pretend to be the witness." : 'One random player, known to all, sees what was burned. They can tell the truth or lie.')]);
      if (r.warrants) out.push(['Arrests', `While talking, anyone can call a vote to arrest someone. More than half must agree. There ${r.warrants === 1 ? 'is 1 warrant' : 'are ' + r.warrants + ' warrants'} for the whole game. ` + (r.arrestOut ? "A wrong arrest puts that player out." : "Someone wrongly arrested keeps playing, but can't be Keeper.")]);
      const roy = [r.warrants && 'arrest Napoleon', r.rounds && `last ${r.rounds} rounds`, r.crownsToWin && `seal ${r.crownsToWin} crowns`].filter(Boolean);
      out.push(['Royalists win if they', roy.join(', or ') + '.']);
      const bon = [];
      if (r.unmaskAt) bon.push(`Once ${pl(r.unmaskAt, 'eagle')} ${r.unmaskAt === 1 ? 'is' : 'are'} sealed, Napoleon can throw off his disguise and name ${r.friends === 1 ? 'his Bonapartist' : 'all his Bonapartists'}. Right, he wins. Wrong, he loses.` + (r.hint ? ' Each sealed eagle secretly clears one Royalist for him.' : ''));
      if (r.eaglesToWin) bon.push(`They ${r.unmaskAt ? 'also ' : ''}win when ${r.eaglesToWin} eagles are sealed.`);
      out.push(['Bonapartists win', bon.join(' ')]);
      return out;
    },
    endings: {
      named: (g, nm) => `${nm(g.result.by)} was Napoleon, and named every friend.`,
      misnamed: (g, nm) => `${nm(g.result.by)} threw off the disguise and trusted the wrong people.`,
      arrest: (g, nm) => `${nm(g.result.caught)} was Napoleon, and you caught him.`,
      rounds: () => 'Paris held out to the last round.',
      eagles: () => 'Enough eagles were sealed to open the gates.',
      crowns: () => 'Enough crowns were sealed to keep the king.',
      empty: () => 'Too few people were left to stop him.',
    },
    errors: { full: 'That room is full.', 'no room': "There's no room with that code.", 'already pointed': "You've already pointed.", 'one call each round': 'You already called a vote this round.' },
  };
  return T;
});
