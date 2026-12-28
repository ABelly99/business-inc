/** What the four businesses sell and how the customers differ. */
import type { Industry } from '../types';

export interface SegDef {
  id: string;
  name: string;
  /** importance of the four ratings (first is price sensitivity) */
  w: [number, number, number, number];
  /** price elasticity */
  pe: number;
  /** price they find normal, relative to the city */
  tol: number;
}
export const SEGS: Record<Industry, SegDef[]> = {
  coffee: [
    { id: 'office', name: 'Office workers', w: [0.8, 0.9, 1.5, 0.5], pe: 2.5, tol: 1.06 },
    { id: 'tourist', name: 'Visitors', w: [0.6, 0.8, 0.8, 1.5], pe: 2.1, tol: 1.13 },
    { id: 'resident', name: 'Neighbours', w: [1, 1.3, 1, 0.9], pe: 3.1, tol: 1 },
    { id: 'student', name: 'Students', w: [1.5, 0.8, 0.6, 1.2], pe: 3.9, tol: 0.86 },
  ],
  hotel: [
    { id: 'biz', name: 'Business travellers', w: [0.8, 1, 1.3, 1], pe: 2.7, tol: 1.12 },
    { id: 'leis', name: 'Holidaymakers', w: [1, 1, 0.9, 1.1], pe: 3.4, tol: 1 },
    { id: 'pair', name: 'Couples', w: [0.9, 1.4, 1, 1.2], pe: 3.0, tol: 1.1 },
    { id: 'group', name: 'Groups', w: [1.5, 0.7, 0.7, 0.8], pe: 4.3, tol: 0.8 },
  ],
  taxi: [
    { id: 'comm', name: 'Commuters', w: [1, 0.9, 0.8, 1.5], pe: 2.7, tol: 1.04 },
    { id: 'visit', name: 'Visitors', w: [0.7, 1, 1.2, 1], pe: 2.2, tol: 1.14 },
    { id: 'night', name: 'Night owls', w: [1, 0.7, 1.1, 1.3], pe: 2.8, tol: 1.02 },
    { id: 'local', name: 'Neighbours', w: [1.4, 0.9, 1, 1], pe: 3.6, tol: 0.9 },
  ],
  airline: [
    { id: 'biz', name: 'Business flyers', w: [0.7, 1.7, 1.6, 1.4], pe: 3.9, tol: 1.02 },
    { id: 'leis', name: 'Holiday flyers', w: [1.3, 0.7, 0.7, 0.7], pe: 4.6, tol: 0.835 },
  ],
};
export const RATINGS: Record<Industry, [string, string, string, string]> = {
  coffee: ['Price', 'Product', 'Service', 'Atmosphere'],
  hotel: ['Value', 'Rooms', 'Service', 'Amenities'],
  taxi: ['Fare', 'Cars', 'Drivers', 'Waiting time'],
  airline: ['Fare', 'Cabin', 'Punctuality', 'Timetable'],
};
export const WORDS: Record<Industry, { unit: string; units: string; vol: string; one: string; avg: string; staff: string; cap: string; name: string; people: string }> = {
  coffee: { unit: 'café', units: 'cafés', vol: 'customers', one: 'customer', avg: 'Average bill', staff: 'baristas', cap: 'Counter in use', name: 'Coffee', people: 'Guests' },
  hotel: { unit: 'hotel', units: 'hotels', vol: 'room nights', one: 'room night', avg: 'Average rate', staff: 'hotel staff', cap: 'Rooms filled', name: 'Hotels', people: 'Guests' },
  taxi: { unit: 'depot', units: 'depots', vol: 'trips', one: 'trip', avg: 'Average fare', staff: 'garage crew', cap: 'Cars in use', name: 'Taxis', people: 'Riders' },
  airline: { unit: 'base', units: 'bases', vol: 'passengers', one: 'passenger', avg: 'Average fare', staff: 'ground crew', cap: 'Seats filled', name: 'Airline', people: 'Passengers' },
};

