const LS = {
  recipes: 'recipes_list',
  favorites: 'recipes_fav',
  fontScale: 'recipes_font_scale',
  theme: 'recipes_theme',
  photos: 'recipes_photos',
};

const recipeListEl = document.getElementById('recipe-list');
const emptyMsg = document.getElementById('empty-msg');
const searchInput = document.getElementById('search');
const categoriesEl = document.getElementById('categories');
const tabs = document.querySelectorAll('.tab');

const addOpen = document.getElementById('add-open');
const settingsOpen = document.getElementById('settings-open');
const settingsModal = document.getElementById('settings');
const settingsClose = document.getElementById('settings-close');
const fontMinus = document.getElementById('font-minus');
const fontPlus = document.getElementById('font-plus');
const fontValue = document.getElementById('font-value');
const themeToggle = document.getElementById('theme-toggle');
const exportBtn = document.getElementById('export-btn');
const importBtn = document.getElementById('import-btn');
const importInput = document.getElementById('import-input');

const view = document.getElementById('view');
const viewBack = document.getElementById('view-back');
const viewTitle = document.getElementById('view-title');
const viewFav = document.getElementById('view-fav');
const viewShare = document.getElementById('view-share');
const viewEdit = document.getElementById('view-edit');
const viewDelete = document.getElementById('view-delete');
const viewIngredients = document.getElementById('view-ingredients');
const servMinus = document.getElementById('serv-minus');
const servPlus = document.getElementById('serv-plus');
const servCount = document.getElementById('serv-count');
const stepPrev = document.getElementById('step-prev');
const stepNext = document.getElementById('step-next');
const stepCounter = document.getElementById('step-counter');
const stepText = document.getElementById('step-text');
const timerBox = document.getElementById('timer-box');
const timerDisplay = document.getElementById('timer-display');
const timerToggle = document.getElementById('timer-toggle');

const totalTimerDisplay = document.getElementById('total-timer-display');
const totalTimerToggle = document.getElementById('total-timer-toggle');
const totalTimerReset = document.getElementById('total-timer-reset');
const totalTimerMinus = document.getElementById('total-timer-minus');
const totalTimerPlus = document.getElementById('total-timer-plus');

const modal = document.getElementById('modal');
const modalTitle = document.getElementById('modal-title');
const rName = document.getElementById('r-name');
const rCategory = document.getElementById('r-category');
const rServings = document.getElementById('r-servings');
const rIngredients = document.getElementById('r-ingredients');
const rSteps = document.getElementById('r-steps');
const modalCancel = document.getElementById('modal-cancel');
const modalSave = document.getElementById('modal-save');

let recipes = loadJSON(LS.recipes, null) || [];
let favorites = new Set(loadJSON(LS.favorites, []));
let photos = loadJSON(LS.photos, {});
let filePhotos = {};

let current = null;
let currentServings = 4;
let currentTab = 'all';
let currentCategory = '';
let editingId = null;

let stepIndex = 0;
let timerInterval = null;
let timerLeft = 0;
let timerRunning = false;

let totalTimerInterval = null;
let totalTimerLeft = 0;
let totalTimerRunning = false;

function loadJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function saveJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}
function escapeHtml(s) {
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

async function loadFromFile() {
  try {
    const res = await fetch('recipes.json');
    if (!res.ok) return;
    const data = await res.json();
    const list = Array.isArray(data) ? data : (data.recipes || []);
    if (!Array.isArray(list) || list.length === 0) return;

    const existingIds = new Set(recipes.map(r => r.id));
    let added = false;

    list.forEach(r => {
      const id = r.id || uid();
      if (!existingIds.has(id)) {
        recipes.push({ ...r, id });
        added = true;
      }
    });

    if (added) saveJSON(LS.recipes, recipes);
  } catch (e) { console.warn(e); }
}

async function loadPhotosFromFile() {
  try {
    const res = await fetch('photos.json', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && typeof data === 'object') filePhotos = data;
  } catch (e) { console.warn(e); }
}

function applyFontScale(val) {
  const v = Math.min(160, Math.max(80, val));
  document.documentElement.style.setProperty('--font-scale', (v / 100).toString());
  if (fontValue) fontValue.textContent = v + '%';
  saveJSON(LS.fontScale, v);
}
function applyTheme(dark) {
  document.body.classList.toggle('dark', dark);
  if (themeToggle) {
    themeToggle.textContent = dark ? 'Вкл' : 'Выкл';
    themeToggle.classList.toggle('on', dark);
  }
  saveJSON(LS.theme, dark);
}

function renderCategories() {
  if (!categoriesEl) return;
  const cats = [...new Set(recipes.map(r => r.category).filter(Boolean))];
  categoriesEl.innerHTML = '';

  const all = document.createElement('button');
  all.className = 'cat-chip' + (currentCategory === '' ? ' active' : '');
  all.textContent = 'Все';
  all.onclick = () => { currentCategory = ''; renderCategories(); renderList(); };
  categoriesEl.appendChild(all);

  cats.forEach(c => {
    const b = document.createElement('button');
    b.className = 'cat-chip' + (currentCategory === c ? ' active' : '');
    b.textContent = c;
    b.onclick = () => { currentCategory = c; renderCategories(); renderList(); };
    categoriesEl.appendChild(b);
  });
}

function renderList() {
  if (!recipeListEl) return;
  const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
  let list = [...recipes];

  if (currentTab === 'fav') list = list.filter(r => favorites.has(r.id));
  if (currentCategory) list = list.filter(r => r.category === currentCategory);
  if (q) list = list.filter(r => r.name.toLowerCase().includes(q));

  if (list.length === 0) {
    recipeListEl.innerHTML = '';
    if (emptyMsg) emptyMsg.hidden = false;
    return;
  }
  if (emptyMsg) emptyMsg.hidden = true;
  recipeListEl.innerHTML = '';

  list.forEach(r => {
    const li = document.createElement('li');
    const isFav = favorites.has(r.id);
    const src = photos[r.id] || filePhotos[r.id];

    const thumbHtml = src
      ? `<div class="r-thumb"><img src="${src}" alt=""></div>`
      : '';

    li.innerHTML = `
      ${thumbHtml}
      <div class="r-main">
        <div class="r-name">${escapeHtml(r.name)}</div>
        <div class="r-meta">${escapeHtml(r.category || '')}${r.category ? ' · ' : ''}${(r.ingredients || []).length} ингр.</div>
      </div>
      <button class="r-fav ${isFav ? 'saved' : ''}" aria-label="В избранное">${isFav ? '★' : '☆'}</button>
    `;
    li.querySelector('.r-main').onclick = () => openRecipe(r);
    li.querySelector('.r-fav').onclick = (e) => {
      e.stopPropagation();
      toggleFav(r.id);
      renderList();
    };
    recipeListEl.appendChild(li);
  });
}

function toggleFav(id) {
  if (favorites.has(id)) favorites.delete(id);
  else favorites.add(id);
  saveJSON(LS.favorites, [...favorites]);
}

function openRecipe(r) {
  current = r;
  currentServings = r.servings || 4;
  stepIndex = 0;
  if (viewTitle) viewTitle.textContent = r.name;
  if (view) view.hidden = false;

  stopTotalTimer();
  totalTimerLeft = 0;
  formatTotalTimer();

  updateFavButton();
  renderIngredients();
  renderStep();
}

function updateFavButton() {
  if (!viewFav || !current) return;
  const isFav = favorites.has(current.id);
  viewFav.textContent = isFav ? '★' : '☆';
  viewFav.classList.toggle('saved', isFav);
}

function scaleIngredient(text, baseServings, newServings) {
  if (!baseServings || !newServings || baseServings === newServings) return text;
  const k = newServings / baseServings;
  return text.replace(/(\d+(?:[.,]\d+)?)/g, (m) => {
    const n = parseFloat(m.replace(',', '.'));
    const val = n * k;
    return Number.isInteger(val) ? val : val.toFixed(1).replace('.', ',');
  });
}

function renderIngredients() {
  if (!viewIngredients || !current) return;
  if (servCount) servCount.textContent = currentServings;
  const base = current.servings || 4;
  const ings = (current.ingredients || []).filter(Boolean);
  viewIngredients.innerHTML = '';
  if (ings.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'Ингредиенты не указаны';
    viewIngredients.appendChild(li);
    return;
  }
  ings.forEach(ing => {
    const li = document.createElement('li');
    li.textContent = scaleIngredient(ing, base, currentServings);
    viewIngredients.appendChild(li);
  });
}

function renderStep() {
  if (!stepText || !current) return;
  const steps = current.steps || [];
  if (steps.length === 0) {
    stepText.textContent = 'Нет шагов';
    if (stepCounter) stepCounter.textContent = '0 / 0';
    if (stepPrev) stepPrev.disabled = true;
    if (stepNext) stepNext.disabled = true;
    if (timerBox) timerBox.hidden = true;
    stopTimer();
    setTotalTimerVisible(true);
    return;
  }
  const step = steps[stepIndex];
  stepText.textContent = step.text;
  if (stepCounter) stepCounter.textContent = `${stepIndex + 1} / ${steps.length}`;
  if (stepPrev) stepPrev.disabled = stepIndex === 0;
  if (stepNext) stepNext.disabled = stepIndex === steps.length - 1;

  stopTimer();
  if (step.minutes && step.minutes > 0) {
    if (timerBox) timerBox.hidden = false;
    timerLeft = step.minutes * 60;
    updateTimerDisplay();
    if (timerToggle) timerToggle.textContent = 'Старт';
    setTotalTimerVisible(false);
  } else {
    if (timerBox) timerBox.hidden = true;
    setTotalTimerVisible(true);
  }
}

function setTotalTimerVisible(visible) {
  const totalSection = document.querySelector('.total-timer-section') ||
                       document.getElementById('total-timer-toggle')?.closest('section');
  if (totalSection) totalSection.hidden = !visible;
}

function updateTimerDisplay() {
  if (!timerDisplay) return;
  const m = Math.floor(timerLeft / 60).toString().padStart(2, '0');
  const s = Math.floor(timerLeft % 60).toString().padStart(2, '0');
  timerDisplay.textContent = `${m}:${s}`;
}
function stopTimer() {
  if (timerInterval) clearInterval(timerInterval);
  timerInterval = null;
  timerRunning = false;
}

function formatTotalTimer() {
  if (!totalTimerDisplay) return;
  const m = Math.floor(totalTimerLeft / 60).toString().padStart(2, '0');
  const s = Math.floor(totalTimerLeft % 60).toString().padStart(2, '0');
  totalTimerDisplay.textContent = `${m}:${s}`;
}
function stopTotalTimer() {
  if (totalTimerInterval) clearInterval(totalTimerInterval);
  totalTimerInterval = null;
  totalTimerRunning = false;
  if (totalTimerToggle) totalTimerToggle.textContent = 'Старт';
}
function startTotalTimer() {
  if (totalTimerRunning) return;
  if (totalTimerLeft <= 0) return;
  totalTimerRunning = true;
  if (totalTimerToggle) totalTimerToggle.textContent = 'Пауза';
  totalTimerInterval = setInterval(() => {
    totalTimerLeft -= 1;
    formatTotalTimer();
    if (totalTimerLeft <= 0) {
      stopTotalTimer();
      if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Готово!', { body: current ? current.name : '' });
      }
    }
  }, 1000);
}

