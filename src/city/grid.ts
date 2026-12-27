/**
 * New York as data: the street grid, the neighbourhoods and every place where a business can open.
 * No rendering code in here, so the simulation can use it as well.
 */
import { rngFrom } from '../gfx/models/buildings';

export const AV = [12, 80, 148, 216, 284, 352];
export const AV_NAMES = ['10th Ave', '8th Ave', '7th Ave', '5th Ave', 'Lexington', '1st Ave'];
export const ST = (j: number) => -550 + 50 * j;
export const ST_NAMES = [
  'W 135th', '125th St', '110th St', '96th St', '86th St', '79th St', '72nd St', '59th St', '57th St', '50th St', '47th St', '42nd St',
  '34th St', '30th St', '28th St', '23rd St', '14th St', 'Houston St', 'Spring St', 'Canal St', 'Chambers St', 'Fulton St', 'Wall St', 'Battery Pl',
];
export const BAV = [530, 598, 666, 734, 802, 870];
export const BAV_NAMES = ['Kent Ave', 'Bedford Ave', 'Driggs Ave', 'Lorimer St', 'Graham Ave', 'Bushwick Ave'];
export const BST_NAMES: Record<number, string> = {
  3: '31st Ave', 4: 'Broadway', 5: '36th Ave', 6: '39th Ave', 7: 'Queens Plaza', 8: 'Jackson Ave', 9: 'Greenpoint Ave', 10: 'Nassau Ave', 11: 'N 7th St',
  12: 'Grand St', 13: 'S 4th St', 14: 'Division Ave', 15: 'Flushing Ave', 16: 'Myrtle Ave', 17: 'Fulton St', 18: 'Atlantic Ave', 19: 'Front St', 20: 'Water St',
};
/** Half widths of avenues and streets, and the pavement depth. */
export const AH = 7.5;
export const SH = 6;
export const PV = 3;
/** Broadway cuts diagonally through the grid. */
export const BW = { z0: -200, z1: 250, x0: 80, k: 0.34, h: 6.2 };
export const bwX = (z: number) => BW.x0 + (z - BW.z0) * BW.k;

export type AreaId =
  | 'harlem' | 'uws' | 'ues' | 'hells' | 'times' | 'midtown' | 'hudson' | 'chelsea' | 'flatiron' | 'village' | 'evillage'
  | 'soho' | 'les' | 'tribeca' | 'fidi' | 'lic' | 'willy' | 'dumbo' | 'jfk';

