/**
 * auth.js — Lógica de interface para a tela de autenticação
 */

let currentUniqueCode = ''; // Guarda o código após registro

document.addEventListener('DOMContentLoaded', async () => {
  // Inicializa i18n
  const initialLang = localStorage.getItem('cs_lang') || 'pt';
  await window.i18n.init(initialLang);
  
  // Aplica tema (se houver preferência global salva, ou nativo)
  const theme = localStorage.getItem('cs_theme') || 'light';
  applyTheme(theme);
  
  // Elementos UI
  const panelLogin = document.getElementById('panelLogin');
  const panelRegister = document.getElementById('panelRegister');
  const loginForm = document.getElementById('loginForm');
  const registerForm = document.getElementById('registerForm');
  
  // Alternar para tela de cadastro
  const btnGoCreateAccount = document.getElementById('btnGoCreateAccount');
  if (btnGoCreateAccount) {
    btnGoCreateAccount.addEventListener('click', () => {
      if (panelRegister) panelRegister.classList.add('open');
    });
  }
  
  // Voltar para tela de login
  const btnBackToLogin = document.getElementById('btnBackToLogin');
  if (btnBackToLogin) {
    btnBackToLogin.addEventListener('click', () => {
      if (panelRegister) panelRegister.classList.remove('open');
    });
  }

  // Toggles de senha (exibir/ocultar senha mestre)
  setupPasswordToggle('inputMasterPassword', 'btnToggleLoginPassword');
  setupPasswordToggle('inputRegPassword', 'btnToggleRegPassword');
  setupPasswordToggle('inputRegConfirmPassword', 'btnToggleRegConfirmPassword');

  // Validação em tempo real da senha mestre (Cadastro)
  const inputRegPassword = document.getElementById('inputRegPassword');
  if (inputRegPassword) {
    inputRegPassword.addEventListener('input', (e) => {
      const val = e.target.value;
      updateRequirement('req-min', val.length >= 12);
      updateRequirement('req-upper', /[A-Z]/.test(val));
      updateRequirement('req-lower', /[a-z]/.test(val));
      updateRequirement('req-number', /[0-9]/.test(val));
      updateRequirement('req-symbol', /[^A-Za-z0-9]/.test(val));
    });
  }

  // Garante que nenhum código salvo anteriormente permaneça no localStorage por segurança
  localStorage.removeItem('cs_saved_code');

  // Submit Login
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError('authError');
      
      const inputCode = document.getElementById('inputUniqueCode');
      const inputPass = document.getElementById('inputMasterPassword');

      const uniqueCode = inputCode ? inputCode.value.trim() : '';
      const masterPassword = inputPass ? inputPass.value : '';
      
      if (!uniqueCode || !masterPassword) {
        showError('authError', window.i18n.t('auth.fill_all_fields'));
        return;
      }

      const btn = document.getElementById('btnLogin');
      setLoading(btn, true);

      const result = await window.api.auth.login({ uniqueCode, masterPassword });
      
      setLoading(btn, false);

      if (result && result.success) {
        // Carrega configs do usuário recém-logado
        const settings = await window.api.settings.getAll();
        if (settings && settings.theme) localStorage.setItem('cs_theme', settings.theme);
        if (settings && settings.language) localStorage.setItem('cs_lang', settings.language);
        
        // Navega para a aplicação principal
        window.api.navigate.toApp();
      } else {
        if (result && result.message === 'account_locked') {
          const mins = Math.ceil((result.remainingSeconds || 60) / 60);
          showError('authError', window.i18n.t('auth.locked_until', { time: `${mins}m` }));
        } else {
          const rem = (result && result.remainingAttempts !== undefined) ? ` (${result.remainingAttempts} restantes)` : '';
          showError('authError', window.i18n.t('auth.invalid_credentials') + rem);
        }
      }
    });
  }

  // Submit Registro
  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      hideError('registerError');
      
      const nameInput = document.getElementById('inputRegName');
      const passInput = document.getElementById('inputRegPassword');
      const confirmInput = document.getElementById('inputRegConfirmPassword');

      const name = nameInput ? nameInput.value.trim() : '';
      const masterPassword = passInput ? passInput.value : '';
      const confirmPassword = confirmInput ? confirmInput.value : '';
      
      if (!name || !masterPassword || !confirmPassword) {
        showError('registerError', window.i18n.t('auth.fill_all_fields'));
        return;
      }
      
      if (masterPassword !== confirmPassword) {
        showError('registerError', window.i18n.t('auth.passwords_dont_match'));
        return;
      }
      
      // Verifica se todos os requisitos visuais estão atendidos
      const unmet = document.querySelectorAll('.requirement.unmet');
      if (unmet.length > 0) {
        showError('registerError', window.i18n.t('auth.password_requirements_unmet'));
        return;
      }

      const btn = document.getElementById('btnRegister');
      setLoading(btn, true);

      const result = await window.api.auth.register({ name, masterPassword, confirmPassword });
      
      setLoading(btn, false);

      if (result && result.success) {
        currentUniqueCode = result.uniqueCode;
        const displayCode = document.getElementById('displayUniqueCode');
        const modalCode = document.getElementById('modalUniqueCode');
        if (displayCode) displayCode.textContent = result.uniqueCode;
        if (modalCode) modalCode.style.display = 'flex';
      } else {
        showError('registerError', (result && result.message) || window.i18n.t('auth.create_account_error'));
      }
    });
  }

  // Botão e container de Copiar Código Único
  const btnCopyCode = document.getElementById('btnCopyUniqueCode');
  if (btnCopyCode) {
    btnCopyCode.addEventListener('click', copyUniqueCode);
  }

  const displayCode = document.getElementById('displayUniqueCode');
  if (displayCode) {
    displayCode.addEventListener('click', copyUniqueCode);
  }

  // Modal: Salvei meu código
  const btnSavedCode = document.getElementById('btnSavedCode');
  if (btnSavedCode) {
    btnSavedCode.addEventListener('click', () => {
      const modalCode = document.getElementById('modalUniqueCode');
      const inputCode = document.getElementById('inputUniqueCode');
      const inputMaster = document.getElementById('inputMasterPassword');
      const inputRegPass = document.getElementById('inputRegPassword');

      if (modalCode) modalCode.style.display = 'none';
      
      // Preenche login form e volta para ele
      if (inputCode) inputCode.value = currentUniqueCode;
      if (inputMaster && inputRegPass) inputMaster.value = inputRegPass.value;
      
      if (panelRegister) panelRegister.classList.remove('open');
      
      // Limpa formulário de registro
      if (registerForm) registerForm.reset();
    });
  }

  // Controles da Titlebar (Minimizar, Maximizar, Fechar)
  const btnMin = document.getElementById('btnMinimize');
  const btnMax = document.getElementById('btnMaximize');
  const btnClose = document.getElementById('btnClose');

  if (btnMin) btnMin.addEventListener('click', () => window.api.window.minimize());
  if (btnMax) btnMax.addEventListener('click', () => window.api.window.maximize());
  if (btnClose) btnClose.addEventListener('click', () => window.api.window.close());
  
  // Botão de Alternar Tema (Claro / Escuro / Nativo)
  const btnThemeToggle = document.getElementById('btnThemeToggle');
  if (btnThemeToggle) {
    btnThemeToggle.addEventListener('click', async () => {
      let current = localStorage.getItem('cs_theme') || 'light';
      let next = current === 'light' ? 'dark' : (current === 'dark' ? 'native' : 'light');
      localStorage.setItem('cs_theme', next);
      applyTheme(next);
    });
  }
  
  // Botão de Idioma (Dropdown)
  const btnLang = document.getElementById('btnLang');
  const langDropdown = document.getElementById('langDropdown');
  if (btnLang && langDropdown) {
    btnLang.addEventListener('click', (e) => {
      e.stopPropagation();
      const isVisible = langDropdown.style.display === 'flex';
      langDropdown.style.display = isVisible ? 'none' : 'flex';
    });

    // Fechar ao clicar fora
    document.addEventListener('click', (e) => {
      if (!langDropdown.contains(e.target) && e.target !== btnLang) {
        langDropdown.style.display = 'none';
      }
    });

    // Trocar o idioma ao clicar nas opções
    const langItems = langDropdown.querySelectorAll('.lang-dropdown-item');
    langItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const lang = item.getAttribute('data-lang');
        if (lang && typeof window.setLanguage === 'function') {
          window.setLanguage(lang);
        }
      });
    });
  }
});

