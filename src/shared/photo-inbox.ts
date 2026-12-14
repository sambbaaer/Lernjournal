// Gemeinsamer Vertrag für den «Foto-Eingang» (lokaler Ordner mit Handyfotos).
// Der Renderer kennt Dateien ausschliesslich über ihre vom Hauptprozess erzeugten
// IDs – nie über frei wählbare Dateipfade.
import { z } from 'zod';

export const PHOTO_INBOX_LIMITS = {
  maxItems: 24,
  maxScanEntries: 2000,
  maxFileBytes: 40 * 1024 * 1024,
} as const;

export const PhotoInboxItemId = z.string().regex(/^[0-9a-f]{24}$/, 'Ungültige Foto-ID');
export const PhotoInboxSuggestionId = z.string().regex(/^s-[0-9a-f]{12}$/, 'Ungültige Vorschlags-ID');

export const PhotoInboxExtSchema = z.enum(['jpg', 'png', 'webp', 'heic']);
export type PhotoInboxExt = z.infer<typeof PhotoInboxExtSchema>;

export const SuggestedPhotoFolderSchema = z.object({
  id: PhotoInboxSuggestionId,
  label: z.string(),
  path: z.string(),
});
export type SuggestedPhotoFolder = z.infer<typeof SuggestedPhotoFolderSchema>;

export const PhotoInboxItemSchema = z.object({
  id: PhotoInboxItemId,
  name: z.string(),
  ext: PhotoInboxExtSchema,
  size: z.number().int().nonnegative(),
  modifiedAt: z.string(),
});
export type PhotoInboxItem = z.infer<typeof PhotoInboxItemSchema>;

export const PhotoInboxStateSchema = z.object({
  folderPath: z.string().nullable(),
  folderName: z.string().nullable(),
  folderExists: z.boolean(),
  suggestions: z.array(SuggestedPhotoFolderSchema),
});
export type PhotoInboxState = z.infer<typeof PhotoInboxStateSchema>;

export const PhotoInboxListSchema = PhotoInboxStateSchema.extend({
  items: z.array(PhotoInboxItemSchema),
  totalFound: z.number().int().nonnegative(),
  truncated: z.boolean(),
});
export type PhotoInboxList = z.infer<typeof PhotoInboxListSchema>;
