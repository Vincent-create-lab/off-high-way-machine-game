const S = window.EM.score;
const before = S.cardMul ? S.cardMul() : null;
const cards = (S.getCards && S.getCards().length) || 0;
for (const c of ['a','b','c']) S.markCard && S.markCard('test_'+c);
const after = S.cardMul ? S.cardMul() : null;
b.probe = JSON.stringify({ before, after, cards });
