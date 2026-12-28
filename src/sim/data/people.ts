/** Names, characters and the people who already own New York. */
export const FIRST = `Ada Amara Ana Andre Anton Arlo Asha Ben Bianca Bruno Camille Carla Cedric Chloe Clara Cole Dana Dara Dev Diego Dina Elena Eli Elsa Emeka Emil Esme Farah Felix Finn Flora Frida Gia Gus Hana Hugo Ida Imani Ines Isak Ivy Jada Jamal Jonas Joy Jules June Kai Kaya Keiko Kofi Lara Lena Leo Lila Linus Lucia Mae Maja Malik Marco Mara Mateo Maya Milo Mina Nadia Naomi Nia Nico Nils Noor Nora Olive Omar Oscar Otto Pablo Paloma Petra Priya Quinn Rafa Reem Remy Rhea Rosa Ruben Runa Samir Sana Selma Shay Silas Simone Sofia Soren Suki Tara Tariq Theo Tilda Tomas Uma Vera Viktor Wanda Wren Yara Yusuf Zadie Zoe`.split(' ');
export const LAST = `Abara Adler Aguilar Akande Almeida Anders Arora Bakker Baptiste Bauer Bell Benitez Berg Bianchi Boateng Brandt Calloway Cardoso Castillo Chandra Chen Cohen Cruz Dahl Davies Delgado Demir Diallo Dubois Duarte Ekström Endo Eriksen Falk Farouk Ferrari Fischer Fontaine Gallo Garcia Grant Greco Gupta Haddad Hansen Hart Hassan Hayashi Hoang Holm Ibarra Ito Ivanov Jansen Jha Kamara Kaplan Kato Keller Khan Kim Klein Kovac Laurent Lindqvist Lopez Lund Mancini Marin Mbeki Mendes Meyer Mori Moreau Nakamura Ndiaye Novak Obi Okafor Oliveira Olsen Ortega Osei Park Patel Pereira Petrov Quist Rahman Ramos Reyes Ricci Rossi Roth Russo Sato Schmidt Silva Singh Sokolov Sorensen Stein Tanaka Torres Tran Varga Vega Vogel Wagner Weiss Winter Wolf Yamada Yilmaz Zhang Ziegler`.split(' ');

export interface Trait {
  name: string;
  note: string;
  /** effects on the location while this person runs it */
  fx: Record<string, number>;
  /** loyalty: positive stays longer */
  stay: number;
}
export const TRAITS: Record<string, Trait> = {
  thrifty: { name: 'Penny-wise', note: 'Goods cost 4 % less', fx: { goods: 0.04 }, stay: 0 },
  host: { name: 'Born host', note: 'Better service', fx: { service: 0.35 }, stay: 0 },
  exact: { name: 'Perfectionist', note: 'Better product', fx: { product: 0.35 }, stay: -0.05 },
  loud: { name: 'Talks to everyone', note: 'More people know the place', fx: { aw: 0.07 }, stay: 0 },
  coach: { name: 'Coach', note: 'The team learns faster', fx: { skill: 0.08 }, stay: 0.05 },
  loyal: { name: 'Loyal', note: 'Rarely leaves', fx: {}, stay: 0.3 },
  hungry: { name: 'Ambitious', note: 'Learns fast, moves on sooner', fx: { service: 0.1, product: 0.1 }, stay: -0.2 },
  calm: { name: 'Steady hand', note: 'A calm, tidy place', fx: { mood: 0.25 }, stay: 0.12 },
  taste: { name: 'Good taste', note: 'The place looks better', fx: { mood: 0.35 }, stay: -0.03 },
  grump: { name: 'Grumpy genius', note: 'Great product, colder service', fx: { product: 0.6, service: -0.25 }, stay: 0 },
};
export const TRAIT_IDS = Object.keys(TRAITS);

export const ROLES: Record<string, { name: string; short: string; note: string; main: 'people' | 'product' | 'promo' | 'numbers'; icon: string }> = {
  manager: { name: 'Manager', short: 'Manager', note: 'Runs one location', main: 'people', icon: 'user' },
  coo: { name: 'Operations chief', short: 'Operations', note: 'Staff, upkeep and managers in every location', main: 'people', icon: 'gear-six' },
  cfo: { name: 'Finance chief', short: 'Finance', note: 'Prices, loans and spare cash', main: 'numbers', icon: 'chart-donut' },
  cmo: { name: 'Marketing chief', short: 'Marketing', note: 'Campaigns and local promotion', main: 'promo', icon: 'megaphone' },
  cpo: { name: 'Product chief', short: 'Product', note: 'What you sell and what comes next', main: 'product', icon: 'lightbulb' },
  cdo: { name: 'Expansion chief', short: 'Expansion', note: 'Finds and opens new locations', main: 'numbers', icon: 'map-pin' },
  ceo: { name: 'Chief executive', short: 'Chief executive', note: 'Runs the whole company for you', main: 'numbers', icon: 'crown-simple' },
};
