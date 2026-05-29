import type { LootItem } from './LootTypes';

export interface RunSettlementInput {
    runGold: number;
    bossKillCount: number;
    loots: readonly LootItem[];
    equippedTreasureCarryRate?: number;
    randomSeed?: number;
}

export interface RunSettlementResult {
    goldToSave: number;
    bossKillCount: number;
    carryRate: number;
    keptEquipment: LootItem[];
    lostEquipment: LootItem[];
    keptTreasures: LootItem[];
}

const BOSS_GOLD_REWARD = 30;

export function calculateSettlement(input: RunSettlementInput): RunSettlementResult {
    const runGold = Math.max(0, Math.floor(input.runGold));
    const bossKillCount = Math.max(0, Math.floor(input.bossKillCount));
    const carryRate = getCarryRate(input.equippedTreasureCarryRate);
    const equipment = input.loots.filter((loot) => loot.category === 'equipment');
    const alwaysKeptEquipment = equipment.filter((loot) => isAlwaysKeptEquipment(loot));
    const riskEquipment = equipment.filter((loot) => !isAlwaysKeptEquipment(loot));
    const keptTreasures = input.loots.filter((loot) => loot.category === 'treasure');

    const shuffledEquipment = shuffleLoots(riskEquipment, input.randomSeed);
    const keepCount = getEquipmentKeepCount(shuffledEquipment.length, carryRate);
    const keptEquipment = alwaysKeptEquipment.concat(shuffledEquipment.slice(0, keepCount));
    const lostEquipment = shuffledEquipment.slice(keepCount);

    return {
        goldToSave: runGold + bossKillCount * BOSS_GOLD_REWARD,
        bossKillCount,
        carryRate,
        keptEquipment,
        lostEquipment,
        keptTreasures,
    };
}

function isAlwaysKeptEquipment(loot: LootItem): boolean {
    return loot.rarity === 'normal' || loot.sourceTier === 'normalEquipment';
}

function getCarryRate(equippedTreasureCarryRate: number | undefined): number {
    if (!equippedTreasureCarryRate || equippedTreasureCarryRate <= 0) {
        return 0.5;
    }

    return Math.max(0, Math.min(1, equippedTreasureCarryRate));
}

function getEquipmentKeepCount(total: number, carryRate: number): number {
    if (total <= 0) {
        return 0;
    }

    if (carryRate <= 0.5) {
        return Math.floor(total * 0.5);
    }

    return Math.ceil(total * carryRate);
}

function shuffleLoots(loots: readonly LootItem[], seed: number | undefined): LootItem[] {
    const result = [...loots];
    const random = createRandom(seed);

    for (let i = result.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        const temp = result[i];
        result[i] = result[j];
        result[j] = temp;
    }

    return result;
}

function createRandom(seed: number | undefined): () => number {
    if (seed === undefined) {
        return Math.random;
    }

    let state = Math.max(1, Math.floor(seed)) % 2147483647;
    return () => {
        state = (state * 16807) % 2147483647;
        return (state - 1) / 2147483646;
    };
}
