/**
 * Our OWN cards — the BASE game's cards that are not in the Arcmage
 * snapshot: Power Creep's cards (the expansion — `set: 'power-creep'`)
 * and the general token card. Own id, own artwork, own text (the card
 * script — docs/feat/card-script.md). Hand-maintained; `SIEGE_CARDS`
 * (card-texts.ts) appends them to the set. A card's `ruleText` here IS
 * its text — there is no `CARD_TEXTS` entry.
 *
 * The sets that stand alone (Olive, Saffron, Laurel — and anyone's own)
 * live in repositories of their own and are loaded from `sets/` at boot
 * (docs/SET-REPOS.md); their cards are NOT here. This file grew out
 * of carrying them — `apps/server/scripts/extract-set.ts` is the script
 * that moved them out.
 *
 * Adding one: a fresh guid, the artwork as `card-assets/art/<guid>.webp`
 * (800px wide; the original beside the others in `card-assets/originals`),
 * then `pnpm --filter @mp/server card:render` — the face is printed into
 * its set's folder (`printPaths`); a card names its set (`set`), Vanilla
 * when it names none (card-sets.ts). A picture that arrives AFTER the
 * face was printed does not stale it: reprint with `card-pipeline render
 * --card <guid>` (docs/feat/card-print.md).
 * The credit lines are printed as given — an own artwork carries no
 * Arcmage licence.
 */
import type { Rarity } from 'ffs-rules';
import type { ArcmageSnapshotCard } from './arcmage-cards.js';

/** An own card names its rarity — Arcmage cards derive theirs from the
 *  cost curve (services/card-sets.ts), which does not price our own. */
export type OwnCard = ArcmageSnapshotCard & {
  rarity: Rarity;
  /** The card set it belongs to (card-sets.ts) — Vanilla when it names none. */
  set?: string;
};

/** The set of a card that names none — the base set (card-sets.ts). */
export const BASE_SET = 'vanilla';

/** Where a card's printed face lies in the image store: a folder per set
 *  (`print/<set>/<guid>.webp`, the tile `.s.webp`) — `card:render` files
 *  the prints the same way (docs/feat/card-print.md). */
export const printPaths = (guid: string, set: string = BASE_SET): { imageSmall: string; imageNormal: string } => ({
  imageSmall: `print/${set}/${guid}.s.webp`,
  imageNormal: `print/${set}/${guid}.webp`,
});

/** An own card is written without its print paths — `withPrint` adds them
 *  from its set. */
const NO_PRINT = { imageSmall: '', imageNormal: '' };
const withPrint = (card: OwnCard): OwnCard => ({ ...card, ...printPaths(card.guid, card.set) });

/** The gem chests — one relic per faction, each a steady mana of its
 *  colour: used once a day, every day, it adds 1 to the day's pool. They
 *  cost 1, and are an attacker's bonus — relics stand on the attacker's
 *  board, the defender plays none. */
const gemChest = (guid: string, name: string, mana: string, flavorText: string): OwnCard =>
  relic(guid, name, 0, 'rare', `Use: Gain 1 ${mana} mana today.`, flavorText);

/** A relic of our own — Neutral, no body, its one ability as the text.
 *  The relics of the POWER CREEP set (card-sets.ts): the eight that give
 *  mana, and the eight dear ones (four to six mana). */
const relic = (guid: string, name: string, cost: number, rarity: Rarity, ruleText: string, flavorText: string): OwnCard => ({
  guid,
  name,
  set: 'power-creep',
  faction: 'none',
  type: 'Relic',
  typeLine: 'Relic',
  subType: '',
  subTypes: [],
  cost,
  rarity,
  loyalty: 0,
  attack: null,
  defense: null,
  ruleText,
  flavorText,
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: `art/${guid}.webp`,
});

/** A House of Nobles event of our own — rare, its lines as the text.
 *  The three time spells: the POWER CREEP set (card-sets.ts). */
