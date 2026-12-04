export interface StageRuleTarget {
  name: string;
  position: number;
  is_final?: boolean | null;
}

export type StageValidationResult =
  | { ok: true }
  | { ok: false; code: 'MOCKUP_REQUIRED' | 'DEADLINE_REQUIRED'; error: string };

/**
 * Validates whether an order can move to `targetStage`.
 * - Position 0 ("Нове") and cancelled stages require neither mockup nor deadline.
 * - Final/completed stages ("Виконане", "Отримано", "Завершено", `is_final`) do not require a mockup,
 *   but still require a shipping deadline.
 * - Intermediate production stages require both a mockup and a deadline.
 */
export function validateStageTransition(params: {
  targetStage: StageRuleTarget | undefined;
  hasMockup: boolean;
  effectiveDeadline: string | null | undefined;
}): StageValidationResult {
  const { targetStage, hasMockup, effectiveDeadline } = params;
  if (!targetStage || targetStage.position <= 0) {
    return { ok: true };
  }
  if (/скасов/i.test(targetStage.name)) {
    return { ok: true };
  }

  const isFinalTarget =
    Boolean(targetStage.is_final) ||
    /виконан|отриман|завершен/i.test(targetStage.name);

  if (!hasMockup && !isFinalTarget) {
    return {
      ok: false,
      code: 'MOCKUP_REQUIRED',
      error: `Прикріпіть хоча б один макет перед переведенням у «${targetStage.name}»`,
    };
  }

  if (!effectiveDeadline) {
    return {
      ok: false,
      code: 'DEADLINE_REQUIRED',
      error: `Вкажіть дедлайн відвантаження перед переведенням у «${targetStage.name}»`,
    };
  }

  return { ok: true };
}
