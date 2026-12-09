import { describe, expect, it } from 'vitest';
import { isPublicAddress, previewTarget } from './web-preview';

describe('Ziele für Weblink-Vorschauen', () => {
  it('akzeptiert öffentliche HTTP- und HTTPS-Adressen auf ihren Standardports', () => {
    expect(previewTarget('https://example.org/druck/')).not.toBeNull();
    expect(previewTarget('http://example.org/')).not.toBeNull();
    expect(isPublicAddress('1.1.1.1')).toBe(true);
    expect(isPublicAddress('2606:4700:4700::1111')).toBe(true);
  });

  it('schliesst private und besondere Netze, lokale Adressen und Anmeldedaten aus', () => {
    for (const address of ['127.0.0.1', '10.0.0.1', '169.254.5.5', '192.168.1.1', '::1', 'fc00::1']) {
      expect(isPublicAddress(address), address).toBe(false);
    }
    for (const url of [
      'http://localhost/',
      'https://printer.local/',
      'https://example.org:8443/',
      'https://user:password@example.org/',
    ]) {
      expect(previewTarget(url), url).toBeNull();
    }
  });
});
