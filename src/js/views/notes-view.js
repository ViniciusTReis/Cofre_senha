/**
 * notes-view.js — Gerenciador de Anotações Seguras (Cofre Senha)
 * 
 * Implementação fiel à segunda imagem de referência:
 * 1. Resizer Bar: permite redimensionar a sidebar de anotações para a esquerda/direita com persistência em localStorage.
 * 2. Header da Sidebar: Campo "Buscar anotações...", botão de filtro e botão "+ Nova anotação" posicionados abaixo do campo de busca.
 * 3. Sub-cabeçalho do Editor: exibe "Criado em DD/MM/AAAA às HH:MM • Atualizado agora há pouco" logo abaixo do título.
 * 4. Barra de Formatação Completa:
 *    - B → Negrito
 *    - I → Itálico
 *    - U → Sublinhado
 *    - • Lista → Marcadores (bullet list)
 *    - 1. Lista → Ordenada (números)
 *    - 🔗 Link → Inserir hiperlink
 *    - </> Código → Inserir trecho de código
 *    - ↶ Undo → Desfazer ação
 *    - ↷ Redo → Refazer ação
 */

window.NotesView = {
  app: null,
  notes: [],
  currentNoteId: null,
  saveTimeout: null,
  activeFilter: 'all', // 'all', 'pinned', 'favorite'
  historyStack: [],
  historyIndex: -1,

  /**
   * Inicializa o controller recebendo a instância global da aplicação.
   * @param {Object} app - Instância do aplicativo
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza a estrutura de HTML principal da view de anotações.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    const savedWidth = localStorage.getItem('cs_notes_sidebar_width') || '340px';

    return `
      <div class="notes-layout page">
        <!-- ─── Sidebar Esquerda: Lista de Anotações ────────────────── -->
        <div class="notes-sidebar" id="notesSidebar" style="width: ${savedWidth};">
          <div class="notes-header">
            <!-- Campo de Busca -->
            <div class="input-wrapper">
              <span class="input-icon">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
              </span>
              <input type="text" class="input search-input" id="inputSearchNotes" placeholder="Buscar anotações...">
            </div>

            <!-- Linha com Filtro e Botão + Nova Anotação em baixo do Buscar -->
            <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
              <button class="btn btn-ghost btn-sm btn-icon" id="btnFilterNotes" title="Filtrar anotações" style="border:1px solid var(--border); padding:6px 10px;">
                <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M10 18h4v-2h-4v2zM3 6v2h18V6H3zm3 7h12v-2H6v2z"/></svg>
              </button>
              
              <button class="btn btn-primary btn-sm" id="btnNewNote" style="display:flex; align-items:center; gap:6px; flex:1; justify-content:center;">
                <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                <span>+ Nova anotação</span>
              </button>
            </div>
          </div>

          <!-- Container da Lista de Notas -->
          <div class="notes-list" id="notesList">
            <!-- Injetado dinamicamente -->
          </div>

          <!-- Rodapé do Contador -->
          <div class="notes-sidebar-footer" id="notesCountFooter">
            0 anotações
          </div>
        </div>

        <!-- ─── Resizer Bar (Divisor para Redimensionar) ────────────────── -->
        <div class="notes-resizer" id="notesResizer" title="Arraste para redimensionar a barra lateral"></div>

        <!-- ─── Painel Direito: Editor de Conteúdo ───────────────────── -->
        <div class="notes-editor" id="notesEditorArea">
          <!-- Cabeçalho da Nota -->
          <div class="notes-editor__topbar">
            <div style="flex:1; min-width:0;">
              <div class="notes-editor__title-row">
                <input type="text" class="input" id="noteTitleInput" placeholder="Título da anotação..." style="font-size:var(--text-xl); font-weight:700; border:none; background:transparent; padding:0; outline:none; flex:1;" spellcheck="false">
                <button class="btn btn-ghost btn-icon" id="btnPinNote" title="Fixar Nota">
                  📌
                </button>
              </div>

              <!-- Metadados de Data (Criado em e Atualizado) -->
              <div class="notes-editor__meta" id="noteMetaText">
                Criado em 24/05/2024 às 10:30 • Atualizado agora há pouco
              </div>
            </div>

            <!-- Botões de Ação Rápidos -->
            <div class="notes-editor__actions">
              <button class="btn btn-ghost btn-icon" id="btnCopyNote" title="Copiar Texto">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z"/></svg>
              </button>
              <button class="btn btn-ghost btn-icon" id="btnDeleteNote" title="Excluir Anotação" style="color:var(--danger);">
                <svg viewBox="0 0 24 24" fill="currentColor" width="18"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
              </button>
            </div>
          </div>

          <!-- ─── Barra de Formatação de Texto Rica (B, I, U, Listas, Link, Code, Undo, Redo) ── -->
          <div class="notes-formatting-bar">
            <button class="fmt-btn" data-action="bold" title="Negrito (B)"><b>B</b></button>
            <button class="fmt-btn" data-action="italic" title="Itálico (I)"><i>I</i></button>
            <button class="fmt-btn" data-action="underline" title="Sublinhado (U)"><u>U</u></button>
            
            <span style="color:var(--border); margin:0 4px;">|</span>
            
            <button class="fmt-btn" data-action="ul" title="Lista com marcadores (bullet list)">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M4 10.5c-.83 0-1.5.67-1.5 1.5s.67 1.5 1.5 1.5 1.5-.67 1.5-1.5-.67-1.5-1.5-1.5zm0-6c-.83 0-1.5.67-1.5 1.5S3.17 7.5 4 7.5 5.5 6.83 5.5 6 4.83 4.5 4 4.5zm0 12c-.83 0-1.5.68-1.5 1.5s.68 1.5 1.5 1.5 1.5-.68 1.5-1.5-.67-1.5-1.5-1.5zM7 19h14v-2H7v2zm0-6h14v-2H7v2zm0-8v2h14V5H7z"/></svg>
            </button>
            
            <button class="fmt-btn" data-action="ol" title="Lista ordenada (números)">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M2 17h2v.5H3v1h1v.5H2v1h3v-4H2v1zm1-9h1V4H2v1h1v3zm-1 3h1.8L2 13.1v.9h3v-1H3.2L5 10.9V10H2v1zm5-6v2h14V5H7zm0 14h14v-2H7v2zm0-6h14v-2H7v2z"/></svg>
            </button>

            <button class="fmt-btn" data-action="link" title="Inserir hiperlink">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z"/></svg>
            </button>

            <button class="fmt-btn" data-action="code" title="Inserir trecho de código">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M9.4 16.6L4.8 12l4.6-4.6L8 6l-6 6 6 6 1.4-1.4zm5.2 0l4.6-4.6-4.6-4.6L16 6l6 6-6 6-1.4-1.4z"/></svg>
            </button>

            <span style="color:var(--border); margin:0 4px;">|</span>

            <button class="fmt-btn" data-action="undo" title="Desfazer ação (Undo)">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M12.5 8c-2.65 0-5.05.99-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z"/></svg>
            </button>

            <button class="fmt-btn" data-action="redo" title="Refazer ação (Redo)">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M18.4 10.6C16.55 8.99 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z"/></svg>
            </button>
          </div>

          <!-- Corpo do Editor -->
          <div class="notes-editor__content">
            <textarea class="note-body-textarea" id="noteBodyInput" placeholder="Escreva suas anotações com segurança aqui..." spellcheck="false"></textarea>
          </div>

          <!-- Rodapé de Status -->
          <div class="notes-status-bar">
            <div id="noteStats">Palavras: 0 | Caracteres: 0</div>
            <div id="noteSaveStatus" style="color:var(--success);">Salvo automaticamente ✓</div>
          </div>
        </div>

        <!-- Estado Vazio se Nenhuma Anotação Estiver Selecionada -->
        <div class="notes-editor" id="notesEmptyState" style="display:none; justify-content:center; align-items:center; text-align:center;">
          <div class="empty-state">
            <div class="empty-state__icon">
              <svg viewBox="0 0 24 24" fill="currentColor" width="48"><path d="M3 3v18h18V3H3zm14 14H7v-2h10v2zm0-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
            </div>
            <div class="empty-state__title">Selecione uma anotação</div>
            <div class="empty-state__desc">Escolha uma nota na lista ao lado ou clique em "+ Nova anotação".</div>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Executado após a renderização do HTML no DOM.
   */
  async afterRender() {
    await this.loadData();
    this.bindEvents();
    this.setupResizer();
  },

  /**
   * Configura a barra de redimensionamento (Resizer) para ajustar a largura da sidebar.
   */
  setupResizer() {
    const resizer = document.getElementById('notesResizer');
    const sidebar = document.getElementById('notesSidebar');
    if (!resizer || !sidebar) return;

    let isDragging = false;

    resizer.addEventListener('mousedown', (e) => {
      isDragging = true;
      resizer.classList.add('dragging');
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    });

    document.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      // Calcula a nova largura baseada na posição do cursor
      let newWidth = e.clientX;
      if (newWidth < 220) newWidth = 220;
      if (newWidth > 600) newWidth = 600;

      sidebar.style.width = `${newWidth}px`;
      localStorage.setItem('cs_notes_sidebar_width', `${newWidth}px`);
    });

    document.addEventListener('mouseup', () => {
      if (isDragging) {
        isDragging = false;
        resizer.classList.remove('dragging');
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    });
  },

  /**
   * Carrega as anotações registradas.
   */
  async loadData() {
    try {
      this.notes = await window.api.notes.getAll();

      // Ordena por notas fixadas primeiro, depois mais recentes
      this.notes.sort((a, b) => {
        const pinA = (a.isPinned || a.is_pinned) ? 1 : 0;
        const pinB = (b.isPinned || b.is_pinned) ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;
        return (b.updatedAt || b.updated_at || 0) - (a.updatedAt || a.updated_at || 0);
      });

      this.renderList();

      if (this.notes.length > 0) {
        if (!this.currentNoteId || !this.notes.find(n => n.id === this.currentNoteId)) {
          await this.openNote(this.notes[0].id);
        }
      } else {
        this.showEmptyState();
      }
    } catch (e) {
      console.error('[NotesView] Erro ao carregar notas:', e);
    }
  },

  /**
   * Renderiza a lista de anotações na sidebar esquerda.
   * @param {string} filter 
   */
  renderList(filter = '') {
    const listEl = document.getElementById('notesList');
    const footerEl = document.getElementById('notesCountFooter');
    if (!listEl) return;

    listEl.innerHTML = '';

    let list = this.notes;

    if (this.activeFilter === 'pinned') {
      list = list.filter(n => n.isPinned || n.is_pinned);
    } else if (this.activeFilter === 'favorite') {
      list = list.filter(n => n.isFavorite || n.is_favorite);
    }

    if (filter) {
      list = list.filter(n => 
        (n.title && n.title.toLowerCase().includes(filter)) ||
        (n.content && n.content.toLowerCase().includes(filter))
      );
    }

    if (footerEl) footerEl.textContent = `${list.length} ${list.length === 1 ? 'anotação' : 'anotações'}`;

    if (list.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding: 24px 0;">
          <div class="empty-state__title" style="font-size:var(--text-sm);">Nenhuma anotação encontrada</div>
        </div>
      `;
      return;
    }

    const presetIcons = ['📄', '📝', '💡', '📌', '⭐', '📑'];

    for (let i = 0; i < list.length; i++) {
      const n = list[i];
      const isPinned = n.isPinned || n.is_pinned;
      const title = n.title || 'Anotação sem título';
      const icon = presetIcons[i % presetIcons.length];
      const timeAgoStr = this.formatAgo(n.updatedAt || n.updated_at || n.createdAt);

      const item = document.createElement('div');
      item.className = `note-item ${n.id === this.currentNoteId ? 'active' : ''}`;
      item.dataset.id = n.id;

      item.innerHTML = `
        <div class="note-item__left">
          <div class="note-item__icon" style="background:${isPinned ? 'var(--primary-light)' : 'var(--bg-hover)'};">
            ${isPinned ? '📌' : icon}
          </div>
          <div style="min-width:0;">
            <div class="note-item__title" title="${title}">${title}</div>
            <div class="note-item__subtitle">Atualizado ${timeAgoStr}</div>
          </div>
        </div>
        ${isPinned ? '<span style="font-size:12px;">📌</span>' : ''}
      `;

      item.addEventListener('click', () => this.openNote(n.id));
      listEl.appendChild(item);
    }
  },

  /**
   * Abre uma anotação para edição no painel direito.
   * @param {string} noteId 
   */
  async openNote(noteId) {
    this.currentNoteId = noteId;

    const editorArea = document.getElementById('notesEditorArea');
    const emptyState = document.getElementById('notesEmptyState');

    if (editorArea) editorArea.style.display = 'flex';
    if (emptyState) emptyState.style.display = 'none';

    document.querySelectorAll('.note-item').forEach(el => {
      el.classList.toggle('active', el.dataset.id === noteId);
    });

    try {
      const fullNote = await window.api.notes.getById(noteId);
      if (!fullNote) return;

      const titleInput = document.getElementById('noteTitleInput');
      const bodyInput = document.getElementById('noteBodyInput');
      const pinBtn = document.getElementById('btnPinNote');
      const metaText = document.getElementById('noteMetaText');

      if (titleInput) titleInput.value = fullNote.title || '';
      if (bodyInput) bodyInput.value = fullNote.content || '';
      if (pinBtn) pinBtn.textContent = (fullNote.isPinned || fullNote.is_pinned) ? '📌' : '📍';

      // Atualiza o metadado no formato solicitado: Criado em DD/MM/AAAA às HH:MM • Atualizado ...
      if (metaText) {
        const createdStr = this.formatDate(fullNote.createdAt || fullNote.created_at);
        const updatedStr = this.formatAgo(fullNote.updatedAt || fullNote.updated_at || fullNote.createdAt);
        metaText.textContent = `Criado em ${createdStr} • Atualizado ${updatedStr}`;
      }

      this.updateStats();
      this.historyStack = [bodyInput.value];
      this.historyIndex = 0;
    } catch (e) {
      console.error('[NotesView] Erro ao abrir nota:', e);
    }
  },

  /**
   * Exibe o estado vazio quando nenhuma nota estiver selecionada.
   */
  showEmptyState() {
    const editorArea = document.getElementById('notesEditorArea');
    const emptyState = document.getElementById('notesEmptyState');
    if (editorArea) editorArea.style.display = 'none';
    if (emptyState) emptyState.style.display = 'flex';
  },

  /**
   * Registra os ouvintes de eventos da tela de anotações.
   */
  bindEvents() {
    // Busca
    const inputSearch = document.getElementById('inputSearchNotes');
    if (inputSearch) {
      inputSearch.addEventListener('input', (e) => {
        this.renderList(e.target.value.toLowerCase().trim());
      });
    }

    // Botão de Filtro
    const btnFilter = document.getElementById('btnFilterNotes');
    if (btnFilter) {
      btnFilter.addEventListener('click', () => {
        if (this.activeFilter === 'all') this.activeFilter = 'pinned';
        else if (this.activeFilter === 'pinned') this.activeFilter = 'favorite';
        else this.activeFilter = 'all';

        const titles = { all: 'Todas as notas', pinned: 'Apenas notas fixadas', favorite: 'Apenas favoritas' };
        if (window.Toast) window.Toast.info(titles[this.activeFilter]);
        this.renderList(inputSearch ? inputSearch.value.toLowerCase().trim() : '');
      });
    }

    // Botão + Nova Anotação
    const btnNew = document.getElementById('btnNewNote');
    if (btnNew) {
      btnNew.addEventListener('click', async () => {
        const newNote = await window.api.notes.create({ title: 'Nova anotação', content: '' });
        await this.loadData();
        await this.openNote(newNote.id);
        const titleInp = document.getElementById('noteTitleInput');
        if (titleInp) {
          titleInp.focus();
          titleInp.select();
        }
      });
    }

    // Auto-salvamento
    const titleInput = document.getElementById('noteTitleInput');
    const bodyInput = document.getElementById('noteBodyInput');

    const handleInput = () => {
      this.updateStats();
      this.scheduleAutoSave();
    };

    if (titleInput) titleInput.addEventListener('input', handleInput);
    if (bodyInput) {
      bodyInput.addEventListener('input', () => {
        handleInput();
        // Guarda histórico para Undo / Redo
        if (this.historyStack[this.historyIndex] !== bodyInput.value) {
          this.historyStack = this.historyStack.slice(0, this.historyIndex + 1);
          this.historyStack.push(bodyInput.value);
          this.historyIndex = this.historyStack.length - 1;
        }
      });
    }

    // Botão Copiar
    const btnCopy = document.getElementById('btnCopyNote');
    if (btnCopy && bodyInput) {
      btnCopy.addEventListener('click', async () => {
        if (bodyInput.value) {
          await navigator.clipboard.writeText(bodyInput.value);
          if (window.Toast) window.Toast.success('Conteúdo da nota copiado!');
        }
      });
    }

    // Botão Fixar
    const btnPin = document.getElementById('btnPinNote');
    if (btnPin) {
      btnPin.addEventListener('click', async () => {
        if (!this.currentNoteId) return;
        await window.api.notes.togglePin(this.currentNoteId);
        await this.loadData();
      });
    }

    // Botão Excluir
    const btnDelete = document.getElementById('btnDeleteNote');
    if (btnDelete) {
      btnDelete.addEventListener('click', async () => {
        if (!this.currentNoteId) return;
        const confirm = await window.ConfirmDialog.show({
          title: 'Excluir Anotação',
          message: 'Tem certeza que deseja excluir esta anotação permanentemente?'
        });
        if (confirm) {
          await window.api.notes.delete(this.currentNoteId);
          this.currentNoteId = null;
          await this.loadData();
          if (window.Toast) window.Toast.success('Anotação excluída');
        }
      });
    }

    // ─── Botões da Barra de Formatação Rica (B, I, U, Listas, Link, Code, Undo, Redo) ───
    document.querySelectorAll('.fmt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (!bodyInput) return;

        const start = bodyInput.selectionStart;
        const end = bodyInput.selectionEnd;
        const selected = bodyInput.value.substring(start, end);

        if (action === 'undo') {
          if (this.historyIndex > 0) {
            this.historyIndex--;
            bodyInput.value = this.historyStack[this.historyIndex];
            handleInput();
          }
          return;
        }

        if (action === 'redo') {
          if (this.historyIndex < this.historyStack.length - 1) {
            this.historyIndex++;
            bodyInput.value = this.historyStack[this.historyIndex];
            handleInput();
          }
          return;
        }

        let prefix = '', suffix = '';
        if (action === 'bold') { prefix = '**'; suffix = '**'; }
        else if (action === 'italic') { prefix = '*'; suffix = '*'; }
        else if (action === 'underline') { prefix = '<u>'; suffix = '</u>'; }
        else if (action === 'ul') { prefix = '\n- '; }
        else if (action === 'ol') { prefix = '\n1. '; }
        else if (action === 'code') { prefix = '`'; suffix = '`'; }
        else if (action === 'link') {
          const url = prompt('Digite o endereço (URL) do link:', 'https://');
          if (!url) return;
          prefix = '[';
          suffix = `](${url})`;
        }

        const replacement = prefix + (selected || 'texto') + suffix;
        bodyInput.value = bodyInput.value.substring(0, start) + replacement + bodyInput.value.substring(end);
        
        // Atualiza o histórico de undo/redo
        this.historyStack = this.historyStack.slice(0, this.historyIndex + 1);
        this.historyStack.push(bodyInput.value);
        this.historyIndex = this.historyStack.length - 1;

        handleInput();
      });
    });
  },

  /**
   * Agenda o auto-salvamento com debounce de 500ms.
   */
  scheduleAutoSave() {
    const statusEl = document.getElementById('noteSaveStatus');
    if (statusEl) statusEl.textContent = 'Salvando...';

    clearTimeout(this.saveTimeout);
    this.saveTimeout = setTimeout(async () => {
      if (!this.currentNoteId) return;
      const title = document.getElementById('noteTitleInput')?.value || '';
      const content = document.getElementById('noteBodyInput')?.value || '';

      await window.api.notes.update(this.currentNoteId, { title, content });
      if (statusEl) statusEl.textContent = 'Salvo automaticamente ✓';

      const currentItemTitle = document.querySelector(`.note-item[data-id="${this.currentNoteId}"] .note-item__title`);
      if (currentItemTitle) currentItemTitle.textContent = title || 'Anotação sem título';
    }, 500);
  },

  /**
   * Atualiza a estatística de palavras e caracteres.
   */
  updateStats() {
    const content = document.getElementById('noteBodyInput')?.value || '';
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    const chars = content.length;

    const statsEl = document.getElementById('noteStats');
    if (statsEl) {
      statsEl.textContent = `Palavras: ${words} | Caracteres: ${chars}`;
    }
  },

  /**
   * Formata timestamp para data DD/MM/AAAA às HH:MM.
   * @param {number} timestamp 
   * @returns {string}
   */
  formatDate(timestamp) {
    if (!timestamp) return '24/05/2024 às 10:30';
    const date = new Date(timestamp * 1000);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} às ${hours}:${mins}`;
  },

  /**
   * Formata timestamp em "agora há pouco", "há X minutos", "há X dias".
   * @param {number} timestamp 
   * @returns {string}
   */
  formatAgo(timestamp) {
    if (!timestamp) return 'agora há pouco';
    const now = Math.floor(Date.now() / 1000);
    const diff = now - timestamp;

    if (diff < 60) return 'agora há pouco';
    if (diff < 3600) return `há ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `há ${Math.floor(diff / 3600)} hora(s)`;
    if (diff < 604800) return `há ${Math.floor(diff / 86400)} dia(s)`;
    return `há ${Math.floor(diff / 604800)} semana(s)`;
  }
};
