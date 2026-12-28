/** Your own life: where you start, where you live, what you collect, what you learn. */
import type { AreaId } from '../../city/grid';
import type { Glyph } from '../../data/glyphs';

export interface StartDef {
  id: string;
  name: string;
  cash: number;
  /** part of the money that the first company gets, unless the player says otherwise */
  stake: number;
  note: string;
  level: string;
  xp: number;
  perk?: string;
  icon: Glyph;
}
export const STARTS: StartDef[] = [
  { id: 'barista', name: 'Former barista', cash: 240e3, stake: 0.86, note: 'Savings and a small inheritance. You know what a good counter feels like.', level: 'Recommended', xp: 0, perk: 'host', icon: 'coffee' },
  { id: 'student', name: 'Broke student', cash: 128e3, stake: 0.96, note: 'One tiny café, no safety net, big stories later.', level: 'Hard', xp: 0, icon: 'student' },
  { id: 'banker', name: 'Bored banker', cash: 900e3, stake: 0.8, note: 'You can skip the cheap corner and start with a depot or two cafés.', level: 'Easy', xp: 0, perk: 'numbers', icon: 'briefcase' },
  { id: 'heir', name: 'The heir', cash: 6e6, stake: 0.5, note: 'Money is not your problem. Everybody watching you is.', level: 'Sandbox', xp: 0, icon: 'crown-simple' },
];
export interface HomeDef {
  id: string;
  /** site on the map */
  site: string;
  name: string;
  price: number;
  /** weekly */
  run: number;
  slots: number;
  note: string;
}
export const HOMES: HomeDef[] = [
  { id: 'home0', site: 'home0', name: 'Walk-up studio', price: 0, run: 420, slots: 3, note: 'A bed, a hotplate and a view of a wall.' },
  { id: 'home1', site: 'home1', name: 'Harlem one-bedroom', price: 420e3, run: 650, slots: 4, note: 'High ceilings, good neighbours.' },
  { id: 'home2', site: 'home2', name: 'Williamsburg loft', price: 1.15e6, run: 1400, slots: 5, note: 'Old factory windows and a freight lift.' },
  { id: 'home4', site: 'home4', name: 'Brooklyn brownstone', price: 3.1e6, run: 3100, slots: 6, note: 'A stoop worth sitting on.' },
  { id: 'home3', site: 'home3', name: 'Village townhouse', price: 4.8e6, run: 4600, slots: 7, note: 'Four floors, a garden and a red door.' },
  { id: 'home5', site: 'home5', name: 'Park-view apartment', price: 7.9e6, run: 8200, slots: 8, note: 'Breakfast above the treetops.' },
  { id: 'home6', site: 'home6', name: 'Tribeca penthouse', price: 18.5e6, run: 17e3, slots: 9, note: 'A roof terrace with the whole skyline.' },
  { id: 'home7', site: 'home7', name: 'The 88th floor', price: 62e6, run: 46e3, slots: 10, note: 'You can see tomorrow’s weather from here.' },
];
export const HOME = Object.fromEntries(HOMES.map((h) => [h.id, h]));
export interface ItemDef {
  id: string;
  name: string;
  price: number;
  note: string;
  /** how the value moves per year */
  drift: number;
  model: string;
}
export const ITEMS: ItemDef[] = [
  { id: 'plant', name: 'Monstera in a big pot', price: 180, note: 'Somebody to talk to.', drift: 0, model: 'plant' },
  { id: 'bike', name: 'City bicycle', price: 950, note: 'Faster than your taxis at five o’clock.', drift: -0.1, model: 'bike' },
  { id: 'record', name: 'Record player', price: 1800, note: 'Everything sounds better with a crackle.', drift: 0, model: 'record' },
  { id: 'machine', name: 'Lever espresso machine', price: 6400, note: 'Research, strictly speaking.', drift: 0, model: 'machine' },
  { id: 'scope', name: 'Brass telescope', price: 9800, note: 'For watching other people’s signs.', drift: 0.02, model: 'scope' },
  { id: 'dog', name: 'Rescue dog', price: 400, note: 'Unimpressed by your net worth.', drift: 0, model: 'dog' },
  { id: 'piano', name: 'Baby grand piano', price: 48e3, note: 'You know one song. It is enough.', drift: 0, model: 'piano' },
  { id: 'chess', name: 'Marble chess set', price: 14e3, note: 'The bishop looks like your banker.', drift: 0.01, model: 'chess' },
  { id: 'roadster', name: 'Arrow roadster, 1962', price: 185e3, note: 'Leaks oil, turns heads.', drift: 0.05, model: 'roadster' },
  { id: 'aquarium', name: 'Wall aquarium', price: 72e3, note: 'Forty fish and one that hides.', drift: -0.05, model: 'aquarium' },
  { id: 'painting', name: 'Large blue painting', price: 640e3, note: 'It is about loneliness, or the sea.', drift: 0.07, model: 'painting' },
  { id: 'dino', name: 'Small dinosaur skeleton', price: 2.4e6, note: 'Older than any company you will ever own.', drift: 0.05, model: 'dino' },
  { id: 'statue', name: 'Bronze runner', price: 3.8e6, note: 'Always in a hurry, never leaves.', drift: 0.05, model: 'statue' },
  { id: 'yacht', name: 'Yacht in the harbour', price: 14e6, note: 'You can see it from the Financial District.', drift: -0.04, model: 'yacht' },
  { id: 'jet', name: 'Private Heron', price: 27e6, note: 'No boarding groups.', drift: -0.05, model: 'jet' },
  { id: 'capsule', name: 'Real space capsule', price: 48e6, note: 'Slightly toasted on one side.', drift: 0.04, model: 'capsule' },
];
export const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