// ---------- coffee ----------
export interface Product {
  id: string;
  name: string;
  /** how guests ask for it */
  ask: string;
  kind: 'drink' | 'food' | 'shop';
  price: number;
  cost: number;
  load: number;
  /** office, tourist, resident, student */
  pop: [number, number, number, number];
  lab?: string;
  /** colder or warmer weeks sell more: -1 winter, +1 summer */
  season?: number;
  note: string;
}
export const PRODUCTS: Product[] = [
  { id: 'filter', name: 'Filter coffee', ask: 'filter coffee', kind: 'drink', price: 3.9, cost: 0.5, load: 0.6, pop: [1, 0.7, 0.85, 1], note: 'Fast, cheap, always wanted.' },
  { id: 'latte', name: 'Latte and cappuccino', ask: 'lattes', kind: 'drink', price: 6, cost: 1.2, load: 1.05, pop: [0.95, 1, 1, 0.85], note: 'The heart of the menu.' },
  { id: 'cold', name: 'Cold brew', ask: 'cold brew', kind: 'drink', price: 5.7, cost: 0.95, load: 0.8, pop: [0.55, 0.5, 0.4, 0.7], season: 0.6, note: 'Quick to pour, best in summer.' },
  { id: 'tea', name: 'Tea and chai', ask: 'tea', kind: 'drink', price: 4.8, cost: 0.6, load: 0.9, pop: [0.3, 0.45, 0.6, 0.4], season: -0.3, note: 'For everyone who skips coffee.' },
  { id: 'choc', name: 'Hot chocolate', ask: 'hot chocolate', kind: 'drink', price: 6.1, cost: 1.2, load: 1.05, pop: [0.2, 0.6, 0.45, 0.4], season: -0.9, note: 'Sells itself in the snow.' },
  { id: 'smoothie', name: 'Fresh smoothies', ask: 'smoothies', kind: 'drink', price: 8.5, cost: 2.5, load: 1.7, pop: [0.3, 0.5, 0.35, 0.5], season: 0.5, note: 'Good margin, slow to make.' },
  { id: 'matcha', name: 'Matcha bar', ask: 'matcha', kind: 'drink', price: 7.6, cost: 1.6, load: 1.2, pop: [0.45, 0.6, 0.5, 1], lab: 'matcha', note: 'Young crowds queue for it.' },
  { id: 'pour', name: 'Single-origin pour-over', ask: 'pour-over coffee', kind: 'drink', price: 8.8, cost: 1.8, load: 1.7, pop: [0.35, 0.3, 0.8, 0.2], lab: 'pour', note: 'Slow, proud and pricey.' },
  { id: 'pastry', name: 'Croissants and cookies', ask: 'croissants', kind: 'food', price: 4.8, cost: 1.3, load: 0.25, pop: [0.36, 0.4, 0.34, 0.3], note: 'The easiest extra sale.' },
  { id: 'bagel', name: 'Bagels', ask: 'bagels', kind: 'food', price: 6.8, cost: 1.8, load: 0.8, pop: [0.22, 0.26, 0.2, 0.28], note: 'This is New York.' },
  { id: 'sandwich', name: 'Sandwiches and salads', ask: 'sandwiches', kind: 'food', price: 11.8, cost: 4.3, load: 0.9, pop: [0.28, 0.12, 0.1, 0.12], note: 'Lunch for the office floors.' },
  { id: 'cake', name: 'Cakes', ask: 'cake', kind: 'food', price: 7.4, cost: 2.1, load: 0.3, pop: [0.06, 0.24, 0.2, 0.1], note: 'Afternoon trade.' },
  { id: 'brunch', name: 'Brunch kitchen', ask: 'brunch', kind: 'food', price: 18.5, cost: 6.4, load: 3, pop: [0.03, 0.17, 0.2, 0.1], lab: 'brunch', note: 'Big bills, busy cooks.' },
  { id: 'beans', name: 'Beans and mugs', ask: 'beans to take home', kind: 'shop', price: 19.5, cost: 8.8, load: 0.2, pop: [0.01, 0.1, 0.06, 0.02], note: 'Takes no time at all.' },
];
export const PRODUCT = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
/** A café may leave out a lot, but not the coffee. */
export const brews = (menu: string[]) => menu.includes('latte') || menu.includes('filter');
export const BEANS = [
  { name: 'House blend', note: 'Reliable and cheap', mul: 1, q: 0, lux: 0 },
  { name: 'Specialty roast', note: 'People taste the difference', mul: 1.25, q: 0.7, lux: 0.05 },
  { name: 'Reserve lots', note: 'Rich streets pay more for it', mul: 1.75, q: 1.15, lux: 0.11 },
] as const;
/** `serve`: how many guests one person looks after compared with a normal day */
export const HOURS = [
  { name: 'Mornings', note: '6 am to 2 pm. Offices come before noon, and the shift is short.', seg: [1.04, 0.75, 0.82, 0.62], min: 2, night: 0, wage: 0.66, serve: 0.88 },
  { name: 'All day', note: '7 am to 7 pm.', seg: [1, 1, 1, 1], min: 3, night: 0, wage: 1, serve: 1 },
  { name: 'Late', note: '7 am to midnight. Pays where the night is loud.', seg: [1, 1, 1, 1], min: 4, night: 0.24, wage: 1.32, serve: 1.05 },
] as const;
export interface StyleDef {
  id: string;
  name: string;
  note: string;
  /** office, tourist, resident, student */
  fit: [number, number, number, number];
  cost: number;
  /** guests with money pay more here, all others stay away */
  lux?: number;
  /** every barista serves so many more */
  quick?: number;
}
export const STYLES: StyleDef[] = [
  { id: 'corner', name: 'Corner classic', note: 'Wood, brass and a chalkboard. Neighbours feel at home.', fit: [0.1, 0.2, 0.5, 0.1], cost: 1 },
  { id: 'loft', name: 'Workshop loft', note: 'Brick, steel and long tables. Students stay for hours.', fit: [0.15, 0.2, 0.15, 0.55], cost: 0.96 },
  { id: 'green', name: 'Greenhouse', note: 'Plants everywhere. Visitors take photos.', fit: [0.1, 0.54, 0.32, 0.32], cost: 1.08 },
  { id: 'express', name: 'White bar', note: 'Clean lines and a quick counter for office crowds.', fit: [0.55, 0.05, 0.05, 0], cost: 1.02, quick: 0.05 },
  { id: 'grand', name: 'Grand café', note: 'Marble, mirrors and velvet. Needs money nearby.', fit: [0.25, 0.5, 0.45, -0.25], cost: 1.4, lux: 0.1 },
];
export const STYLE = Object.fromEntries(STYLES.map((s) => [s.id, s]));

