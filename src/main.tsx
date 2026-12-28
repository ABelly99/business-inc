import './ui/fonts.css';
import './ui/tokens.css';
import './ui/base.css';
import './ui/kit.css';
import './ui/screens.css';
import { render } from 'preact';
import { listen } from './app/install';
import { App } from './ui/app';

listen();
const root = document.getElementById('app') as HTMLElement;
root.textContent = '';
render(<App />, root);
// the check scripts in tools/ reach into the running game through this
if (__DEV__) void Promise.all([import('./app/state'), import('./app/play'), import('./app/go'), import('./app/city')]).then(([state, play, go, map]) => Object.assign(window, { dev: { state, play, go, map } }));
else if ('serviceWorker' in navigator) window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
