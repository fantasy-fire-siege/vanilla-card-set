/**
 * Fantasy Fire Siege's own card texts — the rules text of every card, written in
 * the card script (packages/scoring/src/siege-script.ts). The text IS the
 * card's definition: what is printed here is exactly what the siege plays.
 * Names, artwork, factions, types, costs and stats come from the Arcmage
 * snapshot (arcmage-cards.ts); the Arcmage rules prose is not used.
 *
 * Hand-maintained (not generated). The vocabulary is small on purpose —
 * twenty keywords, seventeen answers, `Arrival:` / `Fallen:` / `Breach:` lines, spell effects and — on a city — ONE
 * bonus for its defender (docs/feat/card-script.md): the 39 cities with a
 * wall of 8 or less carry one, no two of a faction the same; a city with
 * a wall of 9 or more is just its wall.
 * Only the attacker has creatures, so every faction also carries a
 * DEFENDER'S KIT — spells that answer a host (damage, destroy, weaken,
 * freeze, the sweepers, Peace, a wipe) and raise the wall — and RAMP: a one-day burst
 * and a cheap spell that makes the city give more mana every day;
 * Two kinds of entries:
 *
 *  - DESIGNED factions (`DESIGNED_FACTIONS`) — every text was written for
 *    the script.
 *  - the other factions are CARRIED OVER: most creatures are plain stats,
 *    and a spell with an empty text does nothing — it is outside the card
 *    pool (`isSiegeDraftable`) until it is given one.
 *
 * An ENCHANTMENT stays on a creature — a boon on the attacker's own, a
 * curse on an enemy's; an Arcmage enchantment that is an object (armour, a
 * bow) is carried over as EQUIPMENT, a Neutral relic (`type`), and one
 * whose text is a one-shot effect is a Spell (`type`).
 *
 * `attack` / `defense` override a printed stat where a design needs it.
 * The set's test (apps/server/tests/card-texts.test.ts) keeps every text
 * free of script issues. Licence: CC BY-SA 4.0, derived from Arcmage — see
 * ATTRIBUTIONS.md.
 */
import { ARCMAGE_SNAPSHOT, type ArcmageSnapshotCard } from './arcmage-cards.js';
import { OWN_CARDS, TOKEN_CARD, printPaths } from './own-cards.js';

export interface CardText {
  /** Arcmage snapshot guid. */
  guid: string;
  /** The card's name — for readers; the test checks it against the snapshot. */
  name: string;
  /** Rules text in the card script; empty = no abilities. */
  text: string;
  attack?: number;
  defense?: number;
  /** A cost of our own — for a card whose Arcmage cost is not one the
   *  siege can pay (an X, or more than a day's mana), or whose text is
   *  worth more than its print (a curse that holds for the week). */
  cost?: number;
  /** A type of our own (docs/feat/card-script.md). For an Arcmage
   *  ENCHANTMENT that is not one here (an enchantment stays on a
   *  creature): `Relic` — an EQUIPMENT, carried over as a Neutral
   *  relic (no faction, any mana pays); `Spell` — its text is a
   *  one-shot effect. For any spell whose effect LASTS (the ramp):
   *  `Legendary` — a Spell with the sub-type Legendary Effect; a player
   *  has one in force at a time. */
  type?: 'Relic' | 'Spell' | 'Legendary';
}

/** Factions whose texts were written for the card script (the design
 *  pipeline's reference cards). */
export const DESIGNED_FACTIONS: string[] = ['empire'];

