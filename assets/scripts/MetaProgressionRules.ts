import type { LootItem } from './LootTypes';

export const DEFAULT_MAX_STAMINA = 30;
export const DEFAULT_RUN_STAMINA_COST = 5;
export const DEFAULT_STAMINA_RECOVERY_INTERVAL_MS = 10 * 60 * 1000;

export interface StaminaState {
    currentStamina: number;
    maxStamina: number;
    lastStaminaRecoverAt: number;
}

export interface StaminaRecoveryResult extends StaminaState {
    recovered: number;
}

export interface StaminaConsumeResult extends StaminaState {
    success: boolean;
    recovered: number;
}

export function normalizeStaminaState(input: Partial<StaminaState> | null | undefined, now = Date.now()): StaminaState {
    const maxStamina = Math.max(1, Math.floor(input?.maxStamina || DEFAULT_MAX_STAMINA));
    const currentStamina = Math.max(0, Math.min(maxStamina, Math.floor(input?.currentStamina ?? maxStamina)));
    const lastStaminaRecoverAt = Math.max(0, Math.floor(input?.lastStaminaRecoverAt || now));

    return {
        currentStamina,
        maxStamina,
        lastStaminaRecoverAt,
    };
}

export function recoverStamina(
    input: Partial<StaminaState> | null | undefined,
    now = Date.now(),
    recoveryIntervalMs = DEFAULT_STAMINA_RECOVERY_INTERVAL_MS,
): StaminaRecoveryResult {
    const state = normalizeStaminaState(input, now);
    const interval = Math.max(1, Math.floor(recoveryIntervalMs));

    if (state.currentStamina >= state.maxStamina) {
        return {
            ...state,
            currentStamina: state.maxStamina,
            lastStaminaRecoverAt: now,
            recovered: 0,
        };
    }

    const elapsed = Math.max(0, now - state.lastStaminaRecoverAt);
    const recovered = Math.floor(elapsed / interval);
    if (recovered <= 0) {
        return {
            ...state,
            recovered: 0,
        };
    }

    const nextStamina = Math.min(state.maxStamina, state.currentStamina + recovered);
    return {
        currentStamina: nextStamina,
        maxStamina: state.maxStamina,
        lastStaminaRecoverAt: nextStamina >= state.maxStamina ? now : state.lastStaminaRecoverAt + recovered * interval,
        recovered: nextStamina - state.currentStamina,
    };
}

export function consumeStamina(
    input: Partial<StaminaState> | null | undefined,
    cost = DEFAULT_RUN_STAMINA_COST,
    now = Date.now(),
    recoveryIntervalMs = DEFAULT_STAMINA_RECOVERY_INTERVAL_MS,
    ignoreCost = false,
): StaminaConsumeResult {
    const recoveredState = recoverStamina(input, now, recoveryIntervalMs);
    const finalCost = Math.max(0, Math.floor(cost));
    if (ignoreCost || finalCost <= 0) {
        return {
            ...recoveredState,
            success: true,
        };
    }

    if (recoveredState.currentStamina < finalCost) {
        return {
            ...recoveredState,
            success: false,
        };
    }

    const wasFull = recoveredState.currentStamina >= recoveredState.maxStamina;
    const nextStamina = recoveredState.currentStamina - finalCost;
    return {
        currentStamina: nextStamina,
        maxStamina: recoveredState.maxStamina,
        lastStaminaRecoverAt: nextStamina >= recoveredState.maxStamina ? now : (wasFull ? now : recoveredState.lastStaminaRecoverAt),
        recovered: recoveredState.recovered,
        success: true,
    };
}

export function getSecondsUntilNextStamina(
    input: Partial<StaminaState> | null | undefined,
    now = Date.now(),
    recoveryIntervalMs = DEFAULT_STAMINA_RECOVERY_INTERVAL_MS,
): number {
    const state = recoverStamina(input, now, recoveryIntervalMs);
    if (state.currentStamina >= state.maxStamina) {
        return 0;
    }

    const elapsed = Math.max(0, now - state.lastStaminaRecoverAt);
    return Math.max(1, Math.ceil((recoveryIntervalMs - elapsed) / 1000));
}

export function calculateCollectionValue(equipmentItems: readonly LootItem[], treasureItems: readonly LootItem[]): number {
    const equipmentBaseValue = equipmentItems.length * 5;
    const legendaryEquipmentBonus = equipmentItems.filter((item) => item.category === 'equipment' && item.rarity === 'legendary').length * 20;
    const treasureValue = treasureItems.length * 80;
    return equipmentBaseValue + legendaryEquipmentBonus + treasureValue;
}
