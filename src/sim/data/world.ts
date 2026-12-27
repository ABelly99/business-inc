/** The companies that already exist in New York, and who owns them. All names are invented. */
import type { Glyph } from '../../data/glyphs';
import type { AiPlan, Industry, Sector } from '../types';

export interface TycoonDef {
  id: string;
  name: string;
  /** private wealth outside the companies in the game */
  other: number;
  soft: number;
  line: string;
}
export const TYCOONS: TycoonDef[] = [
  { id: 'p_merrick', name: 'Walter Merrick', other: 1.9e9, soft: 0.2, line: 'Buys good companies and forgets to sell them.' },
  { id: 'p_quill', name: 'Anika Quill', other: 2.4e9, soft: 0.15, line: 'Wrote the first version of Quillbyte on a train.' },
  { id: 'p_fizz', name: 'Bernadette Fizz', other: 260e6, soft: 0.3, line: 'Third generation of the soda family. Drinks tea.' },
  { id: 'p_red', name: 'Colton Redstone', other: 610e6, soft: 0.35, line: 'Owns more pipeline than most countries.' },
  { id: 'p_carrow', name: 'Lucien Carrow', other: 74e6, soft: 0.25, line: 'Knows the name of every doorman.' },
  { id: 'p_marlowe', name: 'Odette Marlowe', other: 120e6, soft: 0.45, line: 'Has not paid full price for anything since 1989.' },
  { id: 'p_arrow', name: 'Joaquin Arrow', other: 310e6, soft: 0.4, line: 'Tests every car himself, usually too fast.' },
  { id: 'p_brick', name: 'Greta Steen', other: 480e6, soft: 0.3, line: 'Counts cranes the way others count sheep.' },
  { id: 'p_broad', name: 'Percival Broad', other: 95e6, soft: 0.5, line: 'Decides what the city talks about at breakfast.' },
  { id: 'p_dunn', name: 'Maeve Dunn', other: 38e6, soft: 0.4, line: 'Flew mail planes before she owned an airline.' },
  { id: 'p_morrow', name: 'Adela Morrow', other: 6e6, soft: 0.5, line: 'Still opens the first café herself on Mondays.' },
  { id: 'p_vanni', name: 'Rocco Vanni', other: 3e6, soft: 0.7, line: 'Sells coffee by weight and by volume of voice.' },
  { id: 'p_quist', name: 'Theodora Quist', other: 22e6, soft: 0.45, line: 'Collects lamps and mid-sized hotels.' },
  { id: 'p_pillow', name: 'Benji Lark', other: 9e6, soft: 0.65, line: 'Believes every problem is a mattress problem.' },
  { id: 'p_okafor', name: 'Dex Okafor', other: 7e6, soft: 0.55, line: 'Drove nights for eleven years, then bought the garage.' },
  { id: 'p_delgado', name: 'Fran Delgado', other: 5e6, soft: 0.6, line: 'Remembers every pothole personally.' },
  { id: 'p_ortega', name: 'Rafa Ortega', other: 31e6, soft: 0.5, line: 'Paints his own aircraft. Badly.' },
  { id: 'p_vale', name: 'Isolde Vale', other: 150e6, soft: 0.35, line: 'Never sits in row one of her own planes.' },
];
export const TYCOON = Object.fromEntries(TYCOONS.map((t) => [t.id, t]));

