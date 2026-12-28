/** Name, colour and symbol of a company, tried out on a drawn front. */
import { buzz } from '../../app/haptics';
import { sfx } from '../../audio/sound';
import { inkOn } from '../../city/atlas';
import { LOGO_GLYPHS } from '../../data/glyphs';
import type { Look } from '../../sim/actions';
import type { Sector } from '../../sim/types';
import { hex, Icon, IconBtn } from './base';
import { Shopfront } from './shopfront';

export const COLORS = [0xb5432f, 0xd9722e, 0xe3a93c, 0xf0c419, 0x7c8c3a, 0x2f7a55, 0x1f6f6c, 0x2a6fa8, 0x27406b, 0x5b4a8a, 0x9a3b63, 0xd46a78, 0x6b4632, 0x23262c, 0x7a828a, 0xe9e0cf];
const IDEAS: Partial<Record<Sector, string[]>> & { coffee: string[] } = {
  coffee: ['Lamplight Coffee', 'Odd Monday', 'Copper Cat', 'Slow Tuesday', 'North Window', 'Tin Roof Coffee', 'Good Stairs', 'Paper Boat', 'Left Lane Coffee', 'Seven Spoons', 'Quiet Kettle', 'Warm Corner', 'Small Thunder', 'Blue Ladder'],
  hotel: ['The Late Arrival', 'Garden & Ninth', 'Hotel Riverlight', 'The Good Pillow', 'Blue Curtain', 'Hotel Postcard', 'The Seventh Floor', 'Marlow House', 'Two Keys', 'The Long Weekend', 'Hotel Windowside', 'Quiet Hallway'],
  taxi: ['Yellowbird Cabs', 'Corner Cab', 'Five Blocks', 'Rain or Shine Cabs', 'Quick Left', 'Nightjar Cabs', 'Meter & Sons', 'Back Seat', 'Door to Door Cabs', 'Sunday Drivers', 'Green Wave Cabs', 'Last Train Home'],
  airline: ['Cloudline', 'Paperplane', 'Tern Air', 'Window Seat', 'Blue Hour Air', 'Second Sunrise', 'Northbound Air', 'Kite & Compass', 'Sparrow Air', 'Long Way Home', 'High Tide Air', 'Seventh Sky'],
  holding: ['Family Table', 'Long View Holding', 'Old Bridge Holding', 'Top Drawer Group', 'Patience & Partners', 'Upper Floor Group', 'Acorn & Oak', 'North Stair Holding', 'Keyring Group', 'Round Table Group'],
};
/** Choose name, colour and symbol. Used when founding and when rebranding. */
export function SignMaker({ look, set, kind = 'coffee' }: { look: Look; set: (l: Look) => void; kind?: Sector }) {
  const ideas = IDEAS[kind] ?? IDEAS.coffee;
  return (
    <div class="stack g3">
      <Shopfront look={look} kind={kind} />
      <div class="row">
        <input class="field grow" aria-label="Company name" placeholder="Name" maxLength={22} value={look.name} onInput={(e) => set({ ...look, name: (e.target as HTMLInputElement).value })} autocomplete="off" autocorrect="off" spellcheck={false} enterkeyhint="done" onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLElement).blur()} />
        <IconBtn n="dice-five" label="Another name" onClick={() => { sfx('pop'); set({ ...look, name: ideas[(ideas.indexOf(look.name) + 1 + Math.floor(Math.random() * 5)) % ideas.length] }); }} />
      </div>
      <div class="swatches" role="radiogroup" aria-label="Colour">
        {COLORS.map((c) => (
          <button type="button" key={c} role="radio" aria-checked={c === look.color} aria-label={`Colour ${hex(c)}`} style={{ background: hex(c), color: inkOn(c) }} onClick={() => { sfx('tab'); buzz('tap'); set({ ...look, color: c }); }}>
            {c === look.color && <Icon n="check" s={18} />}
          </button>
        ))}
      </div>
      <div class="glyphs" role="radiogroup" aria-label="Symbol">
        {LOGO_GLYPHS.map((n) => (
          <button type="button" key={n} role="radio" aria-checked={n === look.glyph} aria-label={n.replace(/-/g, ' ')} onClick={() => { sfx('tab'); buzz('tap'); set({ ...look, glyph: n }); }}>
            <Icon n={n} s={25} />
          </button>
        ))}
      </div>
    </div>
  );
}
