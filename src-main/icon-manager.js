const simpleIcons = require('simple-icons');

/**
 * Retorna o SVG de um ícone a partir do slug
 */
function getIconSvg(slug) {
  const icon = simpleIcons.Get(slug);
  if (icon) {
    return {
      svg: icon.svg,
      hex: icon.hex,
      title: icon.title
    };
  }
  return null;
}

/**
 * Busca ícones baseados na query.
 * Retorna os 20 primeiros resultados que dão match no title ou slug.
 */
function searchIcons(query) {
  if (!query) return [];
  const lowerQuery = query.toLowerCase();
  
  const results = [];
  for (const key in simpleIcons) {
    if (key.startsWith('si')) {
      const icon = simpleIcons[key];
      if (icon && icon.title && icon.slug) {
        if (icon.title.toLowerCase().includes(lowerQuery) || icon.slug.toLowerCase().includes(lowerQuery)) {
          results.push({
            slug: icon.slug,
            title: icon.title,
            hex: icon.hex,
            svg: icon.svg
          });
          if (results.length >= 20) break;
        }
      }
    }
  }
  return results;
}

module.exports = {
  getIconSvg,
  searchIcons
};
