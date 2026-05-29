import type { EquipmentSlot, LootItem } from './LootTypes';

export interface MetaInventorySaveData {
    version: number;
    outsideGold: number;
    backpackCapacity: number;
    currentStamina: number;
    maxStamina: number;
    lastStaminaRecoverAt: number;
    equipmentItems: LootItem[];
    treasureItems: LootItem[];
    equippedTreasureId: string;
    equippedEquipment: Partial<Record<EquipmentSlot, string>>;
    highestKillCount: number;
    highestSurvivalTime: number;
    shopItems: LootItem[];
    shopRefreshCost: number;
    shopRefreshCount: number;
    shopNextAutoRefreshAt: number;
    shopPaidRefreshCount: number;
    playerAvatarUrl: string;
}

export interface RunBestRecordInput {
    killCount: number;
    elapsedTime: number;
}

export type StartRunResult = 'started' | 'already-running' | 'not-enough-stamina';