/** Gifts to the city. They stay on the map. */
export interface ProjectDef {
  id: string;
  name: string;
  price: number;
  note: string;
  gives: string;
  /** lasting extra footfall by area */
  lift: Partial<Record<AreaId, number>>;
  area: string;
}
export const PROJECTS: ProjectDef[] = [
  { id: 'court', name: 'Basketball courts', price: 150e3, note: 'Four hoops and new lights on 125th Street.', gives: 'Harlem is 10 % busier for good', lift: { harlem: 0.1 }, area: 'harlem' },
  { id: 'garden', name: 'Community garden', price: 400e3, note: 'Tomatoes where the parking lot was.', gives: 'The Lower East Side is 10 % busier for good', lift: { les: 0.1, evillage: 0.04 }, area: 'les' },
  { id: 'music', name: 'Bandstand in the park', price: 1.2e6, note: 'Free concerts every Sunday.', gives: 'Both sides of the park are busier for good', lift: { uws: 0.08, ues: 0.05 }, area: 'uws' },
  { id: 'library', name: 'Reading rooms', price: 3.5e6, note: 'Six libraries stay open until ten.', gives: 'The Village and Harlem are busier for good', lift: { village: 0.08, evillage: 0.06, harlem: 0.05 }, area: 'village' },
  { id: 'ferry', name: 'Free harbour ferry', price: 12e6, note: 'A boat every fifteen minutes.', gives: 'Downtown and Brooklyn are busier for good', lift: { fidi: 0.09, dumbo: 0.09, willy: 0.07, lic: 0.05 }, area: 'fidi' },
  { id: 'hospital', name: 'Children’s hospital wing', price: 40e6, note: 'With a slide between the floors.', gives: 'The Upper East Side is busier, the whole city respects you', lift: { ues: 0.08 }, area: 'ues' },
  { id: 'stadium', name: 'Your name on the arena', price: 150e6, note: 'Eighteen thousand people say it every night.', gives: 'Everybody knows your companies', lift: { chelsea: 0.12, hells: 0.08, hudson: 0.08 }, area: 'chelsea' },
];
export const PROJECT = Object.fromEntries(PROJECTS.map((p) => [p.id, p]));

/** A new one every second level. */
export const TITLES = ['Nobody', 'Founder', 'Shopkeeper', 'Operator', 'Boss', 'Entrepreneur', 'Director', 'President', 'Dealmaker', 'Mogul', 'Magnate', 'Baron', 'Tycoon', 'Titan', 'Legend', 'Landmark'];