export interface Area {
  id: AreaId;
  name: string;
  boro: 'Manhattan' | 'Queens' | 'Brooklyn';
  /** relative strengths, 0..1 */
  office: number;
  tourist: number;
  resident: number;
  student: number;
  night: number;
  /** spending power, 0..1 */
  wealth: number;
  /** rent multiplier */
  rent: number;
  blurb: string;
}
const A = (id: AreaId, name: string, boro: Area['boro'], office: number, tourist: number, resident: number, student: number, night: number, wealth: number, rent: number, blurb: string): Area => ({ id, name, boro, office, tourist, resident, student, night, wealth, rent, blurb });
export const AREAS: Record<AreaId, Area> = {
  harlem: A('harlem', 'Harlem', 'Manhattan', 0.2, 0.35, 0.85, 0.5, 0.55, 0.32, 0.52, 'Loyal locals, low rent, live music at night.'),
  uws: A('uws', 'Upper West Side', 'Manhattan', 0.25, 0.4, 0.95, 0.45, 0.35, 0.74, 0.92, 'Families, museums and the park next door.'),
  ues: A('ues', 'Upper East Side', 'Manhattan', 0.3, 0.45, 0.95, 0.2, 0.25, 0.95, 1.12, 'Old money. They pay for quality and notice when it slips.'),
  hells: A('hells', "Hell's Kitchen", 'Manhattan', 0.4, 0.5, 0.7, 0.3, 0.75, 0.52, 0.82, 'Theatre crowds, late dinners, garages by the river.'),
  times: A('times', 'Times Square', 'Manhattan', 0.6, 1, 0.12, 0.2, 1, 0.55, 1.75, 'The busiest corners on earth, at the price of the busiest corners on earth.'),
  midtown: A('midtown', 'Midtown', 'Manhattan', 1, 0.7, 0.3, 0.1, 0.4, 0.85, 1.55, 'Offices stacked on offices. Mornings are a stampede.'),
  hudson: A('hudson', 'Hudson Yards', 'Manhattan', 0.85, 0.6, 0.4, 0.1, 0.45, 0.88, 1.35, 'Brand-new towers that still need everything.'),
  chelsea: A('chelsea', 'Chelsea', 'Manhattan', 0.55, 0.5, 0.7, 0.3, 0.65, 0.72, 1.05, 'Galleries, the elevated park and weekend brunch.'),
  flatiron: A('flatiron', 'Flatiron', 'Manhattan', 0.85, 0.45, 0.5, 0.35, 0.5, 0.76, 1.2, 'Start-ups and agencies that run on caffeine.'),
  village: A('village', 'Greenwich Village', 'Manhattan', 0.3, 0.55, 0.75, 1, 0.8, 0.68, 1.02, 'Students, jazz clubs and crooked streets.'),
  evillage: A('evillage', 'East Village', 'Manhattan', 0.2, 0.35, 0.85, 0.8, 1, 0.45, 0.8, 'Young, loud and awake until four.'),
  soho: A('soho', 'SoHo', 'Manhattan', 0.45, 0.8, 0.55, 0.2, 0.6, 0.92, 1.42, 'Cast-iron lofts and shoppers with full bags.'),
  les: A('les', 'Lower East Side', 'Manhattan', 0.2, 0.4, 0.85, 0.45, 0.9, 0.42, 0.7, 'Cheap leases, great food, quick to change.'),
  tribeca: A('tribeca', 'Tribeca', 'Manhattan', 0.5, 0.35, 0.75, 0.1, 0.45, 1, 1.32, 'Quiet cobbles, loud bank accounts.'),
  fidi: A('fidi', 'Financial District', 'Manhattan', 1, 0.65, 0.35, 0.1, 0.35, 0.9, 1.38, 'Bankers on weekdays, tourists on weekends.'),
  lic: A('lic', 'Long Island City', 'Queens', 0.5, 0.2, 0.75, 0.25, 0.35, 0.55, 0.6, 'New towers going up every month. Close to the airport.'),
  willy: A('willy', 'Williamsburg', 'Brooklyn', 0.3, 0.45, 0.85, 0.45, 0.95, 0.64, 0.78, 'Converted warehouses and strong opinions about coffee.'),
  dumbo: A('dumbo', 'Downtown Brooklyn', 'Brooklyn', 0.6, 0.55, 0.8, 0.45, 0.45, 0.7, 0.86, 'Bridge views, brownstones and new offices.'),
  jfk: A('jfk', 'JFK Airport', 'Queens', 0.3, 0.9, 0.1, 0.1, 0.4, 0.7, 1.2, 'Sixty million travellers a year.'),
};

/** Which neighbourhood a Manhattan block belongs to. i = column, j = row. */
export function areaOf(i: number, j: number): AreaId {
  if (j <= 1) return 'harlem';
  if (j <= 6) return i === 0 ? 'uws' : 'ues';
  if (j <= 10) return i === 0 ? 'hells' : (i === 1 || i === 2) && j >= 9 ? 'times' : 'midtown';
  if (j <= 12) return i === 0 ? 'hudson' : i === 1 ? 'chelsea' : 'midtown';
  if (j <= 15) return i <= 1 ? 'chelsea' : 'flatiron';
  if (j === 16) return i <= 2 ? 'village' : 'evillage';
  if (j <= 18) return i <= 2 ? 'soho' : j === 17 ? 'evillage' : 'les';
  if (j === 19) return i <= 1 ? 'tribeca' : 'les';
  return 'fidi';
}
export function areaOfB(j: number): AreaId {
  return j <= 7 ? 'lic' : j <= 13 ? 'willy' : 'dumbo';
}

