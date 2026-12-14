import { describe, expect, it } from 'vitest';
import { dotPresetForMode } from './dot-preferences';
import {
  DOT_DEFAULT_CONFIG,
  DOT_TIPS,
  DOT_TYPING_QUIET_MS,
  bubbleDuration,
  decideDot,
  effectiveMode,
  milestoneText,
  reactionFor,
  savedDotMode,
  type DotContext,
  type DotEvent,
} from './dot-triggers';

const NOW = 1_800_000_000_000;
const ctx = (over: Partial<DotContext> = {}): DotContext => ({
  mode: 'immer',
  now: NOW,
  lastTypingAt: null,
  dialogOpen: false,
  readMode: false,
  fullscreen: false,
  errorVisible: false,
  writingActive: false,
  hintsShown: 0,
  quickDismissals: 0,
  lastShown: {},
  ...over,
});
const decide = (event: DotEvent, over: Partial<DotContext> = {}) =>
  decideDot(reactionFor(event), ctx(over)).kind;

describe('Dot: Reaktionen', () => {
  it('feiert Meilensteine mit der Rosette', () => {
    const r = reactionFor({ type: 'journal-abgeschlossen', count: 6, reflectionEmpty: true });
    expect(r).toMatchObject({ category: 'meilenstein', animation: 'rosette', expression: 'stolz' });
  });

  it('erinnert an eine leere Reflexion, wenn kein Meilenstein ansteht', () => {
    const r = reactionFor({ type: 'journal-abgeschlossen', count: 4, reflectionEmpty: true });
    expect(r).toMatchObject({ id: 'reflexion-leer', category: 'hinweis', expression: 'mitfuehlend' });
  });

  it('nutzt die konfigurierten Meilensteine und die QV-Mindestzahl', () => {
    const config = { milestones: [3], qvMinimum: 3 };
    expect(
      reactionFor({ type: 'journal-abgeschlossen', count: 6, reflectionEmpty: false }, config)?.category,
    ).toBe('stimmung');
    expect(
      reactionFor({ type: 'journal-abgeschlossen', count: 3, reflectionEmpty: false }, config)?.message,
    ).toContain('mindestens 3 Lernberichte');
    expect(milestoneText(1)).toContain('erstes');
    expect(milestoneText(DOT_DEFAULT_CONFIG.qvMinimum)).toContain('QV');
  });

  it('begrüsst nach langer Pause und bietet sonst den Entwurf an', () => {
    expect(reactionFor({ type: 'startansicht', daysSinceLastJournal: 20 })?.animation).toBe('tonwert-auf');
    expect(
      reactionFor({ type: 'startansicht', daysSinceLastJournal: 2, draftTitle: 'Falzen' })?.message,
    ).toBe('Magst du an «Falzen» weiterschreiben?');
    expect(reactionFor({ type: 'startansicht', daysSinceLastJournal: 2 })?.category).toBe('stimmung');
  });

  it('reagiert auf erfolglose Suche nur mit Mimik', () => {
    const r = reactionFor({ type: 'keine-treffer' });
    expect(r).toMatchObject({ animation: 'passer', expression: 'verwirrt' });
    expect(r?.message).toBeUndefined();
  });

  it('verteilt die Tipps reihum und zeigt im Journal Zeichenanzahl je nach Klick-Option', () => {
    expect(reactionFor({ type: 'dot-angeklickt', tipIndex: 0 })?.message).toBe(DOT_TIPS[0]);
    expect(reactionFor({ type: 'dot-angeklickt', tipIndex: DOT_TIPS.length + 1 })?.message).toBe(DOT_TIPS[1]);
    const stats = { characters: 256, words: 40 };
    expect(reactionFor({ type: 'dot-angeklickt', tipIndex: 0, stats, clickAction: 'zeichen' })?.message).toBe(
      'Du hast aktuell 256 Zeichen (40 Wörter) in diesem Journal.',
    );
    expect(
      reactionFor({ type: 'dot-angeklickt', tipIndex: 0, stats, clickAction: 'tipp-und-zeichen' })?.message,
    ).toContain('256 Zeichen (40 Wörter)');
    expect(reactionFor({ type: 'dot-angeklickt', tipIndex: 0, stats, clickAction: 'tipps' })?.message).toBe(
      DOT_TIPS[0],
    );
  });

  it('begleitet die Schreibzeit und verschwindet danach', () => {
    expect(reactionFor({ type: 'schreibzeit-start' })).toMatchObject({
      thenHide: true,
      expression: 'konzentriert',
    });
    expect(reactionFor({ type: 'schreibzeit-pause' })).toMatchObject({
      animation: 'atmen',
      autoHideMs: null,
    });
    expect(reactionFor({ type: 'schreibzeit-ende', minutes: 25 })?.message).toContain('25 Minuten');
  });
});

