/* global config, i18n */
'use strict';

// localization
const localize = () => {
  document.documentElement.lang = i18n.lang();
  document.documentElement.dir = i18n.dir();
  [...document.querySelectorAll('[data-i18n]')].forEach(e => {
    if (e.dataset.i18nValue) {
      e.setAttribute(e.dataset.i18nValue, i18n.get(e.dataset.i18n));
    }
    else {
      e.textContent = i18n.get(e.dataset.i18n);
    }
  });
  // detailed descriptions, shown when hovering a setting
  [...document.querySelectorAll('[data-i18n-title]')].forEach(e => e.title = i18n.get(e.dataset.i18nTitle));
  for (const editor of Object.values(editors)) {
    editor.refreshText();
  }
};
i18n.ready.then(localize);

let statusTimer;
const showStatus = () => {
  const status = document.getElementById('status');
  status.textContent = i18n.get('options_msg');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    status.textContent = '';
  }, 750);
};

// reusable whitelist editor
const HOST_RE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/;

const normalizeHost = str => str
  .toLowerCase()
  .replace('http://', '')
  .replace('https://', '')
  .split('/')[0]
  .trim();

let sortOrder = 'az';
const editors = {};

function createHostListEditor(container, key, {onSave, onSortChange}) {
  let items = [];
  let errorKey = '';

  const addRow = document.createElement('div');
  addRow.className = 'host-list-add';

  const addInput = document.createElement('input');
  addInput.type = 'text';
  addInput.className = 'host-list-input';
  addInput.autocomplete = 'off';
  addInput.spellcheck = false;
  addInput.dataset.i18n = 'options_list_placeholder';
  addInput.dataset.i18nValue = 'placeholder';

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'host-list-add-btn';
  addBtn.dataset.i18n = 'options_list_add';

  addRow.append(addInput, addBtn);

  const errorEl = document.createElement('div');
  errorEl.className = 'host-list-error';
  errorEl.setAttribute('role', 'alert');
  errorEl.setAttribute('aria-live', 'polite');
  errorEl.hidden = true;

  const toolbar = document.createElement('div');
  toolbar.className = 'host-list-toolbar';

  const filterInput = document.createElement('input');
  filterInput.type = 'search';
  filterInput.className = 'host-list-filter';
  filterInput.autocomplete = 'off';
  filterInput.spellcheck = false;
  filterInput.dataset.i18n = 'options_list_filter';
  filterInput.dataset.i18nValue = 'placeholder';

  const sortSelect = document.createElement('select');
  sortSelect.className = 'host-list-sort';
  sortSelect.dataset.i18n = 'options_list_sort';
  sortSelect.dataset.i18nValue = 'aria-label';
  sortSelect.dataset.i18nTitle = 'options_list_sort';

  const optAz = document.createElement('option');
  optAz.value = 'az';
  optAz.dataset.i18n = 'options_list_sort_az';

  const optZa = document.createElement('option');
  optZa.value = 'za';
  optZa.dataset.i18n = 'options_list_sort_za';

  sortSelect.append(optAz, optZa);
  toolbar.append(filterInput, sortSelect);

  const listEl = document.createElement('ul');
  listEl.className = 'host-list-rows';

  container.append(addRow, errorEl, toolbar, listEl);

  const setError = i18nKey => {
    errorKey = i18nKey;
    if (errorKey) {
      errorEl.textContent = i18n.get(errorKey);
      errorEl.hidden = false;
      addInput.classList.add('invalid');
    }
    else {
      errorEl.textContent = '';
      errorEl.hidden = true;
      addInput.classList.remove('invalid');
    }
  };

  const render = () => {
    listEl.textContent = '';
    if (items.length === 0) {
      const li = document.createElement('li');
      li.className = 'host-list-empty';
      li.textContent = i18n.get('options_list_empty');
      listEl.append(li);
      return;
    }

    const query = filterInput.value.trim().toLowerCase();
    const dir = sortOrder === 'za' ? -1 : 1;
    const visible = items
      .map((host, index) => ({host, index}))
      .filter(({host}) => !query || host.toLowerCase().includes(query))
      .sort((a, b) => dir * a.host.localeCompare(b.host, undefined, {sensitivity: 'base'}));

    if (visible.length === 0) {
      const li = document.createElement('li');
      li.className = 'host-list-empty';
      li.textContent = i18n.get('options_list_no_match');
      listEl.append(li);
      return;
    }

    const removeLabel = i18n.get('options_list_remove');
    const frag = document.createDocumentFragment();
    for (const {host, index} of visible) {
      const li = document.createElement('li');
      li.className = 'host-list-row';

      const name = document.createElement('span');
      name.className = 'host-list-name';
      name.textContent = host;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'host-list-remove';
      btn.textContent = '×';
      btn.title = removeLabel;
      btn.setAttribute('aria-label', `${removeLabel} ${host}`);
      btn.addEventListener('click', () => {
        items.splice(index, 1);
        render();
        onSave(key, [...items]);
      });

      li.append(name, btn);
      frag.append(li);
    }
    listEl.append(frag);
  };

  const tryAdd = () => {
    const host = normalizeHost(addInput.value);
    if (!host) {
      setError('options_list_error_empty');
      addInput.focus();
      return;
    }
    if (HOST_RE.test(host) === false) {
      setError('options_list_error_invalid');
      addInput.focus();
      return;
    }
    if (items.some(h => h.toLowerCase() === host)) {
      setError('options_list_error_duplicate');
      addInput.focus();
      return;
    }
    setError('');
    items.push(host);
    addInput.value = '';
    render();
    onSave(key, [...items]);
  };

  addBtn.addEventListener('click', tryAdd);
  addInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      tryAdd();
    }
  });
  addInput.addEventListener('input', () => {
    if (errorKey) {
      setError('');
    }
  });
  filterInput.addEventListener('input', render);
  sortSelect.addEventListener('change', () => onSortChange(sortSelect.value));

  return {
    setItems(list) {
      items = Array.isArray(list) ? [...list] : [];
      setError('');
      filterInput.value = '';
      render();
    },
    getItems() {
      return [...items];
    },
    setSort(order) {
      sortSelect.value = order;
      render();
    },
    refreshText() {
      if (errorKey) {
        errorEl.textContent = i18n.get(errorKey);
      }
      render();
    }
  };
}

