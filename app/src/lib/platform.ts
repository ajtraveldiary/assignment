// Which phone the page is open on, for the home-screen install instructions. Pure, so it is testable.
export type InstallPlatform = 'ios' | 'android';

export function detectPlatform(userAgent: string, maxTouchPoints: number): InstallPlatform | null {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  // iPadOS asks for the desktop site, so it says Macintosh; only the iPad has a touch screen.
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return null;
}
