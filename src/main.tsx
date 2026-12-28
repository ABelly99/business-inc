import './ui/fonts.css';
import './ui/tokens.css';
import './ui/base.css';
import './ui/kit.css';
import './ui/screens.css';
import { render } from 'preact';
import { App } from './ui/app';

const root = document.getElementById('app') as HTMLElement;
root.textContent = '';
render(<App />, root);
if (!__DEV__ && 'serviceWorker' in navigator) window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
