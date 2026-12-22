import './game.css';
import { mountApp } from './app.js';

export function mount(root, api) {
  return mountApp(root, api);
}
