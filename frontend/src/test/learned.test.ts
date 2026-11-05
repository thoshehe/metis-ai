import { describe, it, expect } from 'vitest';
import {
  evidenceLevel,
  deriveLearnedSignals,
  EvidenceThresholds,
} from '../data/learned';
import { statsFixture } from '../mocks/stats';
import { LearnedSignalsState } from '../data/store';

describe('Learned Data Pure Helpers and Selectors', () => {
  const mockThresholds: EvidenceThresholds = {
    high: 25,
    medium: 10,
    low: 6,
  };

  const defaultStoreSignals: LearnedSignalsState = {
    calibration: true,
    timeOfDay: true,
    onTimeStarts: true,
  };

  describe('evidenceLevel boundaries', () => {
    it('evaluates High boundary: 25 is High, 24 is Medium', () => {
      expect(evidenceLevel(25, mockThresholds)).toBe('High');
      expect(evidenceLevel(26, mockThresholds)).toBe('High');
      expect(evidenceLevel(100, mockThresholds)).toBe('High');

      expect(evidenceLevel(24, mockThresholds)).toBe('Medium');
    });

    it('evaluates Medium boundary: 10 is Medium, 9 is Low', () => {
      expect(evidenceLevel(10, mockThresholds)).toBe('Medium');
      expect(evidenceLevel(15, mockThresholds)).toBe('Medium');

      expect(evidenceLevel(9, mockThresholds)).toBe('Low');
    });

    it('evaluates Low boundary: 6 is Low, 5 is Still learning', () => {
      expect(evidenceLevel(6, mockThresholds)).toBe('Low');
      expect(evidenceLevel(7, mockThresholds)).toBe('Low');

      expect(evidenceLevel(5, mockThresholds)).toBe('Still learning');
      expect(evidenceLevel(1, mockThresholds)).toBe('Still learning');
      expect(evidenceLevel(0, mockThresholds)).toBe('Still learning');
    });
  });

  describe('deriveLearnedSignals derivation', () => {
    it('derives all 4 signals with pure derived copy and zero hardcoded metrics', () => {
      const signals = deriveLearnedSignals(statsFixture, defaultStoreSignals);

      expect(signals).toHaveLength(4);

      // 1. Estimation calibration
      const sig1 = signals[0];
      expect(sig1.id).toBe('calibration');
      expect(sig1.sentence).toBe('Your tasks run about 8% over your estimates.');
      expect(sig1.evidence).toBe('High evidence · 26 tasks');
      expect(sig1.checked).toBe(true);
      expect(sig1.disabled).toBe(false);
      expect(sig1.isDashed).toBe(false);

      // 2. Before 5 PM completion (morning 14/15 + afternoon 10/11 = 24/26)
      const sig2 = signals[1];
      expect(sig2.id).toBe('timeOfDay');
      expect(sig2.sentence).toBe('You finish most blocks scheduled before 5 PM.');
      expect(sig2.evidence).toBe('High evidence · 24 of 26 blocks');
      expect(sig2.checked).toBe(true);
      expect(sig2.disabled).toBe(false);
      expect(sig2.isDashed).toBe(false);

      // 3. On-time starts (23 of 28)
      const sig3 = signals[2];
      expect(sig3.id).toBe('onTimeStarts');
      expect(sig3.sentence).toBe('You start most blocks on time.');
      expect(sig3.evidence).toBe('High evidence · 23 of 28 blocks');
      expect(sig3.checked).toBe(true);
      expect(sig3.disabled).toBe(false);
      expect(sig3.isDashed).toBe(false);

      // 4. Evening work (5 blocks vs 6 threshold => Needs 1 more block)
      const sig4 = signals[3];
      expect(sig4.id).toBe('evening');
      expect(sig4.sentence).toBe('Evening work: still learning.');
      expect(sig4.evidence).toBe('Needs 1 more block');
      expect(sig4.checked).toBe(false);
      expect(sig4.disabled).toBe(true);
      expect(sig4.isDashed).toBe(true);
      expect(sig4.ariaDisabledReason).toBe('Needs 1 more block');
    });

    it('respects store toggles for active signals', () => {
      const offSignals = deriveLearnedSignals(statsFixture, {
        calibration: false,
        timeOfDay: false,
        onTimeStarts: false,
      });

      expect(offSignals[0].checked).toBe(false);
      expect(offSignals[1].checked).toBe(false);
      expect(offSignals[2].checked).toBe(false);
      expect(offSignals[3].checked).toBe(false); // Evening is always false
    });
  });
});