export interface PerkDef {
  id: string;
  name: string;
  note: string;
  tier: 1 | 2 | 3;
  icon: Glyph;
}
export const PERKS: PerkDef[] = [
  { id: 'host', name: 'Behind the counter', note: 'Your own shift helps twice as much', tier: 1, icon: 'coffee' },
  { id: 'stamina', name: 'Early riser', note: 'Look after four locations yourself instead of two', tier: 1, icon: 'sun-horizon' },
  { id: 'time', name: 'Tidy calendar', note: 'One more free hour block every week', tier: 1, icon: 'calendar-blank' },
  { id: 'haggle', name: 'Haggler', note: 'Suppliers stay cheap for twice as long', tier: 1, icon: 'handshake' },
  { id: 'builder', name: 'Handy friends', note: 'Interiors and buildings cost 12 % less', tier: 1, icon: 'hammer' },
  { id: 'fast', name: 'Night shift builders', note: 'New locations open a third sooner', tier: 1, icon: 'timer' },
  { id: 'mentor', name: 'Good teacher', note: 'Your staff learn faster', tier: 1, icon: 'graduation-cap' },
  { id: 'numbers', name: 'Head for numbers', note: 'You see the fair value of every share', tier: 1, icon: 'calculator' },
  { id: 'nose', name: 'Nose for talent', note: 'You see the skills of applicants without an interview', tier: 1, icon: 'magnifying-glass' },
  { id: 'word', name: 'Word of mouth', note: 'New places are known from day one', tier: 1, icon: 'megaphone' },
  { id: 'lease', name: 'Friend of landlords', note: 'New rents are 10 % lower', tier: 2, icon: 'key-return' },
  { id: 'banker', name: 'Banker’s trust', note: 'Borrow a third more', tier: 2, icon: 'bank' },
  { id: 'cheap', name: 'Cheap money', note: 'Interest is 1 % lower', tier: 2, icon: 'percent' },
  { id: 'charm', name: 'Charming', note: 'Owners ask for 8 % less', tier: 2, icon: 'smiley' },
  { id: 'broker', name: 'Quiet broker', note: 'Large orders move prices half as much', tier: 2, icon: 'chart-line-up' },
  { id: 'loyal', name: 'People stay', note: 'Managers get restless much later', tier: 2, icon: 'heart' },
  { id: 'brand', name: 'Showman', note: 'Your companies become known faster', tier: 2, icon: 'star' },
  { id: 'crisis', name: 'Calm in a storm', note: 'Recessions hit your companies a third less', tier: 2, icon: 'umbrella' },
  { id: 'chain', name: 'Better together', note: 'Your companies help each other a third more', tier: 2, icon: 'circles-three-plus' },
  { id: 'tax', name: 'Good accountant', note: 'You pay a tenth less tax', tier: 2, icon: 'receipt' },
  { id: 'scout', name: 'Eyes everywhere', note: 'You see the numbers of every rival location', tier: 2, icon: 'eye' },
  { id: 'raider', name: 'Feared bidder', note: 'Shareholders accept a smaller premium', tier: 3, icon: 'sword' },
  { id: 'merge', name: 'Smooth merger', note: 'Mergers cost half and nobody forgets the name', tier: 3, icon: 'arrows-merge' },
  { id: 'ipo', name: 'Star of the roadshow', note: 'Investors pay 12 % more when you list', tier: 3, icon: 'bell-ringing' },
  { id: 'boardroom', name: 'Master of the board', note: 'Boards accept most of your proposals', tier: 3, icon: 'users-three' },
  { id: 'delegate', name: 'Trust your people', note: 'Executives and managers decide a little better', tier: 3, icon: 'crown-simple' },
  { id: 'dividend', name: 'Rentier', note: 'Your dividends are 10 % higher', tier: 3, icon: 'coins' },
];
export const PERK = Object.fromEntries(PERKS.map((p) => [p.id, p]));
