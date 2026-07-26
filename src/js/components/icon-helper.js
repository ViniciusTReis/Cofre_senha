/**
 * icon-helper.js — Utilitário para ícones de serviços
 *
 * Utiliza o simple-icons via IPC para buscar SVG de logos de serviços.
 * Se não encontrar, gera um avatar com a inicial.
 */

class IconHelper {
  /**
   * Retorna o HTML de um ícone de serviço ou um avatar com a letra inicial
   * @param {string} serviceName - Nome do serviço (ex: 'Netflix', 'Google')
   * @param {number} [size=24] - Tamanho (opcional)
   * @returns {Promise<string>}
   */
  static async getServiceIcon(serviceName, size = 24) {
    if (!serviceName) {
      return this._generateAvatar('?', size);
    }
    
    // Tenta buscar o ícone via main process (simple-icons)
    const slug = serviceName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const result = await window.api.icons.getSvg(slug);
    
    if (result && result.svg) {
      let svg = result.svg;
      svg = svg.replace('<svg ', `<svg fill="#${result.hex}" width="${size}" height="${size}" `);
      return svg;
    } else {
      // Se não encontrou, gera avatar
      return this._generateAvatar(serviceName, size);
    }
  }

  static _generateAvatar(name, size) {
    const letter = name.charAt(0).toUpperCase();
    const color = this._stringToColor(name);
    return `<div style="width:${size}px; height:${size}px; border-radius:50%; background-color:${color}; color:white; display:flex; align-items:center; justify-content:center; font-weight:bold; font-size:${size*0.6}px; flex-shrink:0;">${letter}</div>`;
  }

  static _stringToColor(str) {
    if (!str || str === '?') return '#6C63FF';
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const c = (hash & 0x00FFFFFF).toString(16).toUpperCase();
    return '#' + '00000'.substring(0, 6 - c.length) + c;
  }
}

window.IconHelper = IconHelper;
