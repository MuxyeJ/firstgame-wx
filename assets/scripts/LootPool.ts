import { _decorator, Component } from 'cc';
import {
    BOSS_DROP_TIERS,
    EQUIPMENT_SLOT_DROP_WEIGHTS,
    EQUIPMENT_SLOT_NAMES,
    EQUIPMENT_SLOT_PRICE_RATIOS,
    getBasicSetByTier,
    LEGENDARY_EQUIPMENT_SETS,
    LEGENDARY_TREASURES,
} from './LootDatabase';
import { EquipmentSetDefinition, EquipmentSlot, LootDropTier, LootItem, TreasureDefinition, WeightedValue } from './LootTypes';
const { ccclass } = _decorator;

const SHOP_EQUIPMENT_TIERS: readonly WeightedValue<LootDropTier>[] = [
    { value: 'normalEquipment', weight: 55 },
    { value: 'rareEquipment', weight: 25 },
    { value: 'epicEquipment', weight: 12 },
    { value: 'legendarySet', weight: 8 },
];

@ccclass('LootPool')
export class LootPool extends Component {
    public rollBossLoot(): LootItem {
        const tier = this.pickWeighted(BOSS_DROP_TIERS) || 'normalEquipment';
        if (tier === 'legendarySet') {
            return this.rollLegendarySetPiece();
        }
        if (tier === 'legendaryTreasure') {
            return this.rollLegendaryTreasure();
        }

        return this.rollBasicEquipment(tier);
    }

    public rollShopEquipment(): LootItem {
        const tier = this.pickWeighted(SHOP_EQUIPMENT_TIERS) || 'normalEquipment';
        if (tier === 'legendarySet') {
            return this.rollLegendarySetPiece();
        }

        return this.rollBasicEquipment(tier);
    }

    public rollShopEquipmentItems(count: number): LootItem[] {
        const finalCount = Math.max(0, Math.floor(count));
        const items: LootItem[] = [];
        for (let index = 0; index < finalCount; index += 1) {
            items.push(this.rollShopEquipment());
        }
        return items;
    }

    public rollBasicEquipment(tier: LootDropTier): LootItem {
        const set = getBasicSetByTier(tier) || getBasicSetByTier('normalEquipment')!;
        const slot = this.pickWeighted(EQUIPMENT_SLOT_DROP_WEIGHTS) || 'shoe';
        return this.createEquipmentLoot(set, slot, tier);
    }

    public rollLegendarySetPiece(): LootItem {
        const setWeights = LEGENDARY_EQUIPMENT_SETS.map((set) => ({
            value: set,
            weight: set.setWeight,
        }));
        const set = this.pickWeighted(setWeights) || LEGENDARY_EQUIPMENT_SETS[0];
        const slot = this.pickWeighted(EQUIPMENT_SLOT_DROP_WEIGHTS) || 'shoe';
        return this.createEquipmentLoot(set, slot, 'legendarySet');
    }

    public rollLegendaryTreasure(): LootItem {
        const treasureWeights = LEGENDARY_TREASURES.map((treasure) => ({
            value: treasure,
            weight: treasure.finalDropRate,
        }));
        const treasure = this.pickWeighted(treasureWeights) || LEGENDARY_TREASURES[0];
        return this.createTreasureLoot(treasure);
    }

    private createEquipmentLoot(set: EquipmentSetDefinition, slot: EquipmentSlot, sourceTier: LootDropTier): LootItem {
        const price = Math.max(1, Math.round(set.totalPrice * EQUIPMENT_SLOT_PRICE_RATIOS[slot]));
        const slotName = EQUIPMENT_SLOT_NAMES[slot];
        return {
            id: `${set.id}_${slot}`,
            name: set.pieces[slot],
            category: 'equipment',
            rarity: set.rarity,
            price,
            description: `${set.name} · ${slotName}。${set.feature}`,
            sourceTier,
            setId: set.id,
            setName: set.name,
            slot,
        };
    }

    private createTreasureLoot(treasure: TreasureDefinition): LootItem {
        return {
            id: treasure.id,
            name: treasure.name,
            category: 'treasure',
            rarity: treasure.rarity,
            price: treasure.price,
            description: `${treasure.shape}。装备带出率：${Math.round(treasure.carryRate * 100)}%。${treasure.description}`,
            sourceTier: 'legendaryTreasure',
            carryRate: treasure.carryRate,
        };
    }

    private pickWeighted<T>(items: readonly WeightedValue<T>[]): T | null {
        let totalWeight = 0;
        for (const item of items) {
            if (item.weight > 0) {
                totalWeight += item.weight;
            }
        }

        if (totalWeight <= 0) {
            return null;
        }

        let roll = Math.random() * totalWeight;
        for (const item of items) {
            if (item.weight <= 0) {
                continue;
            }

            roll -= item.weight;
            if (roll <= 0) {
                return item.value;
            }
        }

        return items.length > 0 ? items[items.length - 1].value : null;
    }
}
