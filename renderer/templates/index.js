import * as stacks from './stacks.js';
import * as type from './type.js';
import * as book from './book.js';
import * as chat from './chat.js';
import * as scenes from './scenes.js';

// Order here is the order shown in the gallery and the tray menu.
const ORDER = [
  stacks.rough, stacks.lime, stacks.noir, stacks.fein, book.book, chat.chat, scenes.eye, scenes.orbit,
  type.giant, stacks.frost, stacks.neon, stacks.bubblegum, type.mega, type.sentence, scenes.arc, scenes.polaroid,
  chat.inline, chat.inlineDark, scenes.map, stacks.navy, stacks.cream, stacks.rose, stacks.violet, stacks.midnight,
  type.cobalt, type.punch, book.ink, book.redline,
];

export const TEMPLATES = Object.fromEntries(ORDER.map(t => [t.id, t]));
export const TEMPLATE_LIST = ORDER.map(t => ({ id: t.id, name: t.name }));