/** Blocks used by parks and landmarks; nothing else is built there. */
export const SPECIAL: Record<string, string> = {
  '2,11': 'bryant', '3,10': 'grandcentral', '2,9': 'rockefeller', '3,12': 'empire', '1,12': 'arena', '0,12': 'vessel', '3,14': 'madison',
  '3,16': 'union', '2,16': 'washington', '4,16': 'tompkins', '1,20': 'wtc', '1,21': 'memorial', '2,22': 'exchange',
};
export const hasBlock = (i: number, j: number) => {
  if (i < 0 || i > 4 || j < 0 || j > 22) return false;
  if ((i === 1 || i === 2) && j >= 2 && j <= 6) return false; // the park
  if (j === 21 && i === 0) return false;
  if (j === 22 && (i === 0 || i === 4)) return false;
  return true;
};
export const cutByBroadway = (i: number, j: number) => (i === 1 && j >= 7 && j <= 10) || (i === 2 && j >= 11 && j <= 14) || (i === 3 && j === 15);
export const hasBlockB = (k: number, j: number) => k >= 0 && k <= 4 && j >= 3 && j <= 19 && !(k >= 3 && j >= 15 && j <= 17);

/** Building area of a block (inside its pavement). */
export function blockRect(i: number, j: number): [number, number, number, number] {
  return [AV[i] + AH + PV, ST(j) + SH + PV, AV[i + 1] - AH - PV, ST(j + 1) - SH - PV];
}
export function blockRectB(k: number, j: number): [number, number, number, number] {
  return [BAV[k] + AH + PV, ST(j) + SH + PV, BAV[k + 1] - AH - PV, ST(j + 1) - SH - PV];
}

export type SiteKind = 'shop' | 'lot' | 'garage' | 'office' | 'airport' | 'bank' | 'exchange' | 'ibank' | 'home';
export interface Site {
  id: string;
  kind: SiteKind;
  name: string;
  area: AreaId;
  /** where the pin points */
  x: number;
  z: number;
  /** block key, used by the city builder */
  block?: [number, number, 0 | 1];
  /** footprint in square feet, rooms or bays depending on the kind */
  size: number;
  /** 0..1 footfall within its neighbourhood */
  traffic: number;
  /** weekly rent (or land price for hotel lots) in dollars */
  price: number;
  /** service places: what opens */
  note?: string;
}

