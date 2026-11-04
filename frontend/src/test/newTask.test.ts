import { describe, it, expect } from 'vitest';
import { evaluateFit } from '../data/newTask';

describe('New Task Fit Evaluation Engine', () => {
  it('correctly calculates fits scenario parameters', () => {
    const result = evaluateFit({
      estimateMinutes: 90,
      calibrationFactor: 1.08,
      freeFocusMinutes: 620,
    });

    expect(result.adjustedMinutes).toBe(97); // 1h 37m
    expect(result.shortfallMinutes).toBe(0);
    expect(result.fits).toBe(true);
    expect(result.estimateFormatted).toBe('1h 30m');
    expect(result.adjustedFormatted).toBe('1h 37m');
    expect(result.freeFocusFormatted).toBe('10h 20m');
    expect(result.allocationPercent).toBe(15.6);
  });

  it('correctly calculates shortfall scenario parameters', () => {
    const result = evaluateFit({
      estimateMinutes: 360, // 6h
      calibrationFactor: 1.08,
      freeFocusMinutes: 228, // 3h 48m
    });

    expect(result.adjustedMinutes).toBe(389); // 6h 29m
    expect(result.shortfallMinutes).toBe(161); // 2h 41m
    expect(result.fits).toBe(false);
    expect(result.estimateFormatted).toBe('6h');
    expect(result.adjustedFormatted).toBe('6h 29m');
    expect(result.freeFocusFormatted).toBe('3h 48m');
    expect(result.shortfallFormatted).toBe('2h 41m');
    expect(result.availablePercent).toBe(59);
    expect(result.deficitPercent).toBe(41);
  });

  it('dynamically flips from fits to shortfall when estimate increases beyond capacity', () => {
    // 620 min available:
    // With 500 min estimate -> 500 * 1.08 = 540 min <= 620 min (fits)
    const fitResult = evaluateFit({
      estimateMinutes: 500,
      calibrationFactor: 1.08,
      freeFocusMinutes: 620,
    });
    expect(fitResult.fits).toBe(true);
    expect(fitResult.shortfallMinutes).toBe(0);

    // With 600 min estimate -> 600 * 1.08 = 648 min > 620 min (shortfall 28 min)
    const shortfallResult = evaluateFit({
      estimateMinutes: 600,
      calibrationFactor: 1.08,
      freeFocusMinutes: 620,
    });
    expect(shortfallResult.fits).toBe(false);
    expect(shortfallResult.adjustedMinutes).toBe(648);
    expect(shortfallResult.shortfallMinutes).toBe(28);
    expect(shortfallResult.shortfallFormatted).toBe('28m');
  });
});