export interface RivalDef {
  id: string;
  name: string;
  sector: Industry;
  color: number;
  glyph: Glyph;
  tick: string;
  holders: Record<string, number>;
  listed: boolean;
  plan: AiPlan;
  /** sites at the start, or fleet for an airline */
  sites: string[];
  /** joins the city later instead of being there from the start */
  later?: boolean;
}
const R = (id: string, name: string, sector: Industry, color: number, glyph: Glyph, tick: string, holders: Record<string, number>, listed: boolean, plan: AiPlan, sites: string[], later = false): RivalDef => ({ id, name, sector, color, glyph, tick, holders, listed, plan, sites, later });
export const RIVALS: RivalDef[] = [
  R('morrow', 'Morrow Coffee', 'coffee', 0x2e6b4f, 'sun', 'MRW', { p_morrow: 44, mkt: 56 }, true, { skill: 6.5, style: 'premium', appetite: 0.6, boss: 'p_morrow', tagline: 'Better mornings since 1998' }, ['s11', 's20', 's31', 's34', 's40', 's49', 's53']),
  R('dime', 'Dime Cup', 'coffee', 0xd9482b, 'circles-three-plus', 'DMC', { goldcrust: 100 }, false, { skill: 4.5, style: 'cheap', appetite: 0.8, boss: 'p_vanni', tagline: 'Hot, fast, cheap' }, ['s2', 's14', 's16', 's24', 's35', 's46', 's58', 's69']),
  R('halden', 'Halden Roasters', 'coffee', 0x3a3f58, 'mountains', 'HLD', { fizzwell: 71, p_morrow: 0, p_merrick: 29 }, false, { skill: 7.5, style: 'classic', appetite: 0.45, boss: 'p_fizz', tagline: 'Slow coffee for a fast city' }, ['s6', 's30', 's38', 's50', 's66']),
  R('kettle', 'Kettle & Finch', 'coffee', 0xc58f1c, 'bird', 'KTF', { p_marlowe: 100 }, false, { skill: 6, style: 'classic', appetite: 0.75, boss: 'p_marlowe', tagline: 'Sit down for a minute' }, ['s37', 's65'], true),
  R('lantern', 'Lantern Hotels', 'hotel', 0xb8860f, 'lighthouse', 'LNT', { p_quist: 38, merrick: 12, mkt: 50 }, true, { skill: 6, style: 'classic', appetite: 0.5, boss: 'p_quist', tagline: 'We leave a light on' }, ['h1', 'h7', 'h14', 'h19', 'h24']),
  R('pillow', 'Pillowtown', 'hotel', 0x2f6fb5, 'moon-stars', 'PLT', { p_pillow: 76, brickyard: 24 }, false, { skill: 4.5, style: 'cheap', appetite: 0.65, boss: 'p_pillow', tagline: 'Sleep more, pay less' }, ['h0', 'h5', 'h17', 'h21']),
  R('carrow', 'The Carrow Collection', 'hotel', 0x5d1f33, 'crown', 'CRW', { p_carrow: 58, merrick: 20, mkt: 22 }, true, { skill: 8, style: 'premium', appetite: 0.35, boss: 'p_carrow', tagline: 'You were expected' }, ['h4', 'h10', 'h18']),
  R('gridline', 'Gridline Cabs', 'taxi', 0x1f7a3d, 'hexagon', 'GRD', { p_okafor: 62, mkt: 38 }, true, { skill: 6, style: 'classic', appetite: 0.6, boss: 'p_okafor', tagline: 'Every block, every hour' }, ['g3', 'g7', 'g14']),
  R('checker', 'Checkerway', 'taxi', 0xd2691e, 'cube', 'CKW', { p_delgado: 100 }, false, { skill: 4.8, style: 'cheap', appetite: 0.55, boss: 'p_delgado', tagline: 'Where to, boss?' }, ['g0', 'g12']),
  R('voltway', 'Voltway', 'taxi', 0x1497a5, 'lightning', 'VLT', { arrowhead: 60, mkt: 40 }, true, { skill: 7, style: 'premium', appetite: 0.7, boss: 'p_arrow', tagline: 'Quietly there' }, ['g6']),
  R('harbor', 'Harborline', 'airline', 0x1d4e89, 'sailboat', 'HBL', { p_dunn: 30, stratos: 18, mkt: 52 }, true, { skill: 6.5, style: 'classic', appetite: 0.5, boss: 'p_dunn', tagline: 'New York, only closer' }, ['jet', 'jet', 'prop', 'prop', 'prop']),
  R('comet', 'Blue Comet', 'airline', 0x3557c4, 'rocket-launch', 'CMT', { p_ortega: 82, mkt: 0, marlowe: 18 }, false, { skill: 5, style: 'cheap', appetite: 0.7, boss: 'p_ortega', tagline: 'Fly now, sit later' }, ['jet', 'jet', 'jet']),
  R('circle', 'Great Circle Airways', 'airline', 0x8a1c2b, 'globe-hemisphere-west', 'GCA', { p_vale: 41, merrick: 9, mkt: 50 }, true, { skill: 7.5, style: 'premium', appetite: 0.4, boss: 'p_vale', tagline: 'The long way, done properly' }, ['long', 'long', 'jet', 'jet', 'wide']),
];