const nobleSpell = (guid: string, name: string, cost: number, ruleText: string, flavorText: string): OwnCard => ({
  guid,
  name,
  set: 'power-creep',
  faction: 'houseOfNobles',
  type: 'Event',
  typeLine: 'Event',
  subType: 'Event',
  subTypes: [],
  cost,
  rarity: 'rare',
  loyalty: 1,
  attack: null,
  defense: null,
  ruleText,
  flavorText,
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: `art/${guid}.webp`,
});

/** A Power Creep CREATURE of our own (card-sets.md 0.24) — a sub-type of
 *  two words is two tags ("Spartan Soldier"). */
const scaleCreature = (
  guid: string,
  name: string,
  faction: string,
  subType: string,
  cost: number,
  rarity: Rarity,
  attack: number,
  defense: number,
  ruleText: string,
  flavorText: string,
): OwnCard => ({
  guid,
  name,
  set: 'power-creep',
  faction,
  type: 'Creature',
  typeLine: `Creature — ${subType}`,
  subType,
  subTypes: subType.split(' '),
  cost,
  rarity,
  loyalty: 1,
  attack: String(attack),
  defense: String(defense),
  ruleText,
  flavorText,
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: `art/${guid}.webp`,
});

/** A Power Creep SPELL of our own (card-sets.md 0.24). */
const scaleSpell = (guid: string, name: string, faction: string, cost: number, rarity: Rarity, ruleText: string, flavorText: string): OwnCard => ({
  guid,
  name,
  set: 'power-creep',
  faction,
  type: 'Spell',
  typeLine: 'Spell',
  subType: 'Magic',
  subTypes: [],
  cost,
  rarity,
  loyalty: 1,
  attack: null,
  defense: null,
  ruleText,
  flavorText,
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: `art/${guid}.webp`,
});

/** A HATE spell — the POWER CREEP set: six mana, uncommon, a
 *  board wipe that reads ONE faction (card-script.md). */
const hateSpell = (guid: string, name: string, faction: string, hated: string, flavorText: string): OwnCard => ({
  guid,
  name,
  set: 'power-creep',
  faction,
  type: 'Spell',
  typeLine: 'Spell',
  subType: 'Magic',
  subTypes: [],
  cost: 6,
  rarity: 'uncommon',
  loyalty: 1,
  attack: null,
  defense: null,
  ruleText: `Destroy all ${hated} creatures.`,
  flavorText,
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: `art/${guid}.webp`,
});

/** A LEGENDARY CONQUEROR — the POWER_CREEP set: a rare creature of two colours: its text opens
 *  with a PACT (card-script.md), the faction that must pay one mana of its
 *  cost beside its own. */
const conqueror = (
  guid: string,
  name: string,
  faction: string,
  attack: number,
  defense: number,
  ruleText: string,
  flavorText: string,
): OwnCard => ({
  guid,
  name,
  faction,
  type: 'Creature',
  set: 'power-creep',
  typeLine: 'Creature — Conqueror',
  subType: 'Conqueror',
  subTypes: ['Conqueror'],
  cost: 5,
  rarity: 'rare',
  loyalty: 1,
  attack: String(attack),
  defense: String(defense),
  ruleText,
  flavorText,
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: `art/${guid}.webp`,
});