// ---------- hotel ----------
export interface AreaPull {
  office: number;
  tourist: number;
  resident: number;
  night: number;
  wealth: number;
}
export interface Amenity {
  id: string;
  name: string;
  cost: number;
  /** per week */
  run: number;
  pts: number;
  /** biz, leis, pair, group */
  seg: [number, number, number, number];
  /** income per occupied room night */
  perNight: number;
  /** weekly income from people who do not stay, times the area */
  local?: [keyof AreaPull, number];
  star: number;
  lab?: string;
  note: string;
  icon: string;
}
export const AMENITIES: Amenity[] = [
  { id: 'breakfast', name: 'Breakfast room', cost: 60e3, run: 900, pts: 0.9, seg: [0.08, 0.14, 0.06, 0.12], perNight: 8.5, star: 2, note: 'The first thing guests ask about.', icon: 'coffee' },
  { id: 'gym', name: 'Gym', cost: 70e3, run: 420, pts: 0.7, seg: [0.2, 0.05, 0.06, 0], perNight: 0, star: 2, note: 'Business travellers filter by it.', icon: 'barbell' },
  { id: 'work', name: 'Work lounge', cost: 70e3, run: 380, pts: 0.6, seg: [0.24, 0.02, 0, 0], perNight: 1.5, star: 2, note: 'Quiet desks and good light.', icon: 'briefcase' },
  { id: 'kids', name: 'Family rooms', cost: 90e3, run: 480, pts: 0.6, seg: [0, 0.26, -0.05, 0.18], perNight: 4, star: 2, note: 'Holidaymakers stop scrolling.', icon: 'users-three' },
  { id: 'bar', name: 'Cocktail bar', cost: 140e3, run: 1900, pts: 0.8, seg: [0.05, 0.05, 0.16, 0.04], perNight: 6, local: ['night', 5200], star: 3, note: 'Earns from the neighbourhood too.', icon: 'martini' },
  { id: 'meeting', name: 'Meeting rooms', cost: 170e3, run: 1100, pts: 0.8, seg: [0.2, 0, 0, 0.1], perNight: 1.5, local: ['office', 4600], star: 3, note: 'Fills rooms on weekdays.', icon: 'presentation-chart' },
  { id: 'restaurant', name: 'Restaurant', cost: 320e3, run: 6400, pts: 1.2, seg: [0.1, 0.1, 0.16, 0.05], perNight: 15, local: ['wealth', 7600], star: 3, note: 'Big income, big kitchen.', icon: 'fork-knife' },
  { id: 'roof', name: 'Rooftop pool', cost: 420e3, run: 2300, pts: 1.4, seg: [0.02, 0.2, 0.2, 0.04], perNight: 2, local: ['tourist', 2600], star: 3, note: 'Everybody books it in July.', icon: 'swimming-pool' },
  { id: 'spa', name: 'Spa', cost: 380e3, run: 3100, pts: 1.3, seg: [0.05, 0.06, 0.26, 0], perNight: 9, local: ['wealth', 4200], star: 4, note: 'Couples pay without looking.', icon: 'flower-lotus' },
  { id: 'club', name: 'Jazz club', cost: 260e3, run: 3600, pts: 1.1, seg: [0.02, 0.14, 0.2, 0.06], perNight: 5, local: ['night', 14e3], star: 3, lab: 'club', note: 'The city comes to you.', icon: 'music-notes' },
];
export const AMENITY = Object.fromEntries(AMENITIES.map((a) => [a.id, a]));
/** by star rating 2..5 */
export const STARS: Record<number, { name: string; ref: number; build: number; per: number; night: number; pts: number; fit: [number, number, number, number]; note: string }> = {
  2: { name: 'Simple', ref: 128, build: 16e3, per: 4.8, night: 23, pts: 0.7, fit: [-0.45, 0, -0.4, 0.35], note: 'Clean, small, honest. Groups and savers.' },
  3: { name: 'Comfort', ref: 192, build: 23e3, per: 3, night: 31, pts: 1.6, fit: [0.05, 0.12, 0.02, 0.1], note: 'What most travellers look for.' },
  4: { name: 'Upscale', ref: 296, build: 45e3, per: 1.8, night: 44, pts: 2.9, fit: [0.35, 0.16, 0.34, -0.35], note: 'Expense accounts and anniversaries.' },
  5: { name: 'Grand', ref: 488, build: 94e3, per: 1.05, night: 68, pts: 4.4, fit: [0.38, 0.1, 0.55, -1], note: 'Every detail is judged.' },
};