// Funções Auxiliares

function setupPasswordToggle(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  btn.addEventListener('click', () => {
    const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
    input.setAttribute('type', type);
    // Troca o SVG de olho (poderíamos ter 2 svgs e dar toggle em classe, mas vamos manter simples)
    if (type === 'text') {
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78 3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/></svg>`;
      btn.setAttribute('title', window.i18n.t('auth.hide_password'));
    } else {
      btn.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`;
      btn.setAttribute('title', window.i18n.t('auth.show_password'));
    }
  });
}

function updateRequirement(id, isMet) {
  const el = document.getElementById(id);
  if (!el) return;
  if (isMet) {
    el.classList.remove('unmet');
    el.classList.add('met');
    el.querySelector('svg').innerHTML = `<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>`;
  } else {
    el.classList.remove('met');
    el.classList.add('unmet');
    el.querySelector('svg').innerHTML = `<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>`;
  }
}

function showError(elId, msg) {
  const el = document.getElementById(elId);
  const span = document.getElementById(elId + 'Msg');
  span.textContent = msg;
  el.style.display = 'flex';
}

function hideError(elId) {
  document.getElementById(elId).style.display = 'none';
}

function setLoading(btn, isLoading) {
  if (isLoading) {
    btn.disabled = true;
    btn.dataset.original = btn.innerHTML;
    btn.innerHTML = `<div class="spinner" style="border-top-color: white; border-color: rgba(255,255,255,0.3); width: 16px; height: 16px;"></div>`;
  } else {
    btn.disabled = false;
    btn.innerHTML = btn.dataset.original;
  }
}

