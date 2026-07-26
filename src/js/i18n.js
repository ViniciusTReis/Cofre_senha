/**
 * i18n.js — Internacionalização (Cofre Senha)
 * 
 * Carrega os arquivos JSON de locale e traduz a interface.
 * Utilizado tanto na tela de login (index.html) quanto no app principal (app.html).
 * Funciona de forma segura no contexto renderer via IPC da window.api.
 */

class I18n {
  constructor() {
    this.locales = {};
    this.currentLang = 'pt';
    this.loaded = false;
  }

  /**
   * Inicializa o sistema de idiomas, carregando os arquivos JSON de locale.
   * @param {string} initialLang - Idioma inicial ('pt', 'en', 'es')
   */
  async init(initialLang = 'pt') {
    try {
      // Tenta carregar via IPC (window.api) exposta com segurança pelo preload
      if (window.api && window.api.i18n && typeof window.api.i18n.loadLocales === 'function') {
        const loaded = await window.api.i18n.loadLocales();
        if (loaded && typeof loaded === 'object') {
          this.locales = loaded;
        }
      }
    } catch (e) {
      console.error('[i18n] Erro ao carregar dicionários via IPC:', e);
    }

    // Fallback de segurança se falhar o carregamento
    if (!this.locales || !this.locales.pt) {
      this.locales = {
        pt: { common: { error: "Erro" } },
        en: { common: { error: "Error" } },
        es: { common: { error: "Error" } }
      };
    }

    this.currentLang = initialLang;
    this.loaded = true;
    this.translateDOM();
    
    return this;
  }

  /**
   * Altera o idioma atual e atualiza o DOM inteiro.
   * @param {string} lang 
   */
  setLanguage(lang) {
    if (!this.locales[lang]) return;
    this.currentLang = lang;
    this.translateDOM();
    
    // Atualiza label do botão na tela de auth se existir
    const langLabel = document.getElementById('langLabel');
    if (langLabel) langLabel.textContent = lang.toUpperCase();
    
    document.documentElement.lang = lang;
  }

  /**
   * Traduz uma chave específica (ex: 'auth.welcome_back').
   * @param {string} key 
   * @param {object} params - Parâmetros de substituição (ex: { n: 5 })
   */
  t(key, params = {}) {
    if (!this.loaded) return key;
    
    const keys = key.split('.');
    let result = this.locales[this.currentLang];
    
    for (const k of keys) {
      if (result === undefined) break;
      result = result[k];
    }
    
    if (result === undefined) {
      console.warn(`[i18n] Chave não encontrada: ${key}`);
      return key;
    }
    
    // Substitui os placeholders (ex: {n})
    let finalStr = String(result);
    for (const [pKey, pVal] of Object.entries(params)) {
      finalStr = finalStr.replace(new RegExp(`{${pKey}}`, 'g'), pVal);
    }
    
    return finalStr;
  }

  /**
   * Varre o DOM inteiro e traduz elementos com atributos data-i18n.
   * @param {HTMLElement|Document} root 
   */
  translateDOM(root = document) {
    if (!root) return;

    // data-i18n="chave" -> altera o textContent
    const elements = root.querySelectorAll('[data-i18n]');
    elements.forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = this.t(key);
    });

    // data-i18n-placeholder="chave" -> altera o atributo placeholder
    const placeholders = root.querySelectorAll('[data-i18n-placeholder]');
    placeholders.forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) el.setAttribute('placeholder', this.t(key));
    });
    
    // data-i18n-title="chave" -> altera o atributo title
    const titles = root.querySelectorAll('[data-i18n-title]');
    titles.forEach(el => {
      const key = el.getAttribute('data-i18n-title');
      if (key) el.setAttribute('title', this.t(key));
    });
  }
}

// Instância global (window.i18n)
window.i18n = new I18n();
