// PLAN OG1, OG2: the link preview card (scripts/og/card.html). The words are the owner's pick from OG1
// (card C, Dec 19); OG2 offers three layouts of those same words. CHOSEN is the one setting: render.mjs
// copies that layout to public/og-card.png, and scripts/__tests__/og-card-og1.test.ts fails when
// index.html's og: and twitter: tags disagree with WORDS.

export const WORDS = { name: 'AnyGym', slogan: 'Train anywhere.', sub: 'Full gym, hotel gym or no gear at all.' };

/**
 * The layouts. square: the icon and "AnyGym" must stay inside the centre 630 x 630 square (WhatsApp's
 * crop); render.mjs fails when a layout that says so breaks it, and prints it for the others.
 */
export const LAYOUTS = {
  1: { label: 'Side by side', square: false },
  2: { label: 'Centred', square: true },
  3: { label: 'Banner', square: false },
};

export const CHOSEN = '1';

/** The card's public address (SPEC 1: the live URL), the path every og:image tag must name. */
export const SITE = 'https://rabahharchaoui-design.github.io/anygym/';
export const CARD_FILE = 'og-card.png';
export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** og:description and twitter:description: the slogan, then the sub-line. */
export const description = () => `${WORDS.slogan} ${WORDS.sub}`;
