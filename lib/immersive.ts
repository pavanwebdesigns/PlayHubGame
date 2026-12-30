/** History and Fullscreen helpers shared by the GamePix player and GameShell. */

export const IMMERSIVE_HISTORY = { phImmersive: 1 } as const;

export function pushImmersiveHistory(): void {
  history.pushState(IMMERSIVE_HISTORY, '');
}

export function popImmersiveHistory(): void {
  history.back();
}

export function requestNodeFullscreen(node: HTMLElement | null): void {
  void node?.requestFullscreen?.().catch(() => {});
}

export function exitNodeFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}
