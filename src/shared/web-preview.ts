import { z } from 'zod';

export const WEB_URL_MAX = 2048;
export const WEB_TITLE_MAX = 200;
export const WEB_DESCRIPTION_MAX = 500;

export function webUrl(input: string): URL | null {
  try {
    const value = input.trim();
    const url = new URL(/^www\./i.test(value) ? `https://${value}` : value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

export const WebPreviewUrl = z
  .string()
  .max(WEB_URL_MAX)
  .refine((value) => {
    const url = webUrl(value);
    return url !== null && url.href === value && !url.username && !url.password;
  });

// HTTP bleibt für gespeicherte Karten lesbar. Netzwerkzugriffe erfordern HTTPS.
export const WebPreviewFetchUrl = WebPreviewUrl.refine((value) => {
  const url = webUrl(value);
  return url?.protocol === 'https:' && !url.port;
});

export const WebPreviewSchema = z.strictObject({
  url: WebPreviewUrl,
  title: z.string().max(WEB_TITLE_MAX),
  description: z.string().max(WEB_DESCRIPTION_MAX),
  mediaId: z.uuid().nullable(),
});
export type WebPreview = z.infer<typeof WebPreviewSchema>;

export const WebPreviewResponse = z
  .discriminatedUnion('kind', [
    z.object({ kind: z.literal('page'), url: WebPreviewUrl, html: z.string() }),
    z.object({
      kind: z.literal('image'),
      mime: z.enum(['image/jpeg', 'image/png', 'image/webp']),
      data: z.instanceof(Uint8Array),
    }),
  ])
  .nullable();
