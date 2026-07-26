/**
 * settings-view.js — View de Configurações
 */

window.SettingsView = {
  currentTab: 'appearance',
  colors: ['#6C63FF', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#64748B', '#000000'],

  init(app) {
    this.app = app;
  },

  async render() {
    return `
      <div class="settings-layout">
        <!-- Sidebar Menu -->
        <div class="settings-sidebar">
          <div class="settings-sidebar__title" data-i18n="settings.title">Configurações</div>
          
          <button class="settings-menu-item ${this.currentTab === 'appearance' ? 'active' : ''}" data-tab="appearance">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/></svg>
            <span data-i18n="settings.appearance">Aparência</span>
          </button>
          
          <button class="settings-menu-item ${this.currentTab === 'security' ? 'active' : ''}" data-tab="security">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>
            <span data-i18n="settings.security">Segurança</span>
          </button>

          <button class="settings-menu-item ${this.currentTab === 'account' ? 'active' : ''}" data-tab="account">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 4c1.93 0 3.5 1.57 3.5 3.5S13.93 13 12 13s-3.5-1.57-3.5-3.5S10.07 6 12 6zm0 14c-2.03 0-4.43-.82-6.14-2.88a9.947 9.947 0 0 1 12.28 0C16.43 19.18 14.03 20 12 20z"/></svg>
            <span data-i18n="settings.account">Conta</span>
          </button>
        </div>

        <!-- Conteúdo dinâmico -->
        <div class="settings-content" id="settingsContent">
          <!-- Renderizado no afterRender baseado na tab -->
        </div>
      </div>
    `;
  },

  async afterRender() {
    this.renderTabContent();
    this.bindEvents();
  },

  bindEvents() {
    document.querySelectorAll('.settings-menu-item').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.settings-menu-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentTab = btn.dataset.tab;
        this.renderTabContent();
      });
    });
  },

  renderTabContent() {
    const content = document.getElementById('settingsContent');
    const s = this.app.settings;

    if (this.currentTab === 'appearance') {
      const theme = s.theme || 'light';
      const lang = s.language || 'pt';
      const color = s.primary_color || this.colors[0];

      content.innerHTML = `
        <div class="settings-section">
          <h2 class="settings-section-title" data-i18n="settings.appearance">Aparência</h2>
          
          <div class="settings-group" style="align-items:flex-start; flex-direction:column; gap:var(--space-2);">
            <div class="settings-group__label" data-i18n="settings.theme">Tema</div>
            <div class="theme-options">
              <div class="theme-card ${theme==='light'?'active':''}" data-theme="light">
                <div class="theme-card__preview" style="background:#F4F5F9; border-color:#E5E7EF;">
                  <div style="width:24px;height:24px;background:#FFFFFF;border-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,0.1);"></div>
                </div>
                <div class="theme-card__label" data-i18n="settings.theme_light">Claro</div>
              </div>
              <div class="theme-card ${theme==='dark'?'active':''}" data-theme="dark">
                <div class="theme-card__preview" style="background:#0F0F16; border-color:#2A2A45;">
                  <div style="width:24px;height:24px;background:#17172A;border-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,0.5);"></div>
                </div>
                <div class="theme-card__label" data-i18n="settings.theme_dark">Escuro</div>
              </div>
              <div class="theme-card ${theme==='native'?'active':''}" data-theme="native">
                <div class="theme-card__preview" style="background:linear-gradient(90deg, #F4F5F9 50%, #0F0F16 50%); border-color:var(--border);">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="24" style="color:var(--text-tertiary);"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z"/><path d="M12 6a6 6 0 1 0 6 6 6.007 6.007 0 0 0-6-6zm0 10.5v-9a4.5 4.5 0 1 1 0 9z"/></svg>
                </div>
                <div class="theme-card__label" data-i18n="settings.theme_native">Nativo</div>
              </div>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group__info">
              <div class="settings-group__label" data-i18n="settings.language">Idioma</div>
            </div>
            <div class="settings-group__control">
              <select class="input select" id="setLang">
                <option value="pt" ${lang==='pt'?'selected':''}>Português (BR)</option>
                <option value="en" ${lang==='en'?'selected':''}>English</option>
                <option value="es" ${lang==='es'?'selected':''}>Español</option>
              </select>
            </div>
          </div>

          <div class="settings-group" style="align-items:flex-start; flex-direction:column; gap:var(--space-3);">
            <div class="settings-group__label" data-i18n="settings.primary_color">Cor Principal</div>
            <div class="color-picker-settings">
              ${this.colors.map(c => `
                <div class="color-option ${c === color ? 'active' : ''}" style="background-color: ${c}" data-color="${c}">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      `;

      // Eventos Aparência
      content.querySelectorAll('.theme-card').forEach(card => {
        card.addEventListener('click', async () => {
          content.querySelectorAll('.theme-card').forEach(c => c.classList.remove('active'));
          card.classList.add('active');
          const t = card.dataset.theme;
          await this.saveSetting('theme', t);
          localStorage.setItem('cs_theme', t);
          this.app.applyTheme(t);
        });
      });

      content.querySelector('#setLang').addEventListener('change', async (e) => {
        const l = e.target.value;
        await this.saveSetting('language', l);
        localStorage.setItem('cs_lang', l);
        window.i18n.setLanguage(l);
        this.renderTabContent(); // Re-render to translate specific parts that might have changed
      });

      content.querySelectorAll('.color-option').forEach(opt => {
        opt.addEventListener('click', async () => {
          content.querySelectorAll('.color-option').forEach(o => o.classList.remove('active'));
          opt.classList.add('active');
          const c = opt.dataset.color;
          await this.saveSetting('primary_color', c);
          document.documentElement.style.setProperty('--primary', c);
        });
      });

    } 
    else if (this.currentTab === 'security') {
      const lock = s.auto_lock_minutes || '5';
      const reqExp = s.request_password_export || 'true';

      content.innerHTML = `
        <div class="settings-section">
          <h2 class="settings-section-title" data-i18n="settings.security">Segurança</h2>
          
          <div class="settings-group">
            <div class="settings-group__info">
              <div class="settings-group__label" data-i18n="settings.auto_lock">Bloqueio Automático</div>
              <div class="settings-group__sub">Tempo de inatividade antes de bloquear o app</div>
            </div>
            <div class="settings-group__control">
              <select class="input select" id="setAutoLock">
                <option value="0" ${lock==='0'?'selected':''} data-i18n="settings.auto_lock_off">Desabilitado</option>
                <option value="1" ${lock==='1'?'selected':''} data-i18n="settings.auto_lock_1">1 minuto</option>
                <option value="5" ${lock==='5'?'selected':''} data-i18n="settings.auto_lock_5">5 minutos</option>
                <option value="15" ${lock==='15'?'selected':''} data-i18n="settings.auto_lock_15">15 minutos</option>
                <option value="30" ${lock==='30'?'selected':''} data-i18n="settings.auto_lock_30">30 minutos</option>
              </select>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group__info">
              <div class="settings-group__label" data-i18n="settings.request_export_password">Solicitar senha para exportação</div>
            </div>
            <div class="settings-group__control">
              <label class="toggle">
                <input type="checkbox" id="setReqExp" ${reqExp==='true'?'checked':''}>
                <div class="toggle-slider"></div>
              </label>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group__info">
              <div class="settings-group__label" data-i18n="settings.change_master_password">Alterar Senha Mestre</div>
            </div>
            <div class="settings-group__control">
              <button class="btn btn-secondary" id="btnChangePassword" data-i18n="common.edit">Alterar</button>
            </div>
          </div>

        </div>
      `;

      content.querySelector('#setAutoLock').addEventListener('change', async (e) => {
        // Salva a preferência de tempo de bloqueio automático
        await this.saveSetting('auto_lock_minutes', e.target.value);
        if (window.Toast) window.Toast.success(window.i18n.t('settings.saved'));
      });

      content.querySelector('#setReqExp').addEventListener('change', async (e) => {
        await this.saveSetting('request_password_export', e.target.checked ? 'true' : 'false');
        if (window.Toast) window.Toast.success(window.i18n.t('settings.saved'));
      });

      content.querySelector('#btnChangePassword').addEventListener('click', () => this.showChangePasswordModal());
    }
    else if (this.currentTab === 'account') {
      content.innerHTML = `
        <div class="settings-section">
          <h2 class="settings-section-title" data-i18n="settings.account">Conta Local</h2>

          <div class="settings-group">
            <div class="settings-group__info">
              <div class="settings-group__label" data-i18n="settings.name_label">Nome de exibição</div>
            </div>
            <div class="settings-group__control">
              <input type="text" class="input" id="setUserName" value="${this.app.currentUser?.name || ''}" style="width:200px;">
              <button class="btn btn-secondary" id="btnSaveName" data-i18n="common.save">Salvar</button>
            </div>
          </div>

          <div class="settings-group">
            <div class="settings-group__info">
              <div class="settings-group__label" data-i18n="settings.unique_code_label">Código Único de Identificação</div>
              <div class="settings-group__sub">Gerado na criação da conta</div>
            </div>
            <div class="settings-group__control">
              <button class="btn btn-secondary" id="btnViewCode" data-i18n="settings.view_unique_code">Ver Código</button>
            </div>
          </div>

          <div class="settings-group" style="margin-top:var(--space-8); border:none;">
            <div class="settings-group__info">
              <div class="settings-group__label text-error" data-i18n="settings.delete_account">Excluir Conta</div>
              <div class="settings-group__sub text-error" data-i18n="settings.delete_account_warning">Esta ação apagará todos os seus dados.</div>
            </div>
            <div class="settings-group__control">
              <button class="btn btn-danger" id="btnDeleteAccount" data-i18n="settings.delete_account">Excluir Conta</button>
            </div>
          </div>
        </div>
      `;

      content.querySelector('#btnSaveName').addEventListener('click', async () => {
        const name = content.querySelector('#setUserName').value.trim();
        if (name) {
          await window.api.auth.updateName(name);
          if (this.app.currentUser) this.app.currentUser.name = name;
          const displayEl = document.getElementById('userNameDisplay');
          const avatarEl = document.getElementById('userAvatar');
          if (displayEl) displayEl.textContent = name;
          if (avatarEl) avatarEl.textContent = name.charAt(0).toUpperCase();
          if (window.Toast) window.Toast.success(window.i18n.t('settings.saved'));
        }
      });

      content.querySelector('#btnViewCode').addEventListener('click', async () => {
        const t = window.i18n.t.bind(window.i18n);
        window.Modal.show({
          title: t('common.confirm_identity'),
          size: 'sm',
          content: `
            <div class="form-group">
              <label class="form-label">${t('common.enter_master_password')}</label>
              <input type="password" class="input" id="viewCodeMaster" required>
            </div>
          `,
          buttons: [
            { label: t('common.cancel'), class: 'btn-ghost' },
            { label: t('common.confirm'), class: 'btn-primary', onClick: async (e, close, bd) => {
                const password = bd.querySelector('#viewCodeMaster').value;
                if (!password) return;

                const res = await window.api.auth.getUniqueCode(password);
                if (res && res.success) {
                  close();
                  const code = res.uniqueCode;
                  window.Modal.show({
                    title: t('settings.unique_code_label'),
                    size: 'sm',
                    content: `
                      <div class="unique-code" style="letter-spacing:0.1em; padding:var(--space-4); margin-bottom:var(--space-4); text-align:center; font-weight:bold; font-family:monospace;" id="displayCode">${code}</div>
                      <button class="btn btn-secondary btn-full" id="btnCopyCodeView">
                        <svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
                        <span>Copiar</span>
                      </button>
                    `,
                    onOpen: (modalBd) => {
                      modalBd.querySelector('#btnCopyCodeView').addEventListener('click', async () => {
                        await navigator.clipboard.writeText(code);
                        if (window.Toast) window.Toast.success(window.i18n.t('common.success'));
                      });
                    }
                  });
                } else {
                  if (window.Toast) window.Toast.error(t('auth.invalid_credentials'));
                }
            }}
          ],
          onOpen: (bd) => {
            const inp = bd.querySelector('#viewCodeMaster');
            if (inp) inp.focus();
          }
        });
      });

      content.querySelector('#btnDeleteAccount').addEventListener('click', async () => {
        // Exige código único E senha
        const t = window.i18n.t.bind(window.i18n);
        Modal.show({
          title: t('settings.delete_account'),
          size: 'sm',
          content: `
            <div class="auth-lock-msg" style="margin-bottom:var(--space-4);">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
              <span>Aviso: Isso apagará o banco de dados atual.</span>
            </div>
            <div class="form-group" style="margin-bottom:var(--space-3);">
              <label class="form-label">${t('settings.unique_code_label')}</label>
              <input type="text" class="input" id="delCode" required>
            </div>
            <div class="form-group">
              <label class="form-label">${t('common.enter_master_password')}</label>
              <input type="password" class="input" id="delMaster" required>
            </div>
          `,
          buttons: [
            { label: t('common.cancel'), class: 'btn-ghost' },
            { label: t('common.delete'), class: 'btn-danger', onClick: async (e, close, bd) => {
                const code = bd.querySelector('#delCode').value.trim();
                const master = bd.querySelector('#delMaster').value;
                if (!code || !master) return;
                
                const res = await window.api.auth.deleteAccount(code, master);
                if (res.success) {
                  close();
                  window.api.navigate.toAuth(); // volta pro login e reseta
                } else {
                  window.Toast.error(t('auth.invalid_credentials'));
                }
            }}
          ]
        });
      });
    }

    // Traduz
    window.i18n.translateDOM(content);
  },

  async saveSetting(key, value) {
    await window.api.settings.set(key, value);
    this.app.settings[key] = value;
  },

  showChangePasswordModal() {
    const t = window.i18n.t.bind(window.i18n);
    Modal.show({
      title: t('settings.change_master_password'),
      size: 'sm',
      content: `
        <div class="form-section">
          <div class="form-group">
            <label class="form-label">${t('settings.current_password')}</label>
            <input type="password" class="input" id="cpCurrent">
          </div>
          <div class="divider"></div>
          <div class="form-group">
            <label class="form-label">${t('settings.new_password')}</label>
            <input type="password" class="input" id="cpNew">
          </div>
          <div class="form-group">
            <label class="form-label">${t('settings.confirm_new_password')}</label>
            <input type="password" class="input" id="cpConfirm">
          </div>
        </div>
      `,
      buttons: [
        { label: t('common.cancel'), class: 'btn-ghost' },
        { label: t('common.save'), class: 'btn-primary', onClick: async (e, close, bd) => {
            const current = bd.querySelector('#cpCurrent').value;
            const newP = bd.querySelector('#cpNew').value;
            const confirmP = bd.querySelector('#cpConfirm').value;
            
            if (!current || !newP || !confirmP) return;
            if (newP !== confirmP) {
              window.Toast.error('Senhas não coincidem');
              return;
            }

            const btn = e.target;
            btn.disabled = true;
            
            const res = await window.api.auth.changeMasterPassword(current, newP);
            
            btn.disabled = false;
            
            if (res.success) {
              window.Toast.success(t('common.success'));
              close();
            } else {
              window.Toast.error(t('auth.invalid_credentials'));
            }
        }}
      ]
    });
  }
};
