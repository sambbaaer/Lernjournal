// Typen der eingebauten Fachbegriffe (automatische Erkennung, ADR 0014)
export type Fachbegriff = {
  id: string;
  name: string;
  // Schreibweisen, nach denen im Text gesucht wird (Synonyme, Abkürzungen)
  formen: readonly string[];
  // Kurzerklärung aus dem Glossar; null bei Begriffen aus dem Lexikon
  kurz: string | null;
  // Verwandte Begriffe (IDs)
  siehe: readonly string[];
  // Leistungsziele des Bildungsplans (Kennungen wie «e4.6»)
  ziele: readonly string[];
  // Titel passender Dossiers
  dossiers: readonly string[];
  quelle: 'glossar' | 'lexikon';
};

export type Leistungsziel = {
  lernort: 'betrieb' | 'schule';
  stufe: string;
  text: string;
};