// ---------- taxi ----------
export interface CarModel {
  id: string;
  name: string;
  price: number;
  q: number;
  energy: number;
  electric: boolean;
  upkeep: number;
  fare: number;
  /** comm, visit, night, local */
  seg: [number, number, number, number];
  lab?: string;
  life: number;
  note: string;
}
export const CARS: CarModel[] = [
  { id: 'used', name: 'Second-hand sedan', price: 9500, q: 2.1, energy: 2, electric: false, upkeep: 66, fare: 1, seg: [0, -0.08, 0, 0.05], life: 156, note: 'Cheap to buy, dear to keep.' },
  { id: 'hybrid', name: 'City hybrid', price: 29500, q: 3.1, energy: 1.3, electric: false, upkeep: 40, fare: 1, seg: [0.05, 0, 0, 0.05], life: 260, note: 'The sensible one.' },
  { id: 'ev', name: 'Electric sedan', price: 52000, q: 3.8, energy: 0.72, electric: true, upkeep: 30, fare: 1.02, seg: [0.1, 0.06, 0.05, 0.02], life: 300, note: 'Quiet, smooth, almost free to drive.' },
  { id: 'van', name: 'People carrier', price: 47000, q: 3.4, energy: 2.1, electric: false, upkeep: 58, fare: 1.22, seg: [-0.05, 0.2, 0.12, 0], life: 260, note: 'Luggage, families, airport runs.' },
  { id: 'exec', name: 'Black limousine', price: 74000, q: 4.7, energy: 2.2, electric: false, upkeep: 82, fare: 1.55, seg: [0.16, 0.12, 0.02, -0.4], life: 260, note: 'For people who do not look at the fare.' },
  { id: 'robo', name: 'Driverless pod', price: 148000, q: 4.1, energy: 0.6, electric: true, upkeep: 66, fare: 1, seg: [0.12, 0.1, 0.12, 0], lab: 'robo', life: 300, note: 'Never sleeps, never asks for a raise.' },
];
export const CAR = Object.fromEntries(CARS.map((c) => [c.id, c]));
/** `trips`: cars that take the nearest call drive fewer empty miles */
export const FOCUS = [
  { id: 'all', name: 'Everywhere', note: 'Cars take the nearest call. Fewer empty miles, more trips.', seg: [0, 0, 0, 0], trips: 0.02 },
  { id: 'biz', name: 'Offices', note: 'Wait outside the towers at five.', seg: [0.3, -0.03, -0.08, -0.08], trips: 0 },
  { id: 'air', name: 'Airport and hotels', note: 'Longer trips, heavier bags.', seg: [-0.1, 0.18, -0.06, -0.1], trips: 0 },
  { id: 'night', name: 'Nightlife', note: 'Work the bars until four.', seg: [-0.08, -0.03, 0.22, -0.08], trips: 0 },
] as const;

