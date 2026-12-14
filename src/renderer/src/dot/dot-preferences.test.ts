import { describe, expect, it } from 'vitest';
import {
  bubbleSpeedFactor,
  countTextStats,
  dotPresetForMode,
  formatWritingStats,
  savedDotPreferences,
} from './dot-preferences';

describe('Dot-Konfiguration (dot-preferences)', () => {
  it('liefert sinnvolle Vorgaben je Grundmodus', () => {
    const lebendig = dotPresetForMode('lebendig');
    expect(lebendig.cmyIntensity).toBe('dezent');
    expect(lebendig.idleMimic).toBe(true);
    expect(lebendig.followCursor).toBe(true);
    expect(lebendig.peekWhileWriting).toBe(true);
    expect(lebendig.stayInOverviews).toBe(true);
    expect(lebendig.maxHintsPerSession).toBe(3);

    const standard = dotPresetForMode('immer');
    expect(standard.cmyIntensity).toBe('aus');
    expect(standard.idleMimic).toBe(false);
    expect(standard.followCursor).toBe(false);
    expect(standard.peekWhileWriting).toBe(true);
    expect(standard.maxHintsPerSession).toBe(1);

    const meilensteine = dotPresetForMode('meilensteine');
    expect(meilensteine.maxHintsPerSession).toBe(0);
    expect(meilensteine.showMilestones).toBe(true);
  });

  it('validiert und begrenzt gespeicherte Einstellungen sicher', () => {
    const loaded = savedDotPreferences(
      {
        size: 999,
        cmyIntensity: 'ungueltig',
        idleMimic: true,
        sleepAfterMinutes: 3,
        peekWhileWriting: false,
        clickAction: 'zeichen',
        maxHintsPerSession: 5,
        bubbleSpeed: 'lang',
      },
      'meilensteine',
    );
    expect(loaded.size).toBe(112);
    expect(loaded.cmyIntensity).toBe('aus'); // Fallback auf Modus-Vorgabe
    expect(loaded.idleMimic).toBe(true); // benutzerdefinierter Wert gilt auch bei «meilensteine»
    expect(loaded.sleepAfterMinutes).toBe(3);
    expect(loaded.peekWhileWriting).toBe(false);
    expect(loaded.clickAction).toBe('zeichen');
    expect(loaded.maxHintsPerSession).toBe(5);
    expect(loaded.bubbleSpeed).toBe('lang');
    expect(bubbleSpeedFactor('kurz')).toBeLessThan(1);
    expect(bubbleSpeedFactor('lang')).toBeGreaterThan(1);
  });

  it('zählt Zeichen und Wörter im Journal zuverlässig', () => {
    expect(countTextStats(['', '   '])).toEqual({ characters: 0, words: 0 });
    expect(countTextStats(['Hallo Welt', 'Zweiter   Absatz'])).toEqual({
      characters: 'Hallo Welt Zweiter Absatz'.length,
      words: 4,
    });
    expect(formatWritingStats({ characters: 0, words: 0 })).toContain('0 Zeichen');
    expect(formatWritingStats({ characters: 1, words: 1 })).toContain('1 Zeichen (1 Wort)');
    expect(formatWritingStats({ characters: 42, words: 7 })).toContain('42 Zeichen (7 Wörter)');
  });
});
