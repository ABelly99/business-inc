/** Every room and every sheet by name. */
import type { ComponentType } from 'preact';
import { AskSheet } from '../kit/ask';
import { PlaneSheet, RouteSheet } from './air';
import { BrandSheet, FoundSheet } from './found';
import { InboxRoom, LetterRoom } from './mail';
import { EconomySheet, LensSheet, MenuSheet, SwitchSheet } from './map';
import { PerkSheet } from './moments';
import { OpenRoom } from './open';
import { PapersRoom } from './paper';
import { HireSheet } from './people';
import { CarsSheet, PlaceRoom } from './place';
import { SettingsRoom } from './settings';
import { SiteSheet } from './site';
import { NewGameRoom, SlotsSheet } from './title';
import { WeekSheet } from './week';

type Screen = ComponentType<{ id?: string; arg?: string }>;
export const ROOMS: Record<string, Screen> = {
  new: NewGameRoom, open: OpenRoom, place: PlaceRoom, inbox: InboxRoom, letter: LetterRoom, papers: PapersRoom, settings: SettingsRoom,
};
export const SHEETS: Record<string, Screen> = {
  lens: LensSheet, menu: MenuSheet, switch: SwitchSheet, economy: EconomySheet, slots: SlotsSheet, site: SiteSheet, found: FoundSheet, brand: BrandSheet, ask: AskSheet, hire: HireSheet, cars: CarsSheet, route: RouteSheet,
  plane: PlaneSheet, week: WeekSheet, perk: PerkSheet,
};
