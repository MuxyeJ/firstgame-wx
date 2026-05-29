import { AutoAttack } from './AutoAttack';
import { MetaInventory } from './MetaInventory';
import { PlayerMove } from './PlayerMove';
import { PlayerStats } from './PlayerStats';
import type { EquipmentSlot, LootItem, LootRarity } from './LootTypes';

export interface EquipmentRunBonus {
    maxHp: number;
    attackDamage: number;
    moveSpeed: number;
    slashDamage: number;
}

const EQUIPMENT_SLOTS: EquipmentSlot[] = ['helmet', 'armor', 'glove', 'leg', 'shoe', 'weapon'];

const EMPTY_BONUS: EquipmentRunBonus = {
    maxHp: 0,
    attackDamage: 0,
    moveSpeed: 0,
    slashDamage: 0,
};

export class EquipmentBonusCalculator {
    public static calculateFromMeta(metaInventory: MetaInventory | null): EquipmentRunBonus {
        if (!metaInventory) {
            return { ...EMPTY_BONUS };
        }

        const equippedItems = metaInventory.getEquippedEquipmentItems();
        return EquipmentBonusCalculator.calculate(EQUIPMENT_SLOTS.map((slot) => equippedItems[slot]));
    }

    public static calculate(items: readonly (LootItem | undefined)[]): EquipmentRunBonus {
        const bonus: EquipmentRunBonus = { ...EMPTY_BONUS };
        for (const item of items) {
            if (!item || item.category !== 'equipment' || !item.slot) {
                continue;
            }

            EquipmentBonusCalculator.addItemBonus(bonus, item);
        }

        return bonus;
    }

    public static applyToRun(metaInventory: MetaInventory | null, playerStats: PlayerStats | null, playerMove: PlayerMove | null, autoAttack: AutoAttack | null): EquipmentRunBonus {
        const bonus = EquipmentBonusCalculator.calculateFromMeta(metaInventory);
        if (playerStats) {
            playerStats.maxHp += bonus.maxHp;
            playerStats.attackDamage += bonus.attackDamage;
            playerStats.hp = playerStats.maxHp;
            playerStats.heal(0.001);
        }
        if (playerMove) {
            playerMove.moveSpeed += bonus.moveSpeed;
        }
        if (autoAttack) {
            autoAttack.slashDamageBonus += bonus.slashDamage;
        }

        return bonus;
    }

    private static addItemBonus(result: EquipmentRunBonus, item: LootItem) {
        const multiplier = EquipmentBonusCalculator.getRarityMultiplier(item.rarity);
        const valueBonus = Math.max(0, Math.floor(item.price / 500));

        switch (item.slot as EquipmentSlot) {
            case 'helmet':
                result.maxHp += Math.round((18 + valueBonus) * multiplier);
                break;
            case 'armor':
                result.maxHp += Math.round((24 + valueBonus) * multiplier);
                break;
            case 'glove':
                result.attackDamage += Math.round((2 + valueBonus * 0.35) * multiplier);
                break;
            case 'weapon':
                result.attackDamage += Math.round((4 + valueBonus * 0.5) * multiplier);
                result.slashDamage += Math.round((1 + valueBonus * 0.25) * multiplier);
                break;
            case 'leg':
                result.moveSpeed += Math.round((8 + valueBonus * 0.35) * multiplier);
                break;
            case 'shoe':
                result.moveSpeed += Math.round((12 + valueBonus * 0.45) * multiplier);
                break;
            default:
                break;
        }
    }

    private static getRarityMultiplier(rarity: LootRarity): number {
        if (rarity === 'legendary') {
            return 3;
        }
        if (rarity === 'epic') {
            return 2.2;
        }
        if (rarity === 'rare') {
            return 1.5;
        }

        return 1;
    }
}
