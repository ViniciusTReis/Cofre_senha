/**
 * groups-view.js — Gerenciador e Visualizador de Grupos
 * 
 * Permite organizar as senhas em múltiplos grupos (jogos, bancos, sites, etc.)
 * Suporta alternância entre exibição Horizontal (Grid) e Vertical (Lista).
 */

window.GroupsView = {
  app: null,
  groups: [],
  viewMode: localStorage.getItem('cs_groups_view_mode') || 'grid', // 'grid' (horizontal) ou 'list' (vertical)

  /**
   * Inicializa o controller recebendo a instância da aplicação principal.
   * @param {Object} app - Instância global da aplicação
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza o layout principal da tela de grupos.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    return `
      <div class="groups-view page">
        <!-- Cabeçalho com título, busca, alternador de layout e botão de novo grupo -->
        <div class="groups-header">
          <div>
            <h1 class="groups-header__title" data-i18n="nav.groups">Grupos</h1>
            <p class="groups-header__subtitle">Organize suas senhas em grupos para encontrá-las com mais facilidade.</p>
          </div>

          <div class="groups-controls">
            <!-- Barra de Pesquisa -->
            <div class="input-wrapper" style="width: 220px;">
              <span class="input-icon">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
              </span>
              <input type="text" class="input search-input" id="inputSearchGroups" placeholder="Buscar grupos...">
            </div>

            <!-- Alternador de layout: Horizontal (Grid) vs Vertical (Lista) -->
            <div class="view-mode-toggle" id="viewModeToggle">
              <button class="view-mode-btn ${this.viewMode === 'grid' ? 'active' : ''}" id="btnModeGrid" title="Visualização Horizontal em Grade">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M4 4h4v4H4V4zm6 0h4v4h-4V4zm6 0h4v4h-4V4zM4 10h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4zM4 16h4v4H4v-4zm6 0h4v4h-4v-4zm6 0h4v4h-4v-4z"/></svg>
              </button>
              <button class="view-mode-btn ${this.viewMode === 'list' ? 'active' : ''}" id="btnModeList" title="Visualização Vertical em Lista">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M4 14h16v-2H4v2zm0 5h16v-2H4v2zM4 5v2h16V5H4z"/></svg>
              </button>
            </div>

            <!-- Botão de Novo Grupo -->
            <button class="btn btn-primary" id="btnCreateGroup">
              <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
              <span data-i18n="groups.new">Novo grupo</span>
            </button>
          </div>
        </div>

        <!-- Container dinâmico onde os cards de grupos serão inseridos -->
        <div class="groups-container mode-${this.viewMode}" id="groupsContainer">
          <div class="empty-state" style="padding: 40px 0;">
            <div class="spinner" style="border-top-color:var(--primary);width:28px;height:28px;border-width:3px;"></div>
          </div>
        </div>

        <!-- Rodapé informativo com Dica -->
        <div class="groups-tip-box">
          <span class="groups-tip-box__icon">💡</span>
          <div>
            <div class="groups-tip-box__title">Dica</div>
            Crie grupos para manter suas senhas organizadas. Ex.: Trabalho, Pessoal, Redes Sociais, Bancos, etc.
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Executado após a renderização do HTML na tela.
   */
  async afterRender() {
    await this.loadData();
    this.bindEvents();
  },

  /**
   * Carrega os grupos de senhas do backend de forma rápida.
   */
  async loadData() {
    try {
      this.groups = await window.api.groups.getAll();
      this.renderGroups();
    } catch (e) {
      console.error('[GroupsView] Erro ao carregar grupos:', e);
      if (window.Toast) window.Toast.error('Erro ao carregar grupos de senhas');
    }
  },

  /**
   * Registra os ouvintes de eventos da view de grupos.
   */
  bindEvents() {
    // Botão de Criar Grupo
    const btnCreate = document.getElementById('btnCreateGroup');
    if (btnCreate) {
      btnCreate.addEventListener('click', () => this.showGroupModal());
    }

    // Campo de busca com filtro dinâmico
    const inputSearch = document.getElementById('inputSearchGroups');
    if (inputSearch) {
      inputSearch.addEventListener('input', (e) => {
        this.renderGroups(e.target.value.toLowerCase().trim());
      });
    }

    // Botões de alternar modo de exibição (Horizontal Grid vs Vertical List)
    const btnGrid = document.getElementById('btnModeGrid');
    const btnList = document.getElementById('btnModeList');

    if (btnGrid) {
      btnGrid.addEventListener('click', () => this.setViewMode('grid'));
    }
    if (btnList) {
      btnList.addEventListener('click', () => this.setViewMode('list'));
    }
  },

  /**
   * Alterna entre o modo de grade (horizontal) e lista (vertical).
   * @param {'grid'|'list'} mode 
   */
  setViewMode(mode) {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    localStorage.setItem('cs_groups_view_mode', mode);

    const btnGrid = document.getElementById('btnModeGrid');
    const btnList = document.getElementById('btnModeList');
    const container = document.getElementById('groupsContainer');

    if (btnGrid) btnGrid.classList.toggle('active', mode === 'grid');
    if (btnList) btnList.classList.toggle('active', mode === 'list');
    
    if (container) {
      container.className = `groups-container mode-${mode}`;
      this.renderGroups();
    }
  },

  /**
   * Renderiza os cards no modo de exibição selecionado.
   * @param {string} filter - Termo de busca opcional
   */
  renderGroups(filter = '') {
    const container = document.getElementById('groupsContainer');
    if (!container) return;

    container.innerHTML = '';

    const list = (this.groups || []).filter(g => g.name.toLowerCase().includes(filter));

    if (list.length === 0 && filter !== '') {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; padding: 40px 0;">
          <div class="empty-state__icon">
            <svg viewBox="0 0 24 24" fill="currentColor" width="48"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
          </div>
          <div class="empty-state__title">Nenhum grupo encontrado</div>
          <div class="empty-state__desc">Nenhum resultado para "${filter}"</div>
        </div>
      `;
      return;
    }

    // Renderiza cada grupo existente
    for (const g of list) {
      const count = g.passwordCount || 0;
      const countText = `${count} ${count === 1 ? 'senhat' : 'senhas'}`.replace('senhat', 'senha');
      const iconBg = g.color || '#6C63FF';
      const iconDisplay = g.icon || '📁';

      const card = document.createElement('div');
      card.className = 'group-card';
      card.dataset.id = g.id;

      if (this.viewMode === 'grid') {
        // Layout Horizontal (Grid Card)
        card.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div style="width:44px; height:44px; border-radius:12px; background:${iconBg}; display:flex; align-items:center; justify-content:center; color:#fff; font-size:22px; box-shadow:0 4px 12px ${iconBg}40;">
              ${this.getIconHtml(g.icon, g.color)}
            </div>
            <button class="btn btn-ghost btn-icon btn-group-menu" title="Opções do Grupo">
              <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
            </button>
          </div>
          <div style="margin-top:auto;">
            <div style="font-weight:700; font-size:var(--text-lg); color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${g.name}">${g.name}</div>
            <div style="font-size:var(--text-xs); color:var(--text-secondary); margin-top:4px; display:flex; align-items:center; gap:4px;">
              <svg viewBox="0 0 24 24" fill="currentColor" width="12" height="12"><path d="M12.65 10C11.83 7.67 9.61 6 7 6c-3.31 0-6 2.69-6 6s2.69 6 6 6c2.61 0 4.83-1.67 5.65-4H17v2h2v-2h2v-2h-8.35zM7 14c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z"/></svg>
              <span>${countText}</span>
            </div>
          </div>
        `;
      } else {
        // Layout Vertical (List Row)
        card.innerHTML = `
          <div style="display:flex; align-items:center; gap:var(--space-4); flex:1; min-width:0;">
            <div style="width:40px; height:40px; border-radius:10px; background:${iconBg}; display:flex; align-items:center; justify-content:center; color:#fff; font-size:20px; flex-shrink:0;">
              ${this.getIconHtml(g.icon, g.color)}
            </div>
            <div style="flex:1; min-width:0;">
              <div style="font-weight:700; font-size:var(--text-md); color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${g.name}</div>
              <div style="font-size:var(--text-xs); color:var(--text-secondary); margin-top:2px;">${countText}</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:var(--space-3);">
            <span style="font-size:var(--text-xs); font-weight:600; color:var(--text-tertiary); background:var(--bg-hover); padding:4px 8px; border-radius:var(--radius-sm);">${count} itens</span>
            <button class="btn btn-ghost btn-icon btn-group-menu" title="Opções do Grupo">
              <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
            </button>
          </div>
        `;
      }

      // Clique no card abre as senhas deste grupo
      card.addEventListener('click', (e) => {
        if (!e.target.closest('.btn-group-menu')) {
          if (window.PasswordsView) window.PasswordsView.currentGroupId = g.id;
          if (this.app) this.app.switchView('passwords');
        }
      });

      // Clique no botão de menu (3 pontos)
      const btnMenu = card.querySelector('.btn-group-menu');
      if (btnMenu) {
        btnMenu.addEventListener('click', (e) => {
          e.stopPropagation();
          this.showGroupModal(g);
        });
      }

      container.appendChild(card);
    }

    // Se estiver no Modo Grid (Horizontal), renderiza o Card Pontilhado de "+ Adicionar grupo" no final
    if (this.viewMode === 'grid') {
      const addCard = document.createElement('div');
      addCard.className = 'group-card--add';
      addCard.innerHTML = `
        <div class="group-card--add__icon">
          <svg viewBox="0 0 24 24" fill="currentColor" width="24" height="24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
        </div>
        <div class="group-card--add__text">Adicionar grupo</div>
      `;
      addCard.addEventListener('click', () => this.showGroupModal());
      container.appendChild(addCard);
    }
  },

  /**
   * Helper para renderizar o ícone ou SVG correspondente do grupo.
   */
  getIconHtml(icon, color) {
    // Mapeamento simples de emojis / ícones de grupo
    const iconMap = {
      'gamepad': '🎮',
      'web': '🌐',
      'shopping': '🛍️',
      'fastfood': '🍔',
      'streaming': '🎬',
      'bank': '🏦',
      'mail': '✉️',
      'work': '💼',
      'key': '🔑',
      'folder': '📁'
    };

    if (iconMap[icon]) {
      return iconMap[icon];
    }
    // Se o ícone for um emoji diretamente
    if (icon && icon.length <= 4) {
      return icon;
    }
    // Fallback padrão SVG de pasta
    return `<svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>`;
  },

  /**
   * Modal de Criação / Edição de Grupos com seletor de cor e ícone.
   * @param {Object|null} group 
   */
  showGroupModal(group = null) {
    const isEdit = !!group;
    const title = isEdit ? 'Editar Grupo' : 'Novo Grupo';

    const colors = ['#6C63FF', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#8B5CF6', '#EC4899', '#64748B'];
    const icons = [
      { id: 'folder', label: '📁' },
      { id: 'gamepad', label: '🎮' },
      { id: 'web', label: '🌐' },
      { id: 'shopping', label: '🛍️' },
      { id: 'fastfood', label: '🍔' },
      { id: 'streaming', label: '🎬' },
      { id: 'bank', label: '🏦' },
      { id: 'mail', label: '✉️' },
      { id: 'work', label: '💼' },
      { id: 'key', label: '🔑' }
    ];

    let selectedColor = group ? (group.color || colors[0]) : colors[0];
    let selectedIcon = group ? (group.icon || icons[0].id) : icons[0].id;

    const content = `
      <form id="modalGroupForm" class="form-section">
        <div class="form-group" style="margin-bottom:var(--space-4);">
          <label class="form-label">Nome do grupo</label>
          <input type="text" class="input" id="gNameInput" value="${group ? group.name : ''}" placeholder="Ex.: Jogos, Sites, Compras, Bancos" required>
        </div>

        <div class="form-group" style="margin-bottom:var(--space-4);">
          <label class="form-label">Ícone do Grupo</label>
          <div class="icon-picker-grid" style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;" id="iconPicker">
            ${icons.map(ic => `
              <div class="icon-swatch ${ic.id === selectedIcon ? 'selected' : ''}" data-icon="${ic.id}" style="width:36px; height:36px; border-radius:8px; background:var(--bg-hover); display:flex; align-items:center; justify-content:center; font-size:18px; cursor:pointer; border:2px solid ${ic.id === selectedIcon ? 'var(--primary)' : 'transparent'};">
                ${ic.label}
              </div>
            `).join('')}
          </div>
        </div>

        <div class="form-group">
          <label class="form-label">Cor de destaque</label>
          <div class="color-picker-grid" style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;" id="colorPicker">
            ${colors.map(c => `
              <div class="color-swatch ${c === selectedColor ? 'selected' : ''}" data-color="${c}" style="background-color:${c}; width:32px; height:32px; border-radius:50%; cursor:pointer; border:2px solid ${c === selectedColor ? 'var(--text-primary)' : 'transparent'};"></div>
            `).join('')}
          </div>
        </div>
      </form>
    `;

    const buttons = [
      { label: 'Cancelar', class: 'btn-ghost' },
      { label: 'Salvar Grupo', class: 'btn-primary', onClick: async (e, close, bd) => {
          const nameInput = bd.querySelector('#gNameInput');
          const name = nameInput ? nameInput.value.trim() : '';
          if (!name) return;

          if (isEdit) {
            await window.api.groups.update(group.id, { name, icon: selectedIcon, color: selectedColor });
            if (window.Toast) window.Toast.success('Grupo atualizado com sucesso!');
          } else {
            await window.api.groups.create({ name, icon: selectedIcon, color: selectedColor });
            if (window.Toast) window.Toast.success('Grupo criado com sucesso!');
          }

          await this.loadData();
          close();
      }}
    ];

    if (isEdit) {
      buttons.unshift({
        label: 'Excluir Grupo', class: 'btn-danger', onClick: async (e, close) => {
          const confirm = await window.ConfirmDialog.show({
            title: 'Excluir Grupo',
            message: `Tem certeza que deseja excluir o grupo "${group.name}"? Todas as senhas dentro dele também serão excluídas.`
          });
          if (confirm) {
            await window.api.groups.delete(group.id);
            await this.loadData();
            close();
            if (window.Toast) window.Toast.success('Grupo excluído');
          }
        }
      });
    }

    window.Modal.show({
      title,
      size: 'sm',
      content,
      buttons,
      onOpen: (bd) => {
        const inp = bd.querySelector('#gNameInput');
        if (inp) inp.focus();

        // Seletor de Ícone
        bd.querySelectorAll('.icon-swatch').forEach(sw => {
          sw.addEventListener('click', () => {
            bd.querySelectorAll('.icon-swatch').forEach(s => s.style.borderColor = 'transparent');
            sw.style.borderColor = 'var(--primary)';
            selectedIcon = sw.dataset.icon;
          });
        });

        // Seletor de Cor
        bd.querySelectorAll('.color-swatch').forEach(sw => {
          sw.addEventListener('click', () => {
            bd.querySelectorAll('.color-swatch').forEach(s => s.style.borderColor = 'transparent');
            sw.style.borderColor = 'var(--text-primary)';
            selectedColor = sw.dataset.color;
          });
        });
      }
    });
  }
};
