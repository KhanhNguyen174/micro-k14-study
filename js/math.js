// Render <span class="m">TeX</span> / <div|span class="m d"> with the vendored KaTeX.
// If KaTeX is missing the TeX stays visible as text (styled by .m:not(.katex-ok)).
export function renderMath(root) {
  const k = window.katex;
  if (!k) return;
  for (const el of root.querySelectorAll('.m:not(.katex-ok)')) {
    const tex = el.textContent;
    try {
      k.render(tex, el, { displayMode: el.classList.contains('d'), throwOnError: false, strict: 'ignore', output: 'htmlAndMathml' });
      el.classList.add('katex-ok');
    } catch {
      el.textContent = tex;
    }
  }
}

// Inline TeX -> HTML string, for labs and generated text.
export function tex(s, display = false) {
  const k = window.katex;
  if (!k) return `<span class="m${display ? ' d' : ''}">${s.replace(/</g, '&lt;')}</span>`;
  return k.renderToString(s, { displayMode: display, throwOnError: false, strict: 'ignore' });
}