const saveListKey = (key, list) => {
  config.set({[key]: list}).then(showStatus);
};

const changeSort = value => {
  sortOrder = value === 'za' ? 'za' : 'az';
  for (const editor of Object.values(editors)) {
    editor.setSort(sortOrder);
  }
  config.set({'whitelist-sort': sortOrder});
};

for (const key of ['popup-hosts', 'top-hosts']) {
  editors[key] = createHostListEditor(document.getElementById(key), key, {
    onSave: saveListKey,
    onSortChange: changeSort
  });
}
// keep the editors in sync with changes made elsewhere (e.g. the "trust" button on a page)
config.changed((changes, area) => {
  for (const key of Object.keys(editors)) {
    if (key in changes && changes[key].newValue && area === (config.synced.includes(key) ? 'sync' : 'local')) {
      // skip echoes of this page's own saves
      if (JSON.stringify(changes[key].newValue) !== JSON.stringify(editors[key].getItems())) {
        editors[key].setItems(changes[key].newValue);
      }
    }
  }
});

// languages (each one is displayed in its own language)
for (const [locale, name] of Object.entries(i18n.locales)) {
  document.getElementById('locale').append(new Option(name, locale));
}

async function restore(defaults = false) {
  document.getElementById('user-styling').value = localStorage.getItem('user-styling') || '';

  // sync
  await config.sync();
  for (const key of config.synced) {
    const e = document.querySelector(`input[type=checkbox][value="${key}"]`);
    if (e) {
      e.checked = true;
    }
  }

  const prefs = defaults ? config : await config.get([
    'numbers', 'timeout', 'countdown', 'badge', 'badge-color', 'domain',
    'simulate-allow', 'focus-popup', 'popup-hosts',
    'block-page-redirection', 'block-page-redirection-same-origin',
    'block-page-redirection-hostnames', 'block-automated-redirection',
    'top-hosts', 'protocols', 'silent', 'default-action',
    'whitelist-mode', 'whitelist-sort', 'immediate-action', 'rules', 'placement', 'scope', 'width', 'locale'
  ]);

  document.getElementById('rules').value = JSON.stringify(prefs.rules, undefined, '  ');
  document.getElementById('numbers').value = prefs.numbers;
  document.getElementById('timeout').value = prefs.timeout;
  document.getElementById('countdown').value = prefs.countdown;
  document.getElementById('badge').checked = prefs.badge;
  document.getElementById('badge-color').value = prefs['badge-color'];
  document.getElementById('domain').checked = prefs.domain;
  document.getElementById('simulate-allow').checked = prefs['simulate-allow'];
  document.getElementById('focus-popup').checked = prefs['focus-popup'];
  document.getElementById('block-page-redirection').checked = prefs['block-page-redirection'];
  document.getElementById('block-page-redirection-same-origin').checked = prefs['block-page-redirection-same-origin'];
  document.getElementById('block-automated-redirection').checked = prefs['block-automated-redirection'];
  document.getElementById('block-page-redirection-hostnames').value =
    prefs['block-page-redirection-hostnames'].join(', ');
  sortOrder = prefs['whitelist-sort'] === 'za' ? 'za' : 'az';
  editors['popup-hosts'].setItems(prefs['popup-hosts']);
  editors['popup-hosts'].setSort(sortOrder);
  editors['top-hosts'].setItems(prefs['top-hosts']);
  editors['top-hosts'].setSort(sortOrder);
  document.getElementById('protocols').value = prefs.protocols.join(', ');
  document.getElementById('silent').value = prefs.silent.join(', ');
  document.getElementById('default-action').value = prefs['default-action'];
  document.getElementById('whitelist-mode').value = prefs['whitelist-mode'];
  document.getElementById('immediate-action').checked = prefs['immediate-action'];
  document.getElementById('placement').value = prefs['placement'];
  document.getElementById('scope').value = prefs['scope'].join(', ');
  document.getElementById('width').value = prefs['width'];
  document.getElementById('locale').value = prefs['locale'];
}