const SHOP_BLOCKS: [number, number, 0 | 1][] = [
  // Manhattan
  [0, 0, 0], [2, 0, 0], [4, 0, 0], [1, 1, 0], [3, 1, 0],
  [0, 2, 0], [0, 4, 0], [0, 6, 0],
  [3, 2, 0], [4, 3, 0], [3, 5, 0], [4, 5, 0], [3, 6, 0],
  [0, 7, 0], [0, 9, 0], [0, 10, 0],
  [1, 9, 0], [1, 10, 0], [2, 10, 0],
  [2, 7, 0], [3, 7, 0], [4, 8, 0], [3, 9, 0], [4, 10, 0], [3, 11, 0], [4, 12, 0], [2, 8, 0],
  [0, 11, 0], [1, 11, 0], [1, 13, 0], [0, 14, 0], [1, 15, 0],
  [2, 13, 0], [2, 15, 0], [3, 13, 0], [4, 14, 0], [4, 13, 0],
  [0, 16, 0], [1, 16, 0],
  [0, 17, 0], [1, 17, 0], [2, 17, 0], [1, 18, 0], [2, 18, 0],
  [3, 17, 0], [4, 17, 0], [3, 18, 0], [4, 19, 0], [2, 19, 0],
  [0, 19, 0], [1, 19, 0],
  [0, 20, 0], [2, 20, 0], [3, 20, 0], [2, 21, 0], [4, 21, 0], [3, 22, 0], [1, 22, 0],
  // Queens and Brooklyn
  [0, 5, 1], [1, 7, 1], [2, 4, 1], [3, 6, 1],
  [0, 9, 1], [1, 10, 1], [0, 11, 1], [1, 12, 1], [2, 11, 1], [3, 12, 1],
  [0, 15, 1], [1, 16, 1], [2, 17, 1], [0, 18, 1], [1, 18, 1], [2, 15, 1],
];
const HOTEL_BLOCKS: [number, number, 0 | 1][] = [
  [0, 1, 0], [0, 3, 0], [4, 2, 0], [3, 4, 0], [4, 6, 0], [0, 8, 0], [1, 8, 0], [2, 10, 0], [3, 7, 0], [3, 8, 0], [4, 9, 0], [4, 11, 0],
  [1, 14, 0], [0, 13, 0], [4, 15, 0], [1, 16, 0], [1, 18, 0], [4, 18, 0], [0, 18, 0], [3, 21, 0], [2, 20, 0],
  [0, 6, 1], [1, 11, 1], [0, 13, 1], [0, 17, 1], [2, 18, 1],
];
const GARAGE_BLOCKS: [number, number, 0 | 1][] = [
  [2, 1, 0], [0, 0, 0], [0, 9, 0], [0, 15, 0], [4, 17, 0], [3, 19, 0], [4, 20, 0],
  [2, 6, 1], [3, 4, 1], [1, 5, 1], [2, 9, 1], [3, 10, 1], [1, 14, 1], [3, 18, 1], [2, 13, 1],
];
const OFFICE_BLOCKS: [number, number, 0 | 1, string, number][] = [
  [2, 8, 0, 'Sixth & Fifty-Seventh', 900], [4, 7, 0, 'Lexington Centre', 760], [3, 11, 0, 'Park Avenue South Building', 620], [0, 11, 0, 'The Yards Tower', 1100],
  [4, 13, 0, 'Gramercy House', 380], [2, 15, 0, 'Union Works', 420], [1, 13, 0, 'Chelsea Exchange', 340], [2, 21, 0, 'Broad Street Plaza', 980], [3, 20, 0, 'Seaport Plaza', 700],
  [0, 4, 1, 'Skyline Building', 330], [1, 17, 1, 'Fulton Mall Offices', 300], [0, 19, 1, 'Bridge Lofts', 260], [0, 12, 1, 'Refinery Works', 240],
];

