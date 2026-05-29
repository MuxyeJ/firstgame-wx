export type LootCategory = 'equipment' | 'treasure';
export type LootRarity = 'normal' | 'rare' | 'epic' | 'legendary';
export type EquipmentSlot = 'helmet' | 'armor' | 'glove' | 'leg' | 'shoe' | 'weapon';
export type LootDropTier = 'normalEquipment' | 'rareEquipment' | 'epicEquipment' | 'legendarySet' | 'legendaryTreasure';

export interface EquipmentSetDefinition {
    id: string;
    name: string;
    rarity: LootRarity;
    totalPrice: number;
    setWeight: number;
    theme: string;
    feature: string;
    pieces: Record<EquipmentSlot, string>;
}

export interface TreasureDefinition {
    id: string;
    name: string;
    rarity: 'legendary';
    price: number;
    shape: string;
    carryRate: number;
    finalDropRate: number;
    description: string;
}

export interface LootItem {
    uid?: string;
    id: string;
    name: string;
    category: LootCategory;
    rarity: LootRarity;
    price: number;
    description: string;
    sourceTier: LootDropTier;
    setId?: string;
    setName?: string;
    slot?: EquipmentSlot;
    carryRate?: number;
}

export interface WeightedValue<T> {
    value: T;
    weight: number;
}
