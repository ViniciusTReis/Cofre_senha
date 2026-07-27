/**
 * import-export-view.js — Gerenciador de Importação e Exportação (Cofre Senha)
 * 
 * Implementação completa com:
 * 1. Card de Exportar Dados: backup criptografado (AES-256), autenticação por Senha Mestre, escolha de pasta.
 * 2. Card de Importar Dados: área de drag & drop para arquivos .cofre, validação exclusiva por Senha Mestre,
 *    diálogo de confirmação para Mesclar (merge) ou Substituir (replace).
 * 3. Painel Lateral Direito Fixo: explicações de segurança, criptografia AES-256, recomendações e aviso de perda de senha.
 * 4. Tabela de Histórico (Exportações recentes): exibe data, nome, tamanho e botões para abrir a pasta e excluir registro.
 */

window.ImportExportView = {
  app: null,
  selectedImportFile: null,
  history: [],

  /**
   * Inicializa a view recebendo a instância global do App.
   * @param {Object} app - Instância do aplicativo
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza o HTML principal da view de Importar / Exportar.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    return `
      <div class="impexp-layout page">
        <!-- ─── Header Principal ──────────────────────────────────────── -->
        <div class="impexp-header-bar">
          <div>
            <h1 class="impexp-header-bar__title">Importar / Exportar</h1>
            <span class="impexp-header-bar__subtitle">Importe ou exporte seus dados com segurança.</span>
          </div>
        </div>

        <!-- ─── Área Principal (Cards de Exportar e Importar) ────────── -->
        <div class="impexp-main-area">
          
          <!-- Card de Exportar Dados -->
          <div class="impexp-card">
            <div class="impexp-card__header">
              <div class="impexp-card__title-group">
                <div class="impexp-card__icon">📤</div>
                <div>
                  <h2 class="impexp-card__title">Exportar dados</h2>
                  <p class="impexp-card__desc">Exporte todos os seus dados para um arquivo seguro (.cofre).</p>
                </div>
              </div>
              <button class="btn btn-primary" id="btnExportData" style="display:flex; align-items:center; gap:6px;">
                <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/></svg>
                <span>Exportar dados</span>
              </button>
            </div>

            <div>
              <div style="font-weight:600; font-size:var(--text-xs); color:var(--text-secondary); margin-bottom:6px;">O que será exportado:</div>
              <div class="impexp-items-list">
                <span class="impexp-item-badge">📁 Grupos</span>
                <span class="impexp-item-badge">🔑 Senhas</span>
                <span class="impexp-item-badge">📝 Anotações</span>
                <span class="impexp-item-badge">📄 Arquivos (imagens e PDFs)</span>
                <span class="impexp-item-badge">⚙️ Configurações</span>
              </div>
            </div>

            <div class="auth-info-box" style="margin-top:4px;">
              <svg viewBox="0 0 24 24" fill="currentColor" width="18" style="color:var(--primary); flex-shrink:0;"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm0 10.99h7c-.53 4.12-3.28 7.79-7 8.94V12H5V6.3l7-3.11v8.8z"/></svg>
              <span style="font-size:var(--text-xs); color:var(--text-secondary);">Seus dados serão exportados em um arquivo criptografado (AES-256) para garantir sua segurança.</span>
            </div>
          </div>

          <!-- Card de Importar Dados -->
          <div class="impexp-card">
            <div class="impexp-card__header">
              <div class="impexp-card__title-group">
                <div class="impexp-card__icon" style="background:#ECFDF5; color:#10B981;">📥</div>
                <div>
                  <h2 class="impexp-card__title">Importar dados</h2>
                  <p class="impexp-card__desc">Importe um arquivo de backup (.cofre) para restaurar seus dados.</p>
                </div>
              </div>
            </div>

            <!-- Área de Arraste e Solte / Seleção de Arquivo -->
            <div class="impexp-dropzone" id="importDropzone">
              <div style="font-size:32px; color:var(--text-tertiary); margin-bottom:8px;">📄</div>
              <div style="font-weight:600; font-size:var(--text-sm); color:var(--text-primary);" id="dropzoneTitle">Arrastre e solte seu arquivo aqui</div>
              <div style="font-size:var(--text-xs); color:var(--text-secondary); margin-top:2px;" id="dropzoneSubtitle">ou clique para selecionar (Formatos suportados: .cofre)</div>
            </div>
            <input type="file" id="inputNativeImport" accept=".cofre" style="display:none;">

            <div style="display:flex; justify-content:flex-end;">
              <button class="btn btn-primary" id="btnStartImport" style="display:flex; align-items:center; gap:6px;">
                <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M9 16h6v-6h4l-7-7-7 7h4zm-4 2h14v2H5z"/></svg>
                <span>Importar dados</span>
              </button>
            </div>
          </div>

        </div>

        <!-- ─── Painel Lateral Direito Fixo ────────────────────────────── -->
        <div class="impexp-side-panel">
          <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:var(--text-sm); color:var(--primary); padding-bottom:8px; border-bottom:1px solid var(--border);">
            <svg viewBox="0 0 24 24" fill="currentColor" width="20"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z"/></svg>
            <span>Sobre a importação / exportação</span>
          </div>

          <div style="font-size:var(--text-xs); color:var(--text-secondary); line-height:1.5;">
            Essas funções permitem que você faça backup dos seus dados ou os restaure em outro dispositivo com segurança.
          </div>

          <!-- Item 1: Criptografia -->
          <div class="impexp-side-card">
            <div class="impexp-side-card__icon">🔒</div>
            <div class="impexp-side-card__content">
              <div class="impexp-side-card__title">Criptografia AES-256</div>
              <div class="impexp-side-card__desc">Todos os seus dados são protegidos por criptografia forte de 256 bits antes de serem gravados no arquivo.</div>
            </div>
          </div>

          <!-- Item 2: Senha Mestre -->
          <div class="impexp-side-card">
            <div class="impexp-side-card__icon">🔑</div>
            <div class="impexp-side-card__content">
              <div class="impexp-side-card__title">Mesma Senha Mestre</div>
              <div class="impexp-side-card__desc">Somente a mesma Senha Mestre utilizada na exportação conseguirá descriptografar o arquivo de backup.</div>
            </div>
          </div>

          <!-- Item 3: Local Seguro -->
          <div class="impexp-side-card">
            <div class="impexp-side-card__icon">💾</div>
            <div class="impexp-side-card__content">
              <div class="impexp-side-card__title">Dica de Armazenamento</div>
              <div class="impexp-side-card__desc">Guarde seus arquivos exportados em um local seguro (ex: pen drive ou HD externo) e faça backups regularmente.</div>
            </div>
          </div>

          <!-- Item 4: Aviso de perda -->
          <div class="impexp-side-card">
            <div class="impexp-side-card__icon" style="background:#FEF2F2; color:#EF4444;">⚠️</div>
            <div class="impexp-side-card__content">
              <div class="impexp-side-card__title" style="color:#DC2626;">Aviso Importante</div>
              <div class="impexp-side-card__desc">Perder a Senha Mestre impossibilita a recuperação dos dados contidos no backup.</div>
            </div>
          </div>
        </div>

        <!-- ─── Tabela Inferior de Histórico (Exportações recentes) ────── -->
        <div class="impexp-history-section">
          <div class="impexp-history-title">Exportações recentes</div>
          <div id="historyTableContainer">
            <!-- Tabela injetada via JS -->
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Executado após a renderização do HTML no DOM.
   */
  async afterRender() {
    await this.loadHistory();
    this.bindEvents();
  },

  /**
   * Carrega o histórico de backups exportados.
   */
  async loadHistory() {
    try {
      this.history = await window.api.backup.getHistory();
      this.renderHistoryTable();
    } catch (e) {
      console.error('[ImportExportView] Erro ao carregar histórico:', e);
    }
  },

  /**
   * Binda os ouvintes de eventos da tela.
   */
  bindEvents() {
    // ─── Exportar ─────────────────────────────────────────────────────────────
    const btnExport = document.getElementById('btnExportData');
    if (btnExport) {
      btnExport.addEventListener('click', () => this.handleExport());
    }

    // ─── Importar (Dropzone e Arquivo) ────────────────────────────────────────
    const dropzone = document.getElementById('importDropzone');
    const inputNative = document.getElementById('inputNativeImport');

    if (dropzone) {
      dropzone.addEventListener('click', async () => {
        const filePath = await window.api.backup.selectFile();
        if (filePath) {
          this.setImportFile(filePath);
        }
      });

      // Eventos de Drag & Drop
      dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
      });

      dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
      });

      dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          const file = e.dataTransfer.files[0];
          if (file.path && file.path.endsWith('.cofre')) {
            this.setImportFile(file.path);
          } else {
            if (window.Toast) window.Toast.error('Por favor, selecione um arquivo com extensão .cofre');
          }
        }
      });
    }

    if (inputNative) {
      inputNative.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length > 0) {
          this.setImportFile(e.target.files[0].path);
        }
      });
    }

    // Botão Importar Dados
    const btnImport = document.getElementById('btnStartImport');
    if (btnImport) {
      btnImport.addEventListener('click', () => this.handleImport());
    }
  },

  /**
   * Define o arquivo selecionado para a importação e atualiza a UI da dropzone.
   * @param {string} filePath 
   */
  setImportFile(filePath) {
    this.selectedImportFile = filePath;
    const title = document.getElementById('dropzoneTitle');
    const subtitle = document.getElementById('dropzoneSubtitle');

    if (title && subtitle) {
      const fileName = filePath.split('\\').pop().split('/').pop();
      title.textContent = `📄 Arquivo selecionado: ${fileName}`;
      subtitle.textContent = `Caminho: ${filePath}`;
      title.style.color = 'var(--primary)';
    }
  },

  /**
   * Fluxo de Exportação de Dados.
   * Solicita EXCLUSIVAMENTE a Senha Mestre.
   */
  handleExport() {
    window.Modal.show({
      title: 'Confirmar Exportação de Backup',
      size: 'sm',
      content: `
        <p class="text-secondary text-sm" style="margin-bottom:var(--space-4);">
          Digite sua Senha Mestre para criptografar e exportar o arquivo de backup.
        </p>
        <div class="form-group">
          <label class="form-label">Senha Mestre</label>
          <input type="password" class="input" id="expMasterPassword" placeholder="Sua senha mestre atual" required>
        </div>
      `,
      buttons: [
        { label: 'Cancelar', class: 'btn-ghost' },
        { label: 'Exportar', class: 'btn-primary', onClick: async (e, close, bd) => {
            const masterPassword = bd.querySelector('#expMasterPassword').value;
            if (!masterPassword) return;

            const res = await window.api.backup.export(masterPassword);
            if (res && res.success) {
              if (window.Toast) window.Toast.success('Backup criptografado exportado com sucesso!');
              close();
              await this.loadHistory();
            } else if (res && res.message === 'invalid_master_password') {
              if (window.Toast) window.Toast.error('Senha mestre incorreta.');
            } else if (res && !res.cancelled) {
              if (window.Toast) window.Toast.error('Erro ao gerar arquivo de backup.');
            }
        }}
      ],
      onOpen: (bd) => {
        const inp = bd.querySelector('#expMasterPassword');
        if (inp) inp.focus();
      }
    });
  },

  /**
   * Fluxo de Importação de Dados.
   * Solicita EXCLUSIVAMENTE a Senha Mestre do arquivo e abre escolha de Mesclar ou Substituir.
   */
  async handleImport() {
    if (!this.selectedImportFile) {
      // Se ainda não escolheu um arquivo na dropzone, abre o seletor nativo
      const filePath = await window.api.backup.selectFile();
      if (!filePath) return;
      this.setImportFile(filePath);
    }

    const filePath = this.selectedImportFile;

    // 1. Abre modal solicitando a Senha Mestre
    window.Modal.show({
      title: 'Importar Backup',
      size: 'sm',
      content: `
        <p class="text-secondary text-sm" style="margin-bottom:var(--space-4);">
          Informe a Senha Mestre utilizada na criação deste backup para descriptografá-lo.
        </p>
        <div class="form-group">
          <label class="form-label">Senha Mestre do Backup</label>
          <input type="password" class="input" id="impMasterPassword" placeholder="Digite a senha mestre do backup" required>
        </div>
      `,
      buttons: [
        { label: 'Cancelar', class: 'btn-ghost' },
        { label: 'Continuar', class: 'btn-primary', onClick: async (e, close, bd) => {
            const masterPassword = bd.querySelector('#impMasterPassword').value;
            if (!masterPassword) return;

            // 2. Tenta descriptografar e verificar o arquivo com a Senha Mestre
            const verifyRes = await window.api.backup.verify(filePath, masterPassword);

            if (!verifyRes || !verifyRes.success) {
              if (window.Toast) window.Toast.error('Senha mestre inválida ou arquivo de backup corrompido.');
              return;
            }

            close();

            // 3. Se a senha mestre for válida, abre o diálogo de confirmação da estratégia (Mesclar vs Substituir)
            this.showImportModeDialog(filePath, masterPassword);
        }}
      ],
      onOpen: (bd) => {
        const inp = bd.querySelector('#impMasterPassword');
        if (inp) inp.focus();
      }
    });
  },

  /**
   * Exibe o diálogo perguntando se o usuário prefere Mesclar ou Substituir o cofre atual.
   * @param {string} filePath 
   * @param {string} masterPassword 
   */
  showImportModeDialog(filePath, masterPassword) {
    const content = `
      <div style="display:flex; flex-direction:column; gap:var(--space-4);">
        <p class="text-sm text-secondary">
          Como deseja aplicar os dados do backup ao seu cofre atual?
        </p>

        <div style="display:flex; flex-direction:column; gap:var(--space-3);">
          <label class="card card-clickable" style="display:flex; align-items:flex-start; gap:12px; padding:14px;">
            <input type="radio" name="importMode" value="merge" checked style="margin-top:3px;">
            <div>
              <div style="font-weight:700; font-size:var(--text-sm);">🔀 Mesclar dados</div>
              <div style="font-size:var(--text-xs); color:var(--text-secondary); margin-top:2px;">
                Adiciona as senhas, grupos, anotações e arquivos do backup ao cofre atual sem apagar os existentes.
              </div>
            </div>
          </label>

          <label class="card card-clickable" style="display:flex; align-items:flex-start; gap:12px; padding:14px; border-color:var(--border);">
            <input type="radio" name="importMode" value="replace" style="margin-top:3px;">
            <div>
              <div style="font-weight:700; font-size:var(--text-sm); color:var(--danger);">🔄 Substituir completamente</div>
              <div style="font-size:var(--text-xs); color:var(--text-secondary); margin-top:2px;">
                Remove todos os dados atuais do aplicativo e substitui inteiramente pelo conteúdo do backup.
              </div>
            </div>
          </label>
        </div>
      </div>
    `;

    window.Modal.show({
      title: 'Modo de Importação',
      size: 'md',
      content,
      buttons: [
        { label: 'Cancelar', class: 'btn-ghost' },
        { label: 'Concluir Importação', class: 'btn-primary', onClick: async (e, close, bd) => {
            const selectedMode = bd.querySelector('input[name="importMode"]:checked')?.value || 'merge';

            const importRes = await window.api.backup.import(filePath, masterPassword, selectedMode);

            if (importRes && importRes.success) {
              if (window.Toast) window.Toast.success('Dados importados com sucesso!');
              close();
              this.selectedImportFile = null;
              
              // Recarrega o app se disponível
              if (this.app && this.app.reloadSettings) {
                this.app.reloadSettings();
              }
            } else {
              if (window.Toast) window.Toast.error('Erro ao importar o arquivo de backup.');
            }
        }}
      ]
    });
  },

  /**
   * Renderiza a tabela de exportações recentes na parte inferior da tela.
   */
  renderHistoryTable() {
    const container = document.getElementById('historyTableContainer');
    if (!container) return;

    if (this.history.length === 0) {
      container.innerHTML = `
        <div style="padding:16px 0; text-align:center; font-size:var(--text-xs); color:var(--text-tertiary);">
          Nenhuma exportação recente encontrada.
        </div>
      `;
      return;
    }

    let rowsHtml = '';
    for (const item of this.history) {
      const dateStr = this.formatDate(item.createdAt);
      const sizeStr = this.formatFileSize(item.size);

      rowsHtml += `
        <tr>
          <td>${dateStr}</td>
          <td style="font-weight:600; color:var(--text-primary); word-break:break-all;">${item.filename}</td>
          <td>${sizeStr}</td>
          <td>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-ghost btn-xs btn-icon btn-open-folder" data-path="${item.filePath}" title="Abrir pasta onde foi salvo">
                <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z"/></svg>
              </button>
              <button class="btn btn-ghost btn-xs btn-icon text-error btn-delete-history" data-id="${item.id}" title="Excluir do histórico">
                <svg viewBox="0 0 24 24" fill="currentColor" width="14"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }

    container.innerHTML = `
      <table class="impexp-table">
        <thead>
          <tr>
            <th>Data</th>
            <th>Nome do arquivo</th>
            <th>Tamanho</th>
            <th style="width:80px;">Ações</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;

    // Abrir pasta onde o arquivo de backup está localizado
    container.querySelectorAll('.btn-open-folder').forEach(btn => {
      btn.addEventListener('click', async () => {
        const filePath = btn.dataset.path;
        if (filePath) {
          const res = await window.api.backup.openFolder(filePath);
          if (res && !res.success && window.Toast) {
            window.Toast.error('Arquivo de backup não encontrado no disco.');
          }
        }
      });
    });

    // Excluir registro do histórico
    container.querySelectorAll('.btn-delete-history').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = Number(btn.dataset.id);
        if (id) {
          await window.api.backup.deleteRecord(id);
          await this.loadHistory();
          if (window.Toast) window.Toast.success('Registro removido do histórico');
        }
      });
    });
  },

  /**
   * Helper para formatar tamanho de arquivo em KB ou MB.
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
   * Helper para formatar data unix para exibição em Português.
   * @param {number} timestamp 
   * @returns {string} Data formatada
   */
  formatDate(timestamp) {
    if (!timestamp) return 'Recente';
    const date = new Date(timestamp * 1000);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    const hours = String(date.getHours()).padStart(2, '0');
    const mins = String(date.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} às ${hours}:${mins}`;
  }
};
