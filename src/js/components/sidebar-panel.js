/**
 * sidebar-panel.js — Componente de Painel Lateral Deslizante
 */

class SidebarPanel {
  /**
   * Mostra um painel lateral
   * @param {Object} options 
   * @param {string} options.title - Título do painel
   * @param {string} options.content - HTML do corpo
   * @param {string} [options.footer] - HTML do rodapé
   * @param {Function} [options.onOpen] - Callback
   */
  static show(options) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop'; // Reaproveita backdrop do modal
    backdrop.style.justifyContent = 'flex-end'; // Alinha à direita
    
    let footerHtml = '';
    if (options.footer) {
      footerHtml = `<div class="side-panel__footer">${options.footer}</div>`;
    }

    backdrop.innerHTML = `
      <div class="side-panel">
        <div class="side-panel__header">
          <div class="side-panel__title">${options.title}</div>
          <button type="button" class="btn btn-ghost btn-icon btn-close-panel">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        </div>
        <div class="side-panel__body">
          ${options.content}
        </div>
        ${footerHtml}
      </div>
    `;

    document.body.appendChild(backdrop);
    window.i18n.translateDOM(backdrop);

    const panel = backdrop.querySelector('.side-panel');

    const close = () => {
      panel.classList.add('closing');
      setTimeout(() => backdrop.remove(), 250); // Aguarda animação
    };

    backdrop.querySelector('.btn-close-panel').addEventListener('click', close);
    backdrop.addEventListener('mousedown', (e) => {
      if (e.target === backdrop) close();
    });

    if (options.onOpen) {
      options.onOpen(backdrop, close);
    }

    return close;
  }
}

window.SidebarPanel = SidebarPanel;
