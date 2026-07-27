/**
 * generator-view.js — Gerador de Senhas Fortes e Personalizáveis
 * 
 * Permite ajustar o comprimento da senha (6 a 64), incluir/excluir maiúsculas,
 * minúsculas, números, símbolos e caracteres semelhantes (0, O, I, 1, l).
 */

window.GeneratorView = {
  app: null,

  /**
   * Inicializa a view recebendo a aplicação.
   * @param {Object} app - Instância global da aplicação
   */
  init(app) {
    this.app = app;
  },

  /**
   * Renderiza a estrutura HTML do gerador de senhas.
   * @returns {Promise<string>} HTML da view
   */
  async render() {
    return `
      <div class="generator-page page">
        <!-- Cabeçalho -->
        <div class="generator-header">
          <h1 class="generator-header__title">Gerador de Senhas</h1>
          <p class="generator-header__subtitle">Crie senhas fortes e seguras para suas contas.</p>
        </div>

        <!-- Caixa do Resultado da Senha -->
        <div class="generator-result-box">
          <div class="generator-display-row">
            <div class="generator-input" id="genResultInput" style="word-break: break-all; white-space: pre-wrap; line-height: 1.4; min-height: 28px;"></div>
            <button class="btn btn-ghost btn-icon" id="btnCopyGenPw" title="Copiar Senha" style="flex-shrink: 0; align-self: flex-start;">
              📋
            </button>
            <button class="btn btn-primary" id="btnRegenPw" style="background:#10B981; border:none; color:#fff; display:flex; align-items:center; gap:6px; flex-shrink: 0; align-self: flex-start;">
              <svg viewBox="0 0 24 24" fill="currentColor" width="16"><path d="M17.65 6.35C16.2 4.9 14.21 4 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08c-.82 2.33-3.04 4-5.65 4-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
              <span>Gerar nova senha</span>
            </button>
          </div>

          <div class="generator-strength-row" style="display:flex; justify-content:space-between; align-items:center;">
            <div>
              <span>Força:</span>
              <span id="genStrengthText" style="color:#10B981; font-weight:600;">Muito Forte</span>
            </div>
            <div style="font-size:var(--text-xs); color:var(--text-secondary); background:var(--bg-hover); padding:4px 10px; border-radius:12px;">
              Comprimento: <strong id="genLengthBadge" style="color:var(--primary); font-weight:700;">16 caracteres</strong>
            </div>
          </div>

          <div class="generator-strength-bar">
            <div class="generator-strength-fill" id="genStrengthFill"></div>
          </div>
        </div>

        <!-- Card de Opções de Geração -->
        <div class="generator-options-card">
          <div class="generator-options-title">Opções de geração</div>

          <!-- Controle Deslizante de Comprimento -->
          <div class="generator-slider-row">
            <div class="generator-slider-header">
              <span>Comprimento da senha</span>
              <span class="generator-slider-value" id="genLengthDisplay" style="font-weight:700; color:var(--primary);">16 caracteres</span>
            </div>
            <input type="range" class="generator-slider-input" id="genLengthSlider" min="6" max="64" value="16">
          </div>

          <div class="divider" style="height:1px; background:var(--border); margin:4px 0;"></div>

          <!-- Toggles de Opções -->
          <div class="generator-toggle-list">
            <label class="generator-toggle-item">
              <span>Letras maiúsculas (A-Z)</span>
              <div class="toggle"><input type="checkbox" id="chkUpper" checked><div class="toggle-slider"></div></div>
            </label>

            <label class="generator-toggle-item">
              <span>Letras minúsculas (a-z)</span>
              <div class="toggle"><input type="checkbox" id="chkLower" checked><div class="toggle-slider"></div></div>
            </label>

            <label class="generator-toggle-item">
              <span>Números (0-9)</span>
              <div class="toggle"><input type="checkbox" id="chkNumbers" checked><div class="toggle-slider"></div></div>
            </label>

            <label class="generator-toggle-item">
              <span>Símbolos (!@#$%)</span>
              <div class="toggle"><input type="checkbox" id="chkSymbols" checked><div class="toggle-slider"></div></div>
            </label>

            <label class="generator-toggle-item">
              <span>Excluir caracteres semelhantes (0, O, I, 1, l)</span>
              <div class="toggle"><input type="checkbox" id="chkSimilar"><div class="toggle-slider"></div></div>
            </label>
          </div>
        </div>
      </div>
    `;
  },

  /**
   * Executado após a renderização no DOM.
   */
  afterRender() {
    this.bindEvents();
    this.generate();
  },

  /**
   * Binda os eventos dos controles do gerador.
   */
  bindEvents() {
    const slider = document.getElementById('genLengthSlider');
    const display = document.getElementById('genLengthDisplay');
    const badge = document.getElementById('genLengthBadge');

    if (slider) {
      slider.addEventListener('input', () => {
        const val = `${slider.value} caracteres`;
        if (display) display.textContent = val;
        if (badge) badge.textContent = val;
        this.generate();
      });
    }

    // Toggles
    ['chkUpper', 'chkLower', 'chkNumbers', 'chkSymbols', 'chkSimilar'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('change', () => {
          // Garante que pelo menos uma opção permaneça marcada
          const u = document.getElementById('chkUpper')?.checked;
          const l = document.getElementById('chkLower')?.checked;
          const n = document.getElementById('chkNumbers')?.checked;
          const s = document.getElementById('chkSymbols')?.checked;

          if (!u && !l && !n && !s) {
            document.getElementById('chkLower').checked = true;
          }
          this.generate();
        });
      }
    });

    // Botão de gerar novamente
    const btnRegen = document.getElementById('btnRegenPw');
    if (btnRegen) {
      btnRegen.addEventListener('click', () => this.generate());
    }

    // Botão de copiar
    const btnCopy = document.getElementById('btnCopyGenPw');
    const resultInput = document.getElementById('genResultInput');
    if (btnCopy && resultInput) {
      btnCopy.addEventListener('click', async () => {
        const textToCopy = resultInput.textContent || resultInput.value;
        if (textToCopy) {
          if (window.api && window.api.clipboard) window.api.clipboard.writeText(textToCopy);
          else await navigator.clipboard.writeText(textToCopy);
          if (window.Toast) window.Toast.success('Senha gerada copiada!');
        }
      });
    }
  },

  /**
   * Colore os caracteres da senha para melhor visualização (como no mockup).
   * Letras maiúsculas: Vermelho, Números: Azul, Símbolos: Roxo/Violeta, Minúsculas: Padrão.
   */
  colorizePassword(pass) {
    let html = '';
    for (let i = 0; i < pass.length; i++) {
      const c = pass[i];
      if (/[A-Z]/.test(c)) {
        html += `<span style="color: #EF4444;">${c}</span>`;
      } else if (/[a-z]/.test(c)) {
        html += `<span style="color: var(--text-primary);">${c}</span>`;
      } else if (/[0-9]/.test(c)) {
        html += `<span style="color: #3B82F6;">${c}</span>`;
      } else {
        html += `<span style="color: #8B5CF6;">${c}</span>`;
      }
    }
    return html;
  },

  /**
   * Gera a senha aleatória com base nos parâmetros configurados.
   */
  generate() {
    const slider = document.getElementById('genLengthSlider');
    const length = slider ? parseInt(slider.value, 10) : 16;

    const useUpper = document.getElementById('chkUpper')?.checked ?? true;
    const useLower = document.getElementById('chkLower')?.checked ?? true;
    const useNumbers = document.getElementById('chkNumbers')?.checked ?? true;
    const useSymbols = document.getElementById('chkSymbols')?.checked ?? true;
    const excludeSimilar = document.getElementById('chkSimilar')?.checked ?? false;

    let upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let lower = 'abcdefghijklmnopqrstuvwxyz';
    let numbers = '0123456789';
    let symbols = '!@#$%^&*()_+-=[]{}|;:,.<>?';

    if (excludeSimilar) {
      upper = upper.replace(/[OI]/g, '');
      lower = lower.replace(/[l]/g, '');
      numbers = numbers.replace(/[01]/g, '');
    }

    let charPool = '';
    if (useUpper) charPool += upper;
    if (useLower) charPool += lower;
    if (useNumbers) charPool += numbers;
    if (useSymbols) charPool += symbols;

    if (!charPool) charPool = lower;

    let generatedPassword = '';
    for (let i = 0; i < length; i++) {
      const randomIndex = Math.floor(Math.random() * charPool.length);
      generatedPassword += charPool.charAt(randomIndex);
    }

    const resultInput = document.getElementById('genResultInput');
    if (resultInput) {
      if (resultInput.tagName === 'INPUT' || resultInput.tagName === 'TEXTAREA') {
        resultInput.value = generatedPassword;
      } else {
        resultInput.innerHTML = this.colorizePassword(generatedPassword);
      }
    }

    this.calculateStrength(generatedPassword);
  },

  /**
   * Calcula e atualiza visualmente o medidor de força da senha.
   * @param {string} pass 
   */
  calculateStrength(pass) {
    const text = document.getElementById('genStrengthText');
    const fill = document.getElementById('genStrengthFill');

    let score = 0;
    if (pass.length >= 10) score++;
    if (pass.length >= 14) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    let label = 'Média';
    let color = '#F59E0B';
    let width = '60%';

    if (score >= 4 || pass.length >= 16) {
      label = 'Muito Forte';
      color = '#10B981';
      width = '100%';
    } else if (score >= 3) {
      label = 'Forte';
      color = '#3B82F6';
      width = '80%';
    } else if (score < 2) {
      label = 'Fraca';
      color = '#EF4444';
      width = '35%';
    }

    if (text) {
      text.textContent = label;
      text.style.color = color;
    }
    if (fill) {
      fill.style.width = width;
      fill.style.background = color;
    }
  }
};
