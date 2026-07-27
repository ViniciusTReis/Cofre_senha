/**
 * passwords-view.js — Gerenciador de Senhas por Grupo
 * 
 * Permite visualizar, buscar, filtrar, ordenar, criar, editar e excluir senhas
 * dentro de qualquer grupo de senhas selecionado.
 */

window.PasswordsView = {
  app: null,
  currentGroupId: 'all',
  activeTab: 'all', // 'all', 'favorites', 'recent'
  sortMode: 'name_asc', // 'name_asc', 'name_desc', 'date'
  categoryFilter: 'all', // filtro de categoria selecionada
  groups: [],
  passwords: [],
  editingPassword: null,

  /**
   * Inicializa o controller recebendo a instância da aplicação.
   * @param {Object} app - Instância global da aplicação
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza a estrutura HTML principal da view de senhas.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    return `
      <div class="pw-layout">
        <!-- Área principal de senhas -->
        <div class="pw-list-area page">
          <!-- Cabeçalho do Grupo Selecionado -->
          <div class="pw-group-header">
            <div>
              <div class="pw-breadcrumb">
                <span style="cursor:pointer;" id="breadcrumbGroupsLink">Grupos</span>
                <span>&gt;</span>
                <span id="breadcrumbGroupName" style="font-weight:600; color:var(--text-primary);">Todas as Senhas</span>
              </div>
              <div class="pw-group-info">
                <div class="pw-group-icon" id="headerGroupIcon" style="background:#6C63FF; overflow:hidden;">
                  🔐
                </div>
                <div>
                  <div class="pw-group-title-row">
                    <h1 class="pw-group-title" id="headerGroupName">Todas as Senhas</h1>
                    <button class="pw-group-edit-btn" id="btnEditHeaderGroup" title="Editar Grupo" style="display:none;">
                      <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
                    </button>
                  </div>
                  <div class="pw-group-sub" id="headerGroupSub">0 senhas salvas neste cofre</div>
                </div>
              </div>
            </div>

            <!-- Botões de Ação do Cabeçalho -->
            <div class="groups-controls">
              <!-- Campo de Pesquisa no Grupo -->
              <div class="input-wrapper" style="width: 260px;">
                <span class="input-icon">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
                </span>
                <input type="text" class="input search-input" id="inputSearchPw" placeholder="Pesquisar neste grupo...">
              </div>

              <!-- Botão de Nova Senha -->
              <button class="btn btn-primary" id="btnNewPw">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                <span>Nova senha</span>
              </button>
            </div>
          </div>

          <!-- Guias de Filtro, Filtro por Categoria e Ordenação -->
          <div class="pw-filter-bar">
            <div class="pw-tabs">
              <button class="pw-tab active" data-tab="all">Todas</button>
              <button class="pw-tab" data-tab="favorites">Favoritas</button>
              <button class="pw-tab" data-tab="recent">Recentes</button>
            </div>

            <div class="pw-controls-right">
              <!-- Filtro Dinâmico de Categorias Salvas -->
              <span class="text-xs text-secondary">Categoria:</span>
              <select class="input" id="selectCategoryFilter" style="width: auto; padding: 4px 8px; font-size: var(--text-xs);">
                <option value="all">Todas as categorias</option>
              </select>

              <span class="text-xs text-secondary" style="margin-left:6px;">Ordenar por:</span>
              <select class="input" id="selectSortMode" style="width: auto; padding: 4px 8px; font-size: var(--text-xs);">
                <option value="name_asc">Nome (A-Z)</option>
                <option value="name_desc">Nome (Z-A)</option>
                <option value="date">Mais recentes</option>
              </select>
            </div>
          </div>

          <!-- Tabela de Senhas -->
          <div class="pw-table-wrapper" id="pwTableWrapper">
            <!-- Tabela gerada via JS -->
          </div>

          <!-- Dica de Segurança ao Rodapé -->
          <div class="pw-security-tip">
            <div class="pw-security-tip__left">
              <span style="font-size: 20px;">🛡️</span>
              <div>
                <strong style="color:var(--text-primary);">Dica de segurança</strong><br>
                Use senhas fortes e únicas para cada conta. Ative a autenticação em duas etapas sempre que possível.
              </div>
            </div>
            <button class="btn btn-secondary btn-sm" id="btnGoGenerator">
              <span>✨ Gerar senha forte</span>
            </button>
          </div>
        </div>

        <!-- Drawer Modal Lateral: Nova / Editar Senha (Screenshot 1) -->
        <div class="pw-drawer-backdrop" id="pwDrawerBackdrop">
          <div class="pw-drawer">
            <div class="pw-drawer__header">
              <div class="pw-drawer__title" id="drawerTitle">Nova senha</div>
              <button class="btn btn-ghost btn-icon" id="btnCloseDrawer">
                <svg viewBox="0 0 24 24" fill="currentColor" width="20"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
              </button>
            </div>

            <div class="pw-drawer__body">
              <form id="pwForm" class="form-section">
                <!-- Informações gerais -->
                <div>
                  <div class="pw-drawer-section-title">Informações gerais</div>
                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Nome do serviço</label>
                    <input type="text" class="input" id="pwNameInput" placeholder="Ex.: Steam, Google, Netflix, Banco..." required>
                  </div>
                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Grupo</label>
                    <select class="input" id="pwGroupSelect" required></select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Categoria (Tag)</label>
                    <input type="text" class="input" id="pwCategoryInput" placeholder="Ex.: Plataforma, Social, Jogos, Bancos">
                  </div>
                </div>

                <!-- Credenciais -->
                <div>
                  <div class="pw-drawer-section-title">Credenciais</div>
                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Usuário ou e-mail</label>
                    <input type="text" class="input" id="pwUserInput" placeholder="Ex.: usuario@email.com">
                  </div>
                  
                  <div class="form-group">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                      <label class="form-label">Senha</label>
                      <button type="button" class="btn btn-ghost btn-sm" id="btnGenDrawerPw" style="color:var(--primary); font-weight:600;">+ Gerar senha</button>
                    </div>
                    <div style="display:flex; gap:8px;">
                      <div class="input-wrapper" style="flex:1;">
                        <input type="password" class="input" id="pwPassInput" placeholder="••••••••••••" required>
                        <button type="button" class="input-action" id="btnToggleDrawerEye">
                          <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
                        </button>
                      </div>
                      <button type="button" class="btn btn-secondary btn-icon" id="btnCopyDrawerPw" title="Copiar Senha">
                        <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
                      </button>
                    </div>
                    <!-- Indicador de força de senha -->
                    <div class="pw-strength-container">
                      <div class="pw-strength-bar">
                        <div class="pw-strength-fill" id="pwStrengthFill"></div>
                      </div>
                      <div class="pw-strength-info">
                        <span id="pwStrengthText">Fraca</span>
                        <span id="pwCharCount">0 / 20 caracteres</span>
                      </div>
                    </div>
                  </div>
                </div>

                <!-- URL e Notas -->
                <div>
                  <div class="pw-drawer-section-title">Website e Notas</div>
                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">URL / Website (opcional)</label>
                    <input type="url" class="input" id="pwUrlInput" placeholder="Ex.: https://steamcommunity.com">
                  </div>
                  <div class="form-group">
                    <label class="form-label">Notas (opcional)</label>
                    <textarea class="input" id="pwNotesInput" rows="3" placeholder="Adicione observações sobre esta conta..."></textarea>
                  </div>
                </div>

                <!-- Botão de Informações Adicionais (Expansível) -->
                <div>
                  <button type="button" class="btn btn-secondary btn-full" id="btnToggleAdditionalInfo" style="display:flex; justify-content:space-between; align-items:center; width:100%; font-weight:600; padding:10px 14px; margin-top:var(--space-2); margin-bottom:var(--space-2);">
                    <span>ℹ️ Informações adicionais</span>
                    <span id="iconAdditionalInfoArrow" style="transition:transform 0.2s;">▼</span>
                  </button>
                </div>

                <!-- Seção Expansível de Informações Adicionais -->
                <div id="sectionAdditionalInfo" style="display:none; padding:14px; background:var(--bg-hover); border-radius:var(--radius-md); margin-bottom:var(--space-3); border:1px solid var(--border-color);">
                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Autenticação em duas etapas (2FA)</label>
                    <input type="text" class="input" id="pw2faInput" placeholder="Ex.: Chave TOTP, aplicativo autenticador...">
                  </div>

                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Usuário de recuperação</label>
                    <input type="text" class="input" id="pwRecoveryInput" placeholder="Ex.: e-mail de resgate ou usuário reserva">
                  </div>

                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Telefone vinculado</label>
                    <input type="text" class="input" id="pwPhoneInput" placeholder="Ex.: +55 (11) 99999-9999">
                  </div>

                  <div class="form-group" style="margin-bottom:var(--space-3);">
                    <label class="form-label">Data de criação</label>
                    <input type="text" class="input" id="pwCreatedAtInput" readonly disabled style="background:var(--bg-input); opacity:0.8; cursor:not-allowed;">
                  </div>

                  <div class="form-group">
                    <label class="form-label">Última alteração</label>
                    <input type="text" class="input" id="pwUpdatedAtInput" readonly disabled style="background:var(--bg-input); opacity:0.8; cursor:not-allowed;">
                  </div>
                </div>

                <!-- Opções -->
                <div>
                  <div class="pw-drawer-section-title">Opções</div>
                  <label class="toggle-group" style="display:flex; justify-content:space-between; align-items:center; cursor:pointer;">
                    <span style="font-size:var(--text-sm);">⭐ Marcar como favorito</span>
                    <div class="toggle"><input type="checkbox" id="pwFavInput"><div class="toggle-slider"></div></div>
                  </label>
                </div>
              </form>
            </div>

            <div class="pw-drawer__footer">
              <button class="btn btn-ghost" id="btnCancelDrawer">Cancelar</button>
              <button class="btn btn-primary" id="btnSaveDrawer">Salvar senha</button>
            </div>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Executado após a injeção do HTML no DOM.
   */
  async afterRender() {
    if (!this.currentGroupId) this.currentGroupId = 'all';
    await this.loadData();
    this.bindEvents();
  },

  /**
   * Carrega os dados de grupos e senhas do backend.
   */
  async loadData() {
    try {
      this.groups = await window.api.groups.getAll();
      this.passwords = await window.api.passwords.getByGroup('all');
      this.updateHeader();
      this.renderTable();
    } catch (e) {
      console.error('[PasswordsView] Erro ao carregar dados:', e);
    }
  },

  /**
   * Atualiza as informações no cabeçalho conforme o grupo ativo.
   */
  updateHeader() {
    const groupNameEl = document.getElementById('headerGroupName');
    const breadcrumbNameEl = document.getElementById('breadcrumbGroupName');
    const subEl = document.getElementById('headerGroupSub');
    const iconEl = document.getElementById('headerGroupIcon');
    const btnEdit = document.getElementById('btnEditHeaderGroup');

    if (this.currentGroupId === 'all') {
      if (groupNameEl) groupNameEl.textContent = 'Todas as Senhas';
      if (breadcrumbNameEl) breadcrumbNameEl.textContent = 'Todas as Senhas';
      if (subEl) subEl.textContent = `${this.passwords.length} senhas salvas no cofre`;
      if (iconEl) {
        iconEl.style.background = '#6C63FF';
        iconEl.textContent = '🔐';
      }
      if (btnEdit) btnEdit.style.display = 'none';
    } else {
      const g = this.groups.find(x => x.id === this.currentGroupId);
      if (g) {
        if (groupNameEl) groupNameEl.textContent = g.name;
        if (breadcrumbNameEl) breadcrumbNameEl.textContent = g.name;
        const count = this.passwords.filter(p => p.groupId === g.id).length;
        if (subEl) subEl.textContent = `${count} ${count === 1 ? 'senha' : 'senhas'} salvas neste grupo`;
        if (iconEl) {
          if (g.icon && (g.icon.startsWith('data:image/') || g.icon.startsWith('http') || g.icon.startsWith('file://'))) {
            iconEl.style.background = 'transparent';
            iconEl.innerHTML = `<img src="${g.icon}" style="width:100%; height:100%; object-fit:cover; border-radius:16px;" alt="Ícone">`;
          } else {
            iconEl.style.background = g.color || '#6C63FF';
            const iconMap = { gamepad: '🎮', web: '🌐', shopping: '🛍️', fastfood: '🍔', streaming: '🎬', bank: '🏦', mail: '✉️', work: '💼', key: '🔑', folder: '📁' };
            iconEl.textContent = iconMap[g.icon] || (g.icon && g.icon.length <= 4 ? g.icon : '📁');
          }
        }
        if (btnEdit) btnEdit.style.display = 'inline-flex';
      }
    }
  },

  /**
   * Preenche e atualiza o select de filtro de categorias com as categorias disponíveis no grupo.
   */
  updateCategoryDropdown() {
    const selectCat = document.getElementById('selectCategoryFilter');
    if (!selectCat) return;

    // Obtém as senhas pertencentes ao grupo atual
    const groupPws = this.currentGroupId === 'all' 
      ? this.passwords 
      : this.passwords.filter(p => p.groupId === this.currentGroupId);

    // Obtém as categorias únicas e ordena alfabeticamente
    const categories = Array.from(new Set(groupPws.map(p => p.category).filter(c => c && c.trim()))).sort();

    let html = `<option value="all">Todas as categorias</option>`;
    for (const cat of categories) {
      const selected = this.categoryFilter === cat ? 'selected' : '';
      html += `<option value="${cat}" ${selected}>${cat}</option>`;
    }

    selectCat.innerHTML = html;
  },

  /**
   * Binda todos os eventos da view de senhas.
   */
  bindEvents() {
    // Clique no breadcrumb para voltar a "Grupos"
    const breadcrumbLink = document.getElementById('breadcrumbGroupsLink');
    if (breadcrumbLink) {
      breadcrumbLink.addEventListener('click', () => {
        if (this.app) this.app.switchView('groups');
      });
    }

    // Botão de Nova Senha
    const btnNewPw = document.getElementById('btnNewPw');
    if (btnNewPw) {
      btnNewPw.addEventListener('click', () => this.openDrawer());
    }

    // Botão de Gerar Senha ao rodapé
    const btnGoGen = document.getElementById('btnGoGenerator');
    if (btnGoGen) {
      btnGoGen.addEventListener('click', () => {
        if (this.app) this.app.switchView('generator');
      });
    }

    // Pesquisa de senhas
    const inputSearch = document.getElementById('inputSearchPw');
    if (inputSearch) {
      inputSearch.addEventListener('input', () => this.renderTable());
    }

    // Alternador de Abas (Todas, Favoritas, Recentes)
    document.querySelectorAll('.pw-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.pw-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.activeTab = btn.dataset.tab;
        this.renderTable();
      });
    });

    // Filtro por Categoria
    const selectCat = document.getElementById('selectCategoryFilter');
    if (selectCat) {
      selectCat.addEventListener('change', (e) => {
        this.categoryFilter = e.target.value;
        this.renderTable();
      });
    }

    // Ordenação
    const selectSort = document.getElementById('selectSortMode');
    if (selectSort) {
      selectSort.addEventListener('change', (e) => {
        this.sortMode = e.target.value;
        this.renderTable();
      });
    }

    // Fechar Drawer Modal
    const btnCloseDrawer = document.getElementById('btnCloseDrawer');
    const btnCancelDrawer = document.getElementById('btnCancelDrawer');
    const backdrop = document.getElementById('pwDrawerBackdrop');

    if (btnCloseDrawer) btnCloseDrawer.addEventListener('click', () => this.closeDrawer());
    if (btnCancelDrawer) btnCancelDrawer.addEventListener('click', () => this.closeDrawer());
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) this.closeDrawer();
      });
    }

    // Salvar Senha no Drawer Modal
    const btnSaveDrawer = document.getElementById('btnSaveDrawer');
    if (btnSaveDrawer) {
      btnSaveDrawer.addEventListener('click', (e) => {
        e.preventDefault();
        this.savePassword();
      });
    }

    // Alternar visibilidade da senha no Drawer
    const btnToggleEye = document.getElementById('btnToggleDrawerEye');
    const passInput = document.getElementById('pwPassInput');
    if (btnToggleEye && passInput) {
      btnToggleEye.addEventListener('click', () => {
        const isPass = passInput.type === 'password';
        passInput.type = isPass ? 'text' : 'password';
      });
    }

    // Copiar senha no Drawer
    const btnCopyPw = document.getElementById('btnCopyDrawerPw');
    if (btnCopyPw && passInput) {
      btnCopyPw.addEventListener('click', async () => {
        if (passInput.value) {
          if (window.api && window.api.clipboard) window.api.clipboard.writeText(passInput.value);
          else await navigator.clipboard.writeText(passInput.value);
          if (window.Toast) window.Toast.success('Senha copiada!');
        }
      });
    }

    // Gerar senha aleatória no Drawer
    const btnGenPw = document.getElementById('btnGenDrawerPw');
    if (btnGenPw && passInput) {
      btnGenPw.addEventListener('click', () => {
        const generated = this.generateRandomPassword(16);
        passInput.value = generated;
        passInput.type = 'text';
        this.updateStrengthMeter(generated);
      });
    }

    // Cálculo da força da senha em tempo real
    if (passInput) {
      passInput.addEventListener('input', (e) => {
        this.updateStrengthMeter(e.target.value);
      });
    }

    // Botão do cabeçalho para abrir configurações do grupo selecionado
    const btnEditHeaderGroup = document.getElementById('btnEditHeaderGroup');
    if (btnEditHeaderGroup) {
      btnEditHeaderGroup.addEventListener('click', () => {
        if (this.currentGroupId && this.currentGroupId !== 'all') {
          const g = this.groups.find(x => x.id === this.currentGroupId);
          if (g && window.GroupsView) {
            window.GroupsView.showGroupModal(g);
          }
        }
      });
    }

    // Botão para expandir/recolher a seção de Informações Adicionais no drawer
    const btnToggleAdd = document.getElementById('btnToggleAdditionalInfo');
    const secAdd = document.getElementById('sectionAdditionalInfo');
    const arrowAdd = document.getElementById('iconAdditionalInfoArrow');
    if (btnToggleAdd && secAdd) {
      btnToggleAdd.addEventListener('click', () => {
        const isHidden = secAdd.style.display === 'none';
        secAdd.style.display = isHidden ? 'block' : 'none';
        if (arrowAdd) {
          arrowAdd.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
        }
      });
    }
  },

  /**
   * Renderiza a tabela de senhas.
   */
  renderTable() {
    const wrapper = document.getElementById('pwTableWrapper');
    if (!wrapper) return;

    // Atualiza o dropdown de categorias dinâmico
    this.updateCategoryDropdown();

    let filtered = [...this.passwords];

    // 1. Filtro de Grupo
    if (this.currentGroupId !== 'all') {
      filtered = filtered.filter(p => p.groupId === this.currentGroupId);
    }

    // 2. Filtro de Categoria Selecionada
    if (this.categoryFilter && this.categoryFilter !== 'all') {
      filtered = filtered.filter(p => (p.category || '').toLowerCase() === this.categoryFilter.toLowerCase());
    }

    // 3. Filtro de Busca
    const searchVal = document.getElementById('inputSearchPw')?.value.toLowerCase().trim() || '';
    if (searchVal) {
      filtered = filtered.filter(p => 
        (p.name && p.name.toLowerCase().includes(searchVal)) ||
        (p.username && p.username.toLowerCase().includes(searchVal)) ||
        (p.category && p.category.toLowerCase().includes(searchVal))
      );
    }

    // 4. Filtro de Abas (Favoritas / Recentes)
    if (this.activeTab === 'favorites') {
      filtered = filtered.filter(p => p.isFavorite);
    } else if (this.activeTab === 'recent') {
      filtered.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }

    // 4. Ordenação
    if (this.sortMode === 'name_asc') {
      filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (this.sortMode === 'name_desc') {
      filtered.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    } else if (this.sortMode === 'date') {
      filtered.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }

    if (filtered.length === 0) {
      wrapper.innerHTML = `
        <div class="empty-state" style="padding: 48px 0;">
          <div class="empty-state__icon">
            <svg viewBox="0 0 24 24" fill="currentColor" width="48"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-13h2v6h-2zm0 8h2v2h-2z"/></svg>
          </div>
          <div class="empty-state__title">Nenhuma senha cadastrada</div>
          <div class="empty-state__desc">Clique em "Nova senha" para armazenar uma nova credencial com segurança.</div>
        </div>
      `;
      return;
    }

    let html = `
      <table class="pw-table">
        <thead>
          <tr>
            <th>Nome</th>
            <th>Usuário / E-mail</th>
            <th>Senha</th>
            <th>Link / Website</th>
            <th>Categoria</th>
            <th>Última alteração</th>
            <th style="width: 80px; text-align: right;">Ações</th>
          </tr>
        </thead>
        <tbody>
    `;

    for (const p of filtered) {
      const dateStr = p.updatedAt ? new Date(p.updatedAt * 1000).toLocaleDateString('pt-BR') : '—';
      const categoryTag = p.category ? `<span class="category-badge">${p.category}</span>` : '—';

      // Trata a URL para exibição amigável
      let displayUrl = '—';
      if (p.url) {
        try {
          const formatted = p.url.startsWith('http') ? p.url : `https://${p.url}`;
          const urlObj = new URL(formatted);
          displayUrl = urlObj.hostname.replace('www.', '');
        } catch (e) {
          displayUrl = p.url.length > 20 ? p.url.substring(0, 20) + '...' : p.url;
        }
      }

      html += `
        <tr data-id="${p.id}">
          <!-- Nome do Serviço -->
          <td>
            <div style="display:flex; align-items:center; gap:var(--space-3);">
              <div style="width:34px; height:34px; border-radius:8px; background:var(--bg-hover); display:flex; align-items:center; justify-content:center; font-size:16px;">
                ${this.getServiceIcon(p.name)}
              </div>
              <span style="font-weight:600;">${p.name}</span>
            </div>
          </td>

          <!-- Usuário / E-mail com opção para copiar -->
          <td>
            <div style="display:flex; align-items:center; gap:6px;">
              <span style="color:var(--text-secondary); max-width:140px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${p.username || ''}">${p.username || '—'}</span>
              ${p.username ? `
                <button class="btn btn-ghost btn-icon btn-sm btn-copy-user" data-user="${p.username}" title="Copiar Usuário/E-mail">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
                </button>
              ` : ''}
            </div>
          </td>

          <!-- Senha com opção de alternar visibilidade e copiar -->
          <td>
            <div style="display:flex; align-items:center; gap:6px;">
              <span class="pw-masked" id="passText_${p.id}">••••••••••••</span>
              <button class="btn btn-ghost btn-icon btn-sm btn-toggle-pass" data-id="${p.id}" title="Exibir/Ocultar Senha">
                <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>
              </button>
              <button class="btn btn-ghost btn-icon btn-sm btn-copy-pass" data-pass="${p.password || ''}" title="Copiar Senha">
                <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
              </button>
            </div>
          </td>

          <!-- Link / Website com opção de abrir e copiar -->
          <td>
            <div style="display:flex; align-items:center; gap:6px;">
              ${p.url ? `
                <button class="btn btn-ghost btn-icon btn-sm btn-open-url" data-url="${p.url}" title="Abrir link no navegador">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>
                </button>
                <span style="color:var(--primary); font-weight:500; max-width:120px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${p.url}">${displayUrl}</span>
                <button class="btn btn-ghost btn-icon btn-sm btn-copy-url" data-url="${p.url}" title="Copiar Link">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
                </button>
              ` : '<span style="color:var(--text-tertiary);">—</span>'}
            </div>
          </td>

          <!-- Categoria -->
          <td>${categoryTag}</td>

          <!-- Data de Última Alteração -->
          <td style="color:var(--text-secondary); font-size:var(--text-xs);">${dateStr}</td>

          <!-- Ações -->
          <td style="text-align:right;">
            <button class="btn-fav-star ${p.isFavorite ? 'active' : ''}" data-id="${p.id}" title="Favoritar">
              ${p.isFavorite ? '★' : '☆'}
            </button>
            <button class="btn btn-ghost btn-icon btn-sm btn-pw-edit" data-id="${p.id}" title="Editar">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
            </button>
          </td>
        </tr>
      `;
    }

    html += `</tbody></table>`;
    wrapper.innerHTML = html;

    // Binda eventos da tabela
    wrapper.querySelectorAll('.btn-toggle-pass').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const passTextEl = document.getElementById(`passText_${id}`);
        const p = this.passwords.find(x => x.id === id);
        if (passTextEl && p) {
          const isMasked = passTextEl.textContent === '••••••••••••';
          passTextEl.textContent = isMasked ? p.password : '••••••••••••';
          passTextEl.style.fontFamily = isMasked ? 'var(--font)' : 'monospace';
        }
      });
    });

    // Copiar usuário/e-mail
    wrapper.querySelectorAll('.btn-copy-user').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const user = btn.dataset.user;
        if (user) {
          if (window.api && window.api.clipboard) window.api.clipboard.writeText(user);
          else await navigator.clipboard.writeText(user);
          if (window.Toast) window.Toast.success('Usuário/E-mail copiado!');
        }
      });
    });

    // Abrir link no navegador
    wrapper.querySelectorAll('.btn-open-url').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const url = btn.dataset.url;
        if (url) {
          const formatted = url.startsWith('http') ? url : `https://${url}`;
          window.open(formatted, '_blank');
        }
      });
    });

    // Copiar link/URL
    wrapper.querySelectorAll('.btn-copy-url').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const url = btn.dataset.url;
        if (url) {
          if (window.api && window.api.clipboard) window.api.clipboard.writeText(url);
          else await navigator.clipboard.writeText(url);
          if (window.Toast) window.Toast.success('Link copiado!');
        }
      });
    });

    wrapper.querySelectorAll('.btn-copy-pass').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const pass = btn.dataset.pass;
        if (pass) {
          if (window.api && window.api.clipboard) window.api.clipboard.writeText(pass);
          else await navigator.clipboard.writeText(pass);
          if (window.Toast) window.Toast.success('Senha copiada para a área de transferência!');
        }
      });
    });

    wrapper.querySelectorAll('.btn-fav-star').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        await window.api.passwords.toggleFavorite(id);
        await this.loadData();
      });
    });

    wrapper.querySelectorAll('.btn-pw-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const p = this.passwords.find(x => x.id === btn.dataset.id);
        if (p) this.openDrawer(p);
      });
    });
  },

  /**
   * Helper para definir o ícone visual do serviço.
   */
  getServiceIcon(name = '') {
    const n = name.toLowerCase();
    if (n.includes('steam')) return '🎮';
    if (n.includes('epic')) return '🎮';
    if (n.includes('google') || n.includes('gmail')) return '🌐';
    if (n.includes('netflix') || n.includes('prime') || n.includes('disney')) return '🎬';
    if (n.includes('banco') || n.includes('nubank') || n.includes('bradesco') || n.includes('itau')) return '🏦';
    if (n.includes('github') || n.includes('gitlab')) return '💻';
    if (n.includes('discord') || n.includes('slack')) return '💬';
    return '🔑';
  },

  /**
   * Abre o Modal / Drawer lateral para criação ou edição de senha.
   * @param {Object|null} passwordObj 
   */
  openDrawer(passwordObj = null) {
    this.editingPassword = passwordObj;
    const drawerTitle = document.getElementById('drawerTitle');
    const selectGroup = document.getElementById('pwGroupSelect');

    if (drawerTitle) drawerTitle.textContent = passwordObj ? 'Editar senha' : 'Nova senha';

    // Preenche a lista de grupos disponíveis no select
    if (selectGroup) {
      selectGroup.innerHTML = this.groups.map(g => `
        <option value="${g.id}">${g.name}</option>
      `).join('');
      
      if (passwordObj && passwordObj.groupId) {
        selectGroup.value = passwordObj.groupId;
      } else if (this.currentGroupId !== 'all') {
        selectGroup.value = this.currentGroupId;
      }
    }

    // Preenche os campos principais se for edição ou limpa se for novo
    document.getElementById('pwNameInput').value = passwordObj ? passwordObj.name : '';
    document.getElementById('pwUserInput').value = passwordObj ? passwordObj.username : '';
    document.getElementById('pwPassInput').value = passwordObj ? passwordObj.password : '';
    document.getElementById('pwCategoryInput').value = passwordObj ? (passwordObj.category || '') : '';
    document.getElementById('pwUrlInput').value = passwordObj ? (passwordObj.url || '') : '';
    document.getElementById('pwNotesInput').value = passwordObj ? (passwordObj.notes || '') : '';
    document.getElementById('pwFavInput').checked = passwordObj ? !!passwordObj.isFavorite : false;

    // Preenche os campos da seção de Informações Adicionais
    const input2FA = document.getElementById('pw2faInput');
    const inputRecovery = document.getElementById('pwRecoveryInput');
    const inputPhone = document.getElementById('pwPhoneInput');
    const inputCreatedAt = document.getElementById('pwCreatedAtInput');
    const inputUpdatedAt = document.getElementById('pwUpdatedAtInput');

    if (input2FA) input2FA.value = passwordObj ? (passwordObj.twoFactor || '') : '';
    if (inputRecovery) inputRecovery.value = passwordObj ? (passwordObj.recovery || '') : '';
    if (inputPhone) inputPhone.value = passwordObj ? (passwordObj.phone || '') : '';

    // Formatação de data e hora de criação e última alteração (Somente leitura para o usuário)
    const nowStr = new Date().toLocaleString('pt-BR');
    if (inputCreatedAt) {
      inputCreatedAt.value = passwordObj && passwordObj.createdAt 
        ? new Date(passwordObj.createdAt * 1000).toLocaleString('pt-BR') 
        : `${nowStr} (Automático)`;
    }
    if (inputUpdatedAt) {
      inputUpdatedAt.value = passwordObj && passwordObj.updatedAt 
        ? new Date(passwordObj.updatedAt * 1000).toLocaleString('pt-BR') 
        : `${nowStr} (Automático)`;
    }

    // Esconde a seção de informações adicionais por padrão ao abrir o drawer
    const secAdd = document.getElementById('sectionAdditionalInfo');
    const arrowAdd = document.getElementById('iconAdditionalInfoArrow');
    if (secAdd) secAdd.style.display = 'none';
    if (arrowAdd) arrowAdd.style.transform = 'rotate(0deg)';

    this.updateStrengthMeter(passwordObj ? passwordObj.password : '');

    const backdrop = document.getElementById('pwDrawerBackdrop');
    if (backdrop) backdrop.classList.add('open');
  },

  /**
   * Fecha o Drawer modal.
   */
  closeDrawer() {
    const backdrop = document.getElementById('pwDrawerBackdrop');
    if (backdrop) backdrop.classList.remove('open');
    this.editingPassword = null;
  },

  /**
   * Salva a senha (criar ou atualizar) incluindo as informações adicionais.
   */
  async savePassword() {
    const name = document.getElementById('pwNameInput').value.trim();
    const groupId = document.getElementById('pwGroupSelect').value;
    const username = document.getElementById('pwUserInput').value.trim();
    const password = document.getElementById('pwPassInput').value;
    const category = document.getElementById('pwCategoryInput').value.trim();
    const url = document.getElementById('pwUrlInput').value.trim();
    const notes = document.getElementById('pwNotesInput').value.trim();
    const isFavorite = document.getElementById('pwFavInput').checked;

    // Obtém os dados da seção de Informações Adicionais
    const twoFactor = document.getElementById('pw2faInput')?.value.trim() || '';
    const recovery  = document.getElementById('pwRecoveryInput')?.value.trim() || '';
    const phone     = document.getElementById('pwPhoneInput')?.value.trim() || '';

    if (!name || !password) {
      if (window.Toast) window.Toast.warning('Preencha o nome do serviço e a senha.');
      return;
    }

    const payload = {
      groupId,
      name,
      username,
      password,
      category,
      url,
      notes,
      isFavorite,
      twoFactor,
      recovery,
      phone
    };

    if (this.editingPassword) {
      await window.api.passwords.update(this.editingPassword.id, payload);
      if (window.Toast) window.Toast.success('Senha atualizada com sucesso!');
    } else {
      await window.api.passwords.create(payload);
      if (window.Toast) window.Toast.success('Senha salva com sucesso!');
    }

    await this.loadData();
    this.closeDrawer();
  },

  /**
   * Atualiza a barra e rótulo de força da senha no modal.
   */
  updateStrengthMeter(pass = '') {
    const fill = document.getElementById('pwStrengthFill');
    const text = document.getElementById('pwStrengthText');
    const count = document.getElementById('pwCharCount');

    if (count) count.textContent = `${pass.length} / 20 caracteres`;

    let score = 0;
    if (pass.length >= 8) score++;
    if (pass.length >= 12) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    let label = 'Muito fraca';
    let color = '#EF4444';
    let width = '20%';

    if (score >= 4) {
      label = 'Forte';
      color = '#10B981';
      width = '100%';
    } else if (score >= 3) {
      label = 'Média';
      color = '#F59E0B';
      width = '60%';
    } else if (score >= 2) {
      label = 'Fraca';
      color = '#EF4444';
      width = '40%';
    }

    if (fill) {
      fill.style.width = pass.length === 0 ? '0%' : width;
      fill.style.background = color;
    }
    if (text) {
      text.textContent = pass.length === 0 ? 'Insira uma senha' : label;
      text.style.color = color;
    }
  },

  /**
   * Gera uma senha aleatória segura.
   */
  generateRandomPassword(length = 16) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
};
