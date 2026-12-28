/** Every location you have, with the ones that need you first. */
import { useState } from 'preact/hooks';
import { troubled } from '../../app/city';
import { myUnits } from '../../app/play';
import { room, useGame } from '../../app/state';
import { hints } from '../../sim/advice';
import { score } from '../../sim/eval';
import { money } from '../../sim/say';
import type { Company, Game, Industry, Unit } from '../../sim/types';
import { Btn, cx, Empty, Icon, Li, Logo, Num, Seg, Stars } from '../kit/base';
import { Spark } from '../kit/charts';
import { areaName, KIND_ICON, placeName } from '../kit/parts';
import { Room } from '../kit/shell';
import { look } from '../../app/go';

/** One location in a list. `plain` leaves out the company sign where it is clear anyway. */
export function PlaceRow({ g, c, u, plain }: { g: Game; c: Company; u: Unit; plain?: boolean }) {
  const bad = troubled(g, c, u);
  const p = u.last?.profit ?? 0;
  const why = bad ? hints(g, c, u)[0]?.t : null;
  return (
    <Li go={false} onClick={() => room('place', u.id)} label={`${placeName(u)}, ${money(p)} last week${bad ? ', needs you' : ''}`}>
      {plain ? <Icon n={KIND_ICON[u.kind]} s={26} class={bad ? 'bad' : 'gold'} /> : <Logo c={c} s={40} />}
      <span class="grow">
        <b class="cut" style={{ display: 'block' }}>{placeName(u)}</b>
        <span class={cx('t13 cut', why ? 'bad' : 'dim')} style={{ display: 'block' }}>
          {u.build > 0 ? `Opens in ${u.build} ${u.build === 1 ? 'week' : 'weeks'}` : why ?? `${areaName(u.site)}${u.mgr ? `, ${u.mgr.name}` : ''}`}
        </span>
      </span>
      {u.build > 0 ? <Icon n="hammer" s={22} class="dim3" /> : (
        <>
          <Spark d={u.hist.slice(-20).map((h) => h.p)} w={50} h={26} tone={p < 0 ? 'bad' : 'good'} />
          <span class="right" style={{ minWidth: '58px' }}>
            <b class={cx('num t14', p < 0 && 'bad')} style={{ display: 'block' }}>{money(p)}</b>
            <Stars v={score(u)} s={10} />
          </span>
        </>
      )}
    </Li>
  );
}

const SORTS = [{ id: 'care', name: 'Needs you' }, { id: 'best', name: 'Best first' }, { id: 'worst', name: 'Worst first' }, { id: 'new', name: 'Newest' }] as const;
/** id = company, or everything you control */
export function PlacesRoom({ id }: { id?: string }) {
  const g = useGame();
  const [kind, setKind] = useState<Industry | 'all'>('all');
  const [sort, setSort] = useState<(typeof SORTS)[number]['id']>('care');
  const all = myUnits(g).filter((x) => !id || x.c.id === id);
  const kinds = (['coffee', 'hotel', 'taxi', 'airline'] as Industry[]).filter((k) => all.some((x) => x.u.kind === k));
  const list = all.filter((x) => kind === 'all' || x.u.kind === kind);
  const p = (u: Unit) => u.last?.profit ?? 0;
  const care = new Set(list.filter((x) => troubled(g, x.c, x.u)).map((x) => x.u.id));
  list.sort((a, b) => (sort === 'best' ? p(b.u) - p(a.u) : sort === 'worst' ? p(a.u) - p(b.u) : sort === 'new' ? b.u.opened - a.u.opened : +care.has(b.u.id) - +care.has(a.u.id) || p(b.u) - p(a.u)));
  const sum = list.reduce((t, x) => t + p(x.u), 0);
  return (
    <Room tone="r-city" title={id ? (g.cos[id]?.name ?? 'Places') : 'My places'} sub={all.length ? `${all.length} ${all.length === 1 ? 'location' : 'locations'}` : undefined}>
      <div class="pad">
        {!all.length ? (
          <Empty icon="storefront" title="Nothing open yet">
            <p>Every empire starts with one door.</p>
            <Btn icon="map-pin" onClick={() => look('free')}>Show free addresses</Btn>
          </Empty>
        ) : (
          <>
            <div class="lead">
              <div class="grow">
                <span class="t13 dim w6">Together last week</span>
                <div class={cx('t30 w8 num', sum < 0 && 'bad')}><Num v={sum} /></div>
              </div>
              {care.size > 0 && <span class="row t14 w6 bad" style={{ gap: '5px' }}><Icon n="warning" s={18} />{care.size} {care.size === 1 ? 'needs' : 'need'} you</span>}
            </div>
            {kinds.length > 1 && <Seg label="Kind" accent v={kind} onPick={setKind} items={[{ id: 'all' as Industry | 'all', name: 'All' }, ...kinds.map((k) => ({ id: k as Industry | 'all', name: <Icon n={KIND_ICON[k]} s={20} />, label: k }))]} />}
            {list.length > 2 && <Seg label="Order" v={sort} onPick={setSort} items={SORTS} />}
            <div class="list">{list.map(({ c, u }) => <PlaceRow key={u.id} g={g} c={c} u={u} plain={!!id} />)}</div>
          </>
        )}
      </div>
    </Room>
  );
}
