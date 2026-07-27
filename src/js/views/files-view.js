/**
 * files-view.js — Gerenciador de Arquivos Seguros (Cofre Senha)
 * 
 * Implementação fiel ao protótipo de design:
 * 1. Barra Superior: Título "Arquivos", subtítulo "Armazene imagens e PDFs com segurança".
 * 2. Área Central com Abas (Imagens vs PDFs), busca, botão "+ Adicionar arquivo", alternador Grade/Lista,
 *    cartões com miniatura, crachá roxo no canto, data, tamanho, favoritos e menu de 3 pontos (...).
 * 3. Painel Direito Fixo com Preview de imagem/PDF, 4 botões de ação em linha (Abrir, Baixar, Copiar, Excluir),
 *    Informações detalhadas do arquivo e Seção de Anotações com salvamento automático (máx 1000 caracteres).
 */

window.FilesView = {
  app: null,
  files: [],
  selectedFile: null,
  activeTab: 'images', // 'images' ou 'pdfs'
  viewMode: 'grid',    // 'grid' ou 'list'
  searchQuery: '',
  isEditingNotes: false,
  autoSaveTimer: null,

  /**
   * Inicializa o controller recebendo a instância da aplicação principal.
   * @param {Object} app - Instância global do App
   */
  init(app) {
    this.app = app;
    this.viewMode = localStorage.getItem('cs_files_view_mode') || 'grid';
  },

  /**
   * Renderiza a estrutura de 3 áreas da view de arquivos conforme o protótipo.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    return `
      <div class="files-layout page">
        <!-- ─── 1. Barra Superior (Header Bar) ────────────────────────── -->
        <div class="files-header-bar">
          <div class="files-header-bar__info">
            <h1 class="files-header-bar__title">Arquivos</h1>
            <span class="files-header-bar__subtitle">Armazene imagens e PDFs com segurança</span>
          </div>
        </div>

        <!-- ─── 2. Área Central (Abas, Busca, Grade/Lista de Arquivos) ─ -->
        <div class="files-main-area">
          <!-- Guias de Abas (Imagens vs PDFs) -->
          <div class="files-tabs-bar">
            <div class="files-tab-item ${this.activeTab === 'images' ? 'active' : ''}" data-tab="images">Imagens</div>
            <div class="files-tab-item ${this.activeTab === 'pdfs' ? 'active' : ''}" data-tab="pdfs">PDFs</div>
          </div>

          <!-- Barra de Controles (Pesquisa, Botão Adicionar e Grade/Lista) -->
          <div class="files-controls-bar">
            <div class="input-wrapper" style="width: 280px;">
              <span class="input-icon">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 14z"/></svg>
              </span>
              <input type="text" class="input search-input" id="inputSearchFiles" placeholder="Buscar arquivos...">
            </div>

            <div style="display:flex; align-items:center; gap:var(--space-3);">
              <!-- Botão + Adicionar Arquivo (Roxo) -->
              <button class="btn btn-primary" id="btnAddFile">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                <span>Adicionar arquivo</span>
              </button>
              <input type="file" id="inputNativeAddFile" accept="image/*,.pdf,application/pdf" multiple style="display:none;">

              <!-- Alternador Grade vs Lista -->
              <div style="display:flex; background:var(--bg-hover); padding:3px; border-radius:var(--radius-md); gap:2px; border:1px solid var(--border);">
                <button class="btn btn-ghost btn-sm btn-icon ${this.viewMode==='grid'?'active':''}" id="btnFilesGrid" title="Visualização em Grade" style="padding:4px 6px;">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M4 11h5V5H4v6zm0 7h5v-6H4v6zm6 0h5v-6h-5v6zm6 0h5v-6h-5v6zm-6-7h5V5h-5v6zm6-6v6h5V5h-5z"/></svg>
                </button>
                <button class="btn btn-ghost btn-sm btn-icon ${this.viewMode==='list'?'active':''}" id="btnFilesList" title="Reorganizar para horizontal" style="padding:4px 6px;">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M4 14h16v-2H4v2zm0 5h16v-2H4v2zM4 5v2h16V5H4z"/></svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Container de Arquivos Dinâmico -->
          <div class="files-container mode-${this.viewMode}" id="filesContainer">
            <!-- Injetado dinamicamente -->
          </div>

          <!-- Rodapé com Contador da Lista -->
          <div style="padding:8px var(--space-6); font-size:var(--text-xs); color:var(--text-secondary); border-top:1px solid var(--border-light);" id="filesCountFooter">
            0 arquivos
          </div>
        </div>

        <!-- ─── 3. Painel Direito Fixo (Side Panel) ─────────────────── -->
        <div class="files-side-panel" id="filesSidePanel">
          <!-- Injetado dinamicamente com base em this.selectedFile -->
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
   * Carrega os arquivos criptografados salvos no banco.
   */
  async loadData() {
    try {
      const allFiles = await window.api.files.getByGroup('all');
      this.files = (allFiles || []).filter(f => {
        const mime = (f.mimeType || '').toLowerCase();
        const name = (f.name || '').toLowerCase();
        return mime.startsWith('image/') || mime === 'application/pdf' || name.endsWith('.pdf');
      });

      // Mantém a seleção do arquivo atual se ainda existir
      if (this.selectedFile) {
        this.selectedFile = this.files.find(f => f.id === this.selectedFile.id) || null;
      }
      // Se nenhum arquivo estiver selecionado e houver arquivos, seleciona o primeiro
      if (!this.selectedFile && this.files.length > 0) {
        this.selectedFile = this.files[0];
      }

      this.renderFiles();
      this.renderSidePanel();
    } catch (e) {
      console.error('[FilesView] Erro ao carregar dados:', e);
    }
  },

  /**
   * Registra os ouvintes de eventos da interface.
   */
  bindEvents() {
    // Alternância de Abas (Imagens vs PDFs)
    document.querySelectorAll('.files-tab-item').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.files-tab-item').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeTab = tab.dataset.tab;
        this.renderFiles();
      });
    });

    // Campo de Pesquisa
    const inputSearch = document.getElementById('inputSearchFiles');
    if (inputSearch) {
      inputSearch.addEventListener('input', (e) => {
        this.searchQuery = e.target.value.toLowerCase().trim();
        this.renderFiles();
      });
    }

    // Botões Grade vs Lista
    const btnGrid = document.getElementById('btnFilesGrid');
    const btnList = document.getElementById('btnFilesList');
    if (btnGrid) btnGrid.addEventListener('click', () => this.setViewMode('grid'));
    if (btnList) btnList.addEventListener('click', () => this.setViewMode('list'));

    // Botão Adicionar Arquivo
    const btnAdd = document.getElementById('btnAddFile');
    const inputNative = document.getElementById('inputNativeAddFile');

    if (btnAdd) {
      btnAdd.addEventListener('click', async () => {
        if (window.api.files.selectAndAdd) {
          const res = await window.api.files.selectAndAdd('all');
          if (res && res.success && res.count > 0) {
            if (window.Toast) window.Toast.success(`${res.count} arquivo(s) adicionado(s)!`);
            await this.loadData();
            return;
          }
        }
        if (inputNative) inputNative.click();
      });
    }

    if (inputNative) {
      inputNative.addEventListener('change', async (e) => {
        const files = Array.from(e.target.files);
        if (files.length === 0) return;

        let addedCount = 0;
        for (const file of files) {
          if (file.path) {
            const res = await window.api.files.add('all', file.path, file.name, '');
            if (res && res.success) addedCount++;
          }
        }

        if (addedCount > 0) {
          if (window.Toast) window.Toast.success(`${addedCount} arquivo(s) adicionado(s) com sucesso!`);
          await this.loadData();
        }
      });
    }
  },

  /**
   * Alterna entre visualização em Grade (Grid) e Lista (Horizontal).
   * @param {'grid'|'list'} mode 
   */
  setViewMode(mode) {
    if (this.viewMode === mode) return;
    this.viewMode = mode;
    localStorage.setItem('cs_files_view_mode', mode);

    const btnGrid = document.getElementById('btnFilesGrid');
    const btnList = document.getElementById('btnFilesList');
    const container = document.getElementById('filesContainer');

    if (btnGrid) btnGrid.classList.toggle('active', mode === 'grid');
    if (btnList) btnList.classList.toggle('active', mode === 'list');

    if (container) {
      container.className = `files-container mode-${mode}`;
      this.renderFiles();
    }
  },

  /**
   * Renderiza os arquivos na área central filtrados pela aba e busca.
   */
  renderFiles() {
    const container = document.getElementById('filesContainer');
    const footerCount = document.getElementById('filesCountFooter');
    if (!container) return;

    container.innerHTML = '';

    // 1. Filtra pela Aba (Imagens vs PDFs)
    let list = this.files.filter(f => {
      const isPdf = (f.mimeType === 'application/pdf') || (f.name || '').toLowerCase().endsWith('.pdf');
      return this.activeTab === 'images' ? !isPdf : isPdf;
    });

    // 2. Filtra pela busca
    if (this.searchQuery) {
      list = list.filter(f => (f.name || '').toLowerCase().includes(this.searchQuery));
    }

    if (footerCount) {
      footerCount.textContent = `${list.length} ${list.length === 1 ? 'arquivo' : 'arquivos'}`;
    }

    if (list.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1; padding: 48px 0;">
          <div class="empty-state__icon">
            <svg viewBox="0 0 24 24" fill="currentColor" width="48"><path d="M20 6h-8l-2-2H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2zm-6 10H8v-2h6v2zm2-4H8v-2h8v2z"/></svg>
          </div>
          <div class="empty-state__title">Nenhum arquivo encontrado</div>
          <div class="empty-state__desc">Clique em "+ Adicionar arquivo" para enviar suas ${this.activeTab === 'images' ? 'imagens' : 'documentos PDF'}.</div>
        </div>
      `;
      return;
    }

    // Renderiza cada arquivo
    for (const f of list) {
      const isPdf = (f.mimeType === 'application/pdf') || (f.name || '').toLowerCase().endsWith('.pdf');
      const isSelected = this.selectedFile && this.selectedFile.id === f.id;
      const formattedSize = this.formatFileSize(f.size);
      const formattedDate = this.formatDate(f.createdAt, true);

      if (this.viewMode === 'grid') {
        // Layout Cartão em Grade (Grid Card)
        const card = document.createElement('div');
        card.className = `file-card ${isSelected ? 'selected' : ''}`;
        card.dataset.id = f.id;

        // Imagem Thumbnail com Ícone Badge Lilás/Roxo no canto inferior esquerdo
        let thumbContent = '';
        if (!isPdf && f.thumbnail) {
          thumbContent = `<img src="${f.thumbnail}" alt="${f.name}">`;
        } else if (isPdf) {
          thumbContent = `
            <div style="display:flex; flex-direction:column; align-items:center; gap:4px; color:#EF4444;">
              <svg viewBox="0 0 24 24" fill="currentColor" width="42" height="42"><path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5z"/></svg>
            </div>
          `;
        } else {
          thumbContent = `<svg viewBox="0 0 24 24" fill="currentColor" width="40" height="40" style="color:var(--primary);"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>`;
        }

        const badgeIcon = isPdf ? '📄' : '🖼️';

        card.innerHTML = `
          <!-- Botão Estrela Favorito -->
          <button class="file-card__fav-btn ${f.isFavorite ? 'active' : ''}" title="${f.isFavorite ? 'Remover dos favoritos' : 'Favoritar'}">
            ${f.isFavorite ? '★' : '☆'}
          </button>
          
          <!-- Wrapper da Miniatura -->
          <div class="file-card__thumb-wrapper">
            ${thumbContent}
            <div class="file-card__badge" title="${isPdf ? 'Documento PDF' : 'Imagem'}">${badgeIcon}</div>
          </div>

          <!-- Informações do Card -->
          <div class="file-card__details">
            <div class="file-card__name" title="${f.name}">${f.name}</div>
            <div class="file-card__row-sub">
              <span>${formattedDate}</span>
              <button class="btn btn-ghost btn-xs btn-icon btn-card-menu" title="Opções" style="padding:2px 4px;">
                •••
              </button>
            </div>
            <div class="file-card__size">${formattedSize}</div>
          </div>
        `;

        // Clique no card seleciona e abre o painel direito
        card.addEventListener('click', (e) => {
          if (e.target.closest('.file-card__fav-btn') || e.target.closest('.btn-card-menu')) return;
          this.selectFile(f);
        });

        // Clique no menu de 3 pontos
        const btnMenu = card.querySelector('.btn-card-menu');
        if (btnMenu) {
          btnMenu.addEventListener('click', (e) => {
            e.stopPropagation();
            this.selectFile(f);
            this.showFileOptionsMenu(f);
          });
        }

        // Clique na Estrela de Favorito
        const btnFav = card.querySelector('.file-card__fav-btn');
        if (btnFav) {
          btnFav.addEventListener('click', async (e) => {
            e.stopPropagation();
            await window.api.files.toggleFavorite(f.id);
            f.isFavorite = !f.isFavorite;
            btnFav.classList.toggle('active', f.isFavorite);
            btnFav.textContent = f.isFavorite ? '★' : '☆';
            if (this.selectedFile && this.selectedFile.id === f.id) {
              this.renderSidePanel();
            }
          });
        }

        container.appendChild(card);
      } else {
        // Layout em Lista Horizontal (Row)
        const row = document.createElement('div');
        row.className = `file-row ${isSelected ? 'selected' : ''}`;
        row.dataset.id = f.id;

        let iconSvg = isPdf 
          ? `<svg viewBox="0 0 24 24" fill="#EF4444" width="22"><path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5z"/></svg>`
          : `<svg viewBox="0 0 24 24" fill="var(--primary)" width="22"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>`;

        row.innerHTML = `
          <div class="file-row__thumb">
            ${f.thumbnail ? `<img src="${f.thumbnail}" style="width:100%;height:100%;object-fit:cover;">` : iconSvg}
          </div>
          <div class="file-row__info">
            <div class="file-row__name">${f.name}</div>
            <div class="file-row__sub">${formattedSize} • ${formattedDate}</div>
          </div>
          <button class="file-card__fav-btn ${f.isFavorite ? 'active' : ''}" style="position:static; width:28px; height:28px;" title="Favoritar">
            ${f.isFavorite ? '★' : '☆'}
          </button>
        `;

        row.addEventListener('click', (e) => {
          if (e.target.closest('.file-card__fav-btn')) return;
          this.selectFile(f);
        });

        const btnFav = row.querySelector('.file-card__fav-btn');
        if (btnFav) {
          btnFav.addEventListener('click', async (e) => {
            e.stopPropagation();
            await window.api.files.toggleFavorite(f.id);
            f.isFavorite = !f.isFavorite;
            btnFav.classList.toggle('active', f.isFavorite);
            btnFav.textContent = f.isFavorite ? '★' : '☆';
            if (this.selectedFile && this.selectedFile.id === f.id) {
              this.renderSidePanel();
            }
          });
        }

        container.appendChild(row);
      }
    }
  },

  /**
   * Seleciona um arquivo e atualiza o estado e os dois painéis.
   * @param {Object} file 
   */
  selectFile(file) {
    this.selectedFile = file;
    this.renderFiles();
    this.renderSidePanel();
  },

  /**
   * Renderiza o Painel Direito Fixo (Side Panel) fiel à imagem de referência.
   */
  async renderSidePanel() {
    const panel = document.getElementById('filesSidePanel');
    if (!panel) return;

    // Estado quando nenhum arquivo está selecionado
    if (!this.selectedFile) {
      panel.innerHTML = `
        <div class="empty-state" style="height:100%; justify-content:center; padding:20px 0;">
          <div style="font-size:44px; color:var(--text-tertiary);">🖼️</div>
          <div class="empty-state__title" style="font-size:var(--text-md); margin-top:8px;">Nenhum arquivo selecionado</div>
          <div class="empty-state__desc" style="font-size:var(--text-xs);">Selecione uma imagem ou PDF para visualizar detalhes e gerenciar anotações.</div>
        </div>
      `;
      return;
    }

    const f = this.selectedFile;
    const isPdf = (f.mimeType === 'application/pdf') || (f.name || '').toLowerCase().endsWith('.pdf');
    const formattedSize = this.formatFileSize(f.size);
    const createdDate = this.formatDate(f.createdAt, true);
    const updatedDate = this.formatDate(f.updatedAt || f.createdAt, true);
    
    let fileTypeLabel = 'Imagem (PNG)';
    if (f.name.toLowerCase().endsWith('.jpg') || f.name.toLowerCase().endsWith('.jpeg')) fileTypeLabel = 'Imagem (JPG)';
    if (f.name.toLowerCase().endsWith('.webp')) fileTypeLabel = 'Imagem (WEBP)';
    if (isPdf) fileTypeLabel = 'Documento (PDF)';

    // Pré-visualização Ampla
    let previewContent = '';
    if (!isPdf && f.thumbnail) {
      previewContent = `<div class="file-preview-card"><img src="${f.thumbnail}" alt="${f.name}"></div>`;
    } else if (isPdf) {
      previewContent = `
        <div class="file-preview-card" style="flex-direction:column; gap:8px; background:#FEF2F2; border-color:#FECACA;">
          <svg viewBox="0 0 24 24" fill="#EF4444" width="56" height="56"><path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5z"/></svg>
          <span style="font-size:var(--text-xs); font-weight:700; color:#DC2626;">Primeira Página do PDF</span>
        </div>
      `;
    } else {
      previewContent = `
        <div class="file-preview-card">
          <svg viewBox="0 0 24 24" fill="currentColor" width="48" height="48" style="color:var(--primary);"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
        </div>
      `;
    }

    panel.innerHTML = `
      <!-- Cabeçalho do Painel Direito -->
      <div class="files-side-panel__header">
        <div class="files-side-panel__title-row">
          <span style="font-size:18px;">${isPdf ? '📄' : '🖼️'}</span>
          <span class="files-side-panel__title-name" title="${f.name}">${f.name}</span>
          <button class="file-card__fav-btn ${f.isFavorite ? 'active' : ''}" id="btnSideFav" style="position:static; width:26px; height:26px;" title="Favoritar">
            ${f.isFavorite ? '★' : '☆'}
          </button>
        </div>
        <button class="btn btn-ghost btn-xs btn-icon" id="btnCloseSidePanel" title="Fechar painel">✕</button>
      </div>

      <!-- Pré-visualização da Imagem / PDF -->
      ${previewContent}

      <!-- 4 Botões de Ação na Horizontal (Abrir, Baixar, Copiar, Excluir) -->
      <div class="files-side-actions">
        <button class="btn btn-secondary" id="btnSideOpen" title="Abrir arquivo">
          <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>
          <span>Abrir</span>
        </button>

        <button class="btn btn-secondary" id="btnSideDownload" title="Baixar arquivo">
          <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
          <span>Baixar</span>
        </button>

        <button class="btn btn-secondary" id="btnSideCopy" title="Copiar nome do arquivo">
          <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
          <span>Copiar</span>
        </button>

        <button class="btn btn-secondary text-error" id="btnSideDelete" title="Excluir arquivo" style="border-color:var(--border);">
          <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
          <span style="color:var(--danger);">Excluir</span>
        </button>
      </div>

      <!-- Informações do Arquivo -->
      <div class="file-info-section">
        <div class="file-info-section__title">Informações do arquivo</div>
        <div class="file-info-grid">
          <div class="file-info-row"><span>Tipo:</span><span>${fileTypeLabel}</span></div>
          <div class="file-info-row"><span>Tamanho:</span><span>${formattedSize}</span></div>
          <div class="file-info-row"><span>Adicionado em:</span><span>${createdDate}</span></div>
          <div class="file-info-row"><span>Última modificação:</span><span>${updatedDate}</span></div>
        </div>
      </div>

      <!-- Seção de Anotações (Máx 1000 caracteres com Auto-Save) -->
      <div class="file-info-section" style="margin-top:4px;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div class="file-info-section__title">Anotações <span style="font-weight:normal; color:var(--text-secondary); font-size:var(--text-xs);">(máx. 1000 caracteres)</span></div>
          <button class="btn btn-ghost btn-xs text-primary" id="btnToggleEditNotes" style="display:flex; align-items:center; gap:2px; font-weight:600;">
            ✏️ Editar
          </button>
        </div>

        <div id="notesContainer">
          <textarea class="file-notes-textarea" id="inputFileNotes" maxlength="1000" placeholder="Digite suas anotações sobre este arquivo...">${f.description || ''}</textarea>
        </div>

        <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; margin-top:2px;">
          <span id="autoSaveStatus" style="color:var(--text-tertiary);">Salvo automaticamente</span>
          <span id="notesCounter" style="color:var(--text-secondary); font-weight:600;">
            ${(f.description || '').length} / 1000 caracteres <span style="color:var(--success);">✔</span>
          </span>
        </div>
      </div>
    `;

    // ── Ouvintes de Eventos do Painel Lateral ────────────────────────────────

    // Fechar painel lateral
    panel.querySelector('#btnCloseSidePanel')?.addEventListener('click', () => {
      this.selectedFile = null;
      this.renderFiles();
      this.renderSidePanel();
    });

    // Alternar favorito pelo painel lateral
    panel.querySelector('#btnSideFav')?.addEventListener('click', async () => {
      await window.api.files.toggleFavorite(f.id);
      f.isFavorite = !f.isFavorite;
      this.renderFiles();
      this.renderSidePanel();
    });

    // Auto-Save de Anotações com Debounce de 500ms
    const textarea = panel.querySelector('#inputFileNotes');
    const counter = panel.querySelector('#notesCounter');
    const status = panel.querySelector('#autoSaveStatus');

    if (textarea) {
      textarea.addEventListener('input', () => {
        const val = textarea.value;
        if (counter) {
          counter.innerHTML = `${val.length} / 1000 caracteres <span style="color:var(--success);">✔</span>`;
        }
        if (status) {
          status.style.color = 'var(--warning)';
          status.textContent = 'Salvando...';
        }

        clearTimeout(this.autoSaveTimer);
        this.autoSaveTimer = setTimeout(async () => {
          await window.api.files.update(f.id, { name: f.name, description: val });
          f.description = val;
          if (status) {
            status.style.color = 'var(--success)';
            status.textContent = 'Salvo automaticamente ✔️';
          }
        }, 500);
      });
    }

    // Botão ↗ Abrir
    panel.querySelector('#btnSideOpen')?.addEventListener('click', async () => {
      const res = await window.api.files.openExternal(f.id);
      if (!res || !res.success) {
        if (window.Toast) window.Toast.error('Erro ao abrir o arquivo');
      }
    });

    // Botão ↓ Baixar
    panel.querySelector('#btnSideDownload')?.addEventListener('click', async () => {
      const res = await window.api.files.download(f.id);
      if (res && res.success) {
        if (window.Toast) window.Toast.success('Arquivo baixado no computador com sucesso!');
      } else if (res && !res.cancelled) {
        if (window.Toast) window.Toast.error('Erro ao baixar o arquivo');
      }
    });

    // Botão 🔗 Copiar
    panel.querySelector('#btnSideCopy')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(f.name);
        if (window.Toast) window.Toast.success('Nome do arquivo copiado para a área de transferência!');
      } catch (e) {
        if (window.Toast) window.Toast.error('Erro ao copiar');
      }
    });

    // Botão 🗑 Excluir
    panel.querySelector('#btnSideDelete')?.addEventListener('click', async () => {
      const confirm = await window.ConfirmDialog.show({
        title: 'Excluir Arquivo',
        message: `Tem certeza que deseja excluir o arquivo "${f.name}" permanentemente do cofre?`
      });
      if (confirm) {
        await window.api.files.delete(f.id);
        this.selectedFile = null;
        if (window.Toast) window.Toast.success('Arquivo excluído com sucesso!');
        await this.loadData();
      }
    });
  },

  /**
   * Exibe o menu/modal com as opções de 3 pontos do arquivo.
   * @param {Object} f 
   */
  showFileOptionsMenu(f) {
    const formattedSize = this.formatFileSize(f.size);
    const content = `
      <div style="display:flex; flex-direction:column; align-items:center; gap:12px; text-align:center; padding:10px 0;">
        <div style="width:64px; height:64px; background:var(--primary-dim); border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:28px;">
          ${f.mimeType === 'application/pdf' ? '📄' : '🖼️'}
        </div>
        <div>
          <div style="font-weight:700; font-size:15px; word-break:break-all;">${f.name}</div>
          <div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${formattedSize}</div>
        </div>
      </div>
    `;

    window.Modal.show({
      title: 'Opções do Arquivo',
      size: 'sm',
      content,
      buttons: [
        { label: 'Abrir', class: 'btn-secondary', onClick: async (e, close) => {
            close();
            window.api.files.openExternal(f.id);
        }},
        { label: 'Baixar', class: 'btn-primary', onClick: async (e, close) => {
            close();
            const res = await window.api.files.download(f.id);
            if (res && res.success && window.Toast) window.Toast.success('Arquivo baixado com sucesso!');
        }},
        { label: 'Excluir', class: 'btn-danger', onClick: async (e, close) => {
            close();
            const confirm = await window.ConfirmDialog.show({
              title: 'Excluir Arquivo',
              message: `Excluir permanentemente "${f.name}"?`
            });
            if (confirm) {
              await window.api.files.delete(f.id);
              this.selectedFile = null;
              await this.loadData();
              if (window.Toast) window.Toast.success('Arquivo excluído com sucesso!');
            }
        }}
      ]
    });
  },

  /**
   * Formata bytes para KB ou MB.
   * @param {number} bytes 
   * @returns {string} Tamanho formatado
   */
  formatFileSize(bytes) {
    if (!bytes || bytes === 0) return '0 KB';
    if (bytes >= 1024 * 1024) {
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }
    return (bytes / 1024).toFixed(1) + ' KB';
  },

  /**
   * Formata data unix para string no formato DD/MM/AAAA às HH:MM.
   * @param {number} timestamp 
   * @param {boolean} includeTime 
   * @returns {string} Data formatada
   */
  formatDate(timestamp, includeTime = false) {
    if (!timestamp) return '24/05/2024';
    const date = new Date(timestamp * 1000);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();

    if (includeTime) {
      const hours = String(date.getHours()).padStart(2, '0');
      const mins = String(date.getMinutes()).padStart(2, '0');
      return `${day}/${month}/${year} às ${hours}:${mins}`;
    }
    return `${day}/${month}/${year}`;
  }
};
