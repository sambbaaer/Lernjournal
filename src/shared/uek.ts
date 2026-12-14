import { z } from 'zod';

export const UEK_FONTS = ['Calibri', 'Arial', 'Times New Roman'] as const;
export const UekSettingsSchema = z
  .strictObject({
    slots: z.number().int().min(1).max(50),
    minimum: z.number().int().min(0).max(1_000_000),
    maximum: z.number().int().min(1).max(1_000_000),
    withSpaces: z.boolean(),
    font: z.enum(UEK_FONTS),
    fontSize: z.number().int().min(10).max(24),
    independence: z.string().trim().max(2000),
    confirmation: z.string().trim().max(2000),
  })
  .refine(
    (settings) => settings.minimum <= settings.maximum,
    'Der Mindestumfang liegt über dem Höchstumfang.',
  );
export type UekSettings = z.infer<typeof UekSettingsSchema>;

export const DEFAULT_UEK_SETTINGS: UekSettings = {
  slots: 3,
  minimum: 6800,
  maximum: 7200,
  withSpaces: true,
  font: 'Calibri',
  fontSize: 12,
  independence:
    'Ich bestätige, dass ich die vorliegende Arbeit selbstständig verfasst habe, sowie alle beanspruchten Hilfsmittel und Quellen angegeben wurden.',
  confirmation:
    'Ich bestätige, dass die/der Lernende ausreichend Zeit und eine angemessene Unterstützung im Betrieb erhalten hat.',
};

export const UekCoverSchema = z.strictObject({
  mainTopic: z.string().trim().max(200),
  course: z.string().trim().max(200),
  className: z.string().trim().max(100),
  dueDate: z.iso.date().nullable(),
  school: z.string().trim().max(200),
});
export type UekCover = z.infer<typeof UekCoverSchema>;

export const UekWorkSchema = UekCoverSchema.extend({ slot: z.number().int().min(1) });
export type UekWork = z.infer<typeof UekWorkSchema>;

const CountSchema = z.object({ withSpaces: z.number().int(), withoutSpaces: z.number().int() });
export const UekAnalysisSchema = z.object({
  total: CountSchema,
  sections: z.array(
    CountSchema.extend({ id: z.string(), heading: z.string().nullable(), counted: z.boolean() }),
  ),
  emptySections: z.array(z.string()),
  hasGraphic: z.boolean(),
  uncaptioned: z.number().int(),
});
export type UekAnalysis = z.infer<typeof UekAnalysisSchema>;

export const UEK_SECTIONS = [
  {
    id: 'c702fc79-0c7b-4c51-a124-919b73cc3701',
    role: 'preface',
    heading: 'Vorwort',
    counted: true,
    hint: 'Warum dieses Thema? Beschreibe den Bezug zum Betrieb und zur eigenen Maschine sowie deine persönliche Motivation.',
  },
  {
    id: 'c702fc79-0c7b-4c51-a124-919b73cc3702',
    role: 'goals',
    heading: 'Zielformulierungen',
    counted: true,
    hint: 'Pro Unterthema: «Ich zeige …», «Ich erreiche das, indem …», «Das Ziel ist erreicht, wenn …». Geeignete Verben sind z. B. vergleichen, interviewen, beurteilen, berichten, kommentieren, analysieren, begründen, Stellung nehmen, planen, zuordnen oder interpretieren.',
  },
  {
    id: 'c702fc79-0c7b-4c51-a124-919b73cc3703',
    role: 'body',
    heading: 'Hauptteil',
    counted: true,
    hint: 'Gliedere den Hauptteil in Kapitel und Unterkapitel. Nutze eigene Texte, Bilder und mindestens eine selbst erstellte Grafik. Gib bei Fremdinformationen die Quelle an.',
  },
  {
    id: 'c702fc79-0c7b-4c51-a124-919b73cc3704',
    role: 'conclusion',
    heading: 'Schlussfolgerung',
    counted: true,
    hint: 'Welche Ziele hast du erreicht? Was nimmst du für die Arbeit im Betrieb mit? Nimm persönlich Stellung.',
  },
  {
    id: 'c702fc79-0c7b-4c51-a124-919b73cc3705',
    role: 'sources',
    heading: 'Quellenverzeichnis',
    counted: false,
    hint: 'Bücher: Autor, Titel, Verlag, Ort, Jahr. Zeitschriften: Autor, Zeitschrift, Titel, Ausgabedatum, Seite. Web: Pfad und Datum. Personen: Name, Adresse, Interviewdatum. Bilder: Fotograf oder Pfad und Datum.',
  },
  {
    id: 'c702fc79-0c7b-4c51-a124-919b73cc3706',
    role: 'appendix',
    heading: 'Anhang',
    counted: false,
    hint: 'Optional, beispielsweise für Interviewfragen.',
  },
] as const;

export const UekVariantSchema = z.enum(['print', 'anonymous']);
export type UekVariant = z.infer<typeof UekVariantSchema>;
