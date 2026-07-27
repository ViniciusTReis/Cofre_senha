/**
 * settings-view.js — View de Configurações
 */

window.SettingsView = {
  currentTab: 'appearance',
  // Lista de 11 cores disponíveis (8 da foto + 2 adicionais + 11ª cor preta)
  colors: [
    '#6C63FF', // 1. Roxo (padrão)
    '#0099FF', // 2. Azul
    '#00CC99', // 3. Verde Esmeralda
    '#E60073', // 4. Rosa / Magenta
    '#FFCC00', // 5. Amarelo
    '#667085', // 6. Cinza Grafite
    '#2D3748', // 7. Escuro / Carvão
    '#FFFFFF', // 8. Branco / Claro
    '#EF4444', // 9. Vermelho
    '#8B5CF6', // 10. Violeta
    '#000000'  // 11. Preto (solicitado pelo usuário)
  ],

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
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"/></svg>
            <span data-i18n="settings.account">Conta</span>
          </button>
        </div>

        <!-- Área de Conteúdo da Aba Ativa -->
        <div class="settings-content" id="settingsTabContent">
          <!-- Conteúdo injetado via JS pelo renderTab() -->
        </div>
      </div>
    `;
  },

  async afterRender() {
    await this.renderTab(this.currentTab);
    this.bindSidebarEvents();
  },

  bindSidebarEvents() {
    document.querySelectorAll('.settings-menu-item').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.settings-menu-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentTab = btn.dataset.tab;
        this.renderTab(this.currentTab);
      });
    });
  },

  /**
   * Renderiza a aba selecionada.
   * @param {string} tab 
   */
  async renderTab(tab) {
    const content = document.getElementById('settingsTabContent');
    if (!content) return;

    const s = await window.api.settings.getAll();

    if (tab === 'appearance') {
      const theme = s.theme || 'native';
      const lang = s.language || 'pt';
      const fontSize = s.font_size || 'medium';
      const primaryColor = s.primary_color || this.colors[0];
      const appBgColor = s.app_bg_color || '';
      const textDigitsColor = s.text_digits_color || '';
      const userName = this.app.currentUser?.name || '';
      const userAvatar = s.user_avatar || '';

      // Avatar do usuário
      let avatarContent = userAvatar && (userAvatar.startsWith('data:image/') || userAvatar.startsWith('http') || userAvatar.startsWith('file://'))
        ? `<img src="${userAvatar}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;" alt="Foto de perfil">`
        : (userName ? userName.charAt(0).toUpperCase() : 'U');

      content.innerHTML = `
        <div class="settings-section">
          <!-- Card de Perfil e Nome de Exibição -->
          <div class="settings-card" style="display:flex; align-items:center; gap:20px; padding:20px; background:var(--bg-surface); border:1px solid var(--border); border-radius:14px; margin-bottom:24px; box-shadow:var(--shadow-xs);">
            <div style="position:relative; width:64px; height:64px; flex-shrink:0;">
              <div id="settingsProfileAvatar" style="width:64px; height:64px; border-radius:50%; background:var(--primary); color:#fff; display:flex; align-items:center; justify-content:center; font-size:24px; font-weight:700; overflow:hidden;">
                ${avatarContent}
              </div>
              <button type="button" id="btnChangeAvatar" style="position:absolute; bottom:-2px; right:-2px; width:26px; height:26px; border-radius:50%; background:var(--primary); color:#fff; border:2px solid var(--bg-surface); display:flex; align-items:center; justify-content:center; cursor:pointer; font-size:12px; box-shadow:var(--shadow-xs);" title="Alterar foto de perfil">
                📷
              </button>
              <input type="file" id="inputProfileAvatar" accept="image/*" style="display:none;">
            </div>

            <div style="flex:1;">
              <label class="form-label" style="font-weight:600; margin-bottom:6px;">Nome de exibição</label>
              <div style="display:flex; gap:10px; align-items:center;">
                <input type="text" class="input" id="setUserName" value="${userName}" placeholder="Digite seu nome" style="flex:1;">
                <button class="btn btn-secondary" id="btnSaveName" style="white-space:nowrap;">Salvar</button>
              </div>
            </div>
          </div>

          <!-- Card de Opções de Aparência -->
          <div class="settings-card" style="padding:24px; background:var(--bg-surface); border:1px solid var(--border); border-radius:14px; box-shadow:var(--shadow-xs);">
            <h2 class="settings-section-title" style="margin-bottom:20px;">Aparência</h2>

            <div class="settings-group" style="padding:12px 0;">
              <div class="settings-group__info"><div class="settings-group__label">Tema</div></div>
              <div class="settings-group__control">
                <select class="input select" id="setTheme">
                  <option value="native" ${theme==='native'?'selected':''}>🔄 Automático</option>
                  <option value="light" ${theme==='light'?'selected':''}>☀️ Claro</option>
                  <option value="dark" ${theme==='dark'?'selected':''}>🌙 Escuro</option>
                </select>
              </div>
            </div>

            <div class="divider" style="margin:4px 0; height:1px; background:var(--border);"></div>

            <!-- 1. Cor de Destaque (11 Cores sendo a 11ª preta) -->
            <div class="settings-group" style="padding:12px 0; align-items:flex-start; flex-direction:column; gap:10px;">
              <div class="settings-group__label">Cor de destaque</div>
              <div class="color-picker-settings" style="display:flex; gap:8px; flex-wrap:wrap;">
                ${this.colors.map(c => `
                  <div class="color-option ${c.toLowerCase() === primaryColor.toLowerCase() ? 'active' : ''}" style="background-color: ${c}; width:28px; height:28px; border-radius:50%; cursor:pointer; display:flex; align-items:center; justify-content:center; border:2px solid ${c.toLowerCase() === primaryColor.toLowerCase() ? 'var(--text-primary)' : 'var(--border)'}; box-shadow:0 2px 4px rgba(0,0,0,0.12);" data-color="${c}" title="${c}">
                    ${c.toLowerCase() === primaryColor.toLowerCase() ? `<svg viewBox="0 0 24 24" fill="${c === '#FFFFFF' ? '#000' : '#fff'}" width="14"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="divider" style="margin:4px 0; height:1px; background:var(--border);"></div>

            <!-- 2. Cor de Fundo do Aplicativo (11 Cores + Seletor/Restaurar) -->
            <div class="settings-group" style="padding:12px 0; align-items:flex-start; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-space-between; width:100%; align-items:center;">
                <div class="settings-group__label">Cor de fundo do aplicativo</div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <div id="bgColorPreview" style="width:24px; height:24px; border-radius:50%; background-color:${appBgColor || 'var(--bg)'}; border:2px solid var(--border); cursor:pointer;" title="Personalizar cor"></div>
                  <input type="color" id="inputAppBgColor" value="${appBgColor.startsWith('#') ? appBgColor : '#0f172a'}" style="display:none;">
                  ${appBgColor ? `<button class="btn btn-ghost btn-xs" id="btnResetBgColor" style="font-size:11px;">Restaurar</button>` : ''}
                </div>
              </div>
              <div class="bg-color-picker-settings" style="display:flex; gap:8px; flex-wrap:wrap;">
                ${this.colors.map(c => `
                  <div class="bg-color-option ${c.toLowerCase() === appBgColor.toLowerCase() ? 'active' : ''}" style="background-color: ${c}; width:28px; height:28px; border-radius:50%; cursor:pointer; display:flex; align-items:center; justify-content:center; border:2px solid ${c.toLowerCase() === appBgColor.toLowerCase() ? 'var(--primary)' : 'var(--border)'}; box-shadow:0 2px 4px rgba(0,0,0,0.12);" data-bg-color="${c}" title="${c}">
                    ${c.toLowerCase() === appBgColor.toLowerCase() ? `<svg viewBox="0 0 24 24" fill="${c === '#FFFFFF' ? '#000' : '#fff'}" width="14"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="divider" style="margin:4px 0; height:1px; background:var(--border);"></div>

            <!-- 3. Cor dos Dígitos e Textos (11 Cores + Seletor/Restaurar) -->
            <div class="settings-group" style="padding:12px 0; align-items:flex-start; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-space-between; width:100%; align-items:center;">
                <div class="settings-group__label">Cor dos dígitos e textos</div>
                <div style="display:flex; align-items:center; gap:8px;">
                  <div id="textColorPreview" style="width:24px; height:24px; border-radius:50%; background-color:${textDigitsColor || 'var(--text-primary)'}; border:2px solid var(--border); cursor:pointer;" title="Personalizar cor"></div>
                  <input type="color" id="inputTextDigitsColor" value="${textDigitsColor.startsWith('#') ? textDigitsColor : '#ffffff'}" style="display:none;">
                  ${textDigitsColor ? `<button class="btn btn-ghost btn-xs" id="btnResetTextColor" style="font-size:11px;">Restaurar</button>` : ''}
                </div>
              </div>
              <div class="text-color-picker-settings" style="display:flex; gap:8px; flex-wrap:wrap;">
                ${this.colors.map(c => `
                  <div class="text-color-option ${c.toLowerCase() === textDigitsColor.toLowerCase() ? 'active' : ''}" style="background-color: ${c}; width:28px; height:28px; border-radius:50%; cursor:pointer; display:flex; align-items:center; justify-content:center; border:2px solid ${c.toLowerCase() === textDigitsColor.toLowerCase() ? 'var(--primary)' : 'var(--border)'}; box-shadow:0 2px 4px rgba(0,0,0,0.12);" data-text-color="${c}" title="${c}">
                    ${c.toLowerCase() === textDigitsColor.toLowerCase() ? `<svg viewBox="0 0 24 24" fill="${c === '#FFFFFF' ? '#000' : '#fff'}" width="14"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>` : ''}
                  </div>
                `).join('')}
              </div>
            </div>
          </div>
        </div>
      `;

      // ── Eventos da Aba Aparência ──────────────────────────────────────────────

      // 1. Upload e Pré-visualização da Foto de Perfil
      const btnChangeAvatar = content.querySelector('#btnChangeAvatar');
      const inputAvatar = content.querySelector('#inputProfileAvatar');
      const avatarContainer = content.querySelector('#settingsProfileAvatar');

      if (btnChangeAvatar && inputAvatar) {
        btnChangeAvatar.addEventListener('click', () => inputAvatar.click());
        inputAvatar.addEventListener('change', (e) => {
          const file = e.target.files[0];
          if (file) {
            const reader = new FileReader();
            reader.onload = async (event) => {
              const avatarDataUrl = event.target.result;
              await this.saveSetting('user_avatar', avatarDataUrl);
              if (avatarContainer) {
                avatarContainer.style.background = 'transparent';
                avatarContainer.innerHTML = `<img src="${avatarDataUrl}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;">`;
              }
              this.app.reloadSettings();
              if (window.Toast) window.Toast.success('Foto de perfil atualizada com sucesso!');
            };
            reader.readAsDataURL(file);
          }
        });
      }

      // 2. Salvar Nome de Exibição
      const btnSaveName = content.querySelector('#btnSaveName');
      if (btnSaveName) {
        btnSaveName.addEventListener('click', async () => {
          const name = content.querySelector('#setUserName')?.value.trim();
          if (name) {
            await window.api.auth.updateName(name);
            if (this.app.currentUser) this.app.currentUser.name = name;
            const displayEl = document.getElementById('userNameDisplay');
            if (displayEl) displayEl.textContent = name;
            this.app.reloadSettings();
            if (window.Toast) window.Toast.success('Nome de exibição salvo com sucesso!');
          }
        });
      }

      // 3. Alterar Tema (Automático / Claro / Escuro)
      const selectTheme = content.querySelector('#setTheme');
      if (selectTheme) {
        selectTheme.addEventListener('change', async (e) => {
          const t = e.target.value;
          await this.saveSetting('theme', t);
          localStorage.setItem('cs_theme', t);
          this.app.applyTheme(t);
        });
      }

      // 4. Alterar Idioma
      const selectLang = content.querySelector('#setLang');
      if (selectLang) {
        selectLang.addEventListener('change', async (e) => {
          const l = e.target.value;
          await this.saveSetting('language', l);
          localStorage.setItem('cs_lang', l);
          window.i18n.setLanguage(l);
          this.renderTabContent();
        });
      }

      // 5. Alterar Tamanho da Fonte
      const selectFontSize = content.querySelector('#setFontSize');
      if (selectFontSize) {
        selectFontSize.addEventListener('change', async (e) => {
          const size = e.target.value;
          await this.saveSetting('font_size', size);
          this.app.applyFontSize(size);
          if (window.Toast) window.Toast.success('Tamanho da fonte alterado!');
        });
      }

      // 6. Selecionar Cor de Destaque (11 Cores)
      content.querySelectorAll('.color-option').forEach(opt => {
        opt.addEventListener('click', async () => {
          const c = opt.dataset.color;
          await this.saveSetting('primary_color', c);
          document.documentElement.style.setProperty('--primary', c);
          if (this.app && this.app.applyAppearance) this.app.applyAppearance();
          this.renderTab(this.currentTab);
        });
      });

      // 6b. Selecionar Cor de Fundo do Aplicativo (11 Cores)
      content.querySelectorAll('.bg-color-option').forEach(opt => {
        opt.addEventListener('click', async () => {
          const c = opt.dataset.bgColor;
          await this.saveSetting('app_bg_color', c);
          document.documentElement.style.setProperty('--bg', c);
          document.documentElement.style.setProperty('--bg-surface-2', c);
          if (this.app && this.app.applyAppearance) this.app.applyAppearance();
          this.renderTab(this.currentTab);
        });
      });

      // 6c. Selecionar Cor dos Dígitos e Textos (11 Cores)
      content.querySelectorAll('.text-color-option').forEach(opt => {
        opt.addEventListener('click', async () => {
          const c = opt.dataset.textColor;
          await this.saveSetting('text_digits_color', c);
          document.documentElement.style.setProperty('--text-primary', c);
          if (this.app && this.app.applyAppearance) this.app.applyAppearance();
          this.renderTab(this.currentTab);
        });
      });

      // 7. Seleção da Cor de Fundo do Aplicativo via Seletor
      const bgPreview = content.querySelector('#bgColorPreview');
      const inputAppBg = content.querySelector('#inputAppBgColor');
      const btnResetBg = content.querySelector('#btnResetBgColor');

      if (bgPreview && inputAppBg) {
        bgPreview.addEventListener('click', () => inputAppBg.click());
        inputAppBg.addEventListener('input', (e) => {
          const colorHex = e.target.value;
          bgPreview.style.backgroundColor = colorHex;
          document.documentElement.style.setProperty('--bg', colorHex);
          document.documentElement.style.setProperty('--bg-surface-2', colorHex);
        });
        inputAppBg.addEventListener('change', async (e) => {
          const colorHex = e.target.value;
          await this.saveSetting('app_bg_color', colorHex);
          if (this.app && this.app.applyAppearance) this.app.applyAppearance();
          if (window.Toast) window.Toast.success('Cor de fundo do aplicativo salva!');
          this.renderTab(this.currentTab);
        });
      }

      if (btnResetBg) {
        btnResetBg.addEventListener('click', async () => {
          await this.saveSetting('app_bg_color', '');
          document.documentElement.style.removeProperty('--bg');
          document.documentElement.style.removeProperty('--bg-surface-2');
          if (this.app && this.app.applyAppearance) this.app.applyAppearance();
          this.renderTab(this.currentTab);
        });
      }

      // 8. Seleção da Cor dos Dígitos e Textos via Seletor
      const textPreview = content.querySelector('#textColorPreview');
      const inputTextDigits = content.querySelector('#inputTextDigitsColor');
      const btnResetText = content.querySelector('#btnResetTextColor');

      if (textPreview && inputTextDigits) {
        textPreview.addEventListener('click', () => inputTextDigits.click());
        inputTextDigits.addEventListener('input', (e) => {
          const colorHex = e.target.value;
          textPreview.style.backgroundColor = colorHex;
          document.documentElement.style.setProperty('--text-primary', colorHex);
        });
        inputTextDigits.addEventListener('change', async (e) => {
          const colorHex = e.target.value;
          await this.saveSetting('text_digits_color', colorHex);
          if (this.app && this.app.applyAppearance) this.app.applyAppearance();
          if (window.Toast) window.Toast.success('Cor dos dígitos e textos salva!');
          this.renderTab(this.currentTab);
        });
      }

      if (btnResetText) {
        btnResetText.addEventListener('click', async () => {
          await this.saveSetting('text_digits_color', '');
          document.documentElement.style.removeProperty('--text-primary');
          this.renderTabContent();
        });
      }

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