function openModal(recipe = null) {
  if (!modal) return;
  editingId = recipe ? recipe.id : null;
  if (modalTitle) modalTitle.textContent = recipe ? 'Редактировать рецепт' : 'Новый рецепт';
  if (rName) rName.value = recipe ? recipe.name : '';
  if (rCategory) rCategory.value = recipe ? (recipe.category || '') : '';
  if (rServings) rServings.value = recipe ? (recipe.servings || 4) : 4;
  if (rIngredients) rIngredients.value = recipe ? (recipe.ingredients || []).join('\n') : '';
  if (rSteps) {
    rSteps.value = recipe
      ? (recipe.steps || []).map(s => (s.minutes ? `${s.minutes} мин | ${s.text}` : s.text)).join('\n')
      : '';
  }
  modal.hidden = false;
  if (rName) rName.focus();
}

function parseSteps(raw) {
  return raw.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const m = line.match(/^(\d+)\s*мин\s*\|\s*(.+)$/i);
    if (m) return { minutes: parseInt(m[1], 10), text: m[2].trim() };
    return { minutes: 0, text: line };
  });
}
function parseIngredients(raw) {
  return raw.split('\n').map(l => l.trim()).filter(Boolean);
}

if (addOpen) addOpen.onclick = () => openModal(null);
if (modalCancel) modalCancel.onclick = () => { if (modal) modal.hidden = true; };
if (modal) modal.onclick = (e) => { if (e.target === modal) modal.hidden = true; };

