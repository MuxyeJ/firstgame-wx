import { _decorator, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { FrameAnimator } from './FrameAnimator';
import { EQUIPMENT_SLOT_NAMES } from './LootDatabase';
import type { EquipmentSlot, LootItem, LootRarity } from './LootTypes';
const { ccclass, property } = _decorator;

@ccclass('EquipmentSlotView')
export class EquipmentSlotView extends Component {
    @property
    public slot: EquipmentSlot = 'helmet';

    @property(Sprite)
    public frameSprite: Sprite | null = null;

    @property(Sprite)
    public iconSprite: Sprite | null = null;

    @property(Label)
    public slotNameLabel: Label | null = null;

    @property(Label)
    public itemNameLabel: Label | null = null;

    @property
    public iconMaxSize = 82;

    @property
    public autoLayout = true;

    @property
    public iconPositionY = 10;

    @property
    public slotNamePositionY = 52;

    @property
    public itemNamePositionY = -50;

    @property
    public labelWidth = 130;

    @property
    public labelHeight = 30;

    private _animator: FrameAnimator | null = null;

    public show(item: LootItem | null, iconFrames: SpriteFrame[] = [], iconFps = 7) {
        this.findIconSpriteIfNeeded();
        this.applyLayout();

        if (this.slotNameLabel) {
            this.slotNameLabel.string = this.getSlotDisplayName();
        }

        if (this.itemNameLabel) {
            this.itemNameLabel.string = item ? item.name : '未穿戴';
        }

        if (this.frameSprite) {
            this.frameSprite.color = item ? this.getRarityColor(item.rarity) : new Color(90, 96, 108, 255);
        }

        this.applyIconFrames(item ? iconFrames : [], iconFps);
    }

    private applyIconFrames(frames: SpriteFrame[], fps: number) {
        if (!this.iconSprite) {
            return;
        }

        if (!frames || frames.length <= 0) {
            if (this._animator) {
                this._animator.stop();
            }
            this.iconSprite.spriteFrame = null;
            this.iconSprite.node.active = false;
            return;
        }

        this.iconSprite.node.active = true;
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
        this.iconSprite.node.setPosition(0, this.iconPositionY, this.iconSprite.node.position.z);
        this.iconSprite.node.setScale(1, 1, 1);
    }

    private applyLayout() {
        if (!this.autoLayout) {
            return;
        }

        this.layoutLabel(this.slotNameLabel, this.slotNamePositionY);
        this.layoutLabel(this.itemNameLabel, this.itemNamePositionY);
        if (this.iconSprite) {
            this.iconSprite.node.setPosition(0, this.iconPositionY, this.iconSprite.node.position.z);
        }
    }

    private layoutLabel(label: Label | null, positionY: number) {
        if (!label) {
            return;
        }

        const transform = label.node.getComponent(UITransform) || label.node.addComponent(UITransform);
        transform.setContentSize(Math.max(20, this.labelWidth), Math.max(10, this.labelHeight));
        label.node.setPosition(0, positionY, label.node.position.z);
    }

    private findIconSpriteIfNeeded() {
        if (this.iconSprite) {
            return;
        }

        const iconNode = this.findChildByNames(this.node, ['Icon', 'IconSprite', 'EquipmentIcon']);
        this.iconSprite = iconNode?.getComponent(Sprite) || null;
        if (this.iconSprite) {
            return;
        }

        this.iconSprite = this.createIconSprite();
    }

    private createIconSprite(): Sprite {
        const iconNode = new Node('Icon');
        iconNode.layer = this.node.layer;
        iconNode.parent = this.node;
        iconNode.setPosition(0, this.iconPositionY, 0);

        const transform = iconNode.addComponent(UITransform);
        const size = Math.max(8, this.iconMaxSize);
        transform.setContentSize(size, size);

        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        return sprite;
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

    private getSlotDisplayName(): string {
        return EQUIPMENT_SLOT_NAMES[this.slot] || '装备';
    }

    private getRarityColor(rarity: LootRarity): Color {
        if (rarity === 'legendary') {
            return new Color(255, 199, 76, 255);
        }
        if (rarity === 'epic') {
            return new Color(174, 92, 255, 255);
        }
        if (rarity === 'rare') {
            return new Color(70, 170, 255, 255);
        }

        return new Color(88, 210, 92, 255);
    }
}
