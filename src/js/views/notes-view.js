/**
 * notes-view.js — Gerenciador de Anotações Seguras
 * 
 * Interface com painel duplo (Sidebar com lista + Editor rico à direita).
 * Suporta contagem de palavras/caracteres, auto-salvamento, fixação e buscas.
 */

window.NotesView = {
  app: null,
  notes: [],
  currentNoteId: null,
  saveTimeout: null,

  /**
   * Inicializa o controller recebendo a instância da aplicação.
   * @param {Object} app - Instância global da aplicação
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza a estrutura HTML principal do painel duplo de anotações.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    return `
      <div class="notes-layout">
        <!-- Sidebar Esquerda: Lista de Anotações -->
        <div class="notes-sidebar">
          <div class="notes-header">
            <div class="notes-header__top">
              <span class="notes-header__title" data-i18n="notes.title">Anotações</span>
              <button class="btn btn-primary" id="btnNewNote">
                <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
                <span>Nova anotação</span>
              </button>
            </div>
            <div class="input-wrapper">
              <span class="input-icon">
                <svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
              </span>
              <input type="text" class="input search-input" id="inputSearchNotes" placeholder="Buscar anotações...">
            </div>
          </div>

          <div class="notes-list" id="notesList">
            <!-- Itens de notas injetados via JS -->
          </div>

          <div class="notes-sidebar-footer" id="notesCountFooter">
            0 anotações
          </div>
        </div>

        <!-- Painel Direito: Editor de Conteúdo -->
        <div class="notes-editor" id="notesEditorArea">
          <!-- Topbar da Nota -->
          <div class="notes-editor__topbar">
            <div>
              <div class="notes-editor__title-row">
                <input type="text" class="input" id="noteTitleInput" placeholder="Título da anotação..." style="font-size:var(--text-xl); font-weight:700; border:none; background:transparent; padding:0; outline:none;" spellcheck="false">
                <button class="btn btn-ghost btn-icon" id="btnPinNote" title="Fixar Nota">
                  📌
                </button>
              </div>
              <div class="notes-editor__meta" id="noteMetaText">Atualizado agora há pouco</div>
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

          <!-- Barra de Formatação Rica (B, I, U, Listas, Code) -->
          <div class="notes-formatting-bar">
            <button class="fmt-btn" data-action="bold" title="Negrito"><b>B</b></button>
            <button class="fmt-btn" data-action="italic" title="Itálico"><i>I</i></button>
            <button class="fmt-btn" data-action="underline" title="Sublinhado"><u>U</u></button>
            <span style="color:var(--border); margin:0 4px;">|</span>
            <button class="fmt-btn" data-action="ul" title="Lista com Marcadores">• Lista</button>
            <button class="fmt-btn" data-action="ol" title="Lista Numerada">1. Lista</button>
            <button class="fmt-btn" data-action="code" title="Código">&lt;/&gt;</button>
          </div>

          <!-- Corpo do Editor de Texto -->
          <div class="notes-editor__content">
            <textarea class="note-body-textarea" id="noteBodyInput" placeholder="Escreva suas anotações com segurança aqui..." spellcheck="false"></textarea>
          </div>

          <!-- Barra de Status ao Rodapé -->
          <div class="notes-status-bar">
            <div id="noteStats">Palavras: 0 | Caracteres: 0</div>
            <div id="noteSaveStatus" style="color:var(--success);">Salvo automaticamente ✓</div>
          </div>
        </div>

        <!-- Tela de Estado Vazio (quando nenhuma nota estiver selecionada) -->
        <div class="notes-editor" id="notesEmptyState" style="display:none; justify-content:center; align-items:center; text-align:center;">
          <div class="empty-state">
            <div class="empty-state__icon">
              <svg viewBox="0 0 24 24" fill="currentColor" width="48"><path d="M3 3v18h18V3H3zm14 14H7v-2h10v2zm0-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
            </div>
            <div class="empty-state__title">Selecione uma anotação</div>
            <div class="empty-state__desc">Escolha uma nota na lista ao lado ou crie uma nova.</div>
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
  },

  /**
   * Carrega e ordena a lista de anotações.
   */
  async loadData() {
    try {
      this.notes = await window.api.notes.getAll();

      // Ordena por notas fixadas primeiro, depois por mais recentes
      this.notes.sort((a, b) => {
        const pinA = (a.isPinned || a.is_pinned) ? 1 : 0;
        const pinB = (b.isPinned || b.is_pinned) ? 1 : 0;
        if (pinA !== pinB) return pinB - pinA;
        const timeA = a.updatedAt || a.updated_at || 0;
        const timeB = b.updatedAt || b.updated_at || 0;
        return timeB - timeA;
      });

      this.renderList();

      if (this.notes.length > 0) {
        // Abre a primeira nota se nenhuma estiver aberta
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

    const filtered = this.notes.filter(n => 
      (n.title && n.title.toLowerCase().includes(filter)) ||
      (n.content && n.content.toLowerCase().includes(filter))
    );

    if (footerEl) footerEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'anotação' : 'anotações'}`;

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state" style="padding: 24px 0;">
          <div class="empty-state__title" style="font-size:var(--text-sm);">Nenhuma anotação</div>
        </div>
      `;
      return;
    }

    const presetIcons = ['📄', '📝', '💡', '📌', '⭐', '📑'];

    for (let i = 0; i < filtered.length; i++) {
      const n = filtered[i];
      const isPinned = n.isPinned || n.is_pinned;
      const title = n.title || 'Anotação sem título';
      const icon = presetIcons[i % presetIcons.length];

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
            <div class="note-item__subtitle">Atualizado há pouco</div>
          </div>
        </div>
        ${isPinned ? '<span style="font-size:12px;">📌</span>' : ''}
      `;

      item.addEventListener('click', () => this.openNote(n.id));
      listEl.appendChild(item);
    }
  },

  /**
   * Abre uma anotação no editor da direita.
   * @param {string} noteId 
   */
  async openNote(noteId) {
    this.currentNoteId = noteId;

    const editorArea = document.getElementById('notesEditorArea');
    const emptyState = document.getElementById('notesEmptyState');

    if (editorArea) editorArea.style.display = 'flex';
    if (emptyState) emptyState.style.display = 'none';

    // Destaca item selecionado na lista
    document.querySelectorAll('.note-item').forEach(el => {
      el.classList.toggle('active', el.dataset.id === noteId);
    });

    try {
      // Busca nota completa descriptografada do backend
      const fullNote = await window.api.notes.getById(noteId);
      if (!fullNote) return;

      const titleInput = document.getElementById('noteTitleInput');
      const bodyInput = document.getElementById('noteBodyInput');
      const pinBtn = document.getElementById('btnPinNote');

      if (titleInput) titleInput.value = fullNote.title || '';
      if (bodyInput) bodyInput.value = fullNote.content || '';
      if (pinBtn) pinBtn.textContent = (fullNote.isPinned || fullNote.is_pinned) ? '📌' : '📍';

      this.updateStats();
    } catch (e) {
      console.error('[NotesView] Erro ao abrir nota:', e);
    }
  },

  /**
   * Exibe estado vazio se não houver notas.
   */
  showEmptyState() {
    const editorArea = document.getElementById('notesEditorArea');
    const emptyState = document.getElementById('notesEmptyState');
    if (editorArea) editorArea.style.display = 'none';
    if (emptyState) emptyState.style.display = 'flex';
  },

  /**
   * Binda os ouvintes de eventos da view de notas.
   */
  bindEvents() {
    // Busca de notas
    const inputSearch = document.getElementById('inputSearchNotes');
    if (inputSearch) {
      inputSearch.addEventListener('input', (e) => {
        this.renderList(e.target.value.toLowerCase().trim());
      });
    }

    // Criar Nova Nota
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

    // Auto-salvamento ao digitar no título ou corpo
    const titleInput = document.getElementById('noteTitleInput');
    const bodyInput = document.getElementById('noteBodyInput');

    const handleInput = () => {
      this.updateStats();
      this.scheduleAutoSave();
    };

    if (titleInput) titleInput.addEventListener('input', handleInput);
    if (bodyInput) bodyInput.addEventListener('input', handleInput);

    // Botão de Copiar Texto da Nota
    const btnCopy = document.getElementById('btnCopyNote');
    if (btnCopy && bodyInput) {
      btnCopy.addEventListener('click', async () => {
        if (bodyInput.value) {
          if (window.api && window.api.clipboard) window.api.clipboard.writeText(bodyInput.value);
          else await navigator.clipboard.writeText(bodyInput.value);
          if (window.Toast) window.Toast.success('Conteúdo da nota copiado!');
        }
      });
    }

    // Botão de Fixar Nota
    const btnPin = document.getElementById('btnPinNote');
    if (btnPin) {
      btnPin.addEventListener('click', async () => {
        if (!this.currentNoteId) return;
        await window.api.notes.togglePin(this.currentNoteId);
        await this.loadData();
      });
    }

    // Botão de Excluir Nota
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

    // Botões da Barra de Formatação Rica (B, I, U, Listas, Code)
    document.querySelectorAll('.fmt-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.action;
        if (!bodyInput) return;

        const start = bodyInput.selectionStart;
        const end = bodyInput.selectionEnd;
        const selected = bodyInput.value.substring(start, end);

        let prefix = '', suffix = '';
        if (action === 'bold') { prefix = '**'; suffix = '**'; }
        else if (action === 'italic') { prefix = '*'; suffix = '*'; }
        else if (action === 'underline') { prefix = '<u>'; suffix = '</u>'; }
        else if (action === 'ul') { prefix = '\n- '; }
        else if (action === 'ol') { prefix = '\n1. '; }
        else if (action === 'code') { prefix = '`'; suffix = '`'; }

        const replacement = prefix + (selected || 'texto') + suffix;
        bodyInput.value = bodyInput.value.substring(0, start) + replacement + bodyInput.value.substring(end);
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

      // Atualiza o título na sidebar
      const currentItemTitle = document.querySelector(`.note-item[data-id="${this.currentNoteId}"] .note-item__title`);
      if (currentItemTitle) currentItemTitle.textContent = title || 'Anotação sem título';
    }, 500);
  },

  /**
   * Atualiza as estatísticas de contagem de palavras e caracteres.
   */
  updateStats() {
    const content = document.getElementById('noteBodyInput')?.value || '';
    const words = content.trim() ? content.trim().split(/\s+/).length : 0;
    const chars = content.length;

    const statsEl = document.getElementById('noteStats');
    if (statsEl) {
      statsEl.textContent = `Palavras: ${words} | Caracteres: ${chars}`;
    }
  }
};
