// PLAN OG1: the words on the three link preview cards (scripts/og/card.html) the owner chooses from.
// CHOSEN (the one setting; the owner picked C on Dec 19) is the one copied to public/og-card.png and written in index.html's og: and twitter: tags
// (scripts/__tests__/og-card-og1.test.ts fails when the tags and this file disagree).

export const VARIANTS = {
  a: { slogan: 'Any gym. Your plan.', sub: 'Your training keeps working in any gym.' },
  b: { slogan: 'New gym. Same plan.', sub: 'Tell it what the gym has. It builds the session.' },
  c: { slogan: 'Train anywhere.', sub: 'Full gym, hotel gym or no gear at all.' },
};

export const CHOSEN = 'c';

/** The card's public address (SPEC 1: the live URL), the path every og:image tag must name. */
export const SITE = 'https://rabahharchaoui-design.github.io/anygym/';
export const CARD_FILE = 'og-card.png';
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** og:description and twitter:description: the slogan, then the sub-line. */
export const description = (v) => `${VARIANTS[v].slogan} ${VARIANTS[v].sub}`;
