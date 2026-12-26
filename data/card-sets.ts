/**
 * The card sets — what a league's pool is drawn from. Two today:
 *
 *  - VANILLA, the base set: the Arcmage snapshot with our texts, each card
 *    credited to its artist, plus the general token card — every card of `SIEGE_CARDS`
 *    that names no other set, including the cards the siege cannot play
 *    (the tokens). Those stay in the set but out of the pool: the
 *    ingest's curation (`services/card-sets.ts`) keeps them out of the
 *    cards table.
 *  - POWER CREEP: the second colour and what
 *    pays for it — the five Legendary Conquerors and our own
 *    relics, the gem chests among them — the three time spells
 *    (Faction Recall, Fast Walk, Time Wheel), our two cards under
 *    the curve, the Mire Manticore and the Burning Arrow, the five
 *    hate spells, cards on Vanilla's mechanics, cards that
 *    help a slow relic, two that break an enchantment, two of
 *    Peace, a wipe and two that damage any target,
 *    and Resurrection (own-cards.ts, `set`).
 *
 * The sets that stand alone (Olive, Saffron, Laurel — and anyone's
 * own) live in repositories of their own and are loaded from their
 * checkouts at boot (docs/SET-REPOS.md); they are not sets here.
 *
 * A card's face prints its set by NAME, beside the faction's
 * (apps/server/card-game.ts, docs/feat/card-print.md).
 *
 * A card is in exactly one set. A new set is a new entry here
 * (docs/feat/card-sets.md).
 */
import { SIEGE_CARDS } from './card-texts.js';
import { BASE_SET, OWN_CARDS } from './own-cards.js';
import type { ArcmageSnapshotCard } from './arcmage-cards.js';

export interface CardSet {
  /** Slug — `cards.set_code`, a league's `cardPool.setCodes`. */
  code: string;
  name: string;
}

/** The base set. */
export const VANILLA: CardSet = {
  code: BASE_SET,
  name: 'Vanilla',
};
/** The expansion — strong cards with a price. */
export const POWER_CREEP: CardSet = {
  code: 'power-creep',
  name: 'Power Creep',
};

export const CARD_SETS: CardSet[] = [VANILLA, POWER_CREEP];

/** The set an own card names — every other card is Vanilla's. */
const SET_OF = new Map(OWN_CARDS.filter((c) => c.set).map((c) => [c.guid, c.set!]));

/** The code of the set a card belongs to. */
export const setOfCard = (guid: string): string => SET_OF.get(guid) ?? VANILLA.code;

/** The set a card belongs to. */
export const cardSetOf = (guid: string): CardSet => CARD_SETS.find((set) => set.code === setOfCard(guid)) ?? VANILLA;

/** The hard pool cap — wizard counter, zod limits and the set-union
 *  check all read this one number. */
export const MAX_POOL_CARDS = 999;

/** Every card of a set — its OWN cards; empty for an unknown code. */
export function cardsOfSet(code: string): ArcmageSnapshotCard[] {
  if (!CARD_SETS.some((set) => set.code === code)) return [];
  return SIEGE_CARDS.filter((card) => setOfCard(card.guid) === code);
}
