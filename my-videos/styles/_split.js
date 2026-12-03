// Wraps each character of [data-split] elements in <span class="ch" style="--i:N">,
// so CSS can stagger per-letter animations with calc(var(--i) * step).
document.querySelectorAll('[data-split]').forEach(el => {
  el.innerHTML = [...el.textContent]
    .map((c, i) => `<span class="ch" style="--i:${i}">${c === ' ' ? '&nbsp;' : c}</span>`)
    .join('');
});
