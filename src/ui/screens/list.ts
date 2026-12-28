/** Every room and every sheet by name. */
import type { ComponentType } from 'preact';
import { AskSheet } from '../kit/ask';
import { PlaneSheet, RouteSheet } from './air';
import { BidSheet, CompanyRoom, MergeSheet, OfferSheet, PartSheet, ProposeSheet, TradeSheet, TycoonSheet, UnderSheet } from './company';
import { CareerRoom } from './career';
import { BankRoom, CashSheet, LoanSheet, RepaySheet, SharesSheet } from './finance';
import { EmpireRoom, RanksRoom } from './empire';
import { BrandSheet, FoundSheet } from './found';
import { GiftSheet, HomeRoom, ItemSheet } from './home';
import { ExecSheet, HqRoom, MoveSheet } from './hq';
import { InboxRoom, LetterRoom } from './mail';
import { EconomySheet, LensSheet, MenuSheet, SwitchSheet } from './map';
import { DealsRoom, IpoSheet, MarketRoom } from './market';
import { PerkSheet } from './moments';
import { OpenRoom } from './open';
import { PapersRoom } from './paper';
import { HireSheet } from './people';
import { CarsSheet, PlaceRoom } from './place';
import { PlacesRoom } from './places';
import { SettingsRoom } from './settings';
import { SiteSheet } from './site';
import { NewGameRoom, SlotsSheet } from './title';
import { WeekSheet } from './week';
import { VowSheet } from './year';

type Screen = ComponentType<{ id?: string; arg?: string }>;
export const ROOMS: Record<string, Screen> = {
  new: NewGameRoom, open: OpenRoom, place: PlaceRoom, inbox: InboxRoom, letter: LetterRoom, papers: PapersRoom, settings: SettingsRoom, places: PlacesRoom, hq: HqRoom, bank: BankRoom, company: CompanyRoom, market: MarketRoom, deals: DealsRoom, empire: EmpireRoom, ranks: RanksRoom, home: HomeRoom, career: CareerRoom,
};
export const SHEETS: Record<string, Screen> = {
  lens: LensSheet, menu: MenuSheet, switch: SwitchSheet, economy: EconomySheet, slots: SlotsSheet, site: SiteSheet, found: FoundSheet, brand: BrandSheet, ask: AskSheet, hire: HireSheet, cars: CarsSheet, route: RouteSheet,
  plane: PlaneSheet, week: WeekSheet, vow: VowSheet, perk: PerkSheet, move: MoveSheet, exec: ExecSheet, loan: LoanSheet, repay: RepaySheet, cash: CashSheet, shares: SharesSheet, tycoon: TycoonSheet, trade: TradeSheet, bid: BidSheet, offer: OfferSheet, propose: ProposeSheet, part: PartSheet, under: UnderSheet, merge: MergeSheet, ipo: IpoSheet, item: ItemSheet, gift: GiftSheet,
};