const OWN_CARD_LIST: OwnCard[] = [
  {
    guid: '6eecf39b-86b7-4312-a61b-b84f731cd25a',
    name: 'Swamp Flower',
    set: 'power-creep',
    faction: 'none',
    type: 'Relic',
    typeLine: 'Relic',
    subType: '',
    subTypes: [],
    cost: 0,
    rarity: 'rare',
    loyalty: 0,
    attack: null,
    defense: null,
    ruleText: 'Sacrifice: Gain 2 mana of the battlefield\'s faction today.',
    flavorText: 'It blooms for one dusk, and every banner wants it.',
    artist: '',
    artworkLicensor: '',
  ...NO_PRINT,
    imageArt: 'art/6eecf39b-86b7-4312-a61b-b84f731cd25a.webp',
  },
  gemChest('a4aed195-d91c-40b9-93c0-6926539f82fd', 'Ruby Chest', 'Red Banner', 'Raiders count their wealth in red.'),
  gemChest('6c15341e-5a2e-4f8c-9ab3-cb465d3d322c', 'Sapphire Chest', 'House of Nobles', 'A noble house is only as old as its vault.'),
  gemChest('b901ad5e-8e26-430b-b644-d2f95a805ebe', 'Emerald Chest', 'Gaian', 'The forest keeps what it is given, and gives it back green.'),
  gemChest('bb1d1e9f-0d44-4ef8-8b6c-716a84ea8897', 'Pearl Chest', 'Empire', 'One pearl for every legion paid on time.'),
  gemChest('551af1a7-d89b-491b-8dad-0005ba3d2698', 'Jet Chest', 'Dark Legion', 'Polished by hands that no longer tire.'),
  // the rings — mana rocks any faction can play. The Moonshine Ring gives two a
  // day, but only relics take its mana: it is an engine for a relic
  // hand and nothing in any other. The Faction Signet gives one a day in
  // the BATTLEFIELD's colour — the faction of the city under siege: a
  // chest whose colour the defender's city chooses.
  relic('267be050-5034-4240-a257-174fc509f5b1', 'Moonshine Ring', 1, 'uncommon', 'Use: Gain 2 relic mana today.', 'Moonlight buys nothing a soldier wants.'),
  relic('798c326f-a14d-48ef-acb6-08fd5535e08a', 'Faction Signet', 2, 'rare', 'Use: Gain 1 mana of the battlefield\'s faction today.', 'Pressed in wax, it speaks for every banner.'),
  // the first creature of our own — a Gaian flyer a mana under the curve
  // (the Majestic Griffin is a 4/4 flyer for 5): the body is the whole
  // card, so it carries the keyword and nothing else. Flying means a
  // freeze cannot hold it; with 3 defence a 3-damage spell still kills it.
  {
    guid: '02db7dfc-f471-4dde-83b6-45b4cc1cf7da',
    name: 'Mire Manticore',
    set: 'power-creep',
    faction: 'gaian',
    type: 'Creature',
    typeLine: 'Creature — Manticore',
    subType: 'Manticore',
    subTypes: ['Manticore'],
    cost: 4,
    rarity: 'rare',
    loyalty: 1,
    attack: '4',
    defense: '3',
    ruleText: 'Flying.',
    flavorText: 'The marsh grew wings before it grew a conscience.',
    artist: '',
    artworkLicensor: '',
  ...NO_PRINT,
    imageArt: 'art/02db7dfc-f471-4dde-83b6-45b4cc1cf7da.webp',
  },
  // the first SPELL of our own — a Red Banner arrow with a line for each
  // role (the siege has one of the two to hit, never both): the defender
  // shoots a creature, the attacker the castle. A HYBRID, so it is weak:
  // two mana, one damage — one step below the pure bolt of its cost.
  {
    guid: 'da068ea6-c8d8-41b6-a0dc-e86350bfa7fe',
    name: 'Burning Arrow',
    set: 'power-creep',
    faction: 'redBanner',
    type: 'Event',
    typeLine: 'Event',
    subType: 'Event',
    subTypes: [],
    cost: 2,
    rarity: 'common',
    loyalty: 1,
    attack: null,
    defense: null,
    ruleText: 'Deal 1 damage to any target.',
    flavorText: 'It does not ask what it lands on.',
    artist: '',
    artworkLicensor: '',
  ...NO_PRINT,
    imageArt: 'art/da068ea6-c8d8-41b6-a0dc-e86350bfa7fe.webp',
  },
  // the three TIME spells — House of Nobles, rare, one, two and three mana:
  // what the oldest card game's cheapest power did, in the siege's terms.
  // Faction Recall is card advantage where there is no deck — three RANDOM
  // cards of the House are drawn from the week's remaining pool, and the
  // hand grows past its seven; Fast Walk a turn the opponent does not get
  // (the attacker's host hits twice; the defender's castle is not hit at
  // all); the Time Wheel trades a spent hand for a fresh one drawn from
  // the pool. All of it for the week only (card-script.md).
  nobleSpell('568b9b1c-5836-4016-9d1f-dc1002e853b0', 'Faction Recall', 1, "Draw three random cards from your faction's pool.", 'The House keeps more in reserve than it ever shows.'),
  nobleSpell('ae736b3a-1a1f-4c57-b14b-5fa98277df04', 'Fast Walk', 2, 'Your host hits the castle now.', 'A noble is never late. The hour waits.'),
  nobleSpell('384d8a93-f1f0-4abe-bede-409eaf751cd4', 'Time Wheel', 3, "Discard your hand and draw five fresh cards from your faction's pool.", 'It takes many hands to turn back a single day.'),
  // the DRAIN — the House's trap that collects: the refused spell's
  // cost is owed back to its caster's pool at the next dawn, in the refused
  // spell's faction. Refused, and invoiced. The TRAP lasts — a Legendary
  // Effect: armed and seen all week until it springs.
  {
    ...nobleSpell('3d90f7c2-58e4-4a67-9f21-0b84ae6d1c55', 'Faction Drain', 2, 'Neutralise a noncreature with cost 2 or less.\nAt the next dawn, gain mana of the neutralised spell\'s faction equal to its cost.', 'Refused, with compliments. The invoice arrives at the next dawn.'),
    type: 'Spell',
    typeLine: 'Spell — Legendary Effect',
    subType: 'Legendary Effect',
    subTypes: ['Legendary Effect'],
  },
  // the five LEGENDARY CONQUERORS — one per faction, five mana each and a
  // body well past the curve, at a price: a PACT with another faction. One
  // mana of the cost must be the pact's colour, and a city gives only its
  // own — so a conqueror is cast with its pact's gem chest, or with
  // battlefield mana (the Faction Signet, the Swamp Flower, a spell's
  // burst) when the city under siege is of its pact's colour. The pacts
  // follow the THEME and close a ring, so every colour is asked for once:
  // Red with House of Nobles (red/blue — pirates), Blue with Empire,
  // White with Dark Legion (white/black — the shadow empire), Shadow with
  // Gaian, Beast with Red Banner (green/red — beasts).
  conqueror('69b44228-b4ee-4620-a4e5-321d3beb6a9f', 'Legendary Conqueror, Red', 'redBanner', 5, 1, 'Pact: House of Nobles.\nDual attack.', 'He lands with the storm and leaves with the harbour.'),
  conqueror('6a81eb0b-d93d-4cf5-9993-9560b02073cc', 'Legendary Conqueror, Shadow', 'darkLegion', 5, 3, 'Pact: Gaian.\nDeadly.\nFallen: Put two 2/1 Skeleton tokens onto your board.', 'His court is buried under him. It still answers.'),
  conqueror('f78737f4-d7d4-42ef-a79e-f8a042c80cc6', 'Legendary Conqueror, Beast', 'gaian', 5, 5, 'Pact: Red Banner.\nOverrun, sanctuary.', 'The forest does not march. It arrives.'),
  conqueror('8e912442-d3ab-4bbf-9200-20b4c08dd094', 'Legendary Conqueror, Blue', 'houseOfNobles', 3, 4, 'Pact: Empire.\nRanged.\nArrival: Put two 2/2 Merfolk tokens onto your board.', 'Every tide is a levy, and she has never been refused.'),
  conqueror('cb1ccb46-b9c7-4719-99c0-62680ad86615', 'Legendary Conqueror, White', 'empire', 4, 4, 'Pact: Dark Legion.\nFocussed strike.\nArrival: Put two 1/1 Soldier tokens onto your board.', 'Where her standard is planted, the line has already held.'),
  // the five HATE spells — one per faction, six mana: a board wipe for ONE
  // faction's creatures. The city gives five on Sunday, so it wants ramp. Each faction hates one of the two it has no pact with, so
  // every faction is hated once (Red Banner → Gaian → Empire → Dark Legion
  // → House of Nobles → Red Banner). Dead against four opponents of five:
  // cards for the sideboard, brought in for the week that asks for them.
  hateSpell('b0f12d18-9333-417f-9a48-ba5fb91ac421', 'Wildfire', 'redBanner', 'Gaian', 'The forest took a thousand years. The fire has the afternoon.'),
  hateSpell('ae63b6a2-3337-4b77-b25c-3897024c421c', 'Axe and Mortar', 'gaian', 'Empire', 'Every wall is a tree that has not finished growing through it.'),
  hateSpell('fdf76fad-252b-4312-a301-ab5628c6516e', 'Light of Day', 'empire', 'Dark Legion', 'The Legion marches at night for a reason.'),
  hateSpell('82be25a6-88c0-4724-863f-41af097f20fe', 'Unpaid Debt', 'darkLegion', 'House of Nobles', 'A noble house forgets what it owes. The dead keep the ledger.'),
  hateSpell('883d283d-4fbb-4c1a-b22e-632ff98882f8', 'Quenching Tide', 'houseOfNobles', 'Red Banner', 'The raiders came by sea. The sea came after them.'),
  // the eight DEAR relics — four to six mana, so from the city alone
  // they land on Saturday or Sunday: they pay when they land early, with
  // the Moonshine Ring's relic mana or a chest. Each does one thing every
  // day (`Use:`) or one thing once (`Sacrifice:`), and none can be answered
  // on the board — only neutralised as it is cast.
  relic('b386600d-bba0-4249-bc12-97cff929e0b7', 'Brass Hive', 5, 'rare', 'Use: Put a 1/1 Wasp token onto your board.', 'Nobody wound it. Nobody has found the key to stop it.'),
  relic('85692a46-198f-4cb8-be63-7be47629274e', 'Storm Standard', 4, 'uncommon', 'Use: Your host gains flying today.', 'Follow it, and the ground is somebody else\'s problem.'),
  relic('36831aef-54ca-44da-b20f-ecdd937160f1', 'Gauntlet of the Host', 5, 'rare', 'Use: Your host gets +1/+1 today.', 'One fist. Every arm behind it.'),
  relic('8334ab6a-bade-41a1-b9e6-915e1f60f930', 'Great Bombard', 5, 'rare', 'Use: Deal 2 damage to the enemy castle.', 'It speaks once a day. The wall has learnt to listen.'),
  relic('bbfd2f84-bc88-48ee-89a1-0896415568d3', 'Hourglass Vault', 5, 'rare', 'Sacrifice: Your host hits the castle now.', 'Break the glass, and the hour is yours twice.'),
  relic('0482174f-6bbd-44e8-a262-509e2d21c949', "Scholar's Tome", 4, 'uncommon', "Use: Draw one random card from your faction's pool.", 'A page a day, and never the same page.'),
  relic('ea4e4812-f7c9-4e35-b1eb-9001f1a09bbd', 'Frost Orb', 4, 'uncommon', "Use: Your opponent's spells cost 1 more today.", 'Words come slower in the cold.'),
  relic('f2ee5fa8-fca5-4637-a9c5-78d0c583584a', 'Bronze Colossus', 6, 'rare', 'Sacrifice: Put a 6/6 Colossus token onto your board.', 'It was cast lying down. It has stood up.'),
  // the ELEVEN of card-sets.md 0.24 — each takes an old Magic card as its
  // model and plays it with ONE mechanic Vanilla already has (Arcmage's,
  // or ours on Arcmage's cards): no new line in the card script. Priced
  // at or above the Vanilla card that does the same.
  // · Earthquake — the sweep that spares flyers, and hits the wall whoever casts it
  scaleSpell('58f97c1d-e541-4de4-a33c-33487287d993', 'Groundshaker', 'redBanner', 4, 'uncommon', 'Attackers without flying get -1/-0 today.\nDeal 1 damage to the castle.', 'The wall felt it too. That was the price.'),
  // · Shivan Dragon — BREACH: fire on every dusk it gets through
  scaleCreature('f53c2cc7-9108-4fb6-9109-deb8571c8141', 'Cinder Wyrm', 'redBanner', 'Dragon', 5, 'rare', 4, 4, 'Flying.\nBreach: Deal 1 damage to the enemy castle.', 'It lands on the wall and breathes in.'),
  // · Juzám Djinn — FATIGUE: a body past the curve that loses its first day
  scaleCreature('64d0c59a-52c1-490a-b9c1-18eac2d4ddde', 'Pit Tyrant', 'darkLegion', 'Shadow', 4, 'rare', 5, 4, 'Fatigue.', 'It takes a day to climb out. Nobody has thought of filling the pit.'),
  // · Plague Rats — SWARM, and a FALLEN line that keeps the swarm fed
  scaleCreature('5d14e4ef-88bf-4d9f-bc1b-3e3ae5dce897', 'Gutter Swarm', 'darkLegion', 'Rat', 3, 'uncommon', 1, 2, 'Swarm.\nFallen: Put a 1/1 Rat token onto your board.', 'Kill one. Go on. Count again.'),
  // · Berserk — the FRENZY, with the trample it came with
  scaleSpell('6c6d4a14-7341-4a62-9f7f-23141a670bfc', 'Blood of the Wild', 'gaian', 3, 'uncommon', 'Target creature gets double attack today. It dies at dusk.\nIt gains overrun today.', 'The forest lends its strength. It always collects by nightfall.'),
  // · Regrowth — the RAISE as a spell: a fallen creature back to hand
  scaleSpell('756c5298-96d3-4c40-ba40-52f74b28dda5', 'Second Spring', 'gaian', 2, 'common', 'Return target fallen creature to your hand.', 'Nothing the forest drops is lost. It is only early.'),
  // · Clone — SHIFTING: nobody knows its size until it lands
  scaleCreature('deaec02f-1912-4bf1-8c17-9f4f6cf30689', 'Court Mimic', 'houseOfNobles', 'Merfolk', 3, 'uncommon', 1, 1, 'Shifting, infiltrate.', 'It was announced as four different guests.'),
  // · Lord of Atlantis — the TRIBE's buff, every day it gives up its own hit
  scaleCreature('63a4c79a-e1f9-452a-b7b2-72067d34a109', 'Tide Regent', 'houseOfNobles', 'Merfolk', 3, 'uncommon', 2, 2, 'Use: Your Merfolk get +1/+1 today.', 'She does not fight. The sea does, when she asks.'),
  // · Swords to Plowshares — the unconditional destroy, a mana under
  //   Inferno. It first cost 3 with "Deal 3 damage to the castle." as the
  //   defender's price — but that line hits the castle WHOEVER casts it, so
  //   the attacker held a Battering Ram in the same card (measured 16.2
  //   attacking, card-sets.md 0.25). The line is gone and it costs 4.
  scaleSpell('085fcd43-f68e-4c3d-b5c8-9e708ab71523', 'Ploughshare Verdict', 'empire', 4, 'rare', 'Destroy target creature.', 'The court rules against the invader. There is no appeal.'),
  // · Serra Angel — a flyer that stands guard: BODYGUARD
  scaleCreature('dd636fbf-6c38-40c4-bcdf-3698437846ff', 'Vigil Seraph', 'empire', 'Angel', 5, 'rare', 3, 4, 'Flying, bodyguard.', 'She never looks at the wall. She watches the sky above the host.'),
  // · Runesword — an EQUIPMENT: it stays when its bearer falls
  {
    // four mana since card-sets.md 0.25 (at three it measured with the best
    // Vanilla equipment)
    ...relic('fb8c706c-6bd1-44b8-b8e9-19ed6e2b4948', "Executioner's Sword", 4, 'uncommon', 'Equip: Bearer gets +2/+0.\nBearer has deadly.', 'It has outlived every hand that held it.'),
    typeLine: 'Relic — Equipment',
    subType: 'Equipment',
    subTypes: ['Equipment'],
  },
  // the FIVE that help a slow relic (card-sets.md 0.27) — the dear
  // relics land on Saturday or Sunday off the city alone, and one that
  // pays a little every day then pays once or twice. Three ways to give it
  // more: land it EARLIER (relic mana, a cheaper cast), USE it once more
  // (the rewind), make what it made worth MORE (the Hive's Wasps).
  // · a one-day burst, for relics only: net one mana
  {
    ...scaleSpell('c59a546e-5b69-48e0-9e59-51016fa5679f', 'Foundry Fire', 'redBanner', 2, 'uncommon', 'Gain 3 relic mana today.', 'Everything is cheaper once the forge is hot.'),
    type: 'Event',
    typeLine: 'Event',
    subType: 'Event',
  },
  // · a Moonshine Ring on a body: two a day while it does not attack — and the
  //   defender can kill it
  scaleCreature('abf43ea1-d53c-4364-b2c6-7542f1517c9a', 'Workshop Hand', 'empire', 'Human', 2, 'uncommon', 1, 2, 'Use: Gain 2 relic mana today.', 'He has never seen the front. The front is full of his work.'),
  // · a LEGENDARY EFFECT that is no ramp: every relic a mana cheaper,
  //   all week — it takes the one slot a ramp spell would
  {
    ...scaleSpell('088537b1-7c5c-47a4-baac-ca3831c4ec87', 'Guild Charter', 'houseOfNobles', 2, 'rare', 'Your relics cost 1 less.', 'Signed, sealed, and already paying for itself.'),
    typeLine: 'Spell — Legendary Effect',
    subType: 'Legendary Effect',
    subTypes: ['Legendary Effect'],
  },
  // · the REWIND, once: every relic used today is ready again
  relic('82cff7b3-1bda-42e0-8edc-5d2f68803dfd', 'Winding Key', 2, 'rare', 'Sacrifice: Your relics can be used again today.', 'One more turn. It only ever has one more turn.'),
  // · the Wasps' tribe line — the Brass Hive's tokens hit for two
  scaleCreature('c6a20095-9701-455a-9c75-f81e4b154006', 'Hive Keeper', 'gaian', 'Elf', 3, 'uncommon', 1, 3, 'Use: Your Wasps get +1/+1 today.', 'She does not own the hive. She has an understanding with it.'),
  // the two that BREAK an enchantment (card-sets.md 0.39) — the set's answer
  // to Rope Trap and its kind, and to a boon on an enemy creature
  // · a body that frees one creature of its curses, once
  scaleCreature('871ad28e-22d5-4c83-8f60-52e1ef7e82d8', 'Curse Breaker', 'empire', 'Human', 2, 'uncommon', 1, 2, 'Once: Destroy every enemy enchantment on target creature.', 'She does not argue with the curse. She asks who signed it.'),
  // · the spell, for both roles: curses off mine, boons off theirs
  scaleSpell('b832fca8-9137-4bc1-ba95-7ba3682819e0', 'Cut the Knot', 'redBanner', 1, 'common', 'Destroy every enemy enchantment on target creature.', 'Wiser men had studied it for years.'),
  // PEACE and the WIPE (card-sets.md 0.43) — the defender's
  scaleSpell('2a79a8dd-2569-4ee4-90ee-b89223be87bf', 'The Emperor\'s Peace', 'empire', 2, 'rare', 'Creatures deal no damage to your castle today.', 'It lasts until midnight. He never promised more.'),
  scaleSpell('7d0ee6b6-eaf5-47a8-95c7-16a63fbe316e', 'Hush of the Forest', 'gaian', 5, 'rare', 'Creatures deal no damage to your castle today.\nThe attacker\'s weakest creature dies.', 'The birds stopped first. Then the drums did.'),
  scaleSpell('b1a8862c-dfe1-47e0-b5d9-c53950d5f64f', 'Scorched Earth', 'redBanner', 5, 'rare', 'Deal 3 damage to every creature.\nYour castle gains 2 defence.', 'They burned their own fields, and the army standing in them.'),
  // damage to ANY target — the Gaian one is there to wake a Yeti
  scaleSpell('e844ea6e-1622-450c-a6e0-01a9cf6f9c5d', 'Wasp Sting', 'gaian', 2, 'common', 'Deal 1 damage to any target.', 'A small thing. Ask the Yeti how small.'),
  // · the strongest mana in the game: three for one, at whatever it likes
  scaleSpell('41c9d557-e980-47ba-b2b6-eddad3266f40', 'Thunderbolt', 'redBanner', 3, 'rare', 'Deal 2 damage to any target.', 'You count the seconds to the thunder. There were none.'),
  // RESURRECTION — a Dark Legion spell for one mana: a fallen creature of
  // the attacker's (the one they point at — a skull on the board) stands
  // on the board again — unpaid, healed, with its
  // counters; it does not arrive a second time. The Lich and Krugur only
  // take theirs back to HAND, to be paid again: this is the whole body
  // for a mana, and the reason to kill the dearest creature last.
  {
    guid: 'e1b16d4e-b6b7-466e-a4af-9a62eb42909f',
    name: 'Resurrection',
    set: 'power-creep',
    faction: 'darkLegion',
    type: 'Spell',
    typeLine: 'Spell',
    subType: 'Magic',
    subTypes: [],
    cost: 1,
    rarity: 'uncommon',
    loyalty: 1,
    attack: null,
    defense: null,
    ruleText: 'Return target fallen creature to the board.',
    flavorText: 'The Legion does not bury its dead. It files them.',
    artist: '',
    artworkLicensor: '',
  ...NO_PRINT,
    imageArt: 'art/e1b16d4e-b6b7-466e-a4af-9a62eb42909f.webp',
  },
];

