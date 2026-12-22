// Подстройка интерфейса под экран. Чистые функции без react-native, чтобы их можно было
// проверить в scripts/logic-test.js.
//
// Системный «размер шрифта» приложение игнорирует (см. components/AppText.tsx), а размер текста
// подстраивает под ширину экрана: макет рассчитан примерно на 400 dp (Pixel 9 — 412 dp).
// На узких экранах (320–390 dp, а также при крупном «масштабе экрана» в настройках Android, который
// уменьшает ширину в dp) крупные заголовки уменьшаются сильнее мелких подписей, чтобы мелкий текст
// оставался читаемым. На обычных телефонах ничего не меняется.

export const BASE_WIDTH = 400;
const MIN_SCALE = 0.84;
const TABLET_WIDTH = 600;
const TABLET_SCALE = 1.1;

/** Коэффициент текста для экрана (ширина и высота окна в dp). 1 — без изменений. */
export function deviceTextScale(width: number, height: number): number {
  const short = Math.min(width, height);
  if (!(short > 0)) return 1;
  if (short >= TABLET_WIDTH) return TABLET_SCALE;
  const k = Math.min(1, Math.max(MIN_SCALE, short / BASE_WIDTH));
  return k > 0.97 ? 1 : Math.round(k * 100) / 100;
}

/** Размер шрифта с учётом коэффициента. Крупный текст (от 24) масштабируется полностью, мелкий — мягче. */
export function scaleFont(size: number, k: number): number {
  if (k === 1 || !(size > 0)) return size;
  const factor = k < 1 ? 1 - (1 - k) * Math.min(1, size / 24) : k;
  const scaled = Math.round(size * factor * 2) / 2;
  return k < 1 ? Math.max(Math.min(size, 10), scaled) : scaled;
}

/** Узкий экран: двухколоночные блоки лучше ставить друг под другом. */
export const isNarrow = (width: number) => width < 360;
