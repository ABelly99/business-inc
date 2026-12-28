/** Whether the game runs from the home screen, and how to get it there. */
import { signal } from '@preact/signals';

interface InstallEvent extends Event {
  prompt(): Promise<unknown>;
}
/** Android browsers offer a real install dialog. */
export const offer = signal<InstallEvent | null>(null);
export const alone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export function listen() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer.value = e as InstallEvent;
  });
  window.addEventListener('appinstalled', () => {
    offer.value = null;
  });
}
export async function install() {
  const e = offer.value;
  offer.value = null;
  await e?.prompt();
}
