import type { AreaId } from '../city/grid';
import type { Glyph } from '../data/glyphs';

export type Industry = 'coffee' | 'hotel' | 'taxi' | 'airline';
export type Sector = Industry | 'holding' | 'tech' | 'energy' | 'bank' | 'retail' | 'media' | 'food' | 'property' | 'motor' | 'aero' | 'health' | 'leisure' | 'fund';
export type Stance = 'growth' | 'balanced' | 'profit';
export type Weather = 'clear' | 'cloud' | 'rain' | 'snow';
export type Lvl = 0 | 1 | 2 | 3;

// ---------- people ----------
export interface Skills {
  people: number;
  product: number;
  promo: number;
  numbers: number;
}
export type Role = 'manager' | 'coo' | 'cfo' | 'cmo' | 'cpo' | 'cdo' | 'ceo';
export interface Person {
  id: string;
  name: string;
  face: number;
  role: Role;
  sk: Skills;
  /** weekly pay */
  pay: number;
  trait: string;
  /** 0..1 */
  mood: number;
  since: number;
  /** interviewed: exact skills are known */
  seen: boolean;
  /** weeks of warning left before leaving, 0 = content */
  warn: number;
  why?: string;
}
/** Owner of a rival or simply rich. */
export interface Tycoon {
  id: string;
  name: string;
  face: number;
  /** wealth outside the shares in the game */
  other: number;
  /** how easily they sell, 0..1 */
  soft: number;
  /** how they feel about you, -1..1 */
  view: number;
  line: string;
}

// ---------- locations ----------
export interface CoffeeCfg {
  menu: string[];
  /** 1 = the usual city price */
  price: number;
  beans: 0 | 1 | 2;
  equip: number;
  style: string;
  level: number;
  hours: 0 | 1 | 2;
}
export interface HotelCfg {
  rooms: number;
  star: number;
  /** dollars per night */
  rate: number;
  amen: string[];
}
export interface TaxiCfg {
  fleet: Record<string, number>;
  fare: number;
  /** share of the fare that drivers keep */
  split: number;
  surge: boolean;
  focus: string;
}
export interface Plane {
  id: string;
  t: string;
  own: boolean;
  cond: number;
}
export interface RouteCfg {
  /** aircraft type */
  t: string;
  /** return flights per week */
  n: number;
  fare: number;
  since: number;
  aw: number;
  /** last results */
  pax: number;
  lf: number;
  rev: number;
  profit: number;
}
export interface AirCfg {
  gates: number;
  lounge: number;
  cabin: 0 | 1 | 2;
  planes: Plane[];
  routes: Record<string, RouteCfg>;
}
export interface SegResult {
  id: string;
  /** people per week */
  n: number;
  /** 0..1 chance that they choose you */
  share: number;
  /** what they like and dislike most */
  plus: string;
  minus: string;
}
export interface Driver {
  label: string;
  /** effect on demand, 0.1 = +10 % */
  v: number;
}
export interface Costs {
  goods: number;
  wages: number;
  mgr: number;
  rent: number;
  promo: number;
  other: number;
  dep: number;
}
export interface UnitEval {
  /** customers, room nights, trips or passengers */
  vol: number;
  want: number;
  cap: number;
  util: number;
  lost: number;
  rev: number;
  extra: number;
  cost: Costs;
  profit: number;
  /** where the four ratings are heading */
  aim: number[];
  score: number;
  seg: SegResult[];
  why: Driver[];
  avg: number;
  att: number[];
  awAim: number;
  mem: number;
  routes?: Record<string, RouteEval>;
  /** flying hours used and available per aircraft type */
  hours?: Record<string, [number, number]>;
}
export interface RouteEval {
  freq: number;
  seats: number;
  pax: number;
  lf: number;
  rev: number;
  cost: number;
  profit: number;
  att: number[];
  fare: number;
  /** people who would like to fly */
  want: number;
}
export interface Note {
  w: number;
  t: string;
  /** who did it */
  by: string;
}
export interface UnitBase {
  id: string;
  co: string;
  site: string;
  opened: number;
  /** weeks of building left; 0 = open */
  build: number;
  buildTotal: number;
  staff: { n: number; wage: number; skill: number; morale: number };
  mgr: Person | null;
  /** the manager changes prices, staff and offer */
  auto: boolean;
  stance: Stance;
  promo: Record<string, Lvl>;
  cond: number;
  aw: number;
  r4: number[];
  rent: number;
  /** book value of fittings, building, cars or aircraft */
  book: number;
  spent: number;
  last: UnitEval | null;
  hist: { r: number; p: number; v: number }[];
  total: number;
  /** what the owner did here this week */
  act: string[];
  /** temporary effects: until week, key, strength */
  fx: { k: string; v: number; until: number; label: string }[];
  mem: number;
  notes: Note[];
  /** weeks in a row with a loss */
  red: number;
}
export type Unit = UnitBase & ({ kind: 'coffee'; cfg: CoffeeCfg } | { kind: 'hotel'; cfg: HotelCfg } | { kind: 'taxi'; cfg: TaxiCfg } | { kind: 'airline'; cfg: AirCfg });
export type UnitOf<K extends Industry> = UnitBase & Extract<Unit, { kind: K }>;

