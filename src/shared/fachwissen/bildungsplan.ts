// Leistungsziele aus dem Bildungsplan Medientechnologin/Medientechnologe EFZ
// (Berufsnummer 34200, Stand 12.10.2018), soweit Fachbegriffe darauf verweisen.
// Wortlaut und Taxonomiestufe gelten je Lernort; hier der Lernort Betrieb,
// wo es ihn nicht gibt die Berufsfachschule. Abgefragt über die BiPla-Anbindung
// (siehe ADR 0014). Hinweis, keine amtliche Zuordnung (docs/QUELLEN.md).
import type { Leistungsziel } from './types';

export const HANDLUNGSKOMPETENZEN: Readonly<Record<string, string>> = {
  a1: 'Arbeitssicherheit, Gesundheitsschutz und Umweltschutz sicherstellen',
  a5: 'Fertigungs- und Hilfsmaterialien sowie Bedruckstoffe im Produktionsprozess einsetzen',
  a7: 'Druckverfahren vergleichen und beurteilen',
  d1: 'Daten für Druckaufträge übernehmen und optimieren',
  d3: 'Druckdaten personalisieren',
  d4: 'Gut zum Druck oder Prüfdruck (Proof) erstellen und auf Qualität und Vollständigkeit prüfen',
  d5: 'Formen oder Nutzen für einen effizienten Druck herstellen und Daten ausgeben',
  e1: 'Farben herstellen und mischen',
  e2: 'Druckmaschinen und -systeme sowie Peripheriegeräte einrichten und umstellen',
  e4: 'Druckerzeugnisse drucken und Druckprozess überwachen',
  e5: 'Druckerzeugnisse veredeln',
  e6: 'Druckerzeugnisse mit integrierten Anlagen weiterverarbeiten',
  e7: 'Grossformatige Produkte herstellen',
  f1: 'Druckerzeugnisse mit externen Anlagen zu fertigen Produkten weiterverarbeiten',
  f2: 'Personalisierte Sendungen von Druckprodukten (Lettershop) herstellen',
  g1: 'Druckmaschinen instand halten',
  g2: 'Störungen an Maschinen, auch solche aufgrund von Materialmängeln, beheben',
};

const B = 'betrieb' as const;
const S = 'schule' as const;

