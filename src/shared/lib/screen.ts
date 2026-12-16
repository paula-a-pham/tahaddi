/** The shortest a computer screen can be on its longest side, in CSS pixels. */
export const LARGE_SCREEN_MIN = 1024

/**
 * Matches are played on a computer connected to a large screen (a TV or a projector), never on a phone or tablet.
 * A large screen here: the device's screen (not the window, which the organizer may make narrow) is at least
 * 1024 px on its longest side, and the device has a mouse or a trackpad (phones and tablets are touch only,
 * even a tablet held sideways that is wider than 1024 px).
 */
export function isLargeScreen(): boolean {
  const longest = Math.max(window.screen?.width ?? 0, window.screen?.height ?? 0)
  const mouse = window.matchMedia?.('(any-pointer: fine)').matches ?? false
  return longest >= LARGE_SCREEN_MIN && mouse
}
