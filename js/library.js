import { EXERCISE_LIBRARY } from './config.js';
import { escapeHtml, openModal, showToast } from './utils.js';

let activeCategory = 'Todas';
let searchTerm = '';
let renderedOnce = false;

export function openExerciseModal(exercise) {
  if (!exercise) return;
  openModal({
    title: exercise.name,
    wide: true,
    html: `
      <span class="exercise-tag">${escapeHtml(exercise.tag)}</span>
      <p style="font-size:13.5px;color:var(--chalk-dust);margin:4px 0 14px;line-height:1.5;">
        ${escapeHtml(exercise.desc)}
      </p>
      <div class="video-container">
        <iframe
          src="https://www.youtube.com/embed/${escapeHtml(exercise.youtubeId)}?rel=0"
          title="${escapeHtml(exercise.name)}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>
    `
  });
}

export function openExerciseByName(name) {
  const clean = (name || '').trim().toLowerCase();
  if (!clean) {
    showToast('Escribe el nombre de un accesorio para buscarlo en la biblioteca.', 'info');
    return;
  }
  const found =
    EXERCISE_LIBRARY.find((e) => e.name.toLowerCase() === clean) ||
    EXERCISE_LIBRARY.find((e) => e.name.toLowerCase().includes(clean) || clean.includes(e.name.toLowerCase()));
  if (found) {
    openExerciseModal(found);
  } else {
    showToast(`"${name}" es un ejercicio personalizado (no está en la biblioteca base).`, 'info');
  }
}

export function renderLibrarySection(container) {
  if (!renderedOnce) {
    renderedOnce = true;
    const categories = ['Todas', ...new Set(EXERCISE_LIBRARY.map((e) => e.category))];
    container.innerHTML = `
      <div class="section-header">
        <h2>Biblioteca de Ejercicios Accesorios</h2>
        <p>Busca variantes técnicas, filtra por grupo y toca cualquier tarjeta para reproducir el video explicativo.</p>
      </div>
      <div class="library-toolbar">
        <input type="search" id="libSearchInput" placeholder="Buscar ejercicio (ej. Spoto, Pausa, Rumano)...">
        <div class="chips-wrap" id="libCategoryChips">
          ${categories
            .map(
              (c) =>
                `<button type="button" class="btn-chip ${c === activeCategory ? 'active' : ''}" data-lib-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="library-grid" id="libraryGrid"></div>
    `;

    container.querySelector('#libSearchInput').addEventListener('input', (e) => {
      searchTerm = e.target.value.trim().toLowerCase();
      paintCards(container);
    });

    container.querySelector('#libCategoryChips').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lib-cat]');
      if (!btn) return;
      activeCategory = btn.dataset.libCat;
      container.querySelectorAll('[data-lib-cat]').forEach((b) => {
        b.classList.toggle('active', b.dataset.libCat === activeCategory);
      });
      paintCards(container);
    });

    container.querySelector('#libraryGrid').addEventListener('click', (e) => {
      const card = e.target.closest('[data-ex-idx]');
      if (!card) return;
      const ex = EXERCISE_LIBRARY[parseInt(card.dataset.exIdx, 10)];
      openExerciseModal(ex);
    });
  }

  paintCards(container);
}

function paintCards(container) {
  const grid = container.querySelector('#libraryGrid');
  if (!grid) return;

  const filtered = EXERCISE_LIBRARY
    .map((ex, idx) => ({ ex, idx }))
    .filter(({ ex }) => {
      const catMatch = activeCategory === 'Todas' || ex.category === activeCategory;
      const textMatch =
        !searchTerm ||
        ex.name.toLowerCase().includes(searchTerm) ||
        ex.tag.toLowerCase().includes(searchTerm) ||
        ex.desc.toLowerCase().includes(searchTerm);
      return catMatch && textMatch;
    });

  if (!filtered.length) {
    grid.innerHTML = `<div class="calc-card" style="grid-column:1/-1;"><p style="margin:0;color:var(--chalk-dust);">No se encontraron ejercicios con ese filtro.</p></div>`;
    return;
  }

  grid.innerHTML = filtered
    .map(
      ({ ex, idx }) => `
    <div class="exercise-card" data-ex-idx="${idx}">
      <div>
        <span class="exercise-tag">${escapeHtml(ex.tag)}</span>
        <h4>${escapeHtml(ex.name)}</h4>
        <p>${escapeHtml(ex.desc)}</p>
      </div>
      <div class="video-container">
        <img src="${escapeHtml(ex.image)}" alt="${escapeHtml(ex.name)}" loading="lazy">
        <span class="video-play-badge" aria-hidden="true">&#9654;</span>
      </div>
    </div>`
    )
    .join('');
}
