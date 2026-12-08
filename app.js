const API_BASE = 'https://pokeapi.co/api/v2';
const MAX_DEX_ID = 1025;

const TYPE_STYLES = {
  normal:   { es: 'Normal',    bg: '#A8A77A', fg: '#141414' },
  fire:     { es: 'Fuego',     bg: '#EE8130', fg: '#FFFFFF' },
  water:    { es: 'Agua',      bg: '#6390F0', fg: '#FFFFFF' },
  electric: { es: 'Eléctrico', bg: '#F7D02C', fg: '#141414' },
  grass:    { es: 'Planta',    bg: '#7AC74C', fg: '#141414' },
  ice:      { es: 'Hielo',     bg: '#96D9D6', fg: '#141414' },
  fighting: { es: 'Lucha',     bg: '#C22E28', fg: '#FFFFFF' },
  poison:   { es: 'Veneno',    bg: '#A33EA1', fg: '#FFFFFF' },
  ground:   { es: 'Tierra',    bg: '#E2BF65', fg: '#141414' },
  flying:   { es: 'Volador',   bg: '#A98FF3', fg: '#FFFFFF' },
  psychic:  { es: 'Psíquico',  bg: '#F95587', fg: '#FFFFFF' },
  bug:      { es: 'Bicho',     bg: '#A6B91A', fg: '#141414' },
  rock:     { es: 'Roca',      bg: '#B6A136', fg: '#FFFFFF' },
  ghost:    { es: 'Fantasma',  bg: '#735797', fg: '#FFFFFF' },
  dragon:   { es: 'Dragón',    bg: '#6F35FC', fg: '#FFFFFF' },
  dark:     { es: 'Siniestro', bg: '#705746', fg: '#FFFFFF' },
  steel:    { es: 'Acero',     bg: '#B7B7CE', fg: '#141414' },
  fairy:    { es: 'Hada',      bg: '#D685AD', fg: '#141414' }
};

const CLASSIC_PRESETS = [
  { id: 1,   name: 'Bulbasaur',  icon: './assets/images/icons/1_bulbasaur.png' },
  { id: 4,   name: 'Charmander', icon: './assets/images/icons/4_charmander.png' },
  { id: 7,   name: 'Squirtle',   icon: './assets/images/icons/7_squirtle.png' },
  { id: 25,  name: 'Pikachu',    icon: './assets/images/icons/25_pikachu.png' },
  { id: 39,  name: 'Jigglypuff', icon: './assets/images/icons/39_jigglypuff.png' },
  { id: 41,  name: 'Zubat',      icon: './assets/images/icons/41_zubat.png' },
  { id: 52,  name: 'Meowth',     icon: './assets/images/icons/52_meowth.png' },
  { id: 54,  name: 'Psyduck',    icon: './assets/images/icons/54_psyduck.png' },
  { id: 133, name: 'Eevee',      icon: './assets/images/icons/133_eevee.png' },
  { id: 143, name: 'Snorlax',    icon: './assets/images/icons/143_snorlax.png' },
  { id: 144, name: 'Articuno',   icon: './assets/images/icons/144_articuno.png' },
  { id: 145, name: 'Zapdos',     icon: './assets/images/icons/145_zapdos.png' },
  { id: 146, name: 'Moltres',    icon: './assets/images/icons/146_moltres.png' },
  { id: 147, name: 'Dratini',    icon: './assets/images/icons/147_dratini.png' },
  { id: 151, name: 'Mew',        icon: './assets/images/icons/151_mew.png' }
];

const STAT_LABELS = [
  { key: 'hp',             label: 'HP' },
  { key: 'attack',         label: 'ATAQUE' },
  { key: 'defense',        label: 'DEFENSA' },
  { key: 'specialAttack',  label: 'ATQ. ESP.' },
  { key: 'specialDefense', label: 'DEF. ESP.' },
  { key: 'speed',          label: 'VELOCIDAD' }
];

// Estado de la aplicación
const state = {
  trainer: '',
  muted: false,
  shiny: false,
  currentPokemon: null,
  directory: [],
  memoryPokemon: new Map(),
  memoryChains: new Map(),
  activeToken: 0,
  deferredInstallPrompt: null
};

// Audio UI
const sfx = {
  boot: new Audio('./assets/audio/boot.wav'),
  select: new Audio('./assets/audio/select.wav'),
  favorite: new Audio('./assets/audio/favorite.wav'),
  cryPlayer: new Audio()
};