// ---------- companies ----------
export interface Loan {
  id: string;
  name: string;
  left: number;
  rate: number;
  weeks: number;
  /** principal repaid per week */
  pay: number;
}
export interface Books {
  cash: number;
  fixed: number;
  land: number;
  permits: number;
  stakes: number;
  deposits: number;
  goodwill: number;
  loans: number;
  tax: number;
  paid: number;
  kept: number;
}
/** Everything that happened in a period. */
export interface Flow {
  rev: number;
  extra: number;
  goods: number;
  wages: number;
  rent: number;
  promo: number;
  other: number;
  hq: number;
  dep: number;
  interest: number;
  divIn: number;
  gain: number;
  tax: number;
  capex: number;
  sold: number;
  stakeOut: number;
  stakeIn: number;
  borrow: number;
  repay: number;
  issue: number;
  buyback: number;
  divOut: number;
  taxPaid: number;
}
export type FlowKey = keyof Flow;
export interface HQ {
  site: string | null;
  rent: number;
  floors: Record<string, number>;
  book: number;
  exec: Partial<Record<Role, Person>>;
  /** what each executive may do alone */
  free: Partial<Record<Role, boolean>>;
  done: string[];
  lab: { id: string; left: number; total: number } | null;
  camp: Record<string, Lvl>;
}
export interface Ext {
  /** yearly earnings */
  e: number;
  g: number;
  vol: number;
  beta: number;
  pe: number;
  /** what owning it does for the group */
  perk?: string;
}
export interface AiPlan {
  skill: number;
  style: 'premium' | 'cheap' | 'classic';
  appetite: number;
  boss: string;
  tagline: string;
}
export interface Company {
  id: string;
  name: string;
  sector: Sector;
  color: number;
  glyph: Glyph;
  founded: number;
  shares: number;
  holders: Record<string, number>;
  listed: number | null;
  tick: string;
  price: number;
  /** weekly closing prices, newest last, and one for every fourth week for long charts */
  px: number[];
  pxl: number[];
  /** gap between price and fair value, in logs */
  mood: number;
  payout: number;
  books: Books;
  loans: Loan[];
  units: Unit[];
  brand: number;
  rep: number;
  hq: HQ;
  wk: Flow;
  /** previous week, complete */
  prev: Flow | null;
  qtd: Flow;
  quarters: { q: number; f: Flow; b: Books }[];
  wkRev: number[];
  wkNet: number[];
  /** weekly profit of the own business, without shares */
  wkOp: number[];
  /** what the company paid for the shares it holds */
  cost: Record<string, number>;
  /** what you pay yourself per week as head of the company */
  salary: number;
  /** null = you run it (if you control it) */
  ceo: Person | null;
  stance: Stance;
  budget: number;
  ai: AiPlan | null;
  ext: Ext | null;
  trust: number;
  /** weeks in overdraft */
  dry: number;
  log: Note[];
  dead: boolean;
}

