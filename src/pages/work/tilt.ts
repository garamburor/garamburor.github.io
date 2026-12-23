/** How far an element is turned by its CSS `rotate`, in degrees clockwise. */
export function tiltOf(element: Element): number {
  return parseFloat(getComputedStyle(element).rotate) || 0; // "none" when not turned
}