// ---------- airline ----------
export interface PlaneType {
  id: string;
  name: string;
  seats: number;
  range: number;
  speed: number;
  /** fuel dollars per km */
  fuel: number;
  crew: number;
  care: number;
  land: number;
  lease: number;
  price: number;
  model: 'prop' | 'narrow' | 'wide';
  note: string;
}
export const PLANES: PlaneType[] = [
  { id: 'prop', name: 'Heron 72 turboprop', seats: 72, range: 1700, speed: 510, fuel: 2.3, crew: 980, care: 740, land: 950, lease: 26e3, price: 8.6e6, model: 'prop', note: 'Short hops, small bills.' },
  { id: 'jet', name: 'Swift 170', seats: 172, range: 5200, speed: 800, fuel: 4.7, crew: 1800, care: 1400, land: 2900, lease: 172e3, price: 38e6, model: 'narrow', note: 'The workhorse of every network.' },
  { id: 'long', name: 'Swift 210 Long', seats: 206, range: 7600, speed: 810, fuel: 5.0, crew: 2050, care: 1550, land: 3400, lease: 242e3, price: 51e6, model: 'narrow', note: 'Reaches Europe with a single aisle.' },
  { id: 'wide', name: 'Albatross 300', seats: 304, range: 14500, speed: 870, fuel: 7.4, crew: 2900, care: 2200, land: 8600, lease: 380e3, price: 113e6, model: 'wide', note: 'Any city on earth, if you can fill it.' },
];
export const PLANE = Object.fromEntries(PLANES.map((p) => [p.id, p]));
export interface CityDef {
  id: string;
  name: string;
  country: string;
  lat: number;
  lon: number;
  /** weekly one-way travellers who could fly with you */
  dem: number;
  /** share of business flyers */
  biz: number;
  /** established competition */
  comp: number;
  /** busier in summer (+) or winter (-) */
  season: number;
}
export const CITIES: CityDef[] = [
  { id: 'bos', name: 'Boston', country: 'USA', lat: 42.36, lon: -71.06, dem: 6300, biz: 0.6, comp: 1.5, season: 0.1 },
  { id: 'was', name: 'Washington', country: 'USA', lat: 38.9, lon: -77.04, dem: 6700, biz: 0.64, comp: 1.6, season: 0.05 },
  { id: 'yyz', name: 'Toronto', country: 'Canada', lat: 43.65, lon: -79.38, dem: 5700, biz: 0.5, comp: 1.2, season: 0.15 },
  { id: 'yul', name: 'Montreal', country: 'Canada', lat: 45.5, lon: -73.57, dem: 4600, biz: 0.38, comp: 0.8, season: 0.25 },
  { id: 'hal', name: 'Halifax', country: 'Canada', lat: 44.65, lon: -63.57, dem: 3400, biz: 0.25, comp: 0.3, season: 0.5 },
  { id: 'clt', name: 'Charlotte', country: 'USA', lat: 35.23, lon: -80.84, dem: 4600, biz: 0.55, comp: 1.1, season: 0.05 },
  { id: 'ord', name: 'Chicago', country: 'USA', lat: 41.88, lon: -87.63, dem: 8800, biz: 0.55, comp: 2.7, season: 0.1 },
  { id: 'msy', name: 'New Orleans', country: 'USA', lat: 29.95, lon: -90.07, dem: 4700, biz: 0.2, comp: 0.9, season: -0.15 },
  { id: 'mco', name: 'Orlando', country: 'USA', lat: 28.54, lon: -81.38, dem: 9600, biz: 0.12, comp: 2.3, season: -0.1 },
  { id: 'mia', name: 'Miami', country: 'USA', lat: 25.76, lon: -80.19, dem: 9600, biz: 0.24, comp: 2.7, season: -0.4 },
  { id: 'nas', name: 'Nassau', country: 'Bahamas', lat: 25.04, lon: -77.35, dem: 3300, biz: 0.06, comp: 0.5, season: -0.6 },
  { id: 'sju', name: 'San Juan', country: 'Puerto Rico', lat: 18.47, lon: -66.11, dem: 6100, biz: 0.12, comp: 1.1, season: -0.45 },
  { id: 'cun', name: 'Cancún', country: 'Mexico', lat: 21.16, lon: -86.85, dem: 7200, biz: 0.04, comp: 1.3, season: -0.5 },
  { id: 'dfw', name: 'Dallas', country: 'USA', lat: 32.78, lon: -96.8, dem: 6100, biz: 0.56, comp: 2.1, season: 0 },
  { id: 'den', name: 'Denver', country: 'USA', lat: 39.74, lon: -104.99, dem: 6600, biz: 0.36, comp: 1.7, season: -0.1 },
  { id: 'las', name: 'Las Vegas', country: 'USA', lat: 36.17, lon: -115.14, dem: 8300, biz: 0.16, comp: 2.0, season: -0.05 },
  { id: 'lax', name: 'Los Angeles', country: 'USA', lat: 34.05, lon: -118.24, dem: 10800, biz: 0.4, comp: 4, season: 0.05 },
  { id: 'sfo', name: 'San Francisco', country: 'USA', lat: 37.77, lon: -122.42, dem: 8600, biz: 0.55, comp: 3.7, season: 0.05 },
  { id: 'mex', name: 'Mexico City', country: 'Mexico', lat: 19.43, lon: -99.13, dem: 5200, biz: 0.34, comp: 0.9, season: -0.05 },
  { id: 'kef', name: 'Reykjavik', country: 'Iceland', lat: 64.15, lon: -21.94, dem: 3000, biz: 0.08, comp: 0.5, season: 0.6 },
  { id: 'dub', name: 'Dublin', country: 'Ireland', lat: 53.35, lon: -6.26, dem: 5200, biz: 0.24, comp: 1, season: 0.45 },
  { id: 'lon', name: 'London', country: 'United Kingdom', lat: 51.51, lon: -0.13, dem: 10200, biz: 0.5, comp: 4.2, season: 0.2 },
  { id: 'par', name: 'Paris', country: 'France', lat: 48.86, lon: 2.35, dem: 7900, biz: 0.36, comp: 2.9, season: 0.35 },
  { id: 'mad', name: 'Madrid', country: 'Spain', lat: 40.42, lon: -3.7, dem: 4900, biz: 0.26, comp: 1, season: 0.4 },
  { id: 'fra', name: 'Frankfurt', country: 'Germany', lat: 50.11, lon: 8.68, dem: 4700, biz: 0.56, comp: 2.2, season: 0.1 },
  { id: 'rom', name: 'Rome', country: 'Italy', lat: 41.9, lon: 12.5, dem: 6400, biz: 0.14, comp: 1.1, season: 0.6 },
  { id: 'ist', name: 'Istanbul', country: 'Turkey', lat: 41.01, lon: 28.98, dem: 5000, biz: 0.26, comp: 0.9, season: 0.3 },
  { id: 'gru', name: 'São Paulo', country: 'Brazil', lat: -23.55, lon: -46.63, dem: 4300, biz: 0.4, comp: 1.4, season: -0.2 },
  { id: 'eze', name: 'Buenos Aires', country: 'Argentina', lat: -34.6, lon: -58.38, dem: 4400, biz: 0.28, comp: 0.7, season: -0.4 },
  { id: 'dxb', name: 'Dubai', country: 'UAE', lat: 25.2, lon: 55.27, dem: 4900, biz: 0.4, comp: 2, season: -0.3 },
  { id: 'hnd', name: 'Tokyo', country: 'Japan', lat: 35.68, lon: 139.69, dem: 5400, biz: 0.46, comp: 2.6, season: 0.15 },
  { id: 'icn', name: 'Seoul', country: 'South Korea', lat: 37.57, lon: 126.98, dem: 4400, biz: 0.4, comp: 1.4, season: 0.1 },
];
export const CITY = Object.fromEntries(CITIES.map((c) => [c.id, c]));
const R = Math.PI / 180;
export function kmTo(c: CityDef): number {
  const [a, b] = [40.64 * R, c.lat * R];
  const s = Math.sin((b - a) / 2) ** 2 + Math.cos(a) * Math.cos(b) * Math.sin(((c.lon + 73.78) * R) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(s)));
}
export const KM: Record<string, number> = Object.fromEntries(CITIES.map((c) => [c.id, kmTo(c)]));
/** One-way fare people consider normal. */
export const refFare = (id: string) => Math.round(58 + 0.41 * KM[id] ** 0.8);
export const CABINS = [
  { name: 'Basic', note: 'A seat and a safety card, for half the cost per passenger. On a short hop nobody minds.', q: 0, pax: 0.55, seats: 1.05 },
  { name: 'Standard', note: 'Snacks, bags and a smile, at the usual cost per passenger.', q: 0.75, pax: 1, seats: 1 },
  { name: 'Full service', note: 'Meals, legroom and real cutlery. Costs 60 % more per passenger, and long flights pay it back.', q: 1.9, pax: 1.6, seats: 0.975 },
] as const;