export const CARD_TEXTS: CardText[] = [
  // ── The Empire — designed ────────────────────
  { guid: '5ccfbf57-ab4b-46a7-925a-f9c6a303db14', name: "Aethyr", text: "Sanctuary." },
  { guid: '75456d73-f0cf-4ff1-9694-bb6e1c876960', name: "Aiglon", text: "Bodyguard." },
  { guid: '7726c820-f396-4a42-936d-dd86d78ef378', name: "Alchemist Apprentice", text: "Arrival: Gain 1 mana of the battlefield's faction today.\nUse: Target creature gets +1/+1 today." },
  { guid: 'd8538bc9-7df1-4593-9b1f-c9ac6383032f', name: "Angarth", text: "Focussed strike." },
  { guid: '6e54d8e1-de4d-4af5-a452-964a29e3f38d', name: "Angela, the Seer", text: "Arrival: Your city gives 1 more mana each day." },
  { guid: '27763cb3-3adf-479d-8ec3-5f39ab819486', name: "Baglur", text: "Flying, infiltrate." },
  { guid: 'c7d5d896-24f7-4f7c-b46b-f02ca5ba127f', name: "Baldras", text: "Arrival: Your host gets +1/+0 today." },
  { guid: 'd7956279-7d26-47bc-afc7-3a87af1af724', name: "Bearer", text: "Focussed strike.\nBreach: Put a 1/1 Soldier token onto your board.\nCannot be cast on Wednesday." },
  { guid: 'e48c62a9-6ab2-4da0-9c02-c6194f43e7d8', name: "Begone", text: "" },
  { guid: '7139d484-e0ca-4429-a69b-6afd4099e141', name: "Bera Fencer", text: "Focussed strike." },
  { guid: '7e331b34-7448-42d0-a0c4-f9b282707ca2', name: "Black Cat", text: "Swarm." },
  { guid: '7e48586b-bbb7-43f9-8618-bc1a75df018c', name: "Bottled Potion", text: "" },
  { guid: '626a283c-957b-4ce4-bc2a-1e7c21f0dbd7', name: "Bouncer", text: "Overrun, ranged.\nBreach: Deal 3 damage to the enemy castle." },
  { guid: 'ea359438-22f9-4175-a238-ada31623843d', name: "Burin", text: "Dual attack." },
  { guid: 'e19d9e8b-fa7c-4353-8d0e-5b66b49ebfa4', name: "Card Collector", text: "Arrival: Gain 1 Empire mana today.\nSacrifice: Return target fallen creature to your hand." },
  { guid: '7551e602-b8f6-43c2-8f52-2c5ea0557286', name: "Charlatan", text: "Shifting." },
  { guid: 'c816fa46-fd19-4351-bcec-f9c536fdb33b', name: "Conscript", text: "Arrival: Put a 1/1 Soldier token onto your board." },
  { guid: 'dc64cdec-3032-47a3-a263-f93c36368385', name: "Dawn Knight", text: "Overrun." },
  { guid: 'ae536a29-ec36-492a-942e-d1c577109891', name: "Dela", text: "Arrival: Deal 1 damage to the enemy castle." },
  { guid: '17cf419b-8b4b-4553-82d1-57e5ea5759b9', name: "Delfador", text: "Use: Target creature gets +2/+2 today." },
  { guid: '1c0af744-2954-419b-bfd3-50da97f44c07', name: "Dragon Cannoneer", text: "Ranged, Fatigue.\nUse: Deal 2 damage to the enemy castle." },
  { guid: 'c4605664-ab8f-4008-8377-61970b0509ad', name: "Durstorn", text: "Arrival: Your host gets +2/+0 today." },
  { guid: '56fb76b4-9133-455f-9913-2ab70eea56bd', name: "Dusk Knight", text: "Charge, focussed strike." },
  { guid: 'd8858dc3-4e11-4c7d-ba40-fe0488a14fa7', name: "Eldaric", text: "Arrival: Put a 1/1 Soldier token onto your board.\nUse: Put a +1/+1 counter on target creature." },
  { guid: '86d0be1d-3c1b-4aca-8e8c-fce2f448843b', name: "Flartar", text: "Overrun, unstoppable." },
  { guid: 'b9951f4e-1c63-4a03-b7b2-787e904effaa', name: "Footsoldier", text: "" },
  { guid: '373f13d5-087c-4cf5-8847-14057d49f5c4', name: "Fortuna", text: "Shifting, ranged." },
  { guid: '6b9f5ff9-50ad-4c4c-8da6-7a493ae6fef2', name: "Heavy Infantry", text: "Breach: Deal 1 damage to the enemy castle." },
  { guid: '28757c79-36bf-49cc-ae1d-b266c0633a07', name: "Imperial Headhunter", text: "Focussed strike, deadly, fatigue.\nOnce: Deal 2 damage to the enemy castle." },
  { guid: '95863259-1f84-4d61-acff-86ce858e9e1c', name: "Javelineer", text: "Ranged, charge, focussed strike." },
  { guid: '1fd68aef-c8b3-4384-8e28-14dcdd6e5110', name: "Jessica", text: "Ranged." },
  { guid: '0951154f-4317-4eec-ada1-ed6260bc1e58', name: "Jetto", text: "Infiltrate.\nOnce: Deal 3 damage to the enemy castle." },
  { guid: 'b6687bcc-dc24-4d1d-9c03-1d51075102cc', name: "Leollyn", text: "Bodyguard.\nUse: Target creature gets +2/+2 today." },
  { guid: '71ff8ec6-c36f-48b8-9713-5adda1aca5ab', name: "Light Infantry", text: "" },
  { guid: '0a7e8c68-9464-48fe-bfbc-738761e1c003', name: "Living Card", text: "" },
  { guid: '21ca8718-a631-484c-8d0e-cd5db538f988', name: "Master Perrin", text: "Arrival: Your host gets +1/+1 today.\nArrival: Gain 1 Empire mana today." },
  { guid: 'c4ef9b38-e319-42fd-88e4-4315fb474e3b', name: "Mentor", text: "Arrival: Put a 1/1 Soldier token onto your board." },
  { guid: '876ad6e3-d234-40fa-b97d-42476ffdcb26', name: "Mercenary", text: "Focussed strike.\nBreach: I die." },
  { guid: '3c6ee4c3-5605-4c6d-b132-f43e6c0d4ae2', name: "Meridian Knight", text: "Charge, focussed strike, overrun, swarm." },
  { guid: '69782448-a955-4b2d-a5c8-c5aa36ffab49', name: "Mirmu", text: "Bodyguard.\nOnce: Target creature hits the castle now." },
  { guid: 'bb5ff7d0-0e35-42a0-ac8d-1f6e0b9d7d4b', name: "Mounted Eagle", text: "Flying, focussed strike." },
  { guid: 'cf316c02-dc55-4eaa-9cb3-497f4c53c9a6', name: "Mr Hatter", text: "Use: Deal 1 damage to the enemy castle." },
  { guid: '29f387ff-312b-41e6-b5db-5c71262480cd', name: "Nun", text: "Deadly.\nOnce: Deal 2 damage to the enemy castle." },
  { guid: '23e16aa8-8dbe-48e6-8e76-0dbb22d9c857', name: "Rugnur", text: "Arrival: Gain 1 Empire mana today." },
  { guid: '345a2ad4-404c-463a-9af9-dd4baa5e9edd', name: "Smith", text: "Fatigue.\nUse: Put a +1/+1 counter on target creature." },
  { guid: 'defca6a3-a304-482c-ba32-b62a703c76e9', name: "Spearman", text: "Focussed strike, ranged." },
  { guid: 'ae365dad-637e-42d0-b547-24e496deebae', name: "Squad Leader", text: "Arrival: Put two 1/1 Soldier tokens onto your board." },
  { guid: 'aa4655ea-fcc2-4315-a5e9-7b769e46a815', name: "Swordsman Soldier Token", text: "" },
  { guid: '545a09fa-91db-486c-ab29-9038eef4bd75', name: "Tapper", text: "Ranged.\nOnce: Deal 1 damage to the enemy castle." },
  { guid: 'bdf99975-27f9-451c-8771-613fcfbc0ec9', name: "Thursagan", text: "" },
  { guid: '37cbf8bd-0bbb-4d04-891d-caf53943468e', name: "Trebuchet", text: "Ranged.\nArrival: Deal 3 damage to the enemy castle." },
  { guid: '3ec8e5b1-b4ac-4a9e-9524-deefb177953b', name: "Turncoat Recruiter", text: "Arrival: Put a 2/1 Turncoat token onto your board." },
  { guid: 'ae35c3bc-a5f5-4f36-8b35-6b8d8533c188', name: "Ulfserker", text: "Overrun.\nOnce: Deal 3 damage to the enemy castle." },
  { guid: '0db34712-6606-4f45-bfe3-1da37209f57e', name: "Zorlan", text: "" },
  { guid: '73f46ac0-6c97-4084-a7cd-96d1fde7bcf0', name: "As You Command", text: "Destroy all creatures.\nYour castle gains 2 defence." },
  { guid: '236d527c-c22d-460b-9ec8-684e6b8da952', name: "Assemble the Army", text: "Put three 1/1 Soldier tokens onto your board." },
  { guid: 'ec38ff9c-026f-4d56-b464-199407db7c5b', name: "Brave Approach", text: "Your Soldiers get +1/+1 today.\nPut a 1/1 Soldier token onto your board." },
  { guid: 'ea75845e-5d43-4a91-85bc-fa862376e20d', name: "Damien, the Unbelievable", text: "Destroy target creature with defence 2 or less." },
  { guid: 'fdc5e072-f3bb-4156-992f-16d322651fd9', name: "Dimensional Pocket", text: "Flicker the next creature your opponent casts." },
  { guid: '35c3b5d3-fd01-4f5f-845a-0978d5f51314', name: "Loyal Followers", text: "Put two 1/1 Soldier tokens onto your board." },
  { guid: '8bbcb4d7-3f52-4151-bf5c-c24df56e22d1', name: "Lucky Balance", text: "Freeze target creature." },
  { guid: '692e3df4-ff3a-46e6-af8b-d133393ee1e6', name: "Master Bowshot", text: "Deal 2 damage to target creature." },
  { guid: '95ffdd8b-4eb4-4e58-b92a-65c1b979cab9', name: "Revenge", text: "Target creature gets +3/+0 today." },
  { guid: '234d8bca-f428-4277-8e28-63e88fad7306', name: "Roll of the Dice", text: "Put a +2/+2 counter on target creature." },
  { guid: 'f614f670-bc62-4328-bbf7-9b2308c5808d', name: "Uneasy Pact", text: "Attackers get -1/-0 today.\nYour castle gains 2 defence." },
  { guid: '05e24047-1ed1-40d7-9c3b-a5769422cdd8', name: "Battering Ram", text: "Deal 3 damage to the enemy castle." },
  { guid: 'cf7eb73d-63ef-4482-be1e-107a668ee6c2', name: "Magic Coin Toss", text: "Gain 2 Empire mana today." },
  { guid: '4286a8e0-f56e-4dee-bca4-cdb23ccc28f5', name: "Marshal's Order", text: "Your Soldiers get +0/+1 today." },
  { guid: 'c34c925c-e6f8-481d-a4ae-445b9722bf9b', name: "Sentinel Blade", text: "Deal 1 damage to target creature." },
  { guid: '77466a80-7160-40f8-a7ab-c62208728621', name: "Sentinel Spearhead", text: "Target creature gets +1/+0 today.\nIt gains flying today." },
  { guid: '04ade3ab-2ebc-449f-902e-af1558b689c7', name: "Dragon Armor", text: "" },
  { guid: '5fb6256d-1a8b-4883-ac0e-b903db15d826', name: "Fading Morale", text: "Enchanted creature gets -1/-1." },
  { guid: 'f35f3f36-6372-4783-a665-bd3bcd929abf', name: "Iron Plate Armor", text: "Equip: Bearer gets +2/+2.\nBearer has ranged.", type: 'Relic' },
  { guid: '166cc883-af72-42b4-b74c-a28ecb0a4bad', name: "Seat of the Throne", text: "Your castle gains 6 defence.", type: 'Spell' },
  { guid: '9c9c5c4f-3b05-4789-9860-d24daf32fca0', name: "Armory", text: "Your spells deal 1 more damage." },
  { guid: 'b5cb9237-8084-4d44-b31c-9d001928de51', name: "Barracks", text: "The first spell you cast each day costs 1 less." },
  { guid: '195de97f-43d6-4b55-961f-b8807a26c670', name: "Borg's Keep", text: "" },
  { guid: 'f88d1ca7-e7a8-4925-8dfd-a296bde4b118', name: "Crystal Halls", text: "Your city gives 1 less mana each day." },
  { guid: 'b74ae856-4f36-4449-b115-65e04864d6a6', name: "Gate to Menin", text: "At most 2 creatures hit your castle each day." },
  { guid: '5b1fe76e-93ff-41f4-8374-1e1c41343d82', name: "Golden Palace", text: "The first creature the attacker casts each day costs 1 more." },
  { guid: '66882acd-df3d-44d9-94a6-a5055027a5ab', name: "Guardians Fall", text: "Your city gives 1 less mana each day." },
  { guid: '096a7772-4fd7-4eac-859f-723279b81ac9', name: "Hideout", text: "Only creatures at dusk damage your castle." },
  { guid: '6d2aba61-787b-4f9c-8654-d27175a655ee', name: "Kaɾka Sunɔ", text: "" },
  { guid: '186f5b30-584a-4d7e-86a1-022d153857d4', name: "Ost'Gilliam", text: "Each dusk your castle gains 1 defence." },
  { guid: '176ca467-e64f-4cd7-ab13-070ec64e8de2', name: "Penrith", text: "Your city gives 1 more mana each day." },
  { guid: 'a9e13291-fc49-4630-b8a8-f4c3adbb544b', name: "Sintel's Bunk", text: "Creatures do not attack the day they arrive." },
  { guid: 'c73cb395-23fa-403f-9b20-5b978c66ce00', name: "Sintel's Bunk by Night", text: "A creature that hits your castle takes 2 damage." },
  { guid: 'feb590af-f97c-447d-ac9a-5fc5247c40b3', name: "The Senate's Backroom", text: "" },
  { guid: '78410907-4984-448b-af9d-db5d2721293f', name: "Tiger Dragon", text: "" },
  // ── Dark Legion — carried over ────────────────────
  { guid: 'c6ab3b04-d7a0-4b0f-b625-6cdafa5c336d', name: "Bane", text: "Ranged." },
  { guid: '32367211-59ad-4594-b4a0-4b394e9df1f2', name: "Battle Tortoise", text: "Ranged, swarm." },
  { guid: '5b79e3ee-e23a-4785-83c6-ea711b692837', name: "Bogeyman", text: "Infiltrate." },
  { guid: '74a3e43c-6248-4127-b51d-753de33aa9e6', name: "Bone Shooter", text: "Use: Deal 1 damage to the enemy castle." },
  { guid: '684e1ca7-0e44-4aad-8256-ed95ef8a402f', name: "Capensis Scorpion", text: "Deadly." },
  { guid: '8563e1aa-62f1-4454-962a-35609a02b804', name: "Darken Voldan", text: "Flying, sanctuary." },
  { guid: 'ddfb1447-7582-4b6b-a331-57e3f7bfda69', name: "Darken Volk", text: "Sacrifice: Deal 3 damage to the enemy castle." },
  { guid: 'ec3222c0-4f33-4a6a-a7df-5f9298c5593c', name: "Darker Knight", text: "Deadly." },
  { guid: '2e50f6b2-5186-4fee-abec-b618b5dcd18a', name: "Death Blade", text: "Deadly." },
  { guid: 'a8273cf7-6141-4035-bddb-4c9f54e744be', name: "Draug", text: "Fallen: Put a 2/2 Draug token onto your board." },
  { guid: 'fe68f069-6e7f-4d66-9db9-c76a4338b53d', name: "Forgiving Vampire", text: "Flying." },
  { guid: 'e040f4e6-5826-4ff2-aa37-267d204b254d', name: "Foul Imps", text: "" },
  { guid: '3fbd35fd-836a-4d15-8736-7ae35fed0f1b', name: "Ghoul", text: "Sanctuary." },
  { guid: '279cf042-0e06-4541-abfb-6112851fd837', name: "Giant Rat", text: "Infiltrate." },
  { guid: 'f1d4371e-bd60-4e83-9af7-d6cc8612e6e1', name: "Giant Toad", text: "Sanctuary." },
  { guid: '345c864e-0398-48b7-991f-1bc1e6b9c279', name: "Gigantic Spider", text: "Deadly.\nFallen: Deal 1 damage to the enemy castle." },
  { guid: 'ab38f88f-b6c2-4eaf-b152-cf98c5d5327b', name: "Grunt", text: "Shifting." },
  { guid: '5b7ebab9-09ce-4458-9397-4ed1d19d6b51', name: "Herrera Saurus", text: "Bodyguard." },
  { guid: '65068baa-8332-4ff9-aecc-29e4bf5fd279', name: "Hydra Hatchling", text: "Arrival: Put a 1/1 Hydra token onto your board." },
  { guid: '10e27011-c906-4ce3-b48c-93382cc68606', name: "Hydra Spawn", text: "" },
  { guid: '4e0feac1-68ed-4114-9a63-139f55c2f130', name: "Iron Knight", text: "Indestructible." },
  { guid: '057c9a1b-b7ad-4adc-8bfe-9f3e6b62d208', name: "Lich", text: "Arrival: Put two 2/1 Skeleton tokens onto your board.\nOnce: Return target fallen creature to your hand." },
  { guid: '39f05d57-ef6a-4559-9af4-ec92d60907f9', name: "Maestro of Dark Arts", text: "Arrival: Gain 1 Dark Legion mana today." },
  { guid: 'c72a5845-7b5c-4d06-be4f-67235aa49060', name: "Malin", text: "Arrival: Put a 2/2 Undead token onto your board." },
  { guid: 'ea918352-10da-4ccd-bac8-ffde058732fa', name: "Naga Epic", text: "Fallen: Put a 2/1 Naga token onto your board." },
  { guid: '41cb6ab5-b98c-4887-ac87-1d989cd59245', name: "Naga Fighter", text: "Overrun." },
  { guid: 'ed166c89-a4af-4c21-86dd-65155e7a4d87', name: "Naga Guardian", text: "Arrival: Put a 1/1 Naga token onto your board." },
  { guid: '4b737e7e-4060-4252-9449-602045fd5ca1', name: "Naga Hunter", text: "Focussed strike.\nFallen: Put a 1/1 Naga token onto your board." },
  { guid: '93f7fb46-5219-45fb-a100-f7e0509b3fec', name: "Naga Novice", text: "Swarm." },
  { guid: '10acaa00-d6dc-49d6-96ee-9d8e22b8a09f', name: "Naga Ophidian", text: "Swarm.\nArrival: Put a 2/2 Naga token onto your board." },
  { guid: 'e2b0abdf-81d8-4c8a-aaca-942f6b276a86', name: "Naga Ringcaster", text: "Arrival: Deal 3 damage to the enemy castle.\nUse: Deal 1 damage to the enemy castle." },
  { guid: '47b9ee5f-9a93-4c4c-a4fc-2ad5a306c8c0', name: "Nightgaunt", text: "Flying." },
  { guid: '36e2e020-1c0a-43cb-98c5-8bdd3a3c5e51', name: "Reave", text: "Overrun, unstoppable." },
  { guid: '68684593-b641-42c6-9ad8-7a69b5652450', name: "Rin'tar", text: "Focussed strike.\nArrival: Deal 1 damage to the enemy castle." },
  { guid: '1301cb08-782a-4444-b2c4-2611b08b71bd', name: "Rock Scorpion", text: "Deadly." },
  { guid: 'f65edd30-4bcd-4455-a9b7-48d5cc4bc95a', name: "Rugiceps Scorpion", text: "Deadly." },
  { guid: '88e09f8c-e7a8-49c9-baf2-f8277584823c', name: "Scapegoat", text: "Bodyguard." },
  { guid: 'd0ba6168-a245-4aa0-a437-923517a19314', name: "Shadow in the Dark", text: "Infiltrate.\nUse: Deal 3 damage to the enemy castle." },
  { guid: 'bbb39454-959f-4d77-b141-fd5ee3cd6b4d', name: "Shatis", text: "Flying." },
  { guid: '7900ad79-50f0-4995-839e-be1f478ee43b', name: "Stitch", text: "Deadly, overrun.\nBreach: Deal 2 damage to the enemy castle." },
  { guid: 'd6c5fb2f-a4a5-436d-b043-4e7550774a30', name: "Swamp Monk", text: "Arrival: Deal 2 damage to the enemy castle." },
  { guid: '21f56600-be53-463d-9337-809f4fed76a2', name: "Tamed Lizard", text: "Arrival: Deal 1 damage to the enemy castle." },
  { guid: '0a001b85-41db-4452-b163-48cbdc3bc1e2', name: "Triceratops Horridus", text: "Bodyguard." },
  { guid: '4ff310fc-d1b8-4243-91e9-369989bedf1f', name: "Undead Archer", text: "Ranged.\nUse: Deal 3 damage to the enemy castle." },
  { guid: '54e04348-0d9e-4bf9-9e40-022b281602aa', name: "Undead Knight", text: "Arrival: Put two 1/1 Skeleton tokens onto your board." },
  { guid: 'c9225319-2c57-406e-b47c-d0e3e7612592', name: "Undead Scorpion", text: "Deadly.\nSacrifice: Deal 4 damage to the enemy castle." },
  { guid: '8801e6a9-7481-46d6-9eed-29c8e2edd2a1', name: "Undead Skeleton", text: "" },
  { guid: '04680259-9a9e-49bf-a2bb-62f0fa8c6b69', name: "Walking Mummy", text: "Once: Put a +1/+1 counter on target creature." },
  { guid: 'b3863d07-9ee0-43e7-b60a-f4d39d0c8fe2', name: "Wight", text: "Flying, deadly." },
  { guid: 'f6343b66-ae5a-4fc9-9ce1-d0dbd21fe2f4', name: "Winged Toad", text: "Flying." },
  { guid: 'ccc274e8-5c75-444e-ab9c-49356c5d906a', name: "Crumbling Defenses", text: "Deal 4 damage to the enemy castle." },
  { guid: '56eb3155-018f-474e-b764-1319e5ed944d', name: "Dark Mana Breather", text: "Your city gives 1 more mana each day.", type: 'Legendary' },
  { guid: '158bc870-48d5-46a5-a674-5113db6ee3d3', name: "Death Warrant", text: "The attacker's weakest creature dies." },
  { guid: '4edd6fbf-673f-402f-b181-15f30ecce19c', name: "Eloh's Mantra", text: "Creatures deal no damage to your castle today." },
  { guid: 'cb0de2b5-2b54-4a7c-beff-4dd0c2b12fd7', name: "Ferraris' Maps", text: "Gain 2 mana of the battlefield's faction today." },
  { guid: 'c201b2b5-ed36-4aa2-84d7-c948b2eba30d', name: "Hydra's Awakening", text: "Put two 1/1 Hydra tokens onto your board." },
  { guid: 'd82feac4-f3c7-4c0b-ab97-20d983e275a0', name: "Jevyan's Advice", text: "Destroy all creatures." },
  { guid: '45ed5c13-1887-458e-a522-25a5729d7905', name: "Naga Chakram", text: "Target creature gets +1/+1 today." },
  { guid: 'f0b2ad78-ea1e-4de9-b8d6-1594925bec5d', name: "Out of Nowhere", text: "Gain 3 Dark Legion mana today." },
  { guid: '921b6408-3b6c-43d6-92ab-84711035d10e', name: "Outburst", text: "Deal 3 damage to target creature." },
  { guid: 'c5902c0a-56ea-4795-a5de-499b3b9fc808', name: "Plated Lizard", text: "Deal 3 damage to target creature." },
  { guid: '16831947-80ee-4cb4-9953-99749dbd14d1', name: "Rotten Deal", text: "Destroy target creature with defence 3 or less." },
  { guid: 'a32c3e02-c80c-48fa-a76e-16ce250fdc11', name: "Thirst for Knowledge", text: "Gain 5 Dark Legion mana today.\nDeal 1 damage to the castle." },
  { guid: '6e32f1b9-6721-42c1-b8cb-9d2314e37556', name: "Abduction", text: "Return target creature to its owner's hand." },
  { guid: 'c11080ec-8f68-4cc5-bded-456ac799603d', name: "Assassinate", text: "" },
  { guid: '1c8e33b1-7a8b-43e8-b690-f99970e9f1a0', name: "Fearless Assault", text: "Your host gets +1/+0 today.\nYour host gains deadly today." },
  { guid: '0fd80af3-b25a-4050-979e-5bc44d7dd938', name: "Inferno", text: "Destroy target creature." },
  { guid: 'f31597a9-b944-4296-97af-567caaddcea9', name: "Mummify", text: "Attackers get -1/-0 today." },
  { guid: '81377606-52d0-44d5-99f7-2a8e578589ba', name: "Return to Nowhere", text: "Destroy target creature with attack 1 or less.\nYour castle gains 1 defence." },
  { guid: 'ee1d012b-65c5-4f7f-a9a5-2b82bfc0e933', name: "Scorpion's Sting", text: "Destroy target creature.\nCast only on Friday." },
  { guid: 'aa92598d-c527-43b3-b338-1462f8a81fa3', name: "Undone", text: "Deal 1 damage to target creature." },
  { guid: '23d68aac-807f-4e8e-baf8-695ee79fe600', name: "Dark Portal", text: "Flicker the next creature your opponent casts.", type: 'Spell' },
  { guid: '4e87f673-2ecf-4aa2-b384-1cfb3fa0f30d', name: "Fear of the Dark", text: "Freeze target creature.", type: 'Spell' },
  { guid: '07594173-e49a-4e5e-a521-1bc1a094e0f8', name: "Naga's Evolution", text: "Enchanted creature gets +1/+1.\nEnchanted creature has deadly." },
  { guid: 'bcef3fd3-8f71-4327-bc5a-1c790c57859a', name: "Raise the Undead", text: "Put a 2/1 Undead token onto your board.", type: 'Spell' },
  { guid: '071263e6-c7a0-432e-8f43-fe80249d6b78', name: "Sudden Arousal", text: "Enchanted creature gets +2/+2." },
  { guid: '549870e1-f803-4ad4-975a-a33388de1cc1', name: "Winged Warrior", text: "Enchanted creature gets +1/+1.\nEnchanted creature has flying." },
  { guid: 'ae0e6fad-deab-45f3-8da9-dff1732335bf', name: "Black Water", text: "" },
  { guid: '22f56df9-24ba-4268-b0f3-542a032e7b0f', name: "Cadhar Pass", text: "Your city gives 1 less mana each day.", defense: 12 },
  { guid: 'fde7125b-923d-42cf-bccd-87ec176b06ab', name: "Cave of the White Tree", text: "" },
  { guid: '48c4f453-21c8-4b43-92eb-fd8c0f59160e', name: "Dragon Cliffs", text: "At most 3 creatures hit your castle each day." },
  { guid: 'eed4f35c-f588-465a-9c39-0a19cddafe15', name: "Haunted Graveyard", text: "Creatures do not attack the day they arrive.", defense: 5 },
  { guid: '9babf15e-101a-4d52-9c97-c0fb50a8fb88', name: "Hydra's Lair", text: "Your spells deal 1 more damage." },
  { guid: '0be205cd-8996-42cd-969c-58a889cc5955', name: "Last Port", text: "" },
  { guid: 'ca459abf-2452-4d92-966c-da73e55b383d', name: "Lobotomized Library", text: "" },
  { guid: 'ead41ddb-f874-4f9b-92f9-be914670c5bb', name: "Loch Lost Bheannchair", text: "Your city gives 1 less mana each day." },
  { guid: 'd704bd64-05aa-42a3-ae0f-0acbe618cdb3', name: "Martslock", text: "The first creature the attacker casts each day costs 1 more." },
  { guid: '97f9e03b-9666-48d0-a44e-2ad59ae2e578', name: "Nirvana of the Undead", text: "Each dusk your castle gains 1 defence." },
  { guid: 'a1d79579-97b6-4a02-acb3-dd244cb7ea60', name: "Ragnar", text: "" },
  { guid: 'f5afb7a9-2c04-4ad4-9db7-3cfeb82b5f4b', name: "Shadow's Twilight", text: "" },
  { guid: '251e5e5a-30d4-4d78-9bf9-deadd9b3162b', name: "The Grave", text: "A creature that hits your castle takes 1 damage." },
  { guid: '0d9feb3b-ba79-450d-a3da-dccbd5d88d8a', name: "Tower of the Condemned", text: "A creature that hits your castle takes 2 damage." },
  // ── Gaian — carried over ────────────────────
  { guid: '08402e50-7267-49cd-b265-4c3e4e85af70', name: "Adoline", text: "Ranged, deadly." },
  { guid: '5b61defd-a35e-4701-9c2a-ff1d59017f23', name: "Botanist", text: "Arrival: Put a 1/1 Flower token onto your board." },
  { guid: 'aacf0333-7473-4c6e-95a5-f0fdac93876e', name: "Chimera", text: "" },
  { guid: '13a6535d-7930-4fb0-88cb-3323cdc8f6d4', name: "Crop Token", text: "" },
  { guid: 'd1353b6f-9582-45d6-863f-54f3db62a5e7', name: "Dwight", text: "Arrival: Put two 1/1 Pumpkin tokens onto your board." },
  { guid: 'eec8054e-d29c-4b42-94d7-5b00d1c0791a', name: "Eden", text: "Flying.\nArrival: Your host gains flying today." },
  { guid: '084cb22a-efa6-432e-bf90-a32786dcb648', name: "Eldred, the Half Elf", text: "" },
  { guid: 'c0661241-00cc-4d76-b757-5c1ab0452da1', name: "Elvish Ambush", text: "Focussed strike.\nUse: Deal 2 damage to the enemy castle." },
  { guid: '15dc642a-bbd5-4ef9-8d0e-2c6e45d20c2f', name: "Elvish Archer", text: "Ranged." },
  { guid: 'daea3438-00ad-4782-8952-30b98fd0f180', name: "Elvish Enchantress", text: "Arrival: Gain 3 Gaian mana today." },
  { guid: '099c8e95-b2f5-4dcd-86cf-a2c5828a4099', name: "Elvish Fighter", text: "Focussed strike, overrun." },
  { guid: 'cf36611e-22b3-4d33-8249-b85ab1c6f1b3', name: "Elvish Hero", text: "Overrun.\nBreach: Put a +1/+1 counter on me." },
  { guid: '98dd769a-605d-4346-9762-c64efd312f12', name: "Elvish Highlord", text: "Arrival: Gain 1 Gaian mana today." },
  { guid: 'baf33cd0-246e-458f-8a53-ac1927a57b9e', name: "Elvish Scout", text: "Infiltrate, sanctuary." },
  { guid: 'c2817f5d-fe1e-452c-9d99-744239d25944', name: "Elvish Shaman", text: "Arrival: Put a 2/1 Spirit token onto your board." },
  { guid: '327c5e57-d19e-4379-a543-4a392ce6d191', name: "Elvish Sorceress", text: "Arrival: Your city gives 1 more mana each day." },
  { guid: 'ac88c304-fa49-4ba8-987d-04dbf15534de', name: "Falconer", text: "Arrival: Put a 2/1 Falcon token onto your board." },
  { guid: '20b2a730-837d-4a4a-9acb-3e81d6817cd7', name: "Gran", text: "Use: Target creature gets +2/+2 today." },
  { guid: '2185c36c-8472-45e5-8c80-c1aadc0e1dbe', name: "Grieving Widow", text: "Flying, deadly.\nBreach: Deal 1 damage to the enemy castle." },
  { guid: 'ecb9b65b-39aa-4106-973a-2ee3ec649897', name: "Ice Owl", text: "Flying." },
  { guid: '685c3639-d2db-4b9a-9311-8d04b7ae097b', name: "Ice Seal", text: "Focussed strike, ranged." },
  { guid: '14a7aee3-eb45-4082-aae4-2a9189ea2444', name: "Kalenz", text: "Deadly.\nOnce: Your host gets +1/+1 today." },
  { guid: '629a5adf-f9d5-44ff-b389-f640f529467a', name: "Kolibri", text: "Flying.\nUse: Gain 1 Gaian mana today." },
  { guid: '1c880703-c896-4340-a2fb-5becb688039a', name: "Lady of the Lake", text: "Flying, ranged." },
  { guid: '838861ec-84d1-4458-980f-d29966b615bb', name: "Landar", text: "" },
  { guid: '189c5b0b-3674-42b7-8adb-da747bad3376', name: "Lynx", text: "" },
  { guid: 'c78afed5-6db0-401a-9c4a-49df9548beaa', name: "Lysa", text: "" },
  { guid: '770cdf48-97df-41d8-9d8f-5b6607e99feb', name: "Majestic Griffin", text: "Flying, unstoppable." },
  { guid: 'baa81bc4-5bdb-42aa-beb0-a7324e6dedb9', name: "Majestic Seal", text: "Use: Put a +1/+1 counter on target creature." },
  { guid: 'e2985a28-ee20-4b9e-908c-dddcd2aa1493', name: "Nightingale", text: "Flying." },
  { guid: '44836060-f6c4-432e-8122-8442ac9ab21a', name: "Nourished Flower", text: "Swarm." },
  { guid: '57f54c2f-445a-4f46-93b5-197ff6f7543d', name: "Owen", text: "Use: Gain 1 Gaian mana today." },
  { guid: '265c1f00-d267-4d0a-a041-eb96921967ba', name: "Poison Ivy", text: "Deadly.\nArrival: Deal 1 damage to the enemy castle." },
  { guid: '3f7256d6-3530-4a2a-a518-7708f4640a31', name: "Pumpkin Token", text: "" },
  { guid: 'faf892e4-0d26-486a-889e-8e4329459dc3', name: "Ram", text: "Fallen: Deal 1 damage to the enemy castle." },
  { guid: 'ea5a1d3c-65e2-41a0-9124-bbbf3936ad78', name: "Raskal", text: "Infiltrate." },
  { guid: '3621d69d-991a-4cd2-be3c-88e7e209c0d0', name: "Sabrecat", text: "" },
  { guid: 'cf06a10a-9c4a-4ba8-8ea9-f0350830a3e9', name: "Seal", text: "Use: Shield target creature." },
  { guid: '6a8bb7eb-60fb-45c3-84e4-490a12df1370', name: "Seli, the Seer ", text: "Flying.\nArrival: Deal 2 damage to the enemy castle." },
  { guid: '09b06049-cf4f-48bd-b48c-dae06ff26bea', name: "Sequoia Saplings", text: "Swarm, ranged." },
  { guid: 'ff103cdf-e140-4e71-a58c-b238168da827', name: "Snow Beast", text: "Indestructible." },
  { guid: '9a969f59-ab78-4bdf-b8ae-b126a03efe83', name: "Snow Owl", text: "Flying." },
  { guid: '62b5f0bd-fd23-4cdd-8f1a-7ee56247311c', name: "Sting", text: "Infiltrate." },
  { guid: '7d031a38-cc52-4396-a457-b73334724b06', name: "Sulk", text: "Infiltrate." },
  { guid: '70e49db2-94a9-4417-9ad9-ae477b58a20d', name: "Vampire Bat", text: "Flying." },
  { guid: 'c74250a7-5f97-4351-a989-6ea2805b8b9f', name: "Velon", text: "Sanctuary." },
  { guid: '99d26156-07d9-4bc3-a993-40f2c8d47340', name: "White Gorilla", text: "Wounded: I gain focussed strike today." },
  { guid: '0bb5bfc7-e764-4b46-a2e9-07ee5fb0f920', name: "Winter Yak", text: "Overrun." },
  { guid: '91582611-8864-460c-bccf-830d2c305709', name: "Yeti", text: "Wounded: I gain dual attack today." },
  { guid: 'b9516f1a-6efa-4e8d-977e-0c5220d01f93', name: "Nature's Outrage", text: "Your host gets +3/+1 today.\nYour host gains overrun today." },
  { guid: '80b440a3-c36f-4f0f-82cc-d84b572cbe20', name: "Recycling Resources", text: "Your city gives 1 more mana each day.", type: 'Legendary' },
  { guid: '1ec313d3-b8b6-43f4-a06f-77ee59ac30e6', name: "Ring of Aquash", text: "Gain 2 Gaian mana today." },
  { guid: 'db1b7935-0215-492c-9810-f66f7968cdd7', name: "Shapeshift", text: "Flicker the next creature your opponent casts." },
  { guid: '748181b3-64b4-485a-bacf-5bf47ccd89b2', name: "The Council's Verdict", text: "Destroy target creature with attack 2 or less." },
  { guid: '61549aad-24a1-41cf-9465-def3c9c10f4d', name: "Botanic Block", text: "Freeze target creature.\nCast only on Saturday." },
  { guid: '5df799f2-8796-4d0d-abe0-dced3ece38d1', name: "Call to Aid", text: "Attackers get -1/-0 today.\nYour castle gains 1 defence." },
  { guid: 'd3085220-a581-4f8f-b9bd-bb44900e309d', name: "Dagger of Ish", text: "Destroy target creature with attack 1 or less." },
  { guid: '7a3a0a3b-b970-453c-a39c-add2bf2e5afc', name: "Early Spring", text: "Target creature gets +2/+2 today." },
  { guid: 'f8f60cc9-a5fb-4367-84fb-59cf3e7ca64f', name: "Opportune Rescue", text: "Shield target creature." },
  { guid: 'a550cb03-eddd-47e7-a3d0-14143adb50ee', name: "Serenity", text: "Creatures deal no damage to your castle today." },
  { guid: '853c888c-5dd8-48bc-a059-398deea0099f', name: "Centaur's Bow", text: "Equip: Bearer gets +2/+0.\nBearer has ranged.", type: 'Relic' },
  { guid: '168ee0ba-d0df-49f2-8829-10c67b9e46f2', name: "Centaur's Staff", text: "Equip: Bearer gets +1/+2.\nBearer has ranged.", type: 'Relic' },
  { guid: 'c56e33a9-8341-4fba-b1be-8086c9eb2c89', name: "Crown of Ash", text: "Attackers without flying get -1/-1 today.", type: 'Spell' },
  { guid: '72739101-456c-4fde-894d-95b40007cdf0', name: "Elvish Cloak", text: "Your castle gains 2 defence.", type: 'Spell' },
  { guid: '8ac5e9f1-c25c-450b-8642-8d20747e43ff', name: "Grassroots", text: "Freeze target creature.", cost: 2, type: 'Spell' },
  { guid: '583f065b-fbc2-4646-a70b-71a713f2b755', name: "Lysa's Treasure Box", text: "Gain 3 mana of the battlefield's faction today.", type: 'Spell' },
  { guid: '1b52cb65-e80a-4acd-afb6-1c4759c82577', name: "Rope Trap", text: "Enchanted creature cannot attack." },
  { guid: '5fc0e42c-f1cf-42ef-829b-8532640be8f8', name: "Satyr's Tune", text: "Enchanted creature gets +1/+2." },
  { guid: '898db416-6934-4f11-8e08-782d969154cb', name: "Scent of Home", text: "Your city gives 1 more mana each day.", type: 'Legendary' },
  { guid: 'e6a69119-be22-4ba6-94dc-d56820a12f93', name: "Silver Sparrow Armor", text: "Equip: Bearer gets +1/+1.\nBearer has flying.", type: 'Relic' },
  { guid: '5b6a8023-001f-4c05-821a-9c4d633c75d3', name: "The Book of Leaves", text: "Your castle gains 5 defence.", type: 'Spell' },
  { guid: 'd5410325-45d7-470f-bea5-847c8cb85dfe', name: "Wild Trample", text: "Enchanted creature gets +1/+0.\nEnchanted creature has overrun." },
  { guid: 'b790faf7-ecf4-4a70-8968-d73df4485819', name: "Corvoidea", text: "Creatures with attack 1 or less deal no damage to your castle." },
  { guid: 'f152ea45-9b99-4a70-9441-4460f597ab2e', name: "Da'Shore", text: "Your city gives 1 less mana each day." },
  { guid: 'b5b07238-d7d0-47f2-abe0-a1d45b028d94', name: "Enchanted Forest", text: "The first spell you cast each day costs 1 less." },
  { guid: 'bc91e84b-f231-4997-8e94-7f9fcdddc982', name: "Farmland", text: "Each dusk your castle gains 1 defence." },
  { guid: '248661ac-2eb2-41f2-9a64-8f294aabc88e', name: "Flying Fortress", text: "" },
  { guid: 'ee24a3de-96e2-45c2-854c-9a27462f84db', name: "Lake Rock", text: "Your castle takes no damage on Wednesday." },
  { guid: 'f9faec6a-2946-4841-a706-4466bd1fbdd8', name: "Mountain Pass", text: "Your city gives 1 less mana each day." },
  { guid: 'a7229396-f9ec-4516-b83d-73e3291b5527', name: "Sanctuary", text: "Only creatures at dusk damage your castle." },
  { guid: '372c0265-fc56-4711-8244-6f7aa2d90507', name: "Snow Shelter", text: "" },
  { guid: 'a4257262-0eb9-482a-aef3-bd930760378a', name: "Spirit Tree", text: "Your city gives 1 more mana each day." },
  { guid: 'b8b6c888-dbde-41e4-ad59-f256425926a9', name: "Swanport", text: "" },
  { guid: 'ace100d6-d910-4943-b977-511f8174819d', name: "Temple of Aquash", text: "" },
  { guid: 'b1e4cfc7-3115-4773-986d-1f2769d1171e', name: "Temple of Ash", text: "" },
  { guid: '3315ea29-23c7-4ece-98d2-9dbdf340b33f', name: "Temple of Ish", text: "A creature that hits your castle takes 1 damage." },
  { guid: '0c3c017d-2e20-4912-b7ce-0e8b26000177', name: "Tranquil Halls", text: "Your city gives 1 less mana each day." },
  // ── House of Nobles — carried over ────────────────────
  { guid: 'c09387cc-3b67-4be6-b8de-727f4d2951ca', name: "Addison of Red", text: "Use: Gain 1 Red Banner mana today." },
  { guid: '57d18eb9-231c-4a94-940a-e0563bb9bb8c', name: "Aiden of Red", text: "Use: Target creature gets +0/+2 today." },
  { guid: '0fe6c164-b620-42d7-be5d-300e57850f9e', name: "Annabelle of Green", text: "" },
  { guid: '1a5d6f0a-c9f8-4ef2-bc90-ce0139f10ab8', name: "Anokhi", text: "Swarm." },
  { guid: '2f77e471-9598-4779-b3ba-48de8ca85999', name: "Ara Gossei", text: "Flying.\nOnce: Cast the last spell you cast this week again, for free." },
  { guid: '6d4a048c-627d-4b78-b0f5-5ec64e087cb3', name: "Archivist", text: "Arrival: Your city gives 1 more mana each day." },
  { guid: '90b40ad6-d45a-4375-a0c9-3b9c67f0ffd9', name: "Aurora", text: "Arrival: Put two 2/2 Merfolk tokens onto your board.\nUse: Gain 2 House of Nobles mana today." },
  { guid: '8e802eee-1e7a-4c99-98cb-08b4e52e6e67', name: "Balat's Fighter", text: "Flying, focussed strike." },
  { guid: '11281300-9772-49ec-8f04-d47e6a3c28f3', name: "Balat's Hunter", text: "Arrival: Put a 2/2 Merfolk token onto your board." },
  { guid: 'c979c3ad-ee9f-4edf-a404-83ea994b38f2', name: "Benevolent Baron", text: "Fallen: Your city gives 1 more mana each day." },
  { guid: '9b9dc3f2-0898-431f-8a33-01ac7f98881d', name: "Captain Athos", text: "Once: Your host gets +1/+1 today." },
  { guid: '003338dc-7bb7-460e-85f9-49480000aed6', name: "Crelanu", text: "Sacrifice: Cast the last spell you cast this week again, for free." },
  { guid: 'c6532a09-3a2e-4b95-b4b6-de8c656734fd', name: "Cylanna", text: "" },
  { guid: 'b536e5fd-8ce9-4189-9cd8-bef4af8e11e6', name: "Devyanna", text: "Flying, focussed strike.\nArrival: Deal 2 damage to the enemy castle." },
  { guid: '1d191cdf-08c1-4488-9418-e9f13d4ddede', name: "Drake of Black", text: "Use: Gain 1 Dark Legion mana today." },
  { guid: 'a9b98948-b1f8-4cb9-a8ff-fcdbff88f8ef', name: "Drew of Black", text: "" },
  { guid: 'cc32f6ce-cf79-4884-8493-2b28dfd256ca', name: "Dufus", text: "Shifting." },
  { guid: '8438730d-b5d5-4c22-894e-76981cf3a523', name: "Edmund of Gold", text: "Overrun, ranged.\nArrival: Gain 2 House of Nobles mana today." },
  { guid: '916350c4-7d0a-46c5-86d2-f1e636a2a846', name: "Ellyanna", text: "Ranged.\nArrival: Your host gains ranged today." },
  { guid: '1cb12833-f079-4f9f-b99e-5e868feb6660', name: "Emma of White", text: "Once: Draw one random card from your faction's pool." },
  { guid: 'b20145cd-1779-49c8-9f6c-cf96681f5deb', name: "Esteemed Councilor", text: "Arrival: Gain 2 House of Nobles mana today." },
  { guid: '248c52c1-b9e4-4b89-9b86-79c98142fe81', name: "Esteemed Duelist", text: "Focussed strike, deadly." },
  { guid: 'd8226916-b7aa-4039-8614-9cff654ab51b', name: "Ethan of White", text: "Ranged, sanctuary." },
  { guid: 'd25b8ad7-5448-40d2-8ce0-c33807c3b51d', name: "First Mate", text: "Arrival: Your host gets +1/+1 today.\nUse: Target creature gets +2/+0 today." },
  { guid: 'acdf725f-fff9-48bb-aba0-031abe9362d7', name: "Gale", text: "Flying, swarm." },
  { guid: 'df2250b5-11c6-45ef-8104-1898a04135f9', name: "Gentil", text: "Focussed strike.\nArrival: Deal 2 damage to the enemy castle." },
  { guid: '7cd0b611-58ff-4414-977d-01da3a7cd149', name: "Giant Cuttlefish", text: "Overrun, unstoppable." },
  { guid: '2458db5c-0fd7-4f4c-98e7-b15b3de092cd', name: "Gwabbo", text: "" },
  { guid: '7bbe6aaf-ea77-4658-9dad-0499778441a5', name: "Hoplite", text: "Arrival: Your host gains overrun today." },
  { guid: '0a492b3a-082a-491b-8c9b-f614f4c022e7', name: "Jada of Blue", text: "" },
  { guid: '70ecf3ce-92dd-41ce-b819-b8f99a99612b', name: "Jaden of Blue", text: "Arrival: Neutralise a noncreature with cost 3 or less." },
  { guid: 'd7fe5a63-27f2-4956-b16a-5bdb4c8ef697', name: "Kai Dorellis", text: "Swarm.\nArrival: Your Merfolk get +1/+1 today." },
  { guid: '9ead45ac-4893-46e7-b048-0851442c9604', name: "Kai Krellis", text: "Swarm." },
  { guid: '2981d937-e736-4ece-ac4a-ff4f3a946c27', name: "Leonard of Green", text: "" },
  { guid: '17ed2e95-bc0c-4644-a646-3b89231541b3', name: "Linaera of Gold", text: "Arrival: Deal 2 damage to the enemy castle." },
  { guid: '94674c6f-818f-4f33-a7d5-cfc873889b69', name: "Melusand", text: "Swarm, ranged.\nArrival: Put a 2/2 Merfolk token onto your board." },
  { guid: '14d7a456-b711-4987-9419-e77f7bd0b9ae', name: "Merchant Ship", text: "Flying." },
  { guid: 'ea51926a-d5f0-46e6-8c1f-41ae111e64e6', name: "Merfolk Brawler", text: "Overrun, ranged." },
  { guid: 'db03fcf8-b7f0-449e-a4f7-abb65306e897', name: "Mirror token", text: "" },
  { guid: '5635a906-16af-459b-9c32-ad13bc579f4b', name: "Nest", text: "Flying." },
  { guid: '41a93a33-6b0a-4831-b611-86b22cbbfbe7', name: "Prince of Thieves", text: "Arrival: Gain 1 mana of the battlefield's faction today.\nUse: Gain 2 mana of the battlefield's faction today." },
  { guid: '4d03c39b-ed26-4750-b476-ebaa613a65d6', name: "Royal Guard", text: "Bodyguard." },
  { guid: 'caae2a09-78f3-4651-ae59-bef26b9b233f', name: "Sailor", text: "Arrival: Gain 1 House of Nobles mana today." },
  { guid: '7a0cd6db-e585-4ebf-b23e-a43c3992427d', name: "Santiago, The Painter", text: "Once: Put a token copy of target creature onto your board." },
  { guid: '4b5cfa8e-bc47-40d9-b814-704813621fc0', name: "The Oak's Purser", text: "Arrival: Your city gives 2 more mana each day." },
  { guid: '09bac5c1-8cea-4f02-86bb-b3abffdbb02f', name: "Triton", text: "Focussed strike.\nArrival: Your Merfolk gain overrun today." },
  { guid: '91cc3930-ae20-43fe-84d1-60f190224dce', name: "Typhon", text: "Arrival: Put a 2/1 Merfolk token onto your board." },
  { guid: 'a13ad9b0-6497-4022-8112-1772cd64f1d0', name: "Water Wraith", text: "Use: Gain 2 House of Nobles mana today." },
  { guid: 'd5a907aa-7d3d-46ec-bc36-3aa8a0e9320e', name: "Whale Spotting", text: "Overrun, sanctuary." },
  { guid: '1a46f26d-dfdb-4893-9e23-7905a9f46314', name: "White Eared Titi", text: "Flying." },
  { guid: 'da46d563-1a3e-4a5d-a8b8-0f7914e1acd6', name: "Xandra", text: "Swarm, ranged." },
  { guid: 'f41e6175-2ffc-4bc5-9966-171f0303979a', name: "Merfolk Joyride", text: "Target creature gets +2/+2 today.\nIt gains overrun today." },
  { guid: '13c7f454-3a6e-4f80-8960-d2a6b3bbdcd7', name: "Merfolk's Last Resort", text: "Attackers get -2/-0 today." },
  { guid: 'e5a85678-17da-4011-a153-08665618b90c', name: "Stone to Turn", text: "Destroy target creature with attack 3 or less." },
  { guid: 'e446067f-0d54-4e05-b66f-3d3772ce9032', name: "Strategic Defense", text: "Your castle gains 3 defence." },
  { guid: '34cc33ce-106c-4faa-bbbc-8a8b72c59717', name: "Carpe Diem", text: "Gain 3 House of Nobles mana today." },
  { guid: '2caf29b1-9d0d-4768-9996-c0d971c57d32', name: "Erode", text: "Neutralise a creature with cost 2 or less.", type: 'Legendary' },
  { guid: 'a3ebc19a-5de8-4a62-8bb1-bb7110a6cedd', name: "Gentil's Persuasion", text: "Neutralise a noncreature with cost 2 or less.", type: 'Legendary' },
  { guid: '4a18c55f-aa04-4457-8431-5376f6353b86', name: "Ink Cloud", text: "Non-Merfolk creatures deal no damage to your castle today.\nCast only on Saturday." },
  { guid: 'c8268d0c-aeec-4290-be42-6da290430049', name: "Karma", text: "Freeze target creature with attack 2 or less.\nYour castle gains 1 defence." },
  { guid: '7ade26b9-9b82-4ba8-9040-b702ed8001f4', name: "Scented Scroll", text: "Your city gives 1 more mana each day.", type: 'Legendary' },
  { guid: '8b4a91d4-1cd8-4de5-b9fa-81fd0febd87d', name: "Sea Serpent", text: "Neutralise a creature with cost 3 or less.\nGain 1 House of Nobles mana today.", type: 'Legendary' },
  { guid: '9f99fd52-76f5-4569-8ecc-b694ec5da1b0', name: "Touch of Genius", text: "Draw three random cards from your faction's pool." },
  { guid: 'fe329092-e35a-4b25-bffc-4cb37beb5045', name: "Vanishing Thoughts", text: "Neutralise a card with cost 4 or less.\nYour castle gains 1 defence.", type: 'Legendary' },
  { guid: '60da8f2f-5368-4c2c-8e4a-a27b241a2cc7', name: "Whirlwind", text: "Return target creature to its owner's hand." },
  { guid: 'fa2faaec-1f46-4f6f-bf7e-235731202216', name: "Binding Contract", text: "Enchanted creature cannot attack." },
  { guid: '0b4587bb-1d6d-45ce-8a72-ed38f7e21b14', name: "Blindfolded", text: "Flicker the next creature your opponent casts.", type: 'Spell' },
  { guid: 'ec0154c1-9b9f-487a-9ed9-4db223a38c11', name: "Bracer of the Octopus", text: "Enchanted creature gets -2/-0." },
  { guid: '48ad92f2-a02c-4133-a6e2-3f669b1f68e4', name: "Entangled", text: "Freeze target creature.\nYour castle gains 1 defence.", type: 'Spell' },
  { guid: 'f478d3d9-ae57-44d5-a033-c6058847bacc', name: "Merman Armor", text: "Equip: Bearer gets +1/+3.", type: 'Relic' },
  { guid: 'a74b2b8b-b921-4fd0-b69d-ac410b743490', name: "Turn to Stone", text: "Freeze target creature.", type: 'Spell' },
  { guid: '2c89ff3e-783b-43fa-a26e-78ab5918ffc6', name: "Ar An Imeall", text: "" },
  { guid: 'afeee7b3-3e0c-474d-a265-2bb2eae62a94', name: "Chamber of  the Codex", text: "The first spell you cast each day costs 1 less." },
  { guid: '44fa12c7-b20b-4ee9-92b9-0d453447bb83', name: "Citadel of the Red", text: "Creatures with attack 1 or less deal no damage to your castle." },
  { guid: '33b537bd-7d63-49d0-a3ee-7faac37866a9', name: "Coral Labyrinth", text: "" },
  { guid: '2d59ecf5-f8fe-48f7-aca8-8d2a692cdf30', name: "Enchanted Pools", text: "" },
  { guid: '954f4d21-6d01-48d6-a5db-c71d99cfacbf', name: "Idol of Copan", text: "" },
  { guid: 'a6dd17d6-9f29-40ff-bf06-46672b0cfa5a', name: "Kelp Forest", text: "Creatures do not attack the day they arrive." },
  { guid: 'a409174a-3ba8-4f8b-882e-d99564ec10a9', name: "Lighthouse", text: "" },
  { guid: 'b98b7d62-733e-480a-9da3-93fadb43ccfb', name: "Qualaris", text: "" },
  { guid: '78f9feb6-6f9d-409d-a844-4af86882e8f5', name: "River Temple", text: "Each dusk your castle gains 1 defence." },
  { guid: '70a81b52-64ba-4b65-a10a-c5c835b5658e', name: "Sapphire Halls", text: "" },
  { guid: '02167a9b-62cb-436a-9049-0b80da59a090', name: "Silk Market", text: "Your city gives 1 more mana each day." },
  { guid: 'ab77e0ae-8ec7-48c0-9485-69842a740b35', name: "Siphon", text: "The first creature the attacker casts each day costs 1 more." },
  { guid: 'fccb84d1-1cae-4765-9c79-9377dc92451a', name: "Towers of Knowledge", text: "Your city gives 1 less mana each day." },
  { guid: '4f39453a-08f4-4358-abb8-0d737e156bb9', name: "Two Bridges", text: "At most 3 creatures hit your castle each day." },
  // ── Red Banner — carried over ────────────────────
  { guid: '7bf6fbe5-21ef-4d49-9747-f65352c60940', name: "Addax", text: "" },
  { guid: '58b69d19-b5d2-4b48-97a2-31c243e618fb', name: "Addax Archer", text: "Ranged, Fatigue.\nUse: Deal 3 damage to the enemy castle." },
  { guid: 'b6c34814-f21f-4df3-803d-16e87d56d0df', name: "Addax Herder", text: "Fatigue." },
  { guid: 'fce77add-e875-4713-853b-7efe1eaee1b5', name: "Addax Tracker", text: "Fatigue.\nSacrifice: Gain 1 Red Banner mana today." },
  { guid: '1df04ab2-347b-4744-8b75-99601c2aa6c9', name: "Ahrog", text: "Fallen: Put a 2/2 Orc token onto your board.\nUse: Target creature gets +1/+0 today." },
  { guid: 'e6629f33-5f20-4629-b0c9-e74469d158f8', name: "Augur", text: "Unstoppable." },
  { guid: '68b95de8-0f8e-41f0-8f54-0787316b8eb8', name: "Baby Dragon", text: "Flying, swarm.\nUse: Return target creature to your hand." },
  { guid: '817828e5-034b-4597-afd6-b1271b1c7ba8', name: "Bhak", text: "Overrun, deadly.\nBreach: Deal 2 damage to the enemy castle." },
  { guid: '8ee6ddab-e044-435b-ac51-adc6feac955c', name: "Bhun", text: "Fallen: Put four 1/1 Orc tokens onto your board." },
  { guid: '58978102-0042-487f-873f-97fab27eef67', name: "Big Brother", text: "Arrival: Deal 2 damage to the enemy castle." },
  { guid: 'b228e22f-69c3-40e8-992b-45a4b08a40f3', name: "Big Orc Token", text: "" },
  { guid: '5e59b8ef-1997-4fb9-b573-e2cdb40210ab', name: "Black Dragon", text: "Flying, unstoppable.", attack: 7, defense: 7, cost: 7 },
  { guid: '57d5c7fb-9f8e-4e38-9db5-27219371b402', name: "Brugur", text: "" },
  { guid: '3f2fa3df-d997-4cf3-ac0a-b5b389dde17a', name: "Champion of the Sun", text: "" },
  { guid: 'df11b672-2449-4ca1-b4f1-a8e714429ac0', name: "Cutpurse Imp", text: "Flying.\nArrival: Gain 2 mana of the battlefield's faction today." },
  { guid: 'adf93682-d239-4c64-9172-2b7b219c8d3d', name: "Descending Dragon", text: "Flying." },
  { guid: 'b39fa186-14a4-4e09-b49d-a2a8500658e4', name: "Desert Djinn", text: "Flying.\nBreach: Put a token copy of me onto your board." },
  { guid: '6cd8c49e-e229-4a12-b15a-49a352415bc9', name: "Dhab", text: "Ranged.\nUse: Target creature gets +3/+0 today." },
  { guid: '936dcdee-f28f-4a7c-84fb-d244ec9a5da8', name: "Django", text: "Sanctuary." },
  { guid: '2c7eccba-5e9e-4c42-9c15-88cb34880fc7', name: "Drugur", text: "Arrival: Gain 1 Red Banner mana today." },
  { guid: 'd8f03310-423c-4a16-a9c0-aef501d1788e', name: "Fire Ant", text: "Sacrifice: Deal 2 damage to the enemy castle." },
  { guid: 'd63bb1c2-4a28-4337-a6d7-effd18c41185', name: "Fire Wraith", text: "Overrun.\nArrival: Deal 2 damage to the enemy castle." },
  { guid: 'ba7f7f5f-8745-445b-93b5-13f0d184adb9', name: "Frugur", text: "Use: Target creature gets +2/+2 today." },
  { guid: 'a121de5a-22ac-4d3c-9d17-ac510cd0cfec', name: "Garak", text: "Arrival: Your city gives 1 more mana each day.\nOnce: Draw two random cards from your faction's pool." },
  { guid: '6c14fc4b-257f-488d-bab8-57da1d91d33f', name: "Giant Mudcrawler", text: "Fallen: Put two 1/1 Mud tokens onto your board." },
  { guid: 'd75d0ba9-0fd9-4eef-a1b2-288a0942a853', name: "Imp Union Leader", text: "Flying.\nArrival: Put two 1/1 Imp tokens onto your board." },
  { guid: 'f563c442-146e-4c4f-9534-dc8581be0a67', name: "Kaleh, son of Garak", text: "Arrival: Gain 2 Red Banner mana today." },
  { guid: 'b2e54fb7-b1ed-44a8-893d-8f0ae4c96a2e', name: "Krugur", text: "Focussed strike.\nOnce: Return target fallen creature to your hand." },
  { guid: 'b0d8b4b3-8b73-46b5-b88b-501833675af1', name: "Lhug", text: "Arrival: Put a 1/1 Orc token onto your board." },
  { guid: 'dba608c3-f47d-445b-a81c-325578baec3f', name: "Little Brother", text: "Infiltrate." },
  { guid: 'c76714eb-4caf-41f4-8607-19cfcd8a1a41', name: "Little Orc Token", text: "" },
  { guid: '18e4daf4-64b2-490e-a8ec-9aee38f25e02', name: "Little Ur", text: "Arrival: Gain 1 Red Banner mana today." },
  { guid: 'd0352c7b-a6c8-4d68-8c6b-39d964b51d93', name: "Little Urgur", text: "Shifting." },
  { guid: '515d494f-07bb-4e54-b3c7-4bea5e4c8111', name: "Lurgur", text: "Swarm, overrun." },
  { guid: '861fe424-64d7-4b3e-a471-17778ba06712', name: "Misled Orc", text: "Fallen: Your host gets +1/+0 today." },
  { guid: '30525fc9-660d-4eef-812b-22b56cf1a92e', name: "Morph", text: "Flying, Shifting.", attack: 1, defense: 1 },
  { guid: '2f2b8d7b-6293-427e-bffd-504d7646a0a7', name: "Mrugur", text: "Arrival: Deal 2 damage to the enemy castle." },
  { guid: '1cb590dc-d387-48ec-8d69-5be84ebc6622', name: "Mud", text: "" },
  { guid: '01a2436d-8874-49a0-9f4d-154c61ae6651', name: "Nhuk", text: "Overrun.\nBreach: Deal 1 damage to the enemy castle." },
  { guid: '43ea643f-54a6-4663-84b4-418fa3785966', name: "Orc Drummer", text: "Swarm.\nArrival: Your host gets +1/+0 today." },
  { guid: '16092dd0-3ea2-4c91-ab4b-b886dc45be07', name: "Orc Recruiter", text: "Arrival: Put two 2/1 Orc tokens onto your board." },
  { guid: 'f2da7886-560b-4303-b857-adad1a67e75b', name: "Orc Rouser", text: "Arrival: Your Orcs get +1/+1 today." },
  { guid: 'd57012b2-2c8f-40df-b6ec-32cb9975752d', name: "Orc Scout", text: "Flying, focussed strike." },
  { guid: '835ed76b-f3b1-4818-8032-7fe79c349e0a', name: "Orc Thug", text: "Infiltrate." },
  { guid: '2f5d807f-ceab-4941-aae6-5c46bc9e3a06', name: "Orc Tracker", text: "Ranged, deadly." },
  { guid: 'c08e4663-0a52-4a54-b702-4ecc19001980', name: "Orc Warleader", text: "Swarm, overrun." },
  { guid: 'ab294350-fe2e-45b0-ba3a-7f1f24d23797', name: "Scrap Gatherer", text: "Arrival: Gain 1 mana of the battlefield's faction today." },
  { guid: '31622724-ec98-4117-97ee-725eec46d3c6', name: "Shan K'har", text: "Arrival: Put two 1/1 Orc tokens onto your board." },
  { guid: '8d70523f-fbbb-40d9-93c5-a1a3175ef8ca', name: "Sl'r Bow", text: "Ranged.\nBreach: Deal 1 damage to the enemy castle." },
  { guid: 'e7893b24-832d-471e-82af-9bddcc27b1eb', name: "Soldier of the Sun", text: "" },
  { guid: '79e72abb-04d4-463d-9abd-e49d6e1474ca', name: "Tame", text: "Swarm.", attack: 1 },
  { guid: '018c2ad5-924a-4e07-b9b7-1348cbe5eec9', name: "Tame Dragon", text: "Flying." },
  { guid: '86dd97b5-c064-4117-8834-224181ef3048', name: "Taur's Banner", text: "Arrival: Put two 2/1 Tauroch tokens onto your board." },
  { guid: '2d6e5ec4-54c1-44a7-8573-9f8c101bc1f8', name: "Taur's Sibling", text: "Overrun." },
  { guid: '0eed89a2-3043-4fba-a3cd-f734ee82580c', name: "Taurson", text: "Overrun." },
  { guid: '3f00f452-dc41-43e9-af7c-231bc4ef7b22', name: "Traogur", text: "" },
  { guid: 'fcafd4f8-34f1-42ff-8223-667eb37b0a9c', name: "Warrior of the Sun", text: "Focussed strike, overrun." },
  { guid: '44d030ea-99d1-41a0-92e8-b62caab5a05c', name: "Wild Warg", text: "Focussed strike, overrun.\nBreach: Deal 2 damage to the enemy castle." },
  { guid: 'e077af2e-97cd-491f-8e41-9f16b324f7bc', name: "Witchdoctor", text: "Deadly.\nArrival: Your host gains overrun today." },
  { guid: 'af6b2fe4-a59f-4519-9945-9c0b965f806b', name: "Wolf Rider", text: "Fallen: Put a 1/1 Wolf token onto your board." },
  { guid: '16d37c47-fdf6-46a1-854f-8af4b23a2342', name: "Advancing the Horde", text: "Put two 1/1 Orc tokens onto your board." },
  { guid: 'b991d798-0a32-46ac-aaa4-bde1299441cd', name: "Marching Orders", text: "Put a 3/3 Orc token onto your board." },
  { guid: 'bd213f0e-06d8-494a-af01-eeed2a62c501', name: "Nym's Calling", text: "Put a 2/1 Tauroch token onto your board.\nPut a 1/1 Addax token onto your board.\nYour host gains overrun today." },
  { guid: '0bd497c4-93d2-413d-983f-3016d4adf677', name: "Pauldron", text: "Put a +1/+1 counter on target creature.\nIt gets +1/+1 today." },
  { guid: '93f27f7c-6bc2-4632-ba69-1898e13ab087', name: "Sand Sculpture", text: "Put a token copy of target creature onto your board." },
  { guid: '82d48ff0-f4af-432c-afa6-b1add6c22e59', name: "Throwing Mud", text: "Creatures deal no damage to your castle today." },
  { guid: 'b7249f63-3fd0-4ecd-b01a-15c7d7469dd4', name: "Changing Winds", text: "Freeze target creature." },
  { guid: 'b324e835-8352-4d0b-8426-366c358d9351', name: "Deadly Shock", text: "Deal 3 damage to any target." },
  { guid: '00274726-32a6-4167-8d37-139b5e3dd2ea', name: "Orc Shield", text: "Shield target creature.\nIt gets +1/+1 today." },
  { guid: '2493d016-fc78-473c-9f4f-e5f9589adf0d', name: "Outmaneuvered", text: "Deal 4 damage to target creature." },
  { guid: 'd6e91536-5cbe-4b7f-b5be-1c95feab71c3', name: "Rise of the Phoenix", text: "Deal 2 damage to any target." },
  { guid: '7f842fa7-6992-441f-89a4-a33905a20050', name: "Solar Blessing", text: "Target creature gets +2/+1 today." },
  { guid: '1ae671d7-4b13-4766-918f-f02218ba1539', name: "Sun Singer Sacrifice", text: "Your city gives 1 more mana each day.", type: 'Legendary' },
  { guid: '4ee82eb2-dba2-469d-96ef-575bde972fc9', name: "Battle Frenzy", text: "Target creature gets +2/+0 today.\nIt gets double attack today. It dies at dusk.", type: 'Spell' },
  { guid: '5e18ba56-5602-4f12-b4d1-d7d4c5bbf8e5', name: "Besieged City", text: "Attackers get -1/-1 today.", type: 'Spell' },
  { guid: '2b625551-0c33-4ba7-9f8c-0f6683f7fd99', name: "Helmet of the Cyclops", text: "Equip: Bearer gets +1/+2.", type: 'Relic' },
  { guid: '693c8199-5eb9-405a-a99d-686618cbc140', name: "Raging Fire Token", text: "" },
  { guid: '440370a4-eb69-4cf7-adce-2d6bace69a89', name: "Spirit Catcher", text: "Gain 5 Red Banner mana today.", type: 'Spell' },
  { guid: '88dbe2ff-8294-4572-a6cf-e9cd408b2a90', name: "Taur's Armor", text: "Equip: Bearer gets +3/+1.\nBearer has overrun.", type: 'Relic' },
  { guid: 'bfb9e34b-1ddb-4fb0-bc49-c982f6ba8f6b', name: "Am's Dam", text: "Each dusk your castle gains 1 defence." },
  { guid: 'aaef97fd-9bc7-4435-a13e-729e9575717e', name: "Canyon of Stavine", text: "" },
  { guid: '77c05acb-abff-4bc3-9189-3d5b77021d8f', name: "Dragon Bath", text: "A creature that hits your castle takes 2 damage." },
  { guid: '55f49da3-ea6c-45bf-bfe3-3ef2d08808fc', name: "Duskband", text: "Creatures do not attack the day they arrive.", defense: 5 },
  { guid: 'dd0fa9bf-2786-4308-97bd-a6a5aaf17ab5', name: "Ghazw", text: "The first creature the attacker casts each day costs 1 more.", defense: 6 },
  { guid: 'bc00fbc3-1550-414a-8f81-66ecb29c36b5', name: "Guincho", text: "" },
  { guid: 'fe36b64b-ac6e-4c88-875b-27bf4d3b01eb', name: "Lava Valley", text: "Your spells deal 1 more damage." },
  { guid: 'ff363cae-02e0-47c0-865a-224991c48e7d', name: "Magma Crater", text: "A creature that hits your castle takes 1 damage." },
  { guid: 'fb95e9a7-d69e-492d-afb7-c9b39a9c600d', name: "Oasis of Reflections", text: "" },
  { guid: 'c3977903-fba4-44bd-acab-4c454c8dc818', name: "Orc Pit", text: "" },
  { guid: 'b1f86aab-92fc-4d8b-80cd-36e559d2f5ef', name: "Second Sons' Army Camp", text: "The first spell you cast each day costs 1 less." },
  { guid: '146f026e-e58a-4dd7-af4f-e9a147736f10', name: "Stone Gate", text: "" },
  { guid: 'f153a72e-5980-4d59-a679-50f641f05d84', name: "Training Grounds", text: "" },
  { guid: '9a8d0186-c805-4f3d-a62d-75140ad2fb04', name: "Tunnel Network", text: "At most 3 creatures hit your castle each day." },
  { guid: '3d9c7b22-58ab-48f2-9d57-468261683a93', name: "Warren", text: "At most 2 creatures hit your castle each day." },
];