async function copyUniqueCode() {
  // Obtém o código da variável global ou do próprio elemento no DOM
  const displayEl = document.getElementById('displayUniqueCode');
  const code = currentUniqueCode || (displayEl ? displayEl.textContent.trim() : '');
  if (!code) return;

  try {
    // 1. Tenta usar o clipboard nativo do Electron via IPC/preload (mais confiável)
    if (window.api && window.api.clipboard && typeof window.api.clipboard.writeText === 'function') {
      window.api.clipboard.writeText(code);
    } 
    // 2. Tenta usar a API padrão Navigator Clipboard da web
    else if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(code);
    } 
    // 3. Fallback com textarea temporário para ambientes legados
    else {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
  } catch (err) {
    console.warn('[Auth] Clipboard fallback utilizado por erro:', err);
    // Executa o fallback visual mesmo se a API principal rejeitar
    const textarea = document.createElement('textarea');
    textarea.value = code;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }

  // Feedback visual de confirmação no botão
  const btn = document.getElementById('btnCopyUniqueCode');
  if (btn) {
    const ogText = btn.innerHTML;
    const copiedText = (window.i18n && typeof window.i18n.t === 'function') ? window.i18n.t('auth.copied') : 'Copiado!';
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor" width="16" height="16"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg> <span>${copiedText}</span>`;
    setTimeout(() => {
      if (btn) btn.innerHTML = ogText;
    }, 2000);
  }
  
  // Habilita o botão "Salvei meu código - Entrar" após a cópia
  const btnSaved = document.getElementById('btnSavedCode');
  if (btnSaved) {
    btnSaved.disabled = false;
  }
}

// Expõe a função no escopo global window para chamadas onclick no HTML
window.copyUniqueCode = copyUniqueCode;

window.setLanguage = function(lang) {
  localStorage.setItem('cs_lang', lang);
  window.i18n.setLanguage(lang);
  const langDropdown = document.getElementById('langDropdown');
  if (langDropdown) langDropdown.style.display = 'none';
};

async function applyTheme(theme) {
  let finalTheme = theme;
  if (theme === 'native') {
    finalTheme = await window.api.theme.getNative();
  }
  document.documentElement.setAttribute('data-theme', finalTheme);
  
  // Atualiza icone
  const iconTheme = document.getElementById('iconTheme');
  if (iconTheme) {
    if (theme === 'dark') {
      iconTheme.innerHTML = `<path d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z"/>`;
    } else if (theme === 'light') {
      iconTheme.innerHTML = `<path d="M12 18a6 6 0 0 1-6-6 6 6 0 0 1 6-6 6 6 0 0 1 6 6 6 6 0 0 1-6 6m0-16A2 2 0 0 0 10 4a2 2 0 0 0 2-2 2 2 0 0 0-2 2m0 18a2 2 0 0 0 2 2 2 2 0 0 0-2 2 2 2 0 0 0-2-2 2 2 0 0 0 2-2M4.22 5.64L2.81 7.05 4.22 8.46 5.64 7.05 4.22 5.64m15.56 12.72-1.41 1.41 1.41 1.41 1.41-1.41-1.41-1.41m-15.56 0-1.41 1.41 1.41 1.41 1.41-1.41-1.41-1.41m15.56-12.72 1.41 1.41-1.41 1.41-1.41-1.41 1.41-1.41M2 11a1 1 0 0 0-1 1 1 1 0 0 0 1 1h2a1 1 0 0 0 1-1 1 1 0 0 0-1-1H2m19 0a1 1 0 0 0-1 1 1 1 0 0 0 1 1h2a1 1 0 0 0 1-1 1 1 0 0 0-1-1h-2z"/>`;
    } else {
      // Native icon
      iconTheme.innerHTML = `<path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V5h14v14z"/><path d="M12 6a6 6 0 1 0 6 6 6.007 6.007 0 0 0-6-6zm0 10.5v-9a4.5 4.5 0 1 1 0 9z"/>`;
    }
  }
}

window.api.theme.onNativeChanged((theme) => {
  if (localStorage.getItem('cs_theme') === 'native') {
    applyTheme('native');
  }
});
