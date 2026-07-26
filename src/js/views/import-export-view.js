/**
 * import-export-view.js — Tela de Importação e Exportação (Cofre Senha)
 */

window.ImportExportView = {
  init(app) {
    this.app = app;
  },

  async render() {
    return `
      <div class="page" style="max-width: 800px; margin: 0 auto;">
        <div class="page-header">
          <div>
            <h1 class="page-title" data-i18n="import_export.title">Importar / Exportar</h1>
            <p class="page-subtitle">Gerencie seus backups criptografados com segurança.</p>
          </div>
        </div>

        <div style="display:flex; flex-direction:column; gap:var(--space-6);">
          
          <!-- Exportar -->
          <div class="card">
            <h3 class="section-title" data-i18n="import_export.export_title">Exportar Dados</h3>
            <p class="text-secondary" style="margin-bottom:var(--space-4);" data-i18n="import_export.export_desc">
              Exporte todos os seus dados em um arquivo seguro e criptografado (.cofresenha).
            </p>
            <div class="auth-info-box" style="margin-bottom:var(--space-4);">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
              <span data-i18n="import_export.export_includes"></span>
            </div>
            <button class="btn btn-primary" id="btnExport">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
              <span data-i18n="import_export.export_btn">Exportar backup</span>
            </button>
          </div>

          <!-- Importar -->
          <div class="card">
            <h3 class="section-title" data-i18n="import_export.import_title">Importar Dados</h3>
            <p class="text-secondary" style="margin-bottom:var(--space-4);" data-i18n="import_export.import_desc">
              Importe um backup anterior do Cofre Senha.
            </p>
            <div class="auth-info-box" style="margin-bottom:var(--space-4); background:var(--warning-bg); border-color:var(--warning);">
              <svg viewBox="0 0 24 24" fill="currentColor" style="color:var(--warning)"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>
              <span data-i18n="import_export.import_warning"></span>
            </div>
            <button class="btn btn-secondary" id="btnImport">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z"/></svg>
              <span data-i18n="import_export.import_btn">Selecionar arquivo</span>
            </button>
          </div>

        </div>
      </div>
    `;
  },

  afterRender() {
    this.bindEvents();
  },

  bindEvents() {
    // ─── Exportar ─────────────────────────────────────────────────────────
    document.getElementById('btnExport').addEventListener('click', async () => {
      // Pede credenciais para confirmação da exportação
      const creds = await this.promptCredentialsForExport();
      if (!creds) return;

      // Chama a API de exportação de backup
      const res = await window.api.backup.export(creds.masterPassword, creds.uniqueCode);
      if (res && res.success) {
        if (window.Toast) window.Toast.success(window.i18n.t('import_export.success_export'));
      } else if (res && !res.cancelled) {
        if (window.Toast) window.Toast.error(window.i18n.t('import_export.error_export'));
      }
    });

    // ─── Importar ─────────────────────────────────────────────────────────
    document.getElementById('btnImport').addEventListener('click', async () => {
      // Pede código único e senha mestre do arquivo de backup
      const creds = await this.promptCredentialsForImport();
      if (!creds) return;

      // Chama a API de importação (o sistema abrirá a caixa de diálogo de arquivo)
      const importRes = await window.api.backup.import(
        creds.masterPassword,
        creds.uniqueCode,
        'replace'
      );

      if (importRes && importRes.success) {
        if (window.Toast) window.Toast.success(window.i18n.t('import_export.success_import'));
        if (this.app) this.app.reloadSettings();
      } else if (importRes && !importRes.cancelled) {
        if (window.Toast) window.Toast.error(window.i18n.t('auth.invalid_credentials'));
      }
    });
  },

  promptCredentialsForExport() {
    return new Promise(resolve => {
      let resolved = false;
      const t = window.i18n.t.bind(window.i18n);
      
      window.Modal.show({
        title: t('common.confirm_identity'),
        size: 'sm',
        content: `
          <p class="text-secondary text-sm" style="margin-bottom:var(--space-4);">${t('import_export.credentials_required')}</p>
          <div class="form-group" style="margin-bottom:var(--space-3);">
            <label class="form-label">${t('import_export.master_password_label')}</label>
            <input type="password" class="input" id="expMaster" required>
          </div>
          <div class="form-group">
            <label class="form-label">${t('import_export.unique_code_label')}</label>
            <input type="text" class="input" id="expCode" required>
          </div>
        `,
        buttons: [
          { label: t('common.cancel'), class: 'btn-ghost' },
          { label: t('common.confirm'), class: 'btn-primary', onClick: async (e, close, bd) => {
              const mp = bd.querySelector('#expMaster').value;
              const uc = bd.querySelector('#expCode').value.trim();
              if (!mp || !uc) return;
              
              resolved = true;
              resolve({ masterPassword: mp, uniqueCode: uc });
              close();
          }}
        ],
        onOpen: (bd, close) => {
          const inp = bd.querySelector('#expMaster');
          if (inp) inp.focus();
          const closeBtn = bd.querySelector('.btn-close-modal');
          if (closeBtn) closeBtn.addEventListener('click', () => { if(!resolved) resolve(null); });
          bd.addEventListener('click', (e) => { if(e.target===bd && !resolved) resolve(null); });
        }
      });
    });
  },

  promptCredentialsForImport() {
    return new Promise(resolve => {
      let resolved = false;
      const t = window.i18n.t.bind(window.i18n);
      
      window.Modal.show({
        title: t('import_export.import_title'),
        size: 'sm',
        content: `
          <p class="text-secondary text-sm" style="margin-bottom:var(--space-4);">
            Digite o Código Único e a Senha Mestre do backup.
          </p>
          <div class="form-group" style="margin-bottom:var(--space-3);">
            <label class="form-label">${t('import_export.unique_code_label')}</label>
            <input type="text" class="input" id="impCode" required>
          </div>
          <div class="form-group">
            <label class="form-label">${t('import_export.master_password_label')}</label>
            <input type="password" class="input" id="impMaster" required>
          </div>
        `,
        buttons: [
          { label: t('common.cancel'), class: 'btn-ghost' },
          { label: t('import_export.replace'), class: 'btn-danger', onClick: (e, close, bd) => {
              const uc = bd.querySelector('#impCode').value.trim();
              const mp = bd.querySelector('#impMaster').value;
              if (!uc || !mp) return;
              
              resolved = true;
              resolve({ uniqueCode: uc, masterPassword: mp });
              close();
          }}
        ],
        onOpen: (bd, close) => {
          const inp = bd.querySelector('#impCode');
          if (inp) inp.focus();
          const closeBtn = bd.querySelector('.btn-close-modal');
          if (closeBtn) closeBtn.addEventListener('click', () => { if(!resolved) resolve(null); });
          bd.addEventListener('click', (e) => { if(e.target===bd && !resolved) resolve(null); });
        }
      });
    });
  }
};
