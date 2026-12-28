/** One question before something that cannot be undone or costs a lot. */
import { back, sheet } from '../../app/state';
import type { Glyph } from '../../data/glyphs';
import { Btn, type Kids } from './base';
import { Sheet } from './shell';

export interface Question {
  tone: string;
  title: string;
  sub?: Kids;
  body?: Kids;
  yes: string;
  no?: string;
  icon?: Glyph;
  bad?: boolean;
  /** return false to keep the question open */
  go: () => boolean | void;
}
let q: Question | null = null;
export function ask(x: Question) {
  q = x;
  sheet('ask', x.title);
}
export function AskSheet() {
  if (!q) return null;
  const x = q;
  return (
    <Sheet
      tone={x.tone} title={x.title} sub={x.sub}
      foot={
        <div class="two">
          <Btn kind="dark" onClick={back}>{x.no ?? 'Not now'}</Btn>
          <Btn kind={x.bad ? 'red' : 'accent'} icon={x.icon} onClick={() => { back(); x.go(); }}>{x.yes}</Btn>
        </div>
      }
    >
      {typeof x.body === 'string' ? <p class="dim">{x.body}</p> : x.body}
    </Sheet>
  );
}
