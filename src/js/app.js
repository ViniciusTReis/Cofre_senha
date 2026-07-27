/**
 * app.js — Core da aplicação principal (Cofre Senha)
 *
 * Controla a navegação entre views, inicialização do usuário, 
 * controles da janela e interações globais.
 */

class App {
  constructor() {
    this.currentView = null;
    this.views = {};
    this.currentUser = null;
    this.settings = {};
  }

  async init() {
    try {
      // 1. Carrega dados do usuário logado
      const sessionRes = await window.api.auth.getSession();
      
      if (!sessionRes || !sessionRes.userId) {
        window.api.navigate.toAuth();
        return;
      }
      
      this.currentUser = {
        id: sessionRes.userId,
        name: sessionRes.userName || 'Usuário'
      };
      
      // Configura Avatar e Nome na Sidebar
      const userNameDisplay = document.getElementById('userNameDisplay');
      if (userNameDisplay) userNameDisplay.textContent = this.currentUser.name;

      // 2. Carrega configurações do usuário
      this.settings = await window.api.settings.getAll();
      
      // 3. Inicializa i18n e Aparência Completa (Tema, Cores, Fontes, Foto de Perfil)
      const lang = this.settings.language || localStorage.getItem('cs_lang') || 'pt';
      await window.i18n.init(lang);
      
      this.applyAppearance();
      
      // 4. Configura Event Listeners Globais
      this.setupEventListeners();
      
      // 5. Inicializa as Views
      this.initViews();

      // 6. Navega para a view padrão (Grupos)
      this.switchView('groups');
    } catch (err) {
      console.error('[App] Erro na inicialização:', err);
      document.getElementById('mainContent').innerHTML = `
        <div class="empty-state" style="height:100%;">
          <div style="font-size:48px; color:var(--danger);">⚠️</div>
          <div class="empty-state__title">Erro Fatal</div>
          <div class="empty-state__desc">Não foi possível iniciar o aplicativo.</div>
        </div>
      `;
    }
  }

  initViews() {
    // Cada view deve exportar um objeto global com métodos render() e init()
    // Serão registradas aqui.
    if (window.GroupsView)    this.views['groups']    = window.GroupsView;
    if (window.PasswordsView) this.views['passwords'] = window.PasswordsView;
    if (window.GeneratorView) this.views['generator'] = window.GeneratorView;
    if (window.NotesView)     this.views['notes']     = window.NotesView;
    if (window.FilesView)     this.views['files']     = window.FilesView;
    if (window.SettingsView)  this.views['settings']  = window.SettingsView;
    if (window.ImportExportView) this.views['import_export'] = window.ImportExportView;
    
    // Inicializa todas as views (para configurarem seus listeners se precisarem)
    Object.values(this.views).forEach(v => {
      if (typeof v.init === 'function') v.init(this);
    });
  }

  setupEventListeners() {
    // Menu Lateral - Navegação
    const navItems = document.querySelectorAll('.sidebar-item');
    navItems.forEach(item => {
      item.addEventListener('click', () => {
        if (item.id === 'userProfileBtn') return; // Tratado separadamente
        
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        
        const viewId = item.dataset.view;
        if (viewId) this.switchView(viewId);
      });
    });

    // Botão Bloquear
    document.getElementById('btnLockApp').addEventListener('click', async () => {
      // Implementação de logout apenas navega para Auth onde o uniqueCode terá que ser inserido novamente
      window.api.navigate.toAuth();
    });

    // Controles da Titlebar
    document.getElementById('btnMinimize').addEventListener('click', () => window.api.window.minimize());
    document.getElementById('btnMaximize').addEventListener('click', () => window.api.window.maximize());
    document.getElementById('btnClose').addEventListener('click', () => window.api.window.close());
    
    // Listeners do sistema (IPC Main to Renderer)
    window.api.theme.onNativeChanged(() => {
      if (this.settings.theme === 'native' || localStorage.getItem('cs_theme') === 'native') {
        this.applyTheme('native');
      }
    });

    // Listeners Globais para modais (fechar ao clicar fora, etc, tratados nos componentes)
  }