/** People who start something new when the city has room for it. */
export const NEWCOMERS: Record<Industry, { name: string; color: number; glyph: Glyph; tag: string }[]> = {
  coffee: [
    { name: 'Paper Moon Coffee', color: 0x4a5fa8, glyph: 'moon-stars', tag: 'Open when you are' },
    { name: 'Tin Cup', color: 0x7a7f87, glyph: 'coffee', tag: 'No nonsense, one size' },
    { name: 'Northlight Roasters', color: 0x2f7f86, glyph: 'compass', tag: 'Roasted this morning' },
    { name: 'Marigold', color: 0xd99a00, glyph: 'flower', tag: 'Coffee with flowers' },
    { name: 'Second Pour', color: 0x7b3f61, glyph: 'waves', tag: 'The second cup is the good one' },
  ],
  hotel: [
    { name: 'The Quiet Hour', color: 0x3d5a80, glyph: 'moon-stars', tag: 'Phones off, please' },
    { name: 'Copperline Hotels', color: 0xa85b2a, glyph: 'key', tag: 'Warm metal, warm rooms' },
    { name: 'Little Atlas', color: 0x35714f, glyph: 'globe-hemisphere-west', tag: 'Rooms for people with maps' },
    { name: 'Hotel Union', color: 0x8d2f3c, glyph: 'star-four', tag: 'Everybody is welcome' },
  ],
  taxi: [
    { name: 'Magpie Rides', color: 0x3b3f8c, glyph: 'bird', tag: 'Shiny and quick' },
    { name: 'Bluebird Cars', color: 0x2479c4, glyph: 'butterfly', tag: 'Good morning, all day' },
    { name: 'Tortoise & Hare', color: 0x4d7c2a, glyph: 'rabbit', tag: 'One of us is fast' },
    { name: 'Meterhead', color: 0xb0472f, glyph: 'steering-wheel', tag: 'Honest to the cent' },
  ],
  airline: [
    { name: 'Pelican Air', color: 0x2a8c82, glyph: 'boat', tag: 'Room for your bags' },
    { name: 'Northwind', color: 0x3c4f76, glyph: 'wind', tag: 'Colder places, warmer people' },
    { name: 'Lark Airways', color: 0xc25a1f, glyph: 'feather', tag: 'First flight out' },
  ],
};