const cap = (s: string) => s;
function makeSites(): Site[] {
  const out: Site[] = [];
  const corner = (i: number, j: number, b: 0 | 1) => (b ? `${BAV_NAMES[i + 1]} & ${BST_NAMES[j + 1] ?? BST_NAMES[j]}` : `${AV_NAMES[i + 1]} & ${ST_NAMES[j + 1]}`);
  const west = (i: number, j: number, b: 0 | 1) => (b ? `${BAV_NAMES[i]} & ${BST_NAMES[j + 1] ?? BST_NAMES[j]}` : `${AV_NAMES[i]} & ${ST_NAMES[j + 1]}`);
  const rect = (i: number, j: number, b: 0 | 1) => (b ? blockRectB(i, j) : blockRect(i, j));
  const area = (i: number, j: number, b: 0 | 1) => (b ? areaOfB(j) : areaOf(i, j));
  SHOP_BLOCKS.forEach(([i, j, b], n) => {
    const r = rngFrom(9000 + n * 17);
    const a = AREAS[area(i, j, b)];
    const [, , x1, z1] = rect(i, j, b);
    const t = 0.35 + r() * 0.62;
    const size = Math.round((520 + r() * r() * 1900) / 20) * 20;
    const rent = Math.round(((size * a.rent * (0.62 + t * 0.75) * 1.02) / 10)) * 10;
    out.push({ id: `s${n}`, kind: 'shop', name: corner(i, j, b), area: a.id, x: x1 - 5, z: z1 - 5, block: [i, j, b], size, traffic: t, price: rent });
  });
  HOTEL_BLOCKS.forEach(([i, j, b], n) => {
    const r = rngFrom(9500 + n * 23);
    const a = AREAS[area(i, j, b)];
    const [x0, , , z1] = rect(i, j, b);
    const t = 0.35 + r() * 0.62;
    const rooms = 24 + Math.floor(r() * 8) * 8;
    const price = Math.round((rooms * 9000 * (0.55 + a.rent) * (0.7 + t * 0.6)) / 5000) * 5000;
    out.push({ id: `h${n}`, kind: 'lot', name: west(i, j, b), area: a.id, x: x0 + 10, z: z1 - 8, block: [i, j, b], size: rooms, traffic: t, price });
  });
  GARAGE_BLOCKS.forEach(([i, j, b], n) => {
    const r = rngFrom(9700 + n * 29);
    const a = AREAS[area(i, j, b)];
    const [x0, , , z1] = rect(i, j, b);
    const bays = 10 + Math.floor(r() * 5) * 4;
    const price = Math.round((bays * 78 * (0.45 + a.rent * 0.7)) / 10) * 10;
    out.push({ id: `g${n}`, kind: 'garage', name: west(i, j, b), area: a.id, x: x0 + 11, z: z1 - 8, block: [i, j, b], size: bays, traffic: 0.4 + r() * 0.5, price });
  });
  OFFICE_BLOCKS.forEach(([i, j, b, name, desks], n) => {
    const a = AREAS[area(i, j, b)];
    const [x0, z0] = rect(i, j, b);
    out.push({ id: `o${n}`, kind: 'office', name: cap(name), area: a.id, x: x0 + 11, z: z0 + 8, block: [i, j, b], size: Math.round(desks / 10), traffic: 0.5, price: Math.round((desks * (0.5 + a.rent)) / 10) * 60 });
  });
  out.push({ id: 'jfk', kind: 'airport', name: 'JFK International', area: 'jfk', x: 716, z: 610, size: 24, traffic: 1, price: 0, note: 'Gates, slots and the aircraft broker' });
  out.push({ id: 'bank1', kind: 'bank', name: 'Hudson Commercial Bank', area: 'midtown', x: 250, z: -72, size: 0, traffic: 0, price: 0, note: 'Loans and credit' });
  out.push({ id: 'bank2', kind: 'bank', name: 'Kings County Savings', area: 'dumbo', x: 632, z: 326, size: 0, traffic: 0, price: 0, note: 'Loans and credit' });
  out.push({ id: 'nyx', kind: 'exchange', name: 'The Stock Exchange', area: 'fidi', x: 182, z: 575, size: 0, traffic: 0, price: 0, note: 'Shares, funds and listings' });
  out.push({ id: 'ib', kind: 'ibank', name: 'Sterling & Vale', area: 'fidi', x: 318, z: 474, size: 0, traffic: 0, price: 0, note: 'Listings, mergers and takeovers' });
  const H: [string, string, AreaId, number, number, number, string][] = [
    ['home0', 'Walk-up studio', 'evillage', 238, 322, 0, 'A bed, a hotplate and a view of a wall.'],
    ['home1', 'Harlem one-bedroom', 'harlem', 178, -476, 420_000, 'High ceilings, good neighbours.'],
    ['home2', 'Williamsburg loft', 'willy', 700, 74, 1_150_000, 'Old factory windows and a freight lift.'],
    ['home3', 'Village townhouse', 'village', 40, 276, 4_800_000, 'Four floors, a garden and a red door.'],
    ['home4', 'Brooklyn brownstone', 'dumbo', 700, 326, 3_100_000, 'A stoop worth sitting on.'],
    ['home5', 'Park-view apartment', 'uws', 58, -326, 7_900_000, 'Breakfast above the treetops.'],
    ['home6', 'Tribeca penthouse', 'tribeca', 46, 426, 18_500_000, 'A roof terrace with the whole skyline.'],
    ['home7', 'The 88th floor', 'midtown', 240, -130, 62_000_000, 'You can see tomorrow’s weather from here.'],
  ];
  for (const [id, name, a, x, z, price, note] of H) out.push({ id, kind: 'home', name, area: a, x, z, size: 0, traffic: 0, price, note });
  return out;
}
export const SITES: Site[] = makeSites();
export const SITE: Record<string, Site> = Object.fromEntries(SITES.map((s) => [s.id, s]));
