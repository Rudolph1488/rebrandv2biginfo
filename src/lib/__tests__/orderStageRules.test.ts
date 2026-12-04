import { describe, expect, it } from 'vitest';
import { validateStageTransition } from '../orderStageRules';

describe('validateStageTransition', () => {
  it('allows moving to position 0 (Нове) without mockup or deadline', () => {
    expect(
      validateStageTransition({
        targetStage: { name: 'Нове', position: 0, is_final: false },
        hasMockup: false,
        effectiveDeadline: null,
      })
    ).toEqual({ ok: true });
  });

  it('allows cancelling without mockup or deadline', () => {
    expect(
      validateStageTransition({
        targetStage: { name: 'Скасовано', position: 7, is_final: true },
        hasMockup: false,
        effectiveDeadline: null,
      })
    ).toEqual({ ok: true });
  });

  it('requires mockup for intermediate production stages', () => {
    const res = validateStageTransition({
      targetStage: { name: 'Підтверджено', position: 1, is_final: false },
      hasMockup: false,
      effectiveDeadline: '2026-12-10',
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('MOCKUP_REQUIRED');
  });

  it('requires deadline even when mockup is present', () => {
    const res = validateStageTransition({
      targetStage: { name: 'Підтверджено', position: 1, is_final: false },
      hasMockup: true,
      effectiveDeadline: null,
    });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.code).toBe('DEADLINE_REQUIRED');
  });

  it('allows moving directly to final/completed stage without mockup when deadline is set', () => {
    expect(
      validateStageTransition({
        targetStage: { name: 'Отримано', position: 6, is_final: true },
        hasMockup: false,
        effectiveDeadline: '2026-12-04',
      })
    ).toEqual({ ok: true });

    expect(
      validateStageTransition({
        targetStage: { name: 'Виконане', position: 5, is_final: false },
        hasMockup: false,
        effectiveDeadline: '2026-12-04',
      })
    ).toEqual({ ok: true });
  });
});