/** Our own cards, each with the print of its set. */
export const OWN_CARDS: OwnCard[] = OWN_CARD_LIST.map(withPrint);

/**
 * The GENERAL token card — the card behind every token whose kind has no
 * card of its own (`TOKEN_CARDS`, card-texts.ts): an Imp, a Naga, a
 * Falcon. It belongs to no faction and prints no body — the token's stats
 * are the board's to tell. In the set and printed, never in the pool.
 */
export const TOKEN_CARD: OwnCard = withPrint({
  guid: '143a0e89-58db-4945-8302-cbe155fe4dc1',
  name: 'Reinforcements',
  faction: 'none',
  type: 'Creature',
  typeLine: 'Creature',
  subType: 'Token',
  subTypes: [],
  cost: null,
  rarity: 'common',
  loyalty: 0,
  attack: null,
  defense: null,
  ruleText: '',
  flavorText: 'Nobody asked their names. They came anyway.',
  artist: '',
  artworkLicensor: '',
  ...NO_PRINT,
  imageArt: 'art/143a0e89-58db-4945-8302-cbe155fe4dc1.webp',
});

const OWN_BY_GUID = new Map([...OWN_CARDS, TOKEN_CARD].map((card) => [card.guid, card]));

/** Is this one of our own cards (not an Arcmage one)? */
export const isOwnCard = (guid: string): boolean => OWN_BY_GUID.has(guid);

/** An own card's rarity (undefined for an Arcmage card — it is derived). */
export const ownCardRarity = (guid: string): Rarity | undefined => OWN_BY_GUID.get(guid)?.rarity;
