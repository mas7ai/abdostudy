(function(){
  const ALLOWED_TAGS = new Set(['p','br','ul','ol','li','b','i','u','s','strike','h1','h2','h3','blockquote','span','font','div','strong','em']);
  const ALLOWED_ATTRS = new Set(['class','dir','face','size','color']);
  const DROP_TAGS = new Set(['script','style','iframe','object','embed','noscript','template','textarea','svg','math','title']);
  const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\))$/;
  const SAFE_ALIGN_RE = /^(left|right|center|justify|start|end)$/;

  function sanitizeStyle(rawStyle){
    if(!rawStyle || typeof rawStyle !== 'string') return '';
    return rawStyle.split(';').map(decl => {
      const idx = decl.indexOf(':');
      if(idx === -1) return '';
      const prop = decl.slice(0, idx).trim().toLowerCase();
      const val = decl.slice(idx + 1).trim();
      if((prop === 'color' || prop === 'background-color') && SAFE_COLOR_RE.test(val)) return `${prop}:${val}`;
      if(prop === 'text-align' && SAFE_ALIGN_RE.test(val)) return `${prop}:${val}`;
      return '';
    }).filter(Boolean).join('; ');
  }

  function sanitizeHtml(html) {
    if (!html || typeof html !== 'string') return '';
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    function cleanNode(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        return document.createTextNode(node.textContent);
      }
      if (node.nodeType !== Node.ELEMENT_NODE) {
        return document.createTextNode('');
      }
      const tag = node.tagName.toLowerCase();
      if (DROP_TAGS.has(tag)) return document.createTextNode('');
      if (!ALLOWED_TAGS.has(tag)) {
        const frag = document.createDocumentFragment();
        node.childNodes.forEach(child => {
          const cleaned = cleanNode(child);
          if (cleaned) frag.appendChild(cleaned);
        });
        return frag;
      }
      const el = document.createElement(tag);
          Array.from(node.attributes).forEach(attr => {
        const name = attr.name.toLowerCase();
        if (name === 'style') {
          const safeSt = sanitizeStyle(attr.value);
          if (safeSt) el.setAttribute('style', safeSt);
        } else if (ALLOWED_ATTRS.has(name)) {
          if (name === 'color' && !SAFE_COLOR_RE.test(attr.value)) return;
          el.setAttribute(name, attr.value);
        }
      });
      node.childNodes.forEach(child => {
        const cleaned = cleanNode(child);
        if (cleaned) el.appendChild(cleaned);
      });
      return el;
    }

    const frag = document.createDocumentFragment();
    Array.from(doc.body.childNodes).forEach(child => {
      const cleaned = cleanNode(child);
      if (cleaned) frag.appendChild(cleaned);
    });
    const tmp = document.createElement('div');
    tmp.appendChild(frag);
    return tmp.innerHTML;
  }

  window.cleanHtml = sanitizeHtml;
})();