// ---------- promotion ----------
export interface Promo {
  id: string;
  name: string;
  note: string;
  cost: [number, number, number];
  aw: [number, number, number];
  seg: number[];
  icon: string;
}
export const PROMOS: Record<Industry, Promo[]> = {
  coffee: [
    { id: 'flyers', name: 'Samples and flyers', note: 'Gets the block talking', cost: [110, 260, 560], aw: [0.08, 0.14, 0.19], seg: [0, 0.02, 0.05, 0.04], icon: 'megaphone' },
    { id: 'social', name: 'Social posts', note: 'Pictures that people send around', cost: [150, 360, 760], aw: [0.07, 0.13, 0.18], seg: [0, 0.07, 0.01, 0.09], icon: 'hand-tap' },
    { id: 'loyalty', name: 'Loyalty card', note: 'Tenth coffee free', cost: [150, 300, 560], aw: [0.02, 0.03, 0.04], seg: [0.15, 0, 0.21, 0.13], icon: 'identification-badge' },
    { id: 'office', name: 'Office deliveries', note: 'Trays for the towers', cost: [170, 360, 700], aw: [0.02, 0.04, 0.05], seg: [0.36, 0, 0, 0], icon: 'buildings' },
    { id: 'music', name: 'Live evenings', note: 'Works best with late hours', cost: [200, 420, 780], aw: [0.04, 0.07, 0.1], seg: [0, 0.12, 0.1, 0.26], icon: 'music-notes' },
  ],
  hotel: [
    { id: 'sites', name: 'Booking sites', note: 'Full rooms, higher commission', cost: [700, 1600, 3200], aw: [0.13, 0.22, 0.29], seg: [0.02, 0.12, 0.06, 0.1], icon: 'globe' },
    { id: 'corp', name: 'Company contracts', note: 'Fixed deals with offices', cost: [850, 1800, 3400], aw: [0.03, 0.05, 0.07], seg: [0.22, 0, 0, 0.02], icon: 'briefcase' },
    { id: 'tours', name: 'Tour operators', note: 'Coaches full of guests', cost: [600, 1300, 2600], aw: [0.04, 0.07, 0.1], seg: [0, 0.09, 0, 0.26], icon: 'users-three' },
    { id: 'press', name: 'Lifestyle press', note: 'Weekend escapes', cost: [900, 2000, 3900], aw: [0.07, 0.12, 0.17], seg: [0.02, 0.05, 0.2, 0], icon: 'newspaper' },
    { id: 'miles', name: 'Guest club', note: 'Sixth night free', cost: [650, 1250, 2300], aw: [0.02, 0.03, 0.04], seg: [0.12, 0.05, 0.08, 0.02], icon: 'identification-badge' },
  ],
  taxi: [
    { id: 'codes', name: 'App vouchers', note: 'First ride half price', cost: [420, 950, 2000], aw: [0.12, 0.2, 0.27], seg: [0.03, 0.02, 0.08, 0.05], icon: 'hand-tap' },
    { id: 'desk', name: 'Hotel desk deals', note: 'Porters call you first', cost: [400, 860, 1600], aw: [0.03, 0.05, 0.07], seg: [0, 0.22, 0, 0], icon: 'bell' },
    { id: 'corp', name: 'Company accounts', note: 'Monthly bill, no cash', cost: [440, 940, 1750], aw: [0.03, 0.05, 0.07], seg: [0.2, 0.02, 0, 0], icon: 'briefcase' },
    { id: 'bars', name: 'Bars and theatres', note: 'Get home safe', cost: [340, 720, 1350], aw: [0.04, 0.07, 0.09], seg: [0, 0.03, 0.2, 0], icon: 'martini' },
    { id: 'local', name: 'Block meetings', note: 'Regulars and seniors', cost: [230, 480, 900], aw: [0.05, 0.08, 0.1], seg: [0, 0, 0, 0.2], icon: 'house-line' },
  ],
  airline: [
    { id: 'search', name: 'Search ads', note: 'First result, every time', cost: [7e3, 17e3, 38e3], aw: [0.12, 0.2, 0.28], seg: [0.02, 0.06], icon: 'magnifying-glass' },
    { id: 'corp', name: 'Corporate fares', note: 'Travel desks pick you', cost: [8e3, 19e3, 40e3], aw: [0.03, 0.05, 0.07], seg: [0.2, 0], icon: 'briefcase' },
    { id: 'miles', name: 'Miles programme', note: 'They come back for the card', cost: [9e3, 20e3, 40e3], aw: [0.03, 0.05, 0.06], seg: [0.13, 0.07], icon: 'identification-badge' },
    { id: 'poster', name: 'Destination posters', note: 'Beaches on the subway', cost: [8e3, 18e3, 36e3], aw: [0.07, 0.12, 0.17], seg: [0, 0.14], icon: 'map-trifold' },
  ],
};