const byGuid = new Map(CARD_TEXTS.map((entry) => [entry.guid, entry]));

/** What a type of our own (`CardText.type`) changes on the snapshot card:
 *  an equipment is a relic — Neutral, like every relic; a spell is
 *  typed as the snapshot types its spells. */
const RETYPED: Record<NonNullable<CardText['type']>, Partial<ArcmageSnapshotCard>> = {
  Relic: { type: 'Relic', typeLine: 'Relic — Equipment', subType: 'Equipment', subTypes: ['Equipment'], faction: 'none', loyalty: 0 },
  Spell: { type: 'Spell', typeLine: 'Spell', subType: 'Magic', subTypes: [] },
  Legendary: { type: 'Spell', typeLine: 'Spell — Legendary Effect', subType: 'Legendary Effect', subTypes: ['Legendary Effect'] },
};

/**
 * The card set the game plays: the Arcmage snapshot with OUR rules text
 * (and the few stat and cost overrides) laid over it. A snapshot card without an
 * entry has no abilities. The card images are OUR prints — faces drawn
 * from the artwork and this data (`card:render` — packages/card-pipeline), so
 * a card always shows the text the game plays. Our own cards (own-cards.ts
 * — not Arcmage's) close the list; they bring their text with them.
 */
export const SIEGE_CARDS: ArcmageSnapshotCard[] = [...ARCMAGE_SNAPSHOT.map((card) => {
  const own = byGuid.get(card.guid);
  return {
    ...card,
    ...(own?.type ? RETYPED[own.type] : {}),
    ruleText: own?.text ?? '',
    // an Arcmage card is the base set's — its print lies in that folder
    ...printPaths(card.guid),
    attack: own?.attack != null ? String(own.attack) : card.attack,
    defense: own?.defense != null ? String(own.defense) : card.defense,
    cost: own?.cost ?? card.cost,
  };
}), ...OWN_CARDS, TOKEN_CARD];

/** A token card — in the set and printed, never drafted: effects make it. */
export const isTokenCard = (card: Pick<ArcmageSnapshotCard, 'subType'>): boolean => /\bToken\b/.test(card.subType);

/**
 * The tokens that have a CARD: a token's kind (`siegeTokenKind` — the label
 * and the body its effect names) → the set card that is printed for it. A
 * token of a kind that is not listed gets the general token card
 * (`TOKEN_CARD`, own-cards.ts). A new entry needs a token card of exactly
 * that subtype and body.
 */
export const TOKEN_CARDS: Record<string, string> = {
  'Soldier 1/1': 'aa4655ea-fcc2-4315-a5e9-7b769e46a815', // Swordsman Soldier Token
};

const cardByGuid = new Map(SIEGE_CARDS.map((card) => [card.guid, card]));

/** The printed card of a token: its kind's own card, else the general
 *  token card — every token has a card. */
export function tokenCardOf(kind: string | undefined): ArcmageSnapshotCard {
  const guid = kind ? TOKEN_CARDS[kind] : undefined;
  return (guid ? cardByGuid.get(guid) : undefined) ?? TOKEN_CARD;
}
