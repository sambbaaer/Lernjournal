// Nur ein expliziter Abruf im Linkdialog läuft über diesen Kanal. Die
// Chromium-Sitzung bleibt gesperrt, auch beim Anzeigen und Drucken von Karten.
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { lookup } from 'node:dns';
import { BlockList, isIP } from 'node:net';
import { TextDecoder } from 'node:util';
import { WebPreviewUrl } from '@shared/web-preview';
import type { IpcRequest, IpcResponse } from '@shared/ipc';
import { sniffImage } from '../media/image-info';

const privateAddresses = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const)
  privateAddresses.addSubnet(address, prefix);
for (const [address, prefix] of [
  ['2001::', 23], // IETF-Sonderadressen, einschliesslich Teredo
  ['2001:db8::', 32],
  ['2002::', 16], // 6to4
  ['3fff::', 20],
] as const)
  privateAddresses.addSubnet(address, prefix, 'ipv6');

const globalIpv6 = new BlockList();
globalIpv6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address: string): boolean {
  switch (isIP(address)) {
    case 4:
      return !privateAddresses.check(address);
    case 6:
      return globalIpv6.check(address, 'ipv6') && !privateAddresses.check(address, 'ipv6');
    default:
      return false;
  }
}

export function previewTarget(href: string): URL | null {
  if (!WebPreviewUrl.safeParse(href).success) return null;
  const url = new URL(href);
  if (url.port) return null; // Nur die Standardports für HTTP und HTTPS.
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (isIP(host)) return isPublicAddress(host) ? url : null;
  if (!host.includes('.') || /\.(?:localhost|local|internal|home\.arpa)$/i.test(host)) return null;
  return url;
}

function get(url: URL, signal: AbortSignal, kind: 'page' | 'image') {
  const request = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise<import('node:http').IncomingMessage>((resolve, reject) => {
    request(
      url,
      {
        agent: false,
        signal,
        // Dieselbe geprüfte IP geht direkt an den Socket. Bei einer
        // Weiterleitung wird der neue Host erneut geprüft.
        lookup(host, options, callback) {
          lookup(host.endsWith('.') ? host : `${host}.`, { ...options, all: true }, (error, addresses) => {
            const approved = addresses?.filter(({ address }) => isPublicAddress(address)) ?? [];
            if (error || !approved.length) {
              callback(error ?? new Error('Adresse für Linkvorschau nicht erreichbar.'), '', 0);
            } else if (options.all) {
              callback(null, approved);
            } else {
              const { address, family } = approved[0]!;
              callback(null, address, family);
            }
          });
        },
        headers: {
          Accept: kind === 'page' ? 'text/html' : 'image/jpeg,image/png,image/webp',
          'Accept-Encoding': 'identity',
          'User-Agent': 'Lernjournal',
        },
      },
      resolve,
    )
      .once('error', reject)
      .end();
  });
}

const MAX_PAGE_BYTES = 512 * 1024;
const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

async function download(
  { url: href, kind }: IpcRequest<'weblink:preview'>,
  signal: AbortSignal,
): Promise<IpcResponse<'weblink:preview'>> {
  for (let hop = 0; hop <= 4; hop++) {
    const url = previewTarget(href);
    if (!url) return null;
    const response = await get(url, signal, kind);
    try {
      const status = response.statusCode ?? 0;
      if (REDIRECT_CODES.has(status) && response.headers.location) {
        href = new URL(response.headers.location, url).href;
        continue;
      }
      if (status < 200 || status >= 300) return null;
      if (response.headers['content-encoding'] && response.headers['content-encoding'] !== 'identity')
        return null;
      const type = response.headers['content-type'] ?? '';
      if (kind === 'page' && !/^text\/html(?:\s*;|$)/i.test(type)) return null;
      if (kind === 'image' && !/^image\/(jpeg|png|webp)(?:\s*;|$)/i.test(type)) return null;
      const limit = kind === 'page' ? MAX_PAGE_BYTES : MAX_IMAGE_BYTES;
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of response as AsyncIterable<Buffer>) {
        const part = chunk.subarray(0, limit - size);
        chunks.push(part);
        size += part.length;
        if (size === limit) {
          if (kind === 'image') return null;
          break; // Für Metadaten reicht der Anfang des HTML-Dokuments.
        }
      }
      const bytes = Buffer.concat(chunks, size);
      if (kind === 'page') {
        const charset = /charset\s*=\s*["']?([\w-]+)/i.exec(type)?.[1] ?? 'utf-8';
        let decoder: TextDecoder;
        try {
          decoder = new TextDecoder(charset);
        } catch {
          decoder = new TextDecoder();
        }
        return { kind, url: url.href, html: decoder.decode(bytes) };
      }
      const image = sniffImage(bytes);
      if (!image || image.width * image.height > 12_000_000) return null;
      return { kind, mime: image.mime, data: new Uint8Array(bytes) };
    } finally {
      response.destroy();
    }
  }
  return null;
}

export function createWebPreviewHandler() {
  let active = 0;
  return async (req: IpcRequest<'weblink:preview'>): Promise<IpcResponse<'weblink:preview'>> => {
    if (active >= 2) return null;
    active++;
    try {
      return await download(req, AbortSignal.timeout(req.kind === 'page' ? 3500 : 2000));
    } catch {
      return null;
    } finally {
      active--;
    }
  };
}