  async switchView(viewId) {
    // Permite recarregar a mesma view se for chamada explicitamente
    this.currentView = viewId;
    
    const mainContent = document.getElementById('mainContent');
    if (!mainContent) return;
    
    // Exibe indicador temporário de carregamento
    mainContent.innerHTML = `
      <div class="empty-state" style="height:100%;">
        <div class="spinner" style="border-top-color:var(--primary);width:32px;height:32px;border-width:3px;"></div>
      </div>
    `;

    try {
      const view = this.views[viewId];
      if (view && typeof view.render === 'function') {
        const html = await view.render();
        mainContent.innerHTML = html;
        
        // Traduz o novo conteúdo injetado no DOM
        if (window.i18n && typeof window.i18n.translateDOM === 'function') {
          window.i18n.translateDOM(mainContent);
        }
        
        // Executa a lógica pós-renderização da view (bindings e carregamento de dados)
        if (typeof view.afterRender === 'function') {
          await view.afterRender();
        }
      } else {
        mainContent.innerHTML = `
          <div class="empty-state" style="height:100%;">
            <div style="font-size:48px;">🚧</div>
            <div class="empty-state__title">Em construção</div>
            <div class="empty-state__desc">Esta tela ainda não foi implementada.</div>
          </div>
        `;
      }
    } catch (err) {
      console.error(`[App] Erro ao alternar para a view '${viewId}':`, err);
      mainContent.innerHTML = `
        <div class="empty-state" style="height:100%;">
          <div style="font-size:48px; color:var(--danger);">⚠️</div>
          <div class="empty-state__title">Erro ao carregar tela</div>
          <div class="empty-state__desc">${err.message || 'Ocorreu um erro inesperado ao carregar os dados.'}</div>
          <button class="btn btn-primary" onclick="window.app.switchView('${viewId}')" style="margin-top:16px;">Tentar novamente</button>
        </div>
      `;
    }
  }

  /**
   * Aplica o tema (claro, escuro ou nativo).
   * @param {string} theme 
   */
  async applyTheme(theme) {
    let finalTheme = theme;
    if (theme === 'native') {
      finalTheme = await window.api.theme.getNative();
    }
    document.documentElement.setAttribute('data-theme', finalTheme);
  }

  /**
   * Aplica todas as preferências de aparência (Tema, Cores, Fontes, Avatar).
   */
  applyAppearance() {
    // 1. Tema
    const theme = this.settings.theme || localStorage.getItem('cs_theme') || 'light';
    this.applyTheme(theme);

    // 2. Tamanho da Fonte
    const fontSize = this.settings.font_size || 'medium';
    this.applyFontSize(fontSize);

    // 3. Cor de Destaque / Principal
    if (this.settings.primary_color) {
      document.documentElement.style.setProperty('--primary', this.settings.primary_color);
    } else {
      document.documentElement.style.setProperty('--primary', '#6C63FF');
    }

    // 4. Cor de Fundo do Aplicativo
    if (this.settings.app_bg_color) {
      document.documentElement.style.setProperty('--bg', this.settings.app_bg_color);
      document.documentElement.style.setProperty('--bg-surface-2', this.settings.app_bg_color);
    } else {
      document.documentElement.style.removeProperty('--bg');
      document.documentElement.style.removeProperty('--bg-surface-2');
    }

    // 5. Cor dos Dígitos e Textos
    if (this.settings.text_digits_color) {
      document.documentElement.style.setProperty('--text-primary', this.settings.text_digits_color);
    } else {
      document.documentElement.style.removeProperty('--text-primary');
    }

    // 6. Atualiza a foto de perfil do usuário na sidebar
    this.updateSidebarUserAvatar();
  }

  /**
   * Aplica o tamanho de fonte selecionado no documento CSS.
   * @param {'small'|'medium'|'large'|'xlarge'} size 
   */
  applyFontSize(size) {
    const sizes = {
      'small': '12px',
      'medium': '14px',
      'large': '16px',
      'xlarge': '18px'
    };
    const px = sizes[size] || '14px';
    document.documentElement.style.setProperty('--text-base', px);
    document.documentElement.style.fontSize = px;
  }

  /**
   * Atualiza a exibição do avatar/foto de perfil na barra lateral.
   */
  updateSidebarUserAvatar() {
    const avatarEl = document.getElementById('userAvatar');
    if (!avatarEl) return;

    const avatar = this.settings.user_avatar;
    if (avatar && (avatar.startsWith('data:image/') || avatar.startsWith('http') || avatar.startsWith('file://'))) {
      avatarEl.style.background = 'transparent';
      avatarEl.innerHTML = `<img src="${avatar}" style="width:100%; height:100%; object-fit:cover; border-radius:50%;" alt="Avatar">`;
    } else if (this.currentUser && this.currentUser.name) {
      avatarEl.style.background = 'var(--primary)';
      avatarEl.textContent = this.currentUser.name.charAt(0).toUpperCase();
    }
  }

  /**
   * Recarrega as configurações públicas do app.
   */
  async reloadSettings() {
    this.settings = await window.api.settings.getAll();
    this.applyAppearance();
  }
}

// Inicializa a aplicação
window.app = new App();
document.addEventListener('DOMContentLoaded', () => {
  window.app.init();
});
