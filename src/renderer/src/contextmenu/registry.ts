// Aktionen, die eine Ansicht dem Rechtsklick-Menü leiht (z. B. «Löschen …»
// mit der Rückfrage der Journalliste). null = gerade nicht verfügbar.
let deleteJournal: ((id: string) => void) | null = null;

export function registerJournalDelete(fn: ((id: string) => void) | null): void {
  deleteJournal = fn;
}

export function journalDeleteHandler(): ((id: string) => void) | null {
  return deleteJournal;
}
