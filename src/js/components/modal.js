/**
 * modal.js — Componente Modal Dinâmico
 */

class Modal {
  /**
   * Abre um modal customizado
   * @param {Object} options 
   * @param {string} options.title - Título do modal
   * @param {string} options.content - HTML do corpo do modal
   * @param {string} [options.size] - 'sm', 'lg' ou normal
   * @param {Array} [options.buttons] - Botões do rodapé [{label, class, onClick, id}]
   * @param {Function} [options.onOpen] - Callback após abrir
   */
  static show(options) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    
    let sizeClass = '';
    if (options.size === 'sm') sizeClass = 'modal--sm';
    if (options.size === 'lg') sizeClass = 'modal--lg';

    let buttonsHtml = '';
    if (options.buttons && options.buttons.length > 0) {
      buttonsHtml = `<div class="modal__footer">
        ${options.buttons.map((b, i) => `
          <button type="${b.type || 'button'}" class="btn ${b.class || 'btn-secondary'}" id="modal-btn-${i}">
            ${b.label}
          </button>
        `).join('')}
      </div>`;
    }

    backdrop.innerHTML = `
      <div class="modal ${sizeClass}">
        <div class="modal__header">
          <div class="modal__title">${options.title}</div>
          <button type="button" class="btn btn-ghost btn-icon btn-close-modal">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        </div>
        <div class="modal__body" id="modalDynamicBody">
          ${options.content}
        </div>
        ${buttonsHtml}
      </div>
    `;

    document.body.appendChild(backdrop);
    window.i18n.translateDOM(backdrop);

    const close = () => {
      backdrop.remove();
    };

    // Events
    backdrop.querySelector('.btn-close-modal').addEventListener('click', close);
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });

    if (options.buttons) {
      options.buttons.forEach((b, i) => {
        const btnEl = backdrop.querySelector(`#modal-btn-${i}`);
        if (b.onClick) {
          btnEl.addEventListener('click', (e) => b.onClick(e, close, backdrop));
        } else {
          btnEl.addEventListener('click', close);
        }
      });
    }

    if (options.onOpen) {
      options.onOpen(backdrop, close);
    }

    return close;
  }
}

window.Modal = Modal;
