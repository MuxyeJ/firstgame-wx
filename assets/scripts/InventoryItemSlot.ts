import { _decorator, Button, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { FrameAnimator } from './FrameAnimator';
import type { LootItem, LootRarity } from './LootTypes';
const { ccclass, property } = _decorator;

@ccclass('InventoryItemSlot')
export class InventoryItemSlot extends Component {
    @property(Sprite)
    public frameSprite: Sprite | null = null;

    @property(Sprite)
    public iconSprite: Sprite | null = null;

    @property(Label)
    public nameLabel: Label | null = null;

    @property(Node)
    public selectedNode: Node | null = null;

    @property
    public iconMaxSize = 58;

    private _item: LootItem | null = null;
    private _onClick: ((item: LootItem) => void) | null = null;
    private _animator: FrameAnimator | null = null;
    private _equipped = false;

    onEnable() {
        const button = this.node.getComponent(Button);
        if (button) {
            this.node.on(Button.EventType.CLICK, this.handleClick, this);
        }
    }

    onDisable() {
        const button = this.node.getComponent(Button);
        if (button) {
            this.node.off(Button.EventType.CLICK, this.handleClick, this);
        }
    }

    public setup(item: LootItem, selected: boolean, onClick: (item: LootItem) => void, iconFrames: SpriteFrame[] = [], iconFps = 7, equipped = false) {
        this._item = item;
        this._onClick = onClick;
        this._equipped = equipped;
        this.node.active = true;
        this.findIconSpriteIfNeeded();

        if (this.frameSprite) {
            this.frameSprite.color = this.getRarityColor(item.rarity);
        }
        if (this.nameLabel) {
            this.nameLabel.string = item.name;
        }
        if (this.selectedNode) {
            this.selectedNode.active = selected || equipped;
        }

        this.applyIconFrames(iconFrames, iconFps);
    }

    public setupEmpty() {
        this._item = null;
        this._onClick = null;
        this._equipped = false;
        this.node.active = true;
        this.findIconSpriteIfNeeded();

        if (this.frameSprite) {
            this.frameSprite.color = new Color(56, 60, 68, 180);
        }
        if (this.nameLabel) {
            this.nameLabel.string = '';
        }
        if (this.selectedNode) {
            this.selectedNode.active = false;
        }
        if (this._animator) {
            this._animator.stop();
        }
        if (this.iconSprite) {
            this.iconSprite.spriteFrame = null;
            this.iconSprite.node.active = false;
        }
    }

    public setSelected(selected: boolean) {
        if (this.selectedNode) {
            this.selectedNode.active = selected || this._equipped;
        }
    }

    public isShowing(item: LootItem): boolean {
        if (!this._item) {
            return false;
        }

        return (this._item.uid || this._item.id) === (item.uid || item.id);
    }

    public clear() {
        this._item = null;
        this._onClick = null;
        this._equipped = false;
        if (this.nameLabel) {
            this.nameLabel.string = '';
        }
        if (this._animator) {
            this._animator.stop();
        }
        if (this.iconSprite) {
            this.iconSprite.spriteFrame = null;
        }
        if (this.selectedNode) {
            this.selectedNode.active = false;
        }
    }

    private handleClick() {
        if (this._item && this._onClick) {
            this._onClick(this._item);
        }
    }

    private applyIconFrames(frames: SpriteFrame[], fps: number) {
        if (!this.iconSprite) {
            return;
        }

        this.iconSprite.node.active = true;
        if (!frames || frames.length <= 0) {
            if (this._animator) {
                this._animator.stop();
            }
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
        if (this.iconSprite && this.iconSprite.node !== this.selectedNode) {
            return;
        }

        const iconNode = this.findChildByNames(this.node, ['Icon', 'IconSprite', 'ItemIcon']);
        this.iconSprite = iconNode?.getComponent(Sprite) || null;
        if (this.iconSprite && this.iconSprite.node !== this.selectedNode) {
            return;
        }

        this.iconSprite = this.createIconSprite();
    }

    private createIconSprite(): Sprite {
        const iconNode = new Node('Icon');
        iconNode.layer = this.node.layer;
        iconNode.parent = this.node;
        iconNode.setPosition(0, 6, 0);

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
