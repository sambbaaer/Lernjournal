import { WEB_DESCRIPTION_MAX, WEB_TITLE_MAX, WebPreviewFetchUrl, type WebPreview } from '@shared/web-preview';
import { processImage } from './image-processing';

export function webLinkText(url: string) {
  return { type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] };
}

export function readPageMetadata(html: string, pageUrl: string) {
  // Der Inhalt einer Vorlage ist inert. Er wird nur ausgelesen und nie
  // in das Dokument übernommen. Der Renderer darf zudem keine Web-URLs laden.
  const template = document.createElement('template');
  template.innerHTML = html;
  const content = template.content;
  const meta = new Map<string, string>();
  for (const element of content.querySelectorAll('meta')) {
    const name = (element.getAttribute('property') ?? element.getAttribute('name'))?.trim().toLowerCase();
    const value = element.getAttribute('content')?.replace(/\s+/g, ' ').trim();
    if (name && value && !meta.has(name)) meta.set(name, value);
  }
  const title = (
    meta.get('og:title') ||
    meta.get('twitter:title') ||
    content.querySelector('title')?.textContent ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, WEB_TITLE_MAX);
  const description = (
    meta.get('og:description') ||
    meta.get('twitter:description') ||
    meta.get('description') ||
    ''
  ).slice(0, WEB_DESCRIPTION_MAX);
  let imageUrl: string | undefined;
  for (const key of [
    'og:image:secure_url',
    'og:image',
    'og:image:url',
    'twitter:image',
    'twitter:image:src',
  ]) {
    const value = meta.get(key);
    if (!value) continue;
    try {
      const href = new URL(value, pageUrl).href;
      if (WebPreviewFetchUrl.safeParse(href).success) {
        imageUrl = href;
        break;
      }
    } catch {
      // Ungültige Bildadresse; Titel und Beschreibung bleiben verwendbar.
    }
  }
  return { title, description, imageUrl };
}

export async function loadWebPreview(
  url: string,
  journalId: string,
  signal: AbortSignal,
): Promise<WebPreview> {
  const card: WebPreview = { url, title: '', description: '', mediaId: null };
  try {
    const page = await window.lernjournal.webLink.preview({ url, kind: 'page' });
    if (signal.aborted || !page.ok || page.data?.kind !== 'page') return card;
    const { title, description, imageUrl } = readPageMetadata(page.data.html, page.data.url);
    card.title = title;
    card.description = description;
    if (imageUrl) {
      const image = await window.lernjournal.webLink.preview({ url: imageUrl, kind: 'image' });
      if (signal.aborted || !image.ok || image.data?.kind !== 'image') return card;
      const file = new File([new Uint8Array(image.data.data)], 'Weblink-Vorschaubild', {
        type: image.data.mime,
      });
      const { data, name } = await processImage(file, 720);
      if (signal.aborted) return card;
      const saved = await window.lernjournal.media.add({ journalId, data, originalName: name });
      if (saved.ok) card.mediaId = saved.data.id;
    }
  } catch {
    // Die Karte bleibt auch offline oder ohne Bild verwendbar.
  }
  return card;
}