describe('Dot: darf er jetzt?', () => {
  it('lädt alte und neue Einstellungen und behandelt unbekannte Werte als Standard', () => {
    for (const mode of ['immer', 'aus', 'meilensteine', 'lebendig']) expect(savedDotMode(mode)).toBe(mode);
    for (const value of [true, null, 'unbekannt', undefined]) expect(savedDotMode(value)).toBe('immer');
  });

  it('lässt bei «Lebendig» bis zu drei Hinweise mit Abstand zu', () => {
    const event = { type: 'keine-journale' } as const;
    const active = { mode: 'lebendig', hintsShown: 2 } as const;
    expect(decide(event, { ...active, lastHintAt: NOW - 90000 })).toBe('show');
    expect(decide(event, { ...active, lastHintAt: NOW - 89999 })).toBe('skip');
    expect(decide(event, { ...active, hintsShown: 3 })).toBe('skip');
    expect(decide(event, { ...active, quickDismissals: 3 })).toBe('skip');
    expect(decide({ type: 'startansicht', daysSinceLastJournal: null }, active)).toBe('show');
  });

  it.each([
    { lastTypingAt: NOW - 1000 },
    { dialogOpen: true },
    { readMode: true },
    { errorVisible: true },
    { fullscreen: true },
    { writingActive: true },
  ])('respektiert Ruhephasen auch bei «Lebendig» %#', (busy) => {
    expect(decide({ type: 'keine-journale' }, { mode: 'lebendig', ...busy })).toBe('skip');
    expect(decide({ type: 'erinnerung-faellig' }, { mode: 'lebendig', ...busy })).toBe('skip');
  });

  it('schweigt bei «Aus» immer', () => {
    expect(decide({ type: 'dot-angeklickt', tipIndex: 0 }, { mode: 'aus' })).toBe('skip');
    expect(decide({ type: 'erster-start' }, { mode: 'aus' })).toBe('skip');
  });

  it('wartet bei leeren Suchergebnissen die Ruhephasen ab', () => {
    for (const busy of [
      { lastTypingAt: NOW - 1000 },
      { readMode: true },
      { writingActive: true },
      { dialogOpen: true },
    ])
      expect(decide({ type: 'keine-treffer' }, busy)).toBe('skip');
    expect(decide({ type: 'keine-treffer' }, { mode: 'meilensteine' })).toBe('show');
  });

  it('antwortet auf direkte Aktionen auch bei «Nur Meilensteine»', () => {
    expect(decide({ type: 'dot-angeklickt', tipIndex: 0 }, { mode: 'meilensteine' })).toBe('show');
    expect(decide({ type: 'schreibzeit-start' }, { writingActive: true })).toBe('show');
  });

  it('bleibt bei sichtbaren Fehlern immer weg', () => {
    expect(decide({ type: 'dot-angeklickt', tipIndex: 0 }, { errorVisible: true })).toBe('skip');
    expect(
      decide({ type: 'journal-abgeschlossen', count: 1, reflectionEmpty: false }, { errorVisible: true }),
    ).toBe('skip');
  });

  it('stellt Meilensteine beim Tippen zurück statt sie zu verschlucken', () => {
    const e: DotEvent = { type: 'journal-abgeschlossen', count: 12, reflectionEmpty: false };
    expect(decide(e, { lastTypingAt: NOW - 1000 })).toBe('defer');
    expect(decide(e, { lastTypingAt: NOW - DOT_TYPING_QUIET_MS - 1 })).toBe('show');
    expect(decide(e, { dialogOpen: true })).toBe('defer');
    expect(decide(e, { mode: 'meilensteine' })).toBe('show');
  });

  it('holt einen Reflexionshinweis erst nach der Leseansicht und innerhalb des Hinweislimits nach', () => {
    const e: DotEvent = { type: 'journal-abgeschlossen', count: 4, reflectionEmpty: true };
    expect(decide(e, { readMode: true })).toBe('defer');
    expect(decide(e)).toBe('show');
    expect(decide(e, { hintsShown: 1 })).toBe('skip');
    expect(decide(e, { errorVisible: true })).toBe('skip');
  });

  it('zeigt höchstens einen ungefragten Hinweis pro Sitzung', () => {
    expect(decide({ type: 'keine-journale' })).toBe('show');
    expect(decide({ type: 'keine-journale' }, { hintsShown: 1 })).toBe('skip');
  });

  it('zeigt Hinweise und Stimmung nur bei «Immer» und wenn nichts stört', () => {
    expect(decide({ type: 'keine-journale' }, { mode: 'meilensteine' })).toBe('skip');
    expect(decide({ type: 'export-fertig' }, { readMode: true })).toBe('skip');
    expect(decide({ type: 'export-fertig' }, { fullscreen: true })).toBe('skip');
    expect(decide({ type: 'export-fertig' }, { writingActive: true })).toBe('skip');
    expect(decide({ type: 'export-fertig' })).toBe('show');
  });

  it('hält Abstände zwischen gleichen Hinweisen ein', () => {
    const e: DotEvent = { type: 'fachbegriff-des-tages', term: 'Rasterweite' };
    expect(decide(e, { lastShown: { 'fachbegriff-des-tages': NOW - 60_000 } })).toBe('skip');
    expect(decide(e, { lastShown: { 'fachbegriff-des-tages': NOW - 21 * 3600_000 } })).toBe('show');
  });

  it('schaltet nach dreimal schnellem Wegklicken auf «Nur Meilensteine»', () => {
    expect(effectiveMode({ mode: 'immer', quickDismissals: 2 })).toBe('immer');
    expect(effectiveMode({ mode: 'immer', quickDismissals: 3 })).toBe('meilensteine');
    expect(decide({ type: 'keine-journale' }, { quickDismissals: 3 })).toBe('skip');
    expect(
      decide({ type: 'journal-abgeschlossen', count: 1, reflectionEmpty: false }, { quickDismissals: 3 }),
    ).toBe('show');
    // Abschaltbar über Feineinstellungen
    expect(
      effectiveMode({
        mode: 'immer',
        quickDismissals: 3,
        prefs: { ...dotPresetForMode('immer'), quietAfterQuickDismiss: false },
      }),
    ).toBe('immer');
  });

  it('erlaubt freie Feineinstellungen unabhängig vom Grundmodus', () => {
    const custom = {
      ...dotPresetForMode('meilensteine'),
      maxHintsPerSession: 2,
      showOverviewTips: true,
      showTermOfDay: true,
      showMilestones: false,
      showWritingTimer: false,
    };
    expect(decide({ type: 'uebersicht', view: 'journale' }, { mode: 'meilensteine', prefs: custom })).toBe(
      'show',
    );
    expect(
      decide({ type: 'fachbegriff-des-tages', term: 'Passer' }, { mode: 'meilensteine', prefs: custom }),
    ).toBe('show');
    expect(
      decide(
        { type: 'journal-abgeschlossen', count: 1, reflectionEmpty: false },
        { mode: 'meilensteine', prefs: custom },
      ),
    ).toBe('skip');
    expect(decide({ type: 'schreibzeit-start' }, { mode: 'meilensteine', prefs: custom })).toBe('skip');
    const r = reactionFor({ type: 'dot-angeklickt', tipIndex: 0 })!;
    expect(bubbleDuration(r, 'kurz')!).toBeLessThan(bubbleDuration(r, 'normal')!);
    expect(bubbleDuration(r, 'lang')!).toBeGreaterThan(bubbleDuration(r, 'normal')!);
  });

  it('erzeugt spielerische Tamagotchi-Emotes für Kitzeln, Schwindlig, Stupsen und Wecken', () => {
    expect(reactionFor({ type: 'emote-gekitzelt', index: 0 })).toMatchObject({
      category: 'antwort',
      animation: 'kichern',
      expression: 'begeistert',
    });
    expect(reactionFor({ type: 'emote-schwindlig', index: 0 })).toMatchObject({
      category: 'antwort',
      animation: 'passer',
      expression: 'verwirrt',
    });
    expect(reactionFor({ type: 'emote-angestupst', streak: 4 })?.message).toContain('Rasterpunkt');
    expect(reactionFor({ type: 'emote-angestupst', streak: 7 })).toMatchObject({
      animation: 'rosette',
      expression: 'stolz',
    });
    expect(reactionFor({ type: 'emote-geweckt' })).toMatchObject({
      animation: 'staunen',
      expression: 'freudig',
    });
  });

  it('bietet Schreibzeit, Entwurf-Direktöffnung und QV-Endspurt smart an', () => {
    const offer = reactionFor({ type: 'schreibzeit-anbieten' });
    expect(offer?.actions?.map((a) => a.kind)).toEqual(['start-writing', 'open-writing-dialog']);
    expect(
      decide(
        { type: 'schreibzeit-anbieten' },
        { mode: 'lebendig', prefs: { ...dotPresetForMode('lebendig'), showWritingTimer: false } },
      ),
    ).toBe('skip');

    const draft = reactionFor({
      type: 'startansicht',
      daysSinceLastJournal: 1,
      draftTitle: 'Bogenoffset',
      draftId: 'j-1',
      draftCount: 3,
    });
    expect(draft?.message).toContain('3 offene Entwürfe');
    expect(draft?.actions?.[0]).toMatchObject({ kind: 'open-journal', journalId: 'j-1' });

    const qv = reactionFor(
      { type: 'startansicht', daysSinceLastJournal: 1, completedCount: 11 },
      { milestones: [1, 6, 12], qvMinimum: 12 },
    );
    expect(qv?.id).toBe('qv-endspurt');
    expect(qv?.message).toContain('1 abgeschlossenes Journal');

    const clicked = reactionFor({
      type: 'dot-angeklickt',
      tipIndex: 0,
      stats: { characters: 620, words: 95 },
      canOfferWriting: true,
    });
    expect(clicked?.message).toContain('Starker Fortschritt!');
    expect(clicked?.actions?.map((a) => a.kind)).toEqual(['start-writing', 'open-writing-dialog']);
  });
});