const prepare = str => str.split(/\s*,\s*/)
  .map(s => s.replace('http://', '').replace('https://', '').split('/')[0].trim())
  .filter((h, i, l) => h && l.indexOf(h) === i);

async function save() {
  // first update synced storage (use chrome.storage)
  config.synced = [...document.querySelectorAll('input[type=checkbox][name=synced]:checked')].map(e => e.value);
  await chrome.storage.local.set({
    synced: config.synced
  });

  const scopes = [];
  const patterns = document.getElementById('scope').value.split(/\s*,\s*/).filter((s, i, l) => {
    return s && l.indexOf(s) === i;
  });
  for (const pattern of patterns) {
    try {
      await chrome.scripting.registerContentScripts([{
        'id': 'test',
        'js': ['/data/inject/test.js'],
        'world': 'MAIN',
        'matches': [pattern]
      }]);
      scopes.push(pattern);
    }
    catch (e) {
      console.error('[Invalid Pattern for Scope]', pattern, e);
    }
    await chrome.scripting.unregisterContentScripts({
      ids: ['test']
    }).catch(() => {});
  }
  if (scopes.length === 0) {
    scopes.push('*://*/*');
  }

  const settings = {
    'width': Math.max(300, document.getElementById('width').value),
    'numbers': Math.max(1, document.getElementById('numbers').value),
    'timeout': Math.max(1, document.getElementById('timeout').value),
    'countdown': Math.max(0, document.getElementById('countdown').value),
    'badge': document.getElementById('badge').checked,
    'badge-color': document.getElementById('badge-color').value,
    'domain': document.getElementById('domain').checked,
    'simulate-allow': document.getElementById('simulate-allow').checked,
    'focus-popup': document.getElementById('focus-popup').checked,
    'block-page-redirection': document.getElementById('block-page-redirection').checked,
    'block-page-redirection-same-origin': document.getElementById('block-page-redirection-same-origin').checked,
    'block-automated-redirection': document.getElementById('block-automated-redirection').checked,
    'block-page-redirection-hostnames': prepare(document.getElementById('block-page-redirection-hostnames').value),
    'popup-hosts': editors['popup-hosts'].getItems(),
    'top-hosts': editors['top-hosts'].getItems(),
    'silent': prepare(document.getElementById('silent').value),
    'protocols': document.getElementById('protocols').value
      .split(/\s*,\s*/).filter(s => s && s.endsWith(':')),
    'default-action': document.getElementById('default-action').value,
    'whitelist-mode': document.getElementById('whitelist-mode').value,
    'whitelist-sort': sortOrder,
    'immediate-action': document.getElementById('immediate-action').checked,
    'placement': document.getElementById('placement').value,
    'scope': scopes,
    'locale': document.getElementById('locale').value
  };

  let orules = '';
  try {
    settings.rules = JSON.parse(document.getElementById('rules').value || '{}');
  }
  catch (e) {
    orules = document.getElementById('rules').value;
    alert('Cannot parse rules: ' + e.message);
  }

  localStorage.setItem('user-styling', document.getElementById('user-styling').value || '');

  config.set(settings).then(async () => {
    // apply the new language to this page right away
    if (settings.locale !== i18n.locale) {
      i18n.ready = i18n.load(settings.locale);
      await i18n.ready;
      localize();
    }
    showStatus();
    restore();
    if (orules) {
      setTimeout(() => {
        document.getElementById('rules').value = orules;
      }, 750);
    }
  });
}