function playSfx(audioObj) {
  if (state.muted || !audioObj) return;
  try {
    audioObj.currentTime = 0;
    audioObj.play().catch(() => {});
  } catch (_) {}
}

// Utilidades de formato
function padId(id) {
  return '#' + String(id).padStart(4, '0');
}

function capitalize(str) {
  if (!str) return '';
  const clean = str.replace(/-/g, ' ');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function extractIdFromUrl(url) {
  if (!url) return -1;
  const parts = url.replace(/\/$/, '').split('/');
  return parseInt(parts[parts.length - 1], 10) || -1;
}

function cleanText(raw) {
  return (raw || '').replace(/[\n\f\r]+/g, ' ').replace(/\s+/g, ' ').trim();
}

// Persistencia LocalStorage
function favStorageKey() {
  return `pokedex_favs_${state.trainer.trim().toLowerCase()}`;
}

function getFavorites() {
  try {
    return JSON.parse(localStorage.getItem(favStorageKey()) || '[]');
  } catch (_) {
    return [];
  }
}

function saveFavorites(list) {
  localStorage.setItem(favStorageKey(), JSON.stringify(list));
}

function isFavorite(id) {
  return getFavorites().some((p) => p.id === id);
}

function readCachedPokemon(key) {
  const mem = state.memoryPokemon.get(String(key).toLowerCase());
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(`pkm_v2_${String(key).toLowerCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    cachePokemon(parsed);
    return parsed;
  } catch (_) {
    return null;
  }
}

function cachePokemon(pkm) {
  state.memoryPokemon.set(String(pkm.id), pkm);
  state.memoryPokemon.set(pkm.name.toLowerCase(), pkm);
  try {
    const serialized = JSON.stringify(pkm);
    localStorage.setItem(`pkm_v2_${pkm.id}`, serialized);
    localStorage.setItem(`pkm_v2_${pkm.name.toLowerCase()}`, serialized);
  } catch (_) {
    // Si localStorage se llena, mantenemos caché en memoria + Service Worker
  }
}

// Cliente PokéAPI
async function fetchPokemonData(query) {
  let key = String(query).trim().toLowerCase().replace(/^#/, '');
  if (/^\d+$/.test(key)) key = String(parseInt(key, 10));

  const cached = readCachedPokemon(key);
  if (cached) return cached;

  const pkmResp = await fetch(`${API_BASE}/pokemon/${encodeURIComponent(key)}`);
  if (pkmResp.status === 404) {
    throw new Error('No se encontró ese Pokémon en la Pokédex.');
  }
  if (!pkmResp.ok) {
    throw new Error(`Error HTTP ${pkmResp.status} al conectar con PokéAPI.`);
  }
  const pkmJson = await pkmResp.json();
  const id = pkmJson.id;

  // Especie (descripción en español + URL de evoluciones)
  let category = 'Pokémon';
  let description = 'Entrada oficial de la Pokédex Nacional.';
  let chainUrl = null;

  try {
    const spResp = await fetch(`${API_BASE}/pokemon-species/${id}`);
    if (spResp.ok) {
      const spJson = await spResp.json();
      const genusEs = (spJson.genera || []).find((g) => g.language.name === 'es');
      const genusEn = (spJson.genera || []).find((g) => g.language.name === 'en');
      category = (genusEs && genusEs.genus) || (genusEn && genusEn.genus) || 'Pokémon';

      const descEs = (spJson.flavor_text_entries || []).find((e) => e.language.name === 'es');
      const descEn = (spJson.flavor_text_entries || []).find((e) => e.language.name === 'en');
      description = cleanText((descEs && descEs.flavor_text) || (descEn && descEn.flavor_text) || description);

      chainUrl = spJson.evolution_chain ? spJson.evolution_chain.url : null;
    }
  } catch (_) {}

  // Cadena evolutiva
  let evolutions = [];
  if (chainUrl) {
    if (state.memoryChains.has(chainUrl)) {
      evolutions = state.memoryChains.get(chainUrl);
    } else {
      try {
        const chResp = await fetch(chainUrl);
        if (chResp.ok) {
          const chJson = await chResp.json();
          const visited = new Set();
          const steps = [];
          const walk = (node) => {
            if (!node || !node.species) return;
            const evoId = extractIdFromUrl(node.species.url);
            if (evoId > 0 && !visited.has(evoId)) {
              visited.add(evoId);
              steps.push({
                id: evoId,
                name: node.species.name,
                spriteUrl: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${evoId}.png`
              });
            }
            (node.evolves_to || []).forEach(walk);
          };
          walk(chJson.chain);
          evolutions = steps;
          state.memoryChains.set(chainUrl, steps);
        }
      } catch (_) {}
    }
  }

  const statsMap = { hp: 0, attack: 0, defense: 0, specialAttack: 0, specialDefense: 0, speed: 0 };
  (pkmJson.stats || []).forEach((s) => {
    const n = s.stat.name;
    if (n === 'hp') statsMap.hp = s.base_stat;
    else if (n === 'attack') statsMap.attack = s.base_stat;
    else if (n === 'defense') statsMap.defense = s.base_stat;
    else if (n === 'special-attack') statsMap.specialAttack = s.base_stat;
    else if (n === 'special-defense') statsMap.specialDefense = s.base_stat;
    else if (n === 'speed') statsMap.speed = s.base_stat;
  });

  const types = (pkmJson.types || [])
    .slice()
    .sort((a, b) => a.slot - b.slot)
    .map((t) => t.type.name);

  const abilities = (pkmJson.abilities || []).map((a) => {
    const label = capitalize(a.ability.name);
    return a.is_hidden ? `${label} (Oculta)` : label;
  });

  const official = pkmJson.sprites?.other?.['official-artwork'] || {};
  const artworkUrl =
    official.front_default ||
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  const shinyArtworkUrl =
    official.front_shiny ||
    `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;
  const cryUrl = pkmJson.cries?.latest || pkmJson.cries?.legacy || '';

  const pokemon = {
    id,
    name: pkmJson.name,
    types,
    weightKg: (pkmJson.weight || 0) / 10,
    heightM: (pkmJson.height || 0) / 10,
    stats: statsMap,
    abilities,
    category,
    description,
    artworkUrl,
    shinyArtworkUrl,
    cryUrl,
    evolutions
  };

  cachePokemon(pokemon);
  return pokemon;
}

async function loadDirectory() {
  try {
    const local = localStorage.getItem('pokedex_directory_v2');
    if (local) {
      state.directory = JSON.parse(local);
      renderDirectoryList('');
      updateNationalTabCount();
      return;
    }
  } catch (_) {}

  try {
    const resp = await fetch(`${API_BASE}/pokemon?limit=${MAX_DEX_ID}`);
    if (!resp.ok) return;
    const data = await resp.json();
    state.directory = (data.results || [])
      .map((item) => ({ id: extractIdFromUrl(item.url), name: item.name }))
      .filter((item) => item.id > 0)
      .sort((a, b) => a.id - b.id);
    localStorage.setItem('pokedex_directory_v2', JSON.stringify(state.directory));
    renderDirectoryList(document.getElementById('searchInput').value);
    updateNationalTabCount();
  } catch (_) {}
}

function updateNationalTabCount() {
  const btn = document.getElementById('nationalTabBtn');
  if (state.directory.length > 0) {
    btn.textContent = `🌐 (${state.directory.length})`;
  }
}

// Renderizado de UI
async function selectPokemon(query) {
  if (!query) return;
  const token = ++state.activeToken;
  const loader = document.getElementById('loadingSpinner');
  const artworkImg = document.getElementById('pkmArtwork');

  loader.textContent = 'ESCANEANDO...';
  loader.classList.remove('hidden');
  artworkImg.style.opacity = '0.35';
  playSfx(sfx.select);

  try {
    const pkm = await fetchPokemonData(query);
    if (token !== state.activeToken) return;
    state.currentPokemon = pkm;
    renderPokemon(pkm);
  } catch (err) {
    if (token !== state.activeToken) return;
    loader.textContent = err.message || 'Sin conexión';
    artworkImg.style.opacity = '0.15';
  }
}

function renderPokemon(pkm) {
  const loader = document.getElementById('loadingSpinner');
  const artworkImg = document.getElementById('pkmArtwork');

  document.getElementById('pkmId').textContent = padId(pkm.id);
  document.getElementById('pkmCategory').textContent = pkm.category;
  document.getElementById('pkmName').textContent = capitalize(pkm.name).toUpperCase();
  document.getElementById('pkmMetrics').textContent =
    `Altura: ${pkm.heightM.toFixed(1)} m  •  Peso: ${pkm.weightKg.toFixed(1)} kg`;
  document.getElementById('pkmDescription').textContent = pkm.description;

  const shinyBadge = document.getElementById('shinyBadge');
  shinyBadge.classList.toggle('hidden', !state.shiny);

  // Color ambiental según el tipo primario
  const primaryStyle = TYPE_STYLES[pkm.types[0]] || TYPE_STYLES.normal;
  document.documentElement.style.setProperty('--type-glow', primaryStyle.bg);

  // Badges de tipos
  const typesRow = document.getElementById('typesRow');
  typesRow.innerHTML = '';
  pkm.types.forEach((t) => {
    const st = TYPE_STYLES[t] || { es: t, bg: '#64748B', fg: '#FFFFFF' };
    const span = document.createElement('span');
    span.className = 'type-badge';
    span.style.backgroundColor = st.bg;
    span.style.color = st.fg;
    span.textContent = st.es;
    typesRow.appendChild(span);
  });

  // Imagen oficial (Normal o Shiny)
  const targetUrl = state.shiny && pkm.shinyArtworkUrl ? pkm.shinyArtworkUrl : pkm.artworkUrl;
  artworkImg.onload = () => {
    loader.classList.add('hidden');
    artworkImg.style.opacity = '1';
  };
  artworkImg.onerror = () => {
    loader.textContent = 'Imagen no disponible offline';
  };
  artworkImg.src = targetUrl;
  artworkImg.alt = capitalize(pkm.name);

  // Botón Grito oficial
  const cryBtn = document.getElementById('cryBtn');
  cryBtn.classList.toggle('hidden', !pkm.cryUrl);

  // Cadena evolutiva
  const evoStrip = document.getElementById('evoStrip');
  evoStrip.innerHTML = '';
  if (!pkm.evolutions || pkm.evolutions.length === 0) {
    evoStrip.innerHTML = '<span style="font-size:0.78rem;color:#94A3B8;">Sin evoluciones registradas</span>';
  } else {
    pkm.evolutions.forEach((step, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'evo-btn' + (step.id === pkm.id ? ' current' : '');
      btn.innerHTML = `<img src="${step.spriteUrl}" alt="" width="34" height="34" loading="lazy" /><span>${capitalize(step.name)}</span>`;
      btn.addEventListener('click', () => {
        if (step.id !== pkm.id) selectPokemon(step.id);
      });
      evoStrip.appendChild(btn);

      if (idx < pkm.evolutions.length - 1 && pkm.evolutions.length <= 3) {
        const arrow = document.createElement('span');
        arrow.className = 'evo-arrow';
        arrow.textContent = '→';
        evoStrip.appendChild(arrow);
      }
    });
  }

  // Estadísticas base
  const statsContainer = document.getElementById('statsBars');
  statsContainer.innerHTML = '';
  let total = 0;
  STAT_LABELS.forEach(({ key, label }) => {
    const val = pkm.stats[key] || 0;
    total += val;
    const pct = Math.min(100, Math.round((val / 255) * 100));
    let barColor = '#38BDF8';
    if (val < 55) barColor = '#F97316';
    else if (val < 85) barColor = '#FACC15';
    else if (val < 115) barColor = '#22C55E';

    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `
      <span class="stat-name">${label}</span>
      <span class="stat-val">${val}</span>
      <div class="stat-track">
        <div class="stat-fill" style="width:${pct}%;background:${barColor};"></div>
      </div>
    `;
    statsContainer.appendChild(row);
  });

  document.getElementById('bstTotal').textContent = `TOTAL: ${total}`;
  document.getElementById('abilitiesBox').textContent =
    'Habilidades: ' + (pkm.abilities.length ? pkm.abilities.join('  •  ') : 'Ninguna');

  refreshFavoritesUi();
}

function renderClassicsGrid() {
  const grid = document.getElementById('classicsGrid');
  grid.innerHTML = '';

  const randomTile = document.createElement('button');
  randomTile.type = 'button';
  randomTile.className = 'classic-tile random-tile';
  randomTile.innerHTML = `<img src="./assets/images/pokeball.png" alt="Azar" /><span>Azar</span>`;
  randomTile.addEventListener('click', selectRandomPokemon);
  grid.appendChild(randomTile);

  CLASSIC_PRESETS.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'classic-tile';
    btn.innerHTML = `<img src="${item.icon}" alt="${item.name}" /><span>${item.name}</span>`;
    btn.addEventListener('click', () => selectPokemon(item.id));
    grid.appendChild(btn);
  });
}

function renderDirectoryList(rawQuery) {
  const listEl = document.getElementById('directoryList');
  const q = (rawQuery || '').trim().toLowerCase().replace(/^#/, '');

  const matches = state.directory.filter((item) => {
    if (!q) return true;
    const idStr = String(item.id);
    const padded = idStr.padStart(4, '0');
    return item.name.includes(q) || idStr.startsWith(q) || padded === q;
  });

  // Renderizamos hasta 200 resultados inmediatos para máxima fluidez móvil
  const subset = matches.slice(0, 200);
  listEl.innerHTML = '';
  if (subset.length === 0) {
    listEl.innerHTML = '<div style="padding:12px;color:#94A3B8;font-size:0.85rem;">Presiona BUSCAR para consultar PokéAPI directamente.</div>';
    return;
  }

  const frag = document.createDocumentFragment();
  subset.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'list-item';
    btn.innerHTML = `<span>${capitalize(item.name)}</span><span class="item-id">${padId(item.id)}</span>`;
    btn.addEventListener('click', () => selectPokemon(item.id));
    frag.appendChild(btn);
  });
  listEl.appendChild(frag);
}

function refreshFavoritesUi() {
  const favs = getFavorites();
  const favTabBtn = document.getElementById('favTabBtn');
  favTabBtn.textContent = `★ (${favs.length})`;

  // Botón dock inferior
  const dockFavBtn = document.getElementById('btnFavToggle');
  const currentIsFav = state.currentPokemon && isFavorite(state.currentPokemon.id);
  dockFavBtn.classList.toggle('is-fav', Boolean(currentIsFav));
  dockFavBtn.textContent = currentIsFav ? '★ Favorito' : '☆ Favorito';

  // Chip favorito fijado en cabecera
  const pinnedText = document.getElementById('pinnedFavText');
  const pinnedSprite = document.getElementById('pinnedFavSprite');
  if (favs.length === 0) {
    pinnedText.textContent = '★ Ninguno';
    pinnedSprite.src = './assets/images/pokeball.png';
  } else {
    const latest = favs[0];
    pinnedText.textContent = `★ ${capitalize(latest.name)}`;
    pinnedSprite.src = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${latest.id}.png`;
  }

  // Lista pestaña favoritos
  const favList = document.getElementById('favoritesList');
  favList.innerHTML = '';
  if (favs.length === 0) {
    favList.innerHTML = '<div style="padding:12px;color:#94A3B8;font-size:0.85rem;">Aún no tienes favoritos guardados para este Entrenador.</div>';
    return;
  }

  favs.forEach((item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'list-item';
    btn.innerHTML = `<span>★ ${capitalize(item.name)}</span><span class="item-id">${padId(item.id)}</span>`;
    btn.addEventListener('click', () => selectPokemon(item.id));
    favList.appendChild(btn);
  });
}

