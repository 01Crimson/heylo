/** A light tap where supported (Android browsers). iOS gets native haptics in Phase 11. */
export function tapFeedback(): void {
  navigator.vibrate?.(8);
}
