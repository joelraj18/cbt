// The round "Talk it through" button in the corner of every page. It opens the CBT companion and hides itself
// there (and when printing). It sits in its own small landmark so screen-reader users can find it too.
import { html } from '../core/dom.js';
import { faceSVG } from './face.js';

export function initChatFab() {
  if (document.querySelector('.chat-fab')) return;
  const box = document.createElement('aside');
  box.className = 'chat-fab-box no-print';
  box.setAttribute('aria-label', 'CBT companion');
  box.innerHTML = String(html`<a class="chat-fab" href="#/chat" aria-label="Talk it through with the CBT companion"><span class="chat-fab-icon" aria-hidden="true">${faceSVG({ mood: 'idle', still: true })}</span><span class="chat-fab-label">Talk it through</span></a>`);
  document.body.append(box);
  const sync = () => { box.hidden = /^#\/chat(\?|$)/.test(location.hash); };
  window.addEventListener('hashchange', sync);
  sync();
}