document.addEventListener('DOMContentLoaded', () => restore());
document.getElementById('save').addEventListener('click', save);

// footnote links open the notes
document.addEventListener('click', e => {
  if (e.target.href && e.target.href.indexOf('#n') !== -1) {
    document.getElementById('notes').open = true;
  }
});

document.getElementById('reset').addEventListener('click', () => restore(true));
document.getElementById('export').addEventListener('click', () => {
  // get all stored prefs
  config.get([]).then(prefs => {
    const text = JSON.stringify(prefs, null, '\t');
    const blob = new Blob([text], {type: 'application/json'});
    const objectURL = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), {
      href: objectURL,
      type: 'application/json',
      download: 'popup-blocker-preferences.json'
    }).dispatchEvent(new MouseEvent('click'));
    setTimeout(() => URL.revokeObjectURL(objectURL));
  });
});
document.getElementById('import').addEventListener('click', () => {
  const fileInput = document.createElement('input');
  fileInput.style.display = 'none';
  fileInput.type = 'file';
  fileInput.accept = '.json';
  fileInput.acceptCharset = 'utf-8';

  document.body.appendChild(fileInput);
  fileInput.initialValue = fileInput.value;
  fileInput.onchange = readFile;
  fileInput.click();

  function readFile() {
    if (fileInput.value !== fileInput.initialValue) {
      const file = fileInput.files[0];
      if (file.size > 100e6) {
        return console.warn('The file is too large!');
      }
      const fReader = new FileReader();
      fReader.onloadend = event => {
        fileInput.remove();
        const json = JSON.parse(event.target.result);
        config.set(json).then(() => chrome.runtime.reload());
      };
      fReader.readAsText(file, 'utf-8');
    }
  }
});
// the original project's FAQ still documents every setting
const faq = 'https://webextension.org/listing/popup-blocker.html';

// version
document.getElementById('version').textContent = 'v' + chrome.runtime.getManifest().version;

// links
for (const a of [...document.querySelectorAll('[data-href]')]) {
  if (a.hasAttribute('href') === false) {
    a.href = faq + '#' + a.dataset.href;
  }
}
