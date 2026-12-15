import { describe, expect, it } from 'vitest';
import { detectPlatform } from './platform';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('detectPlatform', () => {
  it('finds iOS on an iPhone, in Safari or another browser', () => {
    expect(detectPlatform(IPHONE, 5)).toBe('ios');
    expect(detectPlatform(IPHONE_CHROME, 5)).toBe('ios');
  });

  it('finds iOS on an iPad that asks for the desktop site', () => {
    expect(detectPlatform(IPAD_DESKTOP, 5)).toBe('ios');
  });

  it('does not mistake a Mac for an iPad', () => {
    expect(detectPlatform(IPAD_DESKTOP, 0)).toBeNull();
  });

  it('finds Android', () => {
    expect(detectPlatform(ANDROID, 5)).toBe('android');
  });

  it('returns null on a desktop', () => {
    expect(detectPlatform(WINDOWS, 0)).toBeNull();
  });
});
