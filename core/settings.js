// Settings screen: show/hide tiles, test the alarm, reload, device info.
import { h, clear } from './dom.js';
import { wakeLockSupported } from './wakelock.js';

export const settings = {
  mount(el, ctx) {
    const list = h('div', { class: 'settings-list' });

    const renderTiles = () => {
      clear(list);
      const s = ctx.getSettings();
      const hidden = s.hidden || [];
      ctx.modules.forEach((m) => {
        const isHidden = hidden.indexOf(m.id) !== -1;
        list.appendChild(h('div', { class: 'settings-row' },
          h('span', { class: 'settings-label' }, `${m.icon}  ${m.title}`),
          h('button', {
            class: 'btn ' + (isHidden ? '' : 'btn-on'),
            onclick: () => {
              s.hidden = isHidden ? hidden.filter((id) => id !== m.id) : hidden.concat(m.id);
              ctx.saveSettings(s);
              renderTiles();
            },
          }, isHidden ? 'Hidden' : 'Shown')));
      });
    };
    renderTiles();

    const info = [
      ['Screen', `${window.innerWidth} × ${window.innerHeight}`],
      ['Home Screen app', navigator.standalone ? 'Yes' : 'No (open from the Home Screen icon)'],
      ['Wake lock', wakeLockSupported() ? 'Supported' : 'Not supported: set Auto-Lock to Never'],
    ];

    el.appendChild(h('div', { class: 'screen module-screen' },
      h('div', { class: 'topbar' },
        h('button', { class: 'home-btn', onclick: () => ctx.go('#/') }, '‹ Done'),
        h('div', { class: 'topbar-title' }, 'Settings')),
      h('div', { class: 'module-body settings' },
        h('h2', null, 'Tiles'),
        list,
        h('h2', null, 'Sound'),
        h('div', { class: 'settings-row' },
          h('span', { class: 'settings-label' }, 'Alarm sound'),
          h('button', { class: 'btn', onclick: () => ctx.alerts.show({ title: 'Test alarm', message: 'Turn the volume up if this is quiet.' }) }, 'Test')),
        h('h2', null, 'App'),
        h('div', { class: 'settings-row' },
          h('span', { class: 'settings-label' }, 'Load the latest version'),
          h('button', { class: 'btn', onclick: () => location.reload() }, 'Reload')),
        info.map(([k, v]) => h('div', { class: 'settings-row' },
          h('span', { class: 'settings-label' }, k),
          h('span', { class: 'muted' }, v))))));
  },
  unmount() {},
};
