/**
 * confirm-dialog.js — Diálogo de confirmação usando o Modal Base
 */

class ConfirmDialog {
  /**
   * Mostra um diálogo de confirmação
   * @param {Object} options 
   * @param {string} options.title 
   * @param {string} options.message 
   * @param {string} [options.confirmText='Confirmar']
   * @param {string} [options.cancelText='Cancelar']
   * @param {string} [options.confirmClass='btn-danger']
   * @returns {Promise<boolean>} Resolve com true se confirmado
   */
  static show(options) {
    return new Promise((resolve) => {
      let resolved = false;

      const t = window.i18n.t.bind(window.i18n);

      Modal.show({
        title: options.title || t('common.confirm'),
        size: 'sm',
        content: `<p style="color:var(--text-secondary);font-size:var(--text-base);">${options.message}</p>`,
        buttons: [
          {
            label: options.cancelText || t('common.cancel'),
            class: 'btn-ghost',
            onClick: (e, close) => {
              if (!resolved) {
                resolved = true;
                resolve(false);
                close();
              }
            }
          },
          {
            label: options.confirmText || t('common.confirm'),
            class: options.confirmClass || 'btn-danger',
            onClick: (e, close) => {
              if (!resolved) {
                resolved = true;
                resolve(true);
                close();
              }
            }
          }
        ],
        onOpen: (backdrop, close) => {
          // Se fechar no X ou clicando fora, resolve false
          const originalClose = close;
          backdrop.querySelector('.btn-close-modal').addEventListener('click', () => {
            if (!resolved) {
              resolved = true;
              resolve(false);
            }
          });
          backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop && !resolved) {
              resolved = true;
              resolve(false);
            }
          });
        }
      });
    });
  }
}

window.ConfirmDialog = ConfirmDialog;
