/**
 * Короткий взрыв бумажного конфетти — для настоящих событий: группа создана, бумажки вытянуты,
 * подарок куплен или получен. Чистый DOM без React: можно вызвать из onSuccess мутации.
 * При «уменьшить движение» ничего не делает.
 */
const COLORS = ['var(--mandarin)', 'var(--cranberry)', 'var(--pine)', 'var(--foil)', 'var(--accent)'];
const PIECES = 26;
const DURATION = 1100;

export function celebrate(origin?: { x: number; y: number }) {
  if (typeof window === 'undefined' || import.meta.env.MODE === 'test') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? Math.min(window.innerHeight * 0.32, 260);
  const layer = document.createElement('div');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:70;overflow:hidden';

  for (let index = 0; index < PIECES; index += 1) {
    const piece = document.createElement('span');
    const angle = (Math.PI * 2 * index) / PIECES + Math.random() * 0.5;
    const power = 90 + Math.random() * 140;
    const dx = Math.cos(angle) * power;
    // Сначала разлетаются, потом падают: смещаем финальную точку вниз
    const dy = Math.sin(angle) * power * 0.6 + 160 + Math.random() * 120;
    const wide = Math.random() > 0.5;
    piece.style.cssText = [
      'position:absolute',
      `left:${x}px`,
      `top:${y}px`,
      `width:${wide ? 9 : 6}px`,
      `height:${wide ? 5 : 10}px`,
      'border-radius:1.5px',
      `background:${COLORS[index % COLORS.length]}`,
      `--dx:${dx.toFixed(0)}px`,
      `--dy:${dy.toFixed(0)}px`,
      `--rot:${(Math.random() * 720 - 360).toFixed(0)}deg`,
      `animation:confetti-fall ${DURATION + Math.random() * 400}ms cubic-bezier(.15,.7,.4,1) forwards`,
      `animation-delay:${Math.random() * 60}ms`,
    ].join(';');
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), DURATION + 600);
}
