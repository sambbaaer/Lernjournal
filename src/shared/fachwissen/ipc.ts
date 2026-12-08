// IPC-Antwort der Fachbegriff-Erkennung: nur Journale mit mindestens einem Begriff
import { z } from 'zod';

export const FachwissenScanSchema = z.object({
  journals: z.array(z.object({ id: z.string(), terms: z.array(z.string()) })),
});
export type FachwissenScan = z.infer<typeof FachwissenScanSchema>;
