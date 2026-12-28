/** The illustrated room at the top of a screen. */
import type { Company, Unit } from '../../sim/types';

export function Scene(p: { unit?: Unit; c?: Company; plan?: string; site?: string; live?: boolean }) {
  return <div class="scene" data-kind={p.unit?.kind ?? p.plan} />;
}