export interface FirmDef {
  id: string;
  name: string;
  sector: Sector;
  color: number;
  glyph: Glyph;
  tick: string;
  /** yearly profit */
  e: number;
  /** yearly growth */
  g: number;
  vol: number;
  beta: number;
  pe: number;
  payout: number;
  holders: Record<string, number>;
  listed: boolean;
  perk: string;
  gives: string;
  blurb: string;
  boss: string;
}
const F = (id: string, name: string, sector: Sector, color: number, glyph: Glyph, tick: string, e: number, g: number, vol: number, beta: number, pe: number, payout: number, holders: Record<string, number>, listed: boolean, perk: string, gives: string, blurb: string, boss: string): FirmDef => ({ id, name, sector, color, glyph, tick, e, g, vol, beta, pe, payout, holders, listed, perk, gives, blurb, boss });
export const FIRMS: FirmDef[] = [
  F('merrick', 'Merrick Holdings', 'holding', 0x2b4a3b, 'acorn', 'MRK', 96e6, 0.05, 0.016, 0.8, 15, 0.1, { p_merrick: 34, mkt: 66 }, true, 'trust', 'Every bank trusts you more', 'Owns pieces of half the city and has never been in a hurry.', 'p_merrick'),
  F('fizzwell', 'Fizzwell Beverages', 'food', 0xc8102e, 'orange', 'FZW', 71e6, 0.035, 0.013, 0.6, 18, 0.55, { p_fizz: 26, merrick: 11, mkt: 63 }, true, 'drinks', 'Drinks cost your cafés 6 % less', 'Sweet fizzy water, sold in every shop on earth.', 'p_fizz'),
  F('goldcrust', 'Goldcrust Bakeries', 'food', 0xc77f1a, 'cherries', 'GDC', 9.4e6, 0.03, 0.016, 0.7, 14, 0.35, { fizzwell: 62, mkt: 38 }, true, 'bakery', 'Goods cost your cafés 8 % less', 'Bakes four million rolls a night in Queens.', 'p_vanni'),
  F('highland', 'Highland Dairy', 'food', 0x5e8c61, 'clover', 'HGD', 4.1e6, 0.02, 0.012, 0.4, 12, 0.7, { fizzwell: 100 }, false, 'dairy', 'Milk for your cafés, food costs 4 % less', 'Nine hundred cows and one very good logo.', 'p_fizz'),
  F('quillbyte', 'Quillbyte', 'tech', 0x3b5bdb, 'feather', 'QLB', 248e6, 0.11, 0.026, 1.35, 33, 0, { p_quill: 17, mkt: 83 }, true, 'tech', 'Lab projects finish 30 % faster', 'Software that finishes your sentences and half your work.', 'p_quill'),
  F('nimbus', 'Nimbus Forge', 'tech', 0x7048a8, 'spiral', 'NMB', 28e6, 0.19, 0.042, 1.7, 46, 0, { quillbyte: 22, mkt: 78 }, true, 'cloud', 'Head office runs 15 % cheaper', 'Rents out computers nobody has ever seen.', 'p_quill'),
  F('parcelhawk', 'Parcelhawk', 'retail', 0xe8590c, 'eye', 'PHK', 43e6, 0.07, 0.021, 1.1, 20, 0.2, { p_marlowe: 9, mkt: 91 }, true, 'delivery', 'More office orders for your cafés', 'Two hundred thousand doorsteps a day.', 'p_marlowe'),
  F('redstone', 'Redstone Energy', 'energy', 0x9c2a1f, 'fire', 'RSE', 171e6, 0.01, 0.022, 0.9, 11, 0.6, { p_red: 31, mkt: 69 }, true, 'fuel', 'Fuel costs you 12 % less', 'Oil, gas and a museum about oil and gas.', 'p_red'),
  F('solace', 'Solace Power', 'energy', 0xe0a100, 'sun', 'SLP', 17e6, 0.16, 0.034, 1.4, 34, 0, { redstone: 14, mkt: 86 }, true, 'power', 'Hotels run 8 % cheaper', 'Panels on every roof that will have them.', 'p_red'),
  F('hudson', 'Hudson Commercial Bank', 'bank', 0x1b4965, 'anchor', 'HCB', 132e6, 0.03, 0.019, 1.2, 12, 0.5, { merrick: 15, mkt: 85 }, true, 'bank', 'Loans cost 1 % less a year', 'Lends umbrellas when the sun shines.', 'p_merrick'),
  F('kings', 'Kings County Savings', 'bank', 0x6b4226, 'castle-turret', 'KCS', 14e6, 0.02, 0.014, 0.8, 11, 0.55, { p_brick: 22, mkt: 78 }, true, 'savings', 'Your deposits earn interest', 'Brooklyn has banked here since the bridge.', 'p_brick'),
  F('marlowe', 'Marlowe Stores', 'retail', 0x2d2a32, 'diamond', 'MLW', 38e6, 0.0, 0.02, 1, 13, 0.45, { p_marlowe: 36, mkt: 64 }, true, 'store', 'Interiors cost 10 % less', 'Nine floors, three restaurants, one perfume cloud.', 'p_marlowe'),
  F('cartwheel', 'Cartwheel Toys', 'retail', 0xd6336c, 'mask-happy', 'CWT', 8.2e6, 0.02, 0.031, 1.1, 14, 0.2, { p_marlowe: 28, mkt: 72 }, true, 'toys', 'Families prefer your hotels', 'Makes half its money in five weeks.', 'p_marlowe'),
  F('empire', 'The Empire Ledger', 'media', 0x1c1c1c, 'scales', 'EML', 4.6e6, -0.02, 0.018, 0.6, 12, 0.6, { broadside: 100 }, false, 'press', 'The city reads nice things about you', 'The paper on your doormat.', 'p_broad'),
  F('broadside', 'Broadside Media', 'media', 0xb02a37, 'eye', 'BSM', 27e6, 0.02, 0.024, 1.1, 14, 0.4, { p_broad: 33, mkt: 67 }, true, 'media', 'Campaigns cost 15 % less', 'Radio, screens and opinions.', 'p_broad'),
  F('footlight', 'Footlight Theatres', 'leisure', 0x8e1b3a, 'star', 'FTL', 7.4e6, 0.025, 0.027, 1.2, 15, 0.3, { broadside: 51, mkt: 49 }, true, 'shows', 'Theatre guests stay at your hotels', 'Eleven stages between 41st and 54th.', 'p_broad'),
  F('brickyard', 'Brickyard Properties', 'property', 0xa0522d, 'bridge', 'BYP', 64e6, 0.03, 0.017, 1, 15, 0.65, { p_brick: 29, mkt: 71 }, true, 'rent', 'Your landlords charge 10 % less', 'If it has a lobby, they may own it.', 'p_brick'),
  F('arrowhead', 'Arrowhead Motors', 'motor', 0x22577a, 'horse', 'ARW', 104e6, 0.02, 0.027, 1.3, 11, 0.35, { p_arrow: 24, mkt: 76 }, true, 'cars', 'Your taxis cost 12 % less', 'Builds the cars and most of the traffic.', 'p_arrow'),
  F('stratos', 'Stratos Aerospace', 'aero', 0x495057, 'wind', 'STR', 126e6, 0.045, 0.024, 1.15, 18, 0.35, { p_quill: 5, mkt: 95 }, true, 'planes', 'Aircraft leases cost 12 % less', 'Every Swift and every Heron starts here.', 'p_vale'),
  F('evergreen', 'Evergreen Health', 'health', 0x2b8a3e, 'tree-evergreen', 'EVG', 61e6, 0.055, 0.015, 0.5, 19, 0.3, { merrick: 28, mkt: 72 }, true, 'health', 'Your staff are happier', 'Clinics, pharmacies and very soft chairs.', 'p_merrick'),
];
export const FIRM = Object.fromEntries(FIRMS.map((f) => [f.id, f]));
export const SECTOR_NAMES: Record<Sector, string> = {
  coffee: 'Coffee', hotel: 'Hotels', taxi: 'Taxis', airline: 'Airlines', holding: 'Holdings', tech: 'Technology', energy: 'Energy', bank: 'Banks', retail: 'Retail', media: 'Media',
  food: 'Food', property: 'Property', motor: 'Cars', aero: 'Aircraft', health: 'Health', leisure: 'Leisure', fund: 'Funds',
};
