import './game.css';
import { mountGame } from './play.js';

export function mount(root, api) {
  let dev = null;
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    const name = params.get('marbles') || params.get('run');
    if (name) dev = { name, at: params.get('at') };
  }
  return mountGame(root, { ...api, dev });
}