if (modalSave) modalSave.onclick = () => {
  const name = rName.value.trim();
  if (!name) { rName.focus(); return; }

  const recipe = {
    id: editingId || uid(),
    name,
    category: rCategory ? rCategory.value : '',
    servings: rServings ? (parseInt(rServings.value, 10) || 4) : 4,
    ingredients: parseIngredients(rIngredients ? rIngredients.value : ''),
    steps: parseSteps(rSteps ? rSteps.value : ''),
  };

  if (editingId) {
    const idx = recipes.findIndex(r => r.id === editingId);
    if (idx >= 0) recipes[idx] = recipe;
  } else {
    recipes.push(recipe);
  }
  saveJSON(LS.recipes, recipes);
  modal.hidden = true;
  editingId = null;
  renderCategories();
  renderList();
};

if (viewBack) viewBack.onclick = () => {
  stopTimer();
  stopTotalTimer();
  if (view) view.hidden = true;
  current = null;
};

if (viewFav) viewFav.onclick = () => {
  if (!current) return;
  toggleFav(current.id);
  updateFavButton();
  renderList();
};

if (viewShare) viewShare.onclick = async () => {
  if (!current) return;
  const url = location.origin + location.pathname + '?recipe=' + encodeURIComponent(current.id);
  const text = `${current.name}\n${url}`;
  try {
    if (navigator.share) await navigator.share({ title: current.name, text, url });
    else {
      await navigator.clipboard.writeText(text);
      alert('Ссылка скопирована');
    }
  } catch {}
};

if (viewEdit) viewEdit.onclick = () => { if (current) openModal(current); };

if (viewDelete) viewDelete.onclick = () => {
  if (!current) return;
  if (!confirm('Удалить рецепт «' + current.name + '»?')) return;
  recipes = recipes.filter(r => r.id !== current.id);
  favorites.delete(current.id);
  delete photos[current.id];
  saveJSON(LS.recipes, recipes);
  saveJSON(LS.favorites, [...favorites]);
  saveJSON(LS.photos, photos);
  stopTimer();
  stopTotalTimer();
  if (view) view.hidden = true;
  current = null;
  renderCategories();
  renderList();
};

if (servMinus) servMinus.onclick = () => { if (currentServings > 1) { currentServings -= 1; renderIngredients(); } };
if (servPlus) servPlus.onclick = () => { if (currentServings < 20) { currentServings += 1; renderIngredients(); } };

if (stepPrev) stepPrev.onclick = () => { if (stepIndex > 0) { stepIndex -= 1; renderStep(); } };
if (stepNext) stepNext.onclick = () => {
  const steps = current.steps || [];
  if (stepIndex < steps.length - 1) { stepIndex += 1; renderStep(); }
};