function toggleCurrentFavorite() {
  if (!state.currentPokemon) return;
  const favs = getFavorites();
  const idx = favs.findIndex((f) => f.id === state.currentPokemon.id);
  if (idx >= 0) {
    favs.splice(idx, 1);
  } else {
    favs.unshift({ id: state.currentPokemon.id, name: state.currentPokemon.name });
  }
  saveFavorites(favs);
  playSfx(sfx.favorite);
  refreshFavoritesUi();
}

function stepPokemon(delta) {
  const currentId = state.currentPokemon ? state.currentPokemon.id : 25;
  let nextId = currentId + delta;
  if (nextId < 1) nextId = MAX_DEX_ID;
  if (nextId > MAX_DEX_ID) nextId = 1;
  selectPokemon(nextId);
}

function selectRandomPokemon() {
  const randomId = Math.floor(Math.random() * MAX_DEX_ID) + 1;
  selectPokemon(randomId);
}

function activateTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-panel').forEach((p) => {
    p.classList.toggle('active', p.id === tabId);
  });
}

function startTrainerSession(name) {
  state.trainer = name.trim();
  localStorage.setItem('pokedex_active_trainer', state.trainer);
  document.getElementById('trainerNameLabel').textContent = state.trainer;
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('pokedexApp').classList.remove('hidden');

  playSfx(sfx.boot);
  refreshFavoritesUi();
  loadDirectory();
  if (!state.currentPokemon) {
    selectPokemon(25);
  }
}

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  document.getElementById('clockLabel').textContent = `${hh}:${mm}`;
}

