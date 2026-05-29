import { _decorator, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { FrameAnimator } from './FrameAnimator';
import type { LootRarity } from './LootTypes';
const { ccclass, property } = _decorator;

export interface SettlementRewardSlotData {
    rarity: LootRarity;
    frames: SpriteFrame[];
    fps: number;
    amountText: string;
}

@ccclass('SettlementRewardSlot')
export class SettlementRewardSlot extends Component {
    @property(Sprite)
    public frameSprite: Sprite | null = null;

    @property(Sprite)
    public iconSprite: Sprite | null = null;

    @property(Label)
    public nameLabel: Label | null = null;

    @property(Label)
    public amountLabel: Label | null = null;

    @property(Node)
    public glowNode: Node | null = null;

    @property
    public emptyHidden = true;

    @property
    public hideNameLabel = true;

    @property
    public iconMaxSize = 68;

    private _animator: FrameAnimator | null = null;

    onLoad() {
        if (this.emptyHidden) {
            this.clear();
        }
    }

    public show(data: SettlementRewardSlotData) {
        this.node.active = true;
        this.findIconSpriteIfNeeded();
        const rarityColor = this.getRarityColor(data.rarity);

        if (this.frameSprite) {
            this.frameSprite.color = rarityColor;
        }
        if (this.glowNode) {
            this.glowNode.active = true;
            const glowSprite = this.glowNode.getComponent(Sprite);
            if (glowSprite) {
                glowSprite.color = this.getRarityColor(data.rarity, 150);
            }
        }
        this.clearNameLabel();
        this.showAmountLabel(data.amountText);

        this.applyFrames(data.frames, data.fps);
    }

    public clear() {
        if (this._animator) {
            this._animator.stop();
        }
        if (this.iconSprite) {
            this.iconSprite.spriteFrame = null;
        }
        this.clearNameLabel();
        this.hideAmountLabel();
        if (this.glowNode) {
            this.glowNode.active = false;
        }
        if (this.emptyHidden) {
            this.node.active = false;
        }
    }

    private applyFrames(frames: SpriteFrame[], fps: number) {
        if (!this.iconSprite) {
            return;
        }

        if (!frames || frames.length <= 0) {
            this.iconSprite.spriteFrame = null;
            return;
        }

        if (frames.length === 1) {
            if (this._animator) {
                this._animator.stop();
            }
            this.iconSprite.spriteFrame = frames[0];
            this.fitIconToSlot();
            return;
        }

        this._animator = this._animator || this.iconSprite.node.getComponent(FrameAnimator) || this.iconSprite.node.addComponent(FrameAnimator);
        this._animator.sprite = this.iconSprite;
        this._animator.playFrames(frames, true, Math.max(1, fps), null, true);
        this.fitIconToSlot();
    }

    private fitIconToSlot() {
        if (!this.iconSprite || this.iconMaxSize <= 0) {
            return;
        }

        const size = Math.max(8, this.iconMaxSize);
        const transform = this.iconSprite.node.getComponent(UITransform) || this.iconSprite.node.addComponent(UITransform);
        transform.setContentSize(size, size);
        this.iconSprite.sizeMode = Sprite.SizeMode.CUSTOM;
        this.iconSprite.node.setScale(1, 1, 1);
    }

    private findIconSpriteIfNeeded() {
        if (this.iconSprite) {
            return;
        }

        const iconNode = this.findChildByNames(this.node, ['Icon', 'IconSprite', 'RewardIcon']);
        this.iconSprite = iconNode?.getComponent(Sprite) || null;
    }

    private findChildByNames(root: Node, names: string[]): Node | null {
        if (names.indexOf(root.name) >= 0) {
            return root;
        }

        for (const child of root.children) {
            const found = this.findChildByNames(child, names);
            if (found) {
                return found;
            }
        }

        return null;
    }

    private getRarityColor(rarity: LootRarity, alpha = 255): Color {
        if (rarity === 'legendary') {
            return new Color(255, 199, 76, alpha);
        }
        if (rarity === 'epic') {
            return new Color(174, 92, 255, alpha);
        }
        if (rarity === 'rare') {
            return new Color(70, 170, 255, alpha);
        }

        return new Color(220, 225, 232, alpha);
    }

    private clearNameLabel() {
        if (this.nameLabel) {
            this.nameLabel.string = '';
            this.nameLabel.node.active = !this.hideNameLabel;
        }
    }

    private showAmountLabel(amountText: string) {
        if (this.amountLabel) {
            this.amountLabel.string = amountText;
            this.amountLabel.node.active = amountText.length > 0;
            this.amountLabel.color = new Color(255, 245, 190, 255);
        }
    }

    private hideAmountLabel() {
        if (!this.amountLabel) {
            return;
        }

        this.amountLabel.string = '';
        this.amountLabel.node.active = false;
    }
}