if (timerToggle) timerToggle.onclick = () => {
  if (timerRunning) { stopTimer(); timerToggle.textContent = 'Старт'; return; }
  if (timerLeft <= 0) return;
  timerRunning = true;
  timerToggle.textContent = 'Пауза';
  timerInterval = setInterval(() => {
    timerLeft -= 1;
    updateTimerDisplay();
    if (timerLeft <= 0) {
      stopTimer();
      timerToggle.textContent = 'Старт';
      if (navigator.vibrate) navigator.vibrate([300, 200, 300]);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Время вышло', { body: current ? current.name : '' });
      }
    }
  }, 1000);
};

if (totalTimerToggle) {
  totalTimerToggle.onclick = () => {
    if (totalTimerRunning) { stopTotalTimer(); return; }
    if (totalTimerLeft <= 0) {
      const minutes = parseInt(prompt('Сколько минут?', '30'), 10);
      if (!minutes || minutes <= 0) return;
      totalTimerLeft = minutes * 60;
      formatTotalTimer();
    }
    startTotalTimer();
  };
  if (totalTimerReset) totalTimerReset.onclick = () => { stopTotalTimer(); totalTimerLeft = 0; formatTotalTimer(); };
  if (totalTimerMinus) totalTimerMinus.onclick = () => { totalTimerLeft = Math.max(0, totalTimerLeft - 60); formatTotalTimer(); };
  if (totalTimerPlus) totalTimerPlus.onclick = () => { totalTimerLeft += 60; formatTotalTimer(); };
}

if (searchInput) searchInput.oninput = () => renderList();

tabs.forEach(tab => {
  tab.onclick = () => {
    tabs.forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentTab = tab.dataset.tab;
    renderList();
  };
});

if (settingsOpen) settingsOpen.onclick = () => { if (settingsModal) settingsModal.hidden = false; };
if (settingsClose) settingsClose.onclick = () => { if (settingsModal) settingsModal.hidden = true; };
if (settingsModal) settingsModal.onclick = (e) => { if (e.target === settingsModal) settingsModal.hidden = true; };

if (fontMinus) fontMinus.onclick = () => {
  const cur = parseInt(localStorage.getItem(LS.fontScale) || '100', 10);
  applyFontScale(cur - 10);
};
if (fontPlus) fontPlus.onclick = () => {
  const cur = parseInt(localStorage.getItem(LS.fontScale) || '100', 10);
  applyFontScale(cur + 10);
};
if (themeToggle) themeToggle.onclick = () => applyTheme(!document.body.classList.contains('dark'));

if (exportBtn) exportBtn.onclick = () => {
  const data = { recipes, favorites: [...favorites], photos };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'recipes-backup.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

if (importBtn) importBtn.onclick = () => { if (importInput) importInput.click(); };
if (importInput) importInput.onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data.recipes)) {
      recipes = data.recipes.map(r => ({ ...r, id: r.id || uid() }));
      saveJSON(LS.recipes, recipes);
    }
    if (Array.isArray(data.favorites)) {
      favorites = new Set(data.favorites);
      saveJSON(LS.favorites, [...favorites]);
    }
    if (data.photos && typeof data.photos === 'object') {
      photos = data.photos;
      saveJSON(LS.photos, photos);
    }
    renderCategories();
    renderList();
    if (settingsModal) settingsModal.hidden = true;
    alert('Импорт выполнен');
  } catch (err) {
    alert('Не удалось прочитать файл: ' + err.message);
  }
};

window.setRecipePhoto = function(recipeId, url) {
  photos[recipeId] = url;
  saveJSON(LS.photos, photos);
  if (current && current.id === recipeId) renderPhoto();
};

async function init() {
  await loadFromFile();
  await loadPhotosFromFile();

  const savedScale = parseInt(localStorage.getItem(LS.fontScale) || '100', 10);
  applyFontScale(savedScale);
  applyTheme(localStorage.getItem(LS.theme) === 'true');

  const params = new URLSearchParams(location.search);
  const rid = params.get('recipe');
  if (rid) {
    const r = recipes.find(x => x.id === rid);
    if (r) setTimeout(() => openRecipe(r), 100);
  }

  formatTotalTimer();
  renderCategories();
  renderList();
}

init();