// Inicialización de eventos
document.addEventListener('DOMContentLoaded', () => {
  renderClassicsGrid();
  updateClock();
  setInterval(updateClock, 1000);

  const savedTrainer = localStorage.getItem('pokedex_active_trainer');
  if (savedTrainer) {
    document.getElementById('trainerInput').value = savedTrainer;
  }

  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = document.getElementById('trainerInput').value.trim();
    if (!val) return;
    startTrainerSession(val);
  });

  document.getElementById('trainerChip').addEventListener('click', () => {
    document.getElementById('pokedexApp').classList.add('hidden');
    document.getElementById('loginScreen').classList.remove('hidden');
    document.getElementById('trainerInput').focus();
  });

  document.getElementById('pinnedFavBtn').addEventListener('click', () => {
    const favs = getFavorites();
    if (favs.length > 0) selectPokemon(favs[0].id);
  });

  document.getElementById('muteBtn').addEventListener('click', () => {
    state.muted = !state.muted;
    document.getElementById('muteBtn').textContent = state.muted ? '🔇' : '🔊';
  });

  document.getElementById('cryBtn').addEventListener('click', () => {
    if (state.muted || !state.currentPokemon?.cryUrl) return;
    sfx.cryPlayer.src = state.currentPokemon.cryUrl;
    sfx.cryPlayer.volume = 0.7;
    sfx.cryPlayer.play().catch(() => {});
  });

  // Pestañas
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });

  // Buscador
  const searchInput = document.getElementById('searchInput');
  searchInput.addEventListener('input', () => {
    if (searchInput.value.trim()) activateTab('tab-national');
    renderDirectoryList(searchInput.value);
  });

  document.getElementById('searchForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const q = searchInput.value.trim();
    if (!q) return;
    selectPokemon(q);
    searchInput.blur();
  });

  // Controles Dock Inferior
  document.getElementById('btnPrev').addEventListener('click', () => stepPokemon(-1));
  document.getElementById('btnNext').addEventListener('click', () => stepPokemon(1));
  document.getElementById('btnRandom').addEventListener('click', selectRandomPokemon);
  document.getElementById('btnFavToggle').addEventListener('click', toggleCurrentFavorite);
  document.getElementById('btnShiny').addEventListener('click', () => {
    if (!state.currentPokemon) return;
    state.shiny = !state.shiny;
    renderPokemon(state.currentPokemon);
  });

  // Gestos táctiles Swipe Izquierda / Derecha sobre la pantalla del Pokémon
  let touchStartX = 0;
  let touchStartY = 0;
  const touchZone = document.getElementById('artworkTouchZone');
  touchZone.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
  }, { passive: true });

  touchZone.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].screenX - touchStartX;
    const dy = e.changedTouches[0].screenY - touchStartY;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) stepPokemon(1);
      else stepPokemon(-1);
    }
  }, { passive: true });

  // Atajos de teclado en escritorio
  document.addEventListener('keydown', (e) => {
    if (document.activeElement?.tagName === 'INPUT') return;
    if (document.getElementById('pokedexApp').classList.contains('hidden')) return;
    if (e.key === 'ArrowLeft') stepPokemon(-1);
    else if (e.key === 'ArrowRight') stepPokemon(1);
    else if (e.key.toLowerCase() === 'y' && state.currentPokemon) {
      state.shiny = !state.shiny;
      renderPokemon(state.currentPokemon);
    }
  });

  // Instalación PWA (Android / Chrome / iOS)
  const installBtn = document.getElementById('installBtn');
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

  if (isIos && !isStandalone) {
    installBtn.classList.remove('hidden');
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredInstallPrompt = e;
    installBtn.classList.remove('hidden');
  });

  installBtn.addEventListener('click', async () => {
    if (state.deferredInstallPrompt) {
      state.deferredInstallPrompt.prompt();
      await state.deferredInstallPrompt.userChoice;
      state.deferredInstallPrompt = null;
      installBtn.classList.add('hidden');
    } else if (isIos) {
      document.getElementById('iosInstallModal').classList.remove('hidden');
    }
  });

  document.getElementById('closeIosModalBtn').addEventListener('click', () => {
    document.getElementById('iosInstallModal').classList.add('hidden');
  });

  // Registro del Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
});
