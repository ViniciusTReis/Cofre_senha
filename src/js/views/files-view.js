/**
 * files-view.js — Gerenciador de Arquivos Seguros
 * 
 * Reutiliza a estrutura visual para categorias de arquivos à esquerda
 * e lista de arquivos à direita.
 */

window.FilesView = {
  app: null,
  currentGroupId: 'all',
  groups: [],
  files: [],

  /**
   * Inicializa a view.
   * @param {Object} app - Instância da aplicação principal
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza a estrutura HTML principal da view de arquivos.
   */
  async render() {
    return `
      <div class="pw-layout">
        <!-- Sidebar de Categorias de Arquivos -->
        <div class="pw-groups">
          <div class="pw-groups__header">
            <div class="pw-groups__title-row">
              <span class="pw-groups__title" data-i18n="files.title">Arquivos</span>
              <button class="btn btn-ghost btn-icon" id="btnNewFileCat" data-i18n-title="files.new_category" title="Nova Categoria">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
              </button>
            </div>
          </div>
          <div class="pw-groups__list" id="fileCatList">
            <!-- Lista de categorias injetada via JS -->
          </div>
        </div>

        <!-- Área Principal de Arquivos -->
        <div class="pw-list-area">
          <div class="pw-header">
            <div class="pw-header__info">
              <div>
                <div class="pw-header__title" id="currentFileCatName">Todas as Categorias</div>
                <div class="text-sm text-secondary" id="currentFileCount">0 arquivos</div>
              </div>
            </div>
            <div class="pw-header__actions">
              <button class="btn btn-primary" id="btnAddFile">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                <span data-i18n="files.add_file">Adicionar Arquivo</span>
              </button>
              <button class="btn btn-secondary btn-icon" id="btnEditFileCat" style="display:none;" data-i18n-title="common.edit" title="Editar Categoria">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
              </button>
            </div>
          </div>

          <div class="pw-content" id="filesList" style="padding:var(--space-6);">
            <!-- Grid de arquivos injetado via JS -->
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Executado após renderizar a página.
   */
  async afterRender() {
    this.currentGroupId = 'all';
    await this.loadData();
    this.bindEvents();
  },

  /**
   * Carrega os grupos de arquivos e arquivos do backend.
   */
  async loadData() {
    try {
      this.groups = await window.api.fileGroups.getAll();
      this.files = await window.api.files.getByGroup('all');
      this.renderGroups();
      this.renderFiles();
    } catch (e) {
      console.error('[FilesView] Erro ao carregar dados:', e);
    }
  },

  /**
   * Binda os eventos dos botões.
   */
  bindEvents() {
    // Botão de Criar Categoria
    document.getElementById('btnNewFileCat').addEventListener('click', () => this.showCategoryModal());

    // Botão de Adicionar Arquivo
    document.getElementById('btnAddFile').addEventListener('click', async () => {
      const filePath = await window.api.dialog.openFile();
      if (!filePath) return; // Seleção cancelada pelo usuário

      let groupId = this.currentGroupId;
      if (groupId === 'all') {
        if (this.groups.length > 0) {
          groupId = this.groups[0].id;
        } else {
          // Cria uma categoria padrão se não houver nenhuma
          const catRes = await window.api.fileGroups.create({ name: 'Geral' });
          groupId = catRes.id;
          await this.loadData();
        }
      }

      const result = await window.api.files.add(groupId, filePath);
      if (result && result.success) {
        if (window.Toast) window.Toast.success(window.i18n.t('common.success'));
        await this.loadData();
      } else if (result && result.message !== 'cancelled') {
        if (window.Toast) window.Toast.error('Erro ao adicionar arquivo');
      }
    });

    // Botão de Editar Categoria atual
    document.getElementById('btnEditFileCat').addEventListener('click', () => {
      if (this.currentGroupId && this.currentGroupId !== 'all') {
        const g = this.groups.find(x => x.id === this.currentGroupId);
        if (g) this.showCategoryModal(g);
      }
    });
  },

  /**
   * Renderiza a lista de categorias na barra lateral.
   */
  renderGroups() {
    const list = document.getElementById('fileCatList');
    if (!list) return;

    let html = `
      <div class="group-item ${this.currentGroupId === 'all' ? 'active' : ''}" data-id="all">
        <div class="group-item__left">
          <div class="group-icon" style="background: var(--primary)">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>
          </div>
          <span class="group-name">Todas</span>
        </div>
        <span class="group-count">${this.files.length}</span>
      </div>
    `;

    for (const g of this.groups) {
      const count = this.files.filter(f => f.fileGroupId === g.id).length;
      html += `
        <div class="group-item ${this.currentGroupId === g.id ? 'active' : ''}" data-id="${g.id}">
          <div class="group-item__left">
            <div class="group-icon" style="background: ${g.color || 'var(--text-tertiary)'}">
              <svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2z"/></svg>
            </div>
            <span class="group-name">${g.name}</span>
          </div>
          <span class="group-count">${count}</span>
        </div>
      `;
    }

    list.innerHTML = html;

    list.querySelectorAll('.group-item').forEach(el => {
      el.addEventListener('click', () => {
        this.currentGroupId = el.dataset.id;
        this.updateHeader();
        this.renderGroups();
        this.renderFiles();
      });
    });
  },

  /**
   * Atualiza o cabeçalho com o nome do grupo atual.
   */
  updateHeader() {
    const titleEl = document.getElementById('currentFileCatName');
    const btnEdit = document.getElementById('btnEditFileCat');

    if (this.currentGroupId === 'all') {
      titleEl.textContent = 'Todas as Categorias';
      btnEdit.style.display = 'none';
    } else {
      const g = this.groups.find(x => x.id === this.currentGroupId);
      if (g) {
        titleEl.textContent = g.name;
        btnEdit.style.display = 'inline-flex';
      }
    }
  },

  /**
   * Renderiza a grade de arquivos.
   */
  renderFiles() {
    const list = document.getElementById('filesList');
    if (!list) return;

    let filtered = this.files;
    if (this.currentGroupId !== 'all') {
      filtered = filtered.filter(f => f.fileGroupId === this.currentGroupId);
    }

    document.getElementById('currentFileCount').textContent = `${filtered.length} arquivos`;

    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">
            <svg viewBox="0 0 24 24" fill="currentColor" width="48"><path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6 10H8v-2h6v2zm2-4H8v-2h8v2z"/></svg>
          </div>
          <div class="empty-state__title">Nenhum arquivo nesta categoria.</div>
        </div>
      `;
      return;
    }

    let html = '<div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: var(--space-4);">';

    for (const f of filtered) {
      const fileName = f.name || 'Arquivo sem nome';
      const ext = fileName.includes('.') ? fileName.split('.').pop().toUpperCase() : 'FILE';
      let size = ((f.size || 0) / 1024).toFixed(1) + ' KB';
      if ((f.size || 0) > 1024 * 1024) size = ((f.size || 0) / (1024 * 1024)).toFixed(1) + ' MB';

      html += `
        <div class="card card-clickable" style="display:flex; flex-direction:column; gap:var(--space-3);" data-id="${f.id}">
          <div style="height:100px; background:var(--bg-hover); border-radius:var(--radius-md); display:flex; align-items:center; justify-content:center; color:var(--text-tertiary);">
            <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-size:var(--text-sm); font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${fileName}">${fileName}</div>
            <div style="font-size:var(--text-xs); color:var(--text-secondary); display:flex; justify-content:space-between; margin-top:4px;">
              <span>${ext}</span>
              <span>${size}</span>
            </div>
          </div>
        </div>
      `;
    }

    html += '</div>';
    list.innerHTML = html;

    // Clique no card de arquivo abre as opções e download
    list.querySelectorAll('.card-clickable').forEach(card => {
      card.addEventListener('click', () => {
        const file = this.files.find(f => f.id === card.dataset.id);
        if (file) this.showFileOptions(file);
      });
    });
  },

  /**
   * Exibe modal com detalhes e ações do arquivo (Download, Excluir).
   * @param {Object} f - Objeto do arquivo selecionado
   */
  showFileOptions(f) {
    const fileName = f.name || 'Arquivo sem nome';
    const ext = fileName.includes('.') ? fileName.split('.').pop().toUpperCase() : 'FILE';
    let size = ((f.size || 0) / 1024).toFixed(1) + ' KB';
    if ((f.size || 0) > 1024 * 1024) size = ((f.size || 0) / (1024 * 1024)).toFixed(1) + ' MB';

    const content = `
      <div style="display:flex; flex-direction:column; align-items:center; gap:var(--space-4); text-align:center;">
        <div style="width:80px; height:80px; background:var(--bg-hover); border-radius:var(--radius-lg); display:flex; align-items:center; justify-content:center; color:var(--primary);">
          <svg viewBox="0 0 24 24" fill="currentColor" width="40"><path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zm2 16H8v-2h8v2zm0-4H8v-2h8v2zm-3-5V3.5L18.5 9H13z"/></svg>
        </div>
        <div>
          <div style="font-weight:700; word-break:break-all;">${fileName}</div>
          <div style="font-size:var(--text-sm); color:var(--text-secondary); margin-top:4px;">${ext} • ${size}</div>
        </div>
      </div>
    `;

    window.Modal.show({
      title: 'Detalhes do Arquivo',
      size: 'sm',
      content,
      buttons: [
        { label: 'Baixar', class: 'btn-primary', onClick: async (e, close) => {
            const res = await window.api.files.download(f.id);
            if (res && res.success) {
              if (window.Toast) window.Toast.success(window.i18n.t('common.success'));
              close();
            }
        }},
        { label: window.i18n.t('common.delete'), class: 'btn-danger', onClick: async (e, close) => {
            const confirm = await window.ConfirmDialog.show({
              title: window.i18n.t('common.delete'),
              message: 'Tem certeza que deseja excluir este arquivo permanentemente?'
            });
            if (confirm) {
              await window.api.files.delete(f.id);
              await this.loadData();
              close();
              if (window.Toast) window.Toast.success(window.i18n.t('common.success'));
            }
        }}
      ]
    });
  },

  /**
   * Exibe modal para criar ou editar categoria de arquivo.
   * @param {Object|null} group - Categoria se for edição, ou null se for criação
   */
  showCategoryModal(group = null) {
    const isEdit = !!group;
    const title = isEdit ? 'Editar Categoria' : 'Nova Categoria';

    const content = `
      <form id="fileCatForm" class="form-section">
        <div class="form-group">
          <label class="form-label">Nome da categoria</label>
          <input type="text" class="input" id="fcNameInput" value="${group ? group.name : ''}" placeholder="Ex: Documentos, Fotos" required>
        </div>
      </form>
    `;

    const buttons = [
      { label: window.i18n.t('common.cancel'), class: 'btn-ghost' },
      { label: window.i18n.t('common.save'), class: 'btn-primary', onClick: async (e, close, bd) => {
          const name = bd.querySelector('#fcNameInput').value.trim();
          if (!name) return;

          if (isEdit) {
            await window.api.fileGroups.update(group.id, { name });
            if (window.Toast) window.Toast.success('Categoria atualizada');
          } else {
            await window.api.fileGroups.create({ name });
            if (window.Toast) window.Toast.success('Categoria criada');
          }
          await this.loadData();
          close();
      }}
    ];

    if (isEdit) {
      buttons.unshift({
        label: window.i18n.t('common.delete'), class: 'btn-danger', onClick: async (e, close) => {
          const confirm = await window.ConfirmDialog.show({
            title: window.i18n.t('common.delete'),
            message: 'Deletar esta categoria também deletará os arquivos dentro dela. Continuar?'
          });
          if (confirm) {
            await window.api.fileGroups.delete(group.id);
            this.currentGroupId = 'all';
            await this.loadData();
            close();
            if (window.Toast) window.Toast.success(window.i18n.t('common.success'));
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
        const inputName = bd.querySelector('#fcNameInput');
        if (inputName) inputName.focus();
      }
    });
  }
};