// ---------- the world ----------
export interface Eco {
  phase: 'growth' | 'boom' | 'slowdown' | 'recession' | 'recovery';
  left: number;
  conf: number;
  rate: number;
  fuel: number;
  beans: number;
  tour: number;
  permit: number;
  /** general level of share prices */
  bull: number;
  fund: number;
  fundPx: number[];
}
export interface MsgOption {
  label: string;
  hint?: string;
}
export interface Msg {
  id: string;
  w: number;
  from: string;
  role: string;
  face: number;
  title: string;
  body: string;
  /** event key and data for choices */
  ev?: string;
  d?: Record<string, string | number>;
  opts?: MsgOption[];
  /** last week to answer */
  due?: number;
  done?: string;
  /** name of the manager who answered for you */
  by?: string;
  read: boolean;
  /** screen to open from the message */
  go?: string;
  tone?: 'good' | 'bad' | 'info';
}
export interface Headline {
  sec: 'top' | 'business' | 'market' | 'city' | 'people';
  t: string;
  b: string;
  co?: string;
  w: number;
  big?: boolean;
}
export interface You {
  name: string;
  face: number;
  start: string;
  cash: number;
  debt: number;
  fund: number;
  fundCost: number;
  home: string;
  homes: string[];
  items: string[];
  gave: number;
  xp: number;
  level: number;
  perks: string[];
  /** perks on offer after a level-up */
  offer: string[] | null;
  /** free hours this week */
  time: number;
  worth: number[];
  worthL: number[];
  cost: Record<string, number>;
  income: { pay: number; div: number; other: number };
  incomePrev: { pay: number; div: number; other: number };
  rank: number;
  bestRank: number;
}
export interface WeekReport {
  w: number;
  co: { id: string; rev: number; net: number; revWas: number; netWas: number; cash: number }[];
  units: { co: string; unit: string; site: string; profit: number; was: number; rev: number; /** main reason of the change */ why?: string }[];
  you: { pay: number; div: number; worth: number; was: number };
  notes: { t: string; tone: 'good' | 'bad' | 'info'; go?: string }[];
  goals: string[];
  paper: boolean;
  /** what the weather did, when it did something */
  sky?: string;
}
export interface Stats {
  opened: number;
  closed: number;
  bought: number;
  merged: number;
  ipos: number;
  trades: number;
  bestWeek: number;
  hires: number;
  served: Record<Industry, number>;
}
/** What you can promise yourself for a year. */
export type VowKind = 'open' | 'worth' | 'best' | 'stars' | 'lazy' | 'debt' | 'goals' | 'known' | 'kind' | 'buy' | 'rank' | 'slices' | 'gift' | 'ipo';
export interface Vow {
  k: VowKind;
  /** the number at the beginning and the number that it should become */
  from: number;
  goal: number;
  xp: number;
  /** the week in which it came true */
  kept?: number;
  /** how far it came, once the year is over */
  got?: number;
}
/** The counters on the first day of a year, so that its last day can tell the difference. */
export interface Since {
  w: number;
  worth: number;
  rank: number;
  goals: number;
  opened: number;
  hires: number;
  bought: number;
  letters: number;
  served: Record<Industry, number>;
  /** profit of all your companies since then */
  earned: number;
}
export interface YearPlace {
  site: string;
  co: string;
  color: number;
  glyph: Glyph;
  kind: Industry;
  profit: number;
  score: number;
  boss?: { name: string; face: number };
}
/** A year that is over. */
export interface Year {
  y: number;
  /** what you were worth, from the first to the last week in equal steps */
  worth: number[];
  rank: [number, number];
  /** profit of all your companies together */
  earned: number;
  /** your places, best first: the top three and the one at the bottom */
  places: YearPlace[];
  /** how many places had a result */
  of: number;
  served: Partial<Record<Industry, number>>;
  opened: number;
  hires: number;
  bought: number;
  letters: number;
  goals: number;
  vow?: Vow;
}
export interface Game {
  v: number;
  rng: number;
  seed: number;
  week: number;
  you: You;
  cos: Record<string, Company>;
  order: string[];
  people: Record<string, Tycoon>;
  eco: Eco;
  weather: Weather;
  nextWeather: Weather;
  pool: Person[];
  heads: Person[];
  poolWeek: number;
  inbox: Msg[];
  news: Headline[];
  papers: { w: number; items: Headline[] }[];
  goals: string[];
  /** finished years, oldest first */
  years: Year[];
  since: Since;
  /** what you promised yourself for this year */
  vow: Vow | null;
  /** three promises to choose from when a year begins */
  vows: Vow[] | null;
  tut: number;
  stats: Stats;
  report: WeekReport | null;
  /** extra city footfall by area from events */
  buzz: Partial<Record<AreaId, { v: number; until: number; label: string }>>;
  projects: string[];
  uid: number;
  flags: Record<string, number>;
  /** company you looked at last */
  focus: string;
}