// ---------- head office ----------
export interface Floor {
  id: string;
  name: string;
  icon: string;
  note: string;
  cost: [number, number, number];
  run: [number, number, number];
  gives: [string, string, string];
  /** what it means for a cab company, where that is something else */
  taxi?: [string, string, string];
}
export const FLOORS: Floor[] = [
  { id: 'finance', name: 'Finance', icon: 'chart-donut', note: 'Where the money is counted.', cost: [40e3, 160e3, 600e3], run: [1500, 3800, 9000], gives: ['Better loans and a finance chief', 'Interest on spare cash, 6 % less tax', 'Cheapest credit in the city'] },
  { id: 'people', name: 'People', icon: 'users-three', note: 'Hiring, training, staying.', cost: [35e3, 140e3, 480e3], run: [1300, 3400, 8000], gives: ['Better candidates, training for all staff', 'Skills rise twice as fast', 'Almost nobody quits'], taxi: ['Better candidates, shifts are easier to fill', 'Skills rise twice as fast, drivers ask for a little less', 'Almost nobody quits, every shift finds a driver sooner'] },
  { id: 'marketing', name: 'Marketing', icon: 'megaphone', note: 'The name on everything.', cost: [45e3, 190e3, 700e3], run: [1500, 4000, 10e3], gives: ['City-wide campaigns', 'Campaigns work 30 % better', 'A brand people know by its colour'] },
  { id: 'lab', name: 'Product lab', icon: 'lightbulb', note: 'New ideas, tested on staff first.', cost: [60e3, 240e3, 900e3], run: [1800, 4600, 12e3], gives: ['Develop new products', 'Projects finish 30 % faster', 'Unlocks the biggest ideas'] },
  { id: 'ops', name: 'Operations', icon: 'gear-six', note: 'Buying well, running smoothly.', cost: [50e3, 210e3, 800e3], run: [1700, 4400, 11e3], gives: ['Goods cost 4 % less', 'Goods cost 8 % less, slower wear', 'Goods cost 12 % less'], taxi: ['Fuel costs 4 % less, 2 % more trips', 'Fuel costs 8 % less, slower wear, 4 % more trips', 'Fuel costs 12 % less, 6 % more trips'] },
  { id: 'exec', name: 'Executive floor', icon: 'crown-simple', note: 'The room with the view.', cost: [120e3, 420e3, 1.5e6], run: [2600, 6200, 15e3], gives: ['Hire executives, prepare a listing', 'Better executives apply', 'Star executives apply'] },
  { id: 'deals', name: 'Deal room', icon: 'handshake', note: 'Buying what you cannot build.', cost: [150e3, 520e3, 1.8e6], run: [2800, 7000, 17e3], gives: ['The company itself can make takeover offers', 'Owners ask for 6 % less', 'Owners ask for 12 % less'] },
];
export const FLOOR = Object.fromEntries(FLOORS.map((f) => [f.id, f]));
export interface Campaign {
  id: string;
  name: string;
  note: string;
  cost: [number, number, number];
  brand: [number, number, number];
  icon: string;
}
export const CAMPAIGNS: Campaign[] = [
  { id: 'subway', name: 'Subway posters', note: 'Four million people a day', cost: [2e3, 4500, 9e3], brand: [0.1, 0.16, 0.22], icon: 'ticket' },
  { id: 'radio', name: 'Morning radio', note: 'Between traffic and weather', cost: [2600, 6e3, 12e3], brand: [0.1, 0.17, 0.23], icon: 'microphone-stage' },
  { id: 'screens', name: 'Times Square screens', note: 'Your logo, ten metres high', cost: [6e3, 14e3, 30e3], brand: [0.17, 0.27, 0.37], icon: 'sun-horizon' },
  { id: 'sport', name: 'Marathon sponsor', note: 'Fifty thousand numbered shirts', cost: [9e3, 21e3, 42e3], brand: [0.2, 0.32, 0.42], icon: 'trophy' },
];
export interface Lab {
  id: string;
  ind: Industry;
  name: string;
  cost: number;
  weeks: number;
  floor: number;
  note: string;
  icon: string;
}
export const LABS: Lab[] = [
  { id: 'matcha', ind: 'coffee', name: 'Matcha bar', cost: 24e3, weeks: 5, floor: 1, note: 'New drink that students love', icon: 'leaf' },
  { id: 'app', ind: 'coffee', name: 'Order-ahead app', cost: 60e3, weeks: 9, floor: 1, note: 'Queues move 12 % faster', icon: 'hand-tap' },
  { id: 'brunch', ind: 'coffee', name: 'Brunch kitchen', cost: 75e3, weeks: 7, floor: 1, note: 'New dish with a big bill', icon: 'chef-hat' },
  { id: 'pour', ind: 'coffee', name: 'Single-origin bar', cost: 42e3, weeks: 7, floor: 1, note: 'New drink for people who care', icon: 'drop' },
  { id: 'roast', ind: 'coffee', name: 'Own roastery', cost: 180e3, weeks: 14, floor: 2, note: 'Product +0.4 stars, beans 10 % cheaper', icon: 'flame' },
  { id: 'recipe', ind: 'coffee', name: 'Signature recipes', cost: 420e3, weeks: 18, floor: 3, note: 'Product +0.5 stars', icon: 'star' },
  { id: 'direct', ind: 'hotel', name: 'Own booking site', cost: 70e3, weeks: 8, floor: 1, note: 'Commission falls by a third', icon: 'globe' },
  { id: 'sleep', ind: 'hotel', name: 'Better beds', cost: 90e3, weeks: 9, floor: 1, note: 'Rooms +0.4 stars', icon: 'bed' },
  { id: 'checkin', ind: 'hotel', name: 'Phone check-in', cost: 110e3, weeks: 10, floor: 1, note: 'Needs 10 % fewer staff', icon: 'key-return' },
  { id: 'club', ind: 'hotel', name: 'Jazz club concept', cost: 80e3, weeks: 8, floor: 1, note: 'New amenity that earns at night', icon: 'music-notes' },
  { id: 'energy', ind: 'hotel', name: 'Green buildings', cost: 160e3, weeks: 14, floor: 2, note: 'Running costs fall by a quarter', icon: 'plant' },
  { id: 'yield', ind: 'hotel', name: 'Rate engine', cost: 480e3, weeks: 18, floor: 3, note: 'Rooms earn 6 % more', icon: 'chart-line-up' },
  { id: 'dispatch', ind: 'taxi', name: 'Smart dispatch', cost: 65e3, weeks: 8, floor: 1, note: 'Every car makes 10 % more trips', icon: 'path' },
  { id: 'ride', ind: 'taxi', name: 'Ride app', cost: 95e3, weeks: 10, floor: 1, note: 'Riders +10 %', icon: 'hand-tap' },
  { id: 'charge', ind: 'taxi', name: 'Fast chargers', cost: 120e3, weeks: 10, floor: 1, note: 'Electric cars make 12 % more trips', icon: 'charging-station' },
  { id: 'ads', ind: 'taxi', name: 'Rooftop screens', cost: 90e3, weeks: 8, floor: 2, note: 'Each car earns $85 a week from ads', icon: 'sun-horizon' },
  { id: 'robo', ind: 'taxi', name: 'Driverless permit', cost: 1.4e6, weeks: 26, floor: 3, note: 'Buy driverless pods', icon: 'robot' },
  { id: 'turn', ind: 'airline', name: 'Faster turnarounds', cost: 160e3, weeks: 9, floor: 1, note: 'Half the time on the ground, so short routes fit in more flights', icon: 'timer' },
  { id: 'wifi', ind: 'airline', name: 'Free wifi', cost: 480e3, weeks: 10, floor: 1, note: 'Cabin +0.2 stars', icon: 'wifi-high' },
  { id: 'slim', ind: 'airline', name: 'Slimmer seats', cost: 900e3, weeks: 12, floor: 2, note: '4 % more seats', icon: 'armchair' },
  { id: 'wing', ind: 'airline', name: 'New wing tips', cost: 900e3, weeks: 14, floor: 2, note: '6 % less fuel', icon: 'airplane' },
  { id: 'alliance', ind: 'airline', name: 'Airline alliance', cost: 3e6, weeks: 20, floor: 3, note: 'Demand +12 % on every route', icon: 'globe-hemisphere-west' },
];
export const LAB = Object.fromEntries(LABS.map((l) => [l.id, l]));