export const LEISTUNGSZIELE: Readonly<Record<string, Leistungsziel>> = {
  'a1.1': { lernort: B, stufe: 'K3', text: 'Massnahmen zur Unfallverhütung treffen' },
  'a1.2': {
    lernort: B,
    stufe: 'K3',
    text: 'Massnahmen der Gesundheitsvorsorge, Berufshygiene und Ergonomie am Arbeitsplatz anwenden',
  },
  'a1.3': { lernort: B, stufe: 'K3', text: 'Massnahmen zum Umgang mit gefährlichen Stoffen umsetzen' },
  'a1.4': {
    lernort: B,
    stufe: 'K5',
    text: 'Materialien ressourcenschonend einsetzen und Abfälle vermeiden bzw. verhindern',
  },
  'a1.5': { lernort: B, stufe: 'K3', text: 'Massnahmen zum Schutz der Umwelt umsetzen' },
  'a1.6': {
    lernort: B,
    stufe: 'K3',
    text: 'Massnahmen zur Energieeffizienz im Betrieb umsetzen (Planung und Optimierung der Abläufe, Vermeiden von Betrieb ohne Nutzen)',
  },
  'a5.1': {
    lernort: B,
    stufe: 'K4',
    text: 'Betriebsspezifische Fertigungs- und Hilfsmaterialien korrekt und umweltschonend anwenden',
  },
  'a5.2': { lernort: B, stufe: 'K3', text: 'Bedruckstoffe produktespezifisch einsetzen' },
  'a5.3': {
    lernort: B,
    stufe: 'K4',
    text: 'Verschiedene Bedruckstoffe auf ihre Zusammensetzung, Eigenschaft und Anwendung hin prüfen',
  },
  'a7.1': { lernort: S, stufe: 'K2', text: 'Druckverfahren vergleichen und beurteilen' },
  'a7.2': { lernort: B, stufe: 'K4', text: 'Betriebsspezifische Druckprodukte den Druckverfahren zuordnen' },
  'a7.3': {
    lernort: S,
    stufe: 'K2',
    text: 'Einsatzbereiche der Druckverfahren und die entstehenden Produkte erläutern',
  },
  'd1.3': {
    lernort: B,
    stufe: 'K4',
    text: 'Fehler im Zusammenhang mit Schriften, Grafiken und Bildern erkennen sowie geeignete Massnahmen zur Optimierung und Fehlerbehebung treffen oder anordnen',
  },
  'd1.5': { lernort: B, stufe: 'K3', text: 'Daten prozessgerecht für Digitaldruck ausgeben' },
  'd1.6': { lernort: B, stufe: 'K3', text: 'Daten prozessgerecht für Offset- oder Tiefdruck ausgeben' },
  'd1.9': { lernort: B, stufe: 'K3', text: 'Das maschinenspezifische Datenformat anwenden' },
  'd3.1': { lernort: B, stufe: 'K3', text: 'Personalisierungsmethoden anwenden' },
  'd3.2': { lernort: B, stufe: 'K3', text: 'Personalisierte Daten in Text aufbereiten' },
  'd4.1': { lernort: B, stufe: 'K3', text: 'Gut zum Druck / Proof erstellen' },
  'd4.2': {
    lernort: B,
    stufe: 'K5',
    text: 'Gut zum Druck / Proof auf Vollständigkeit und Qualität prüfen und nach gültigen Normen auswerten',
  },
  'd5.1': { lernort: B, stufe: 'K3', text: 'Formen/Nutzen/Einteilungsbögen erstellen' },
  'd5.2': { lernort: B, stufe: 'K3', text: 'Ausschiessprogramme anwenden' },
  'd5.3': { lernort: B, stufe: 'K3', text: 'Ausschiessarten und -schemen betriebsspezifisch anwenden' },
  'e1.1': { lernort: B, stufe: 'K3', text: 'Farbenlehre in der Praxis anwenden' },
  'e2.1': { lernort: B, stufe: 'K3', text: 'Sicherheitsstandards einhalten' },
  'e2.2': {
    lernort: B,
    stufe: 'K3',
    text: 'Optimale Druckmaschinen/-systeme und Peripheriegeräte entsprechend dem Auftrag auswählen und vorbereiten',
  },
  'e2.3': {
    lernort: B,
    stufe: 'K3',
    text: 'Digitaldruckmaschinen/-systeme und Peripheriegeräte mit den korrekten Materialien ausstatten und Umstellarbeiten ausführen',
  },
  'e2.4': {
    lernort: B,
    stufe: 'K3',
    text: 'Offset- und Tiefdruckmaschinen/-systeme und Peripheriegeräte mit den korrekten Materialien ausstatten und Umstellarbeiten ausführen',
  },
  'e4.1': {
    lernort: B,
    stufe: 'K3',
    text: 'Betriebsspezifische Standards und Messtechniken anwenden und Abweichungen zum Betriebs- oder Industriestandard erkennen',
  },
  'e4.2': { lernort: B, stufe: 'K3', text: 'Digitaldruckaufträge ausführen' },
  'e4.3': { lernort: B, stufe: 'K3', text: 'Offsetdruckaufträge ausführen' },
  'e4.5': {
    lernort: B,
    stufe: 'K5',
    text: 'Druckschwierigkeiten selbständig beheben und Korrekturmassnahmen einleiten',
  },
  'e4.6': {
    lernort: B,
    stufe: 'K3',
    text: 'Druckschwierigkeiten erkennen und geeignete Lösungsvorschläge darlegen',
  },
  'e4.7': {
    lernort: B,
    stufe: 'K3',
    text: 'Betriebsspezifische Mess- und Kontrolltechniken und -geräte anwenden',
  },
  'e4.8': {
    lernort: B,
    stufe: 'K5',
    text: 'Mess- und Kontrollresultate analysieren, dokumentieren und Korrekturmassnahmen vornehmen',
  },
  'e4.9': { lernort: B, stufe: 'K5', text: 'Materialmängel erkennen und geeignete Gegenmassnahmen treffen' },
  'e5.1': {
    lernort: B,
    stufe: 'K3',
    text: 'Effektlack, Stanzen, Heissfolienprägung, Blindprägung, UV-Lackierung gemäss den betrieblichen Möglichkeiten ausführen',
  },
  'e6.2': {
    lernort: B,
    stufe: 'K3',
    text: 'Mit betriebsspezifischen Druckmaschinen/-systemen Weiterverarbeitungen wie rillen, perforieren, stanzen, prägen, heften, beschneiden, nummerieren usw. vornehmen',
  },
  'e6.3': {
    lernort: B,
    stufe: 'K3',
    text: 'Mit betriebsspezifischen Druckmaschinen/-systemen lackieren und Spezialfarben einsetzen',
  },
  'e7.3': { lernort: B, stufe: 'K3', text: 'Grossformatige Produkte herstellen' },
  'f1.3': { lernort: B, stufe: 'K3', text: 'Schneideaufträge vorbereiten und ausführen' },
  'f1.4': { lernort: B, stufe: 'K3', text: 'Falzarten auftragsbezogen auswählen und anwenden' },
  'f1.5': {
    lernort: B,
    stufe: 'K3',
    text: 'Auftragsbezogene Techniken für das Rillen, Perforieren, Lochen, Prägen, Stanzen, Laminieren und Kaschieren anwenden',
  },
  'f1.6': {
    lernort: B,
    stufe: 'K3',
    text: 'Zusammentrag- und Stecksysteme sowie Heft- und Bindemethoden anwenden',
  },
  'f2.1': { lernort: B, stufe: 'K3', text: 'Betriebsspezifische Arbeitsschritte im Lettershop anwenden' },
  'f2.2': {
    lernort: B,
    stufe: 'K3',
    text: 'Adressdateien auf Korrektheit und Vollständigkeit überprüfen und verwalten',
  },
  'f2.4': { lernort: B, stufe: 'K3', text: 'Versandvorschriften anwenden' },
  'g1.1': {
    lernort: B,
    stufe: 'K1',
    text: 'Bauelemente der Drucksysteme/-maschinen und Peripheriegeräte kennen',
  },
  'g1.2': {
    lernort: B,
    stufe: 'K3',
    text: 'Wichtige Druckmaschinenkomponente ersetzen, ausbauen sowie einstellen',
  },
  'g1.3': { lernort: B, stufe: 'K3', text: 'Sicherheitsstandards anwenden' },
  'g1.4': {
    lernort: B,
    stufe: 'K3',
    text: 'Wartung und entsprechende Kalibrierung/Linearisierung der betriebsspezifischen Druckmaschinen/-systeme und Peripheriegeräte durchführen',
  },
  'g2.1': {
    lernort: B,
    stufe: 'K5',
    text: 'Störungen und deren Ursachen an Druckmaschinen/-systemen und Peripheriegeräten erkennen und deren Behebung vornehmen oder veranlassen',
  },
};
