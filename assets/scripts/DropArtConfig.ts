import { _decorator, Component, SpriteFrame } from 'cc';
import type { EquipmentSlot, LootItem, LootRarity } from './LootTypes';
const { ccclass, property } = _decorator;

export interface DropEquipmentArtResult {
    frames: SpriteFrame[];
    fps: number;
}

@ccclass('DropEquipmentArtRule')
export class DropEquipmentArtRule {
    @property
    public lootId = '';

    @property
    public setId = '';

    @property
    public slot = '';

    @property
    public rarity = '';

    @property([SpriteFrame])
    public frames: SpriteFrame[] = [];

    @property
    public fps = 7;

    public get isUsable(): boolean {
        return this.frames.length > 0;
    }

    public getMatchScore(loot: LootItem): number {
        if (!this.isUsable) {
            return 0;
        }

        let score = 0;
        if (this.lootId.trim().length > 0) {
            if (!this.equals(this.lootId, loot.id)) {
                return 0;
            }
            score += 1000;
        }

        if (this.setId.trim().length > 0) {
            if (!loot.setId || !this.equals(this.setId, loot.setId)) {
                return 0;
            }
            score += 300;
        }

        if (this.slot.trim().length > 0) {
            if (!loot.slot || !this.equals(this.slot, loot.slot)) {
                return 0;
            }
            score += 100;
        }

        if (this.rarity.trim().length > 0) {
            if (!this.equals(this.rarity, loot.rarity)) {
                return 0;
            }
            score += 20;
        }

        return score;
    }

    private equals(left: string, right: string | EquipmentSlot | LootRarity): boolean {
        return left.trim().toLowerCase() === String(right).trim().toLowerCase();
    }
}

@ccclass('DropArtConfig')
export class DropArtConfig extends Component {
    @property([SpriteFrame])
    public coinFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public lightColumnFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public equipmentFrames: SpriteFrame[] = [];

    @property([DropEquipmentArtRule])
    public equipmentArtRules: DropEquipmentArtRule[] = [];

    @property
    public coinFps = 8;

    @property
    public lightColumnFps = 8;

    @property
    public lightColumnWidth = 150;

    @property
    public lightColumnHeight = 230;

    @property
    public equipmentFps = 7;

    @property
    public equipmentIconWidth = 72;

    @property
    public equipmentIconHeight = 72;

    @property
    public equipmentIconOffsetY = -45;

    public get hasCoinArt(): boolean {
        return this.coinFrames.length > 0;
    }

    public get hasLightColumnArt(): boolean {
        return this.lightColumnFrames.length > 0;
    }

    public get hasEquipmentArt(): boolean {
        return this.equipmentFrames.length > 0 || this.equipmentArtRules.some((rule) => rule.isUsable);
    }

    public getEquipmentArt(loot: LootItem): DropEquipmentArtResult {
        let bestRule: DropEquipmentArtRule | null = null;
        let bestScore = 0;

        for (const rule of this.equipmentArtRules) {
            const score = rule.getMatchScore(loot);
            if (score > bestScore) {
                bestScore = score;
                bestRule = rule;
            }
        }

        if (bestRule) {
            return {
                frames: bestRule.frames,
                fps: Math.max(1, bestRule.fps),
            };
        }

        if (this.equipmentFrames.length >= 4) {
            return {
                frames: [this.equipmentFrames[this.getRarityIndex(loot.rarity)]],
                fps: Math.max(1, this.equipmentFps),
            };
        }

        return {
            frames: this.equipmentFrames,
            fps: Math.max(1, this.equipmentFps),
        };
    }

    private getRarityIndex(rarity: LootRarity): number {
        if (rarity === 'rare') {
            return 1;
        }
        if (rarity === 'epic') {
            return 2;
        }
        if (rarity === 'legendary') {
            return 3;
        }

        return 0;
    }
}
