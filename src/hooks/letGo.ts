/**
 * While a press runs: calls `stop` when this pointer lifts anywhere, or the app is left. The lift can land
 * beside the control that was pressed, which then never hears of it. Returns the undo.
 */
export function watchLetGo(pointerId: number | null, stop: () => void): () => void {
  const lifted = (e: Event) => {
    if ((e as globalThis.PointerEvent).pointerId === pointerId) stop();
  };
  // Hidden, frames stop but the clock does not: coming back would find the hold "done".
  const hidden = () => {
    if (document.visibilityState === 'hidden') stop();
  };
  window.addEventListener('pointerup', lifted, true);
  window.addEventListener('pointercancel', lifted, true);
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', hidden);
  return () => {
    window.removeEventListener('pointerup', lifted, true);
    window.removeEventListener('pointercancel', lifted, true);
    window.removeEventListener('blur', stop);
    document.removeEventListener('visibilitychange', hidden);
  };
}
