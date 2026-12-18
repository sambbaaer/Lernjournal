import { describe, expect, it } from 'vitest';
import { WebPreviewSchema } from '@shared/web-preview';
import { ipcContract } from '@shared/ipc';
import { isPublicAddress, previewTarget } from './web-preview';

describe('Ziele für Weblink-Vorschauen', () => {
  it('liest alte HTTP-Karten weiter und unterbindet HTTP-Abrufe für Seite und Bild', () => {
    const url = 'http://example.org/alt';
    expect(WebPreviewSchema.safeParse({ url, title: 'Archiv', description: '', mediaId: null }).success).toBe(
      true,
    );
    for (const kind of ['page', 'image']) {
      expect(ipcContract['weblink:preview'].request.safeParse({ url, kind }).success).toBe(false);
    }
  });
  it('akzeptiert nur öffentliche HTTPS-Adressen auf dem Standardport', () => {
    expect(previewTarget('https://example.org/druck/')).not.toBeNull();
    expect(previewTarget('http://example.org/')).toBeNull();
    expect(isPublicAddress('1.1.1.1')).toBe(true);
    expect(isPublicAddress('2606:4700:4700::1111')).toBe(true);
  });

  it('schliesst private und besondere Netze, lokale Adressen und Anmeldedaten aus', () => {
    for (const address of ['127.0.0.1', '10.0.0.1', '169.254.5.5', '192.168.1.1', '::1', 'fc00::1']) {
      expect(isPublicAddress(address), address).toBe(false);
    }
    for (const url of [
      'https://localhost/',
      'https://printer.local/',
      'https://example.org:8443/',
      'https://user:password@example.org/',
    ]) {
      expect(previewTarget(url), url).toBeNull();
    }
  });
});
