import { _decorator, Button, Color, Component, Label, Node, Sprite, SpriteFrame, UITransform } from 'cc';
import { FrameAnimator } from './FrameAnimator';
import type { LootItem, LootRarity } from './LootTypes';
const { ccclass, property } = _decorator;

@ccclass('MerchantItemSlot')
export class MerchantItemSlot extends Component {
    @property(Sprite)
    public frameSprite: Sprite | null = null;

    @property(Sprite)
    public iconSprite: Sprite | null = null;

    @property(Label)
    public nameLabel: Label | null = null;

    @property(Label)
    public priceLabel: Label | null = null;

    @property(Label)
    public actionLabel: Label | null = null;

    @property(Node)
    public actionButtonNode: Node | null = null;

    @property
    public useWholeNodeClick = true;

    @property
    public iconMaxSize = 72;

    @property
    public iconOffsetX = 0;

    @property
    public iconOffsetY = 18;

    @property
    public autoCreateNameLabel = true;

    @property
    public nameOffsetX = 0;

    @property
    public nameOffsetY = 72;

    @property
    public nameWidth = 150;

    @property
    public nameHeight = 32;

    @property
    public bringLabelsToFront = true;

    private _item: LootItem | null = null;
    private _onAction: ((item: LootItem) => void) | null = null;
    private _animator: FrameAnimator | null = null;
    private _boundTarget: Node | null = null;

    onEnable() {
        this.bindActionButton();
    }

    onDisable() {
        this.unbindActionButton();
    }

    public setup(item: LootItem, priceText: string, actionText: string, onAction: (item: LootItem) => void, iconFrames: SpriteFrame[] = [], iconFps = 7, interactable = true) {
        this._item = item;
        this._onAction = onAction;
        this.node.active = true;
        this.findNameLabelIfNeeded();
        this.findIconSpriteIfNeeded();
        this.findButtonLabelIfNeeded(actionText);

        if (this.frameSprite) {
            this.frameSprite.color = this.getRarityColor(item.rarity);
        }
        if (this.nameLabel) {
            this.nameLabel.string = item.name;
            this.fitNameLabel();
        }
        if (this.priceLabel) {
            this.priceLabel.string = priceText;
        }
        if (this.actionLabel && actionText.length > 0) {
            this.actionLabel.string = actionText;
        }

        this.rebindActionButton(interactable);
        this.applyIconFrames(iconFrames, iconFps);
    }

    public setupEmpty(label = '已售出') {
        this._item = null;
        this._onAction = null;
        this.node.active = true;
        this.findNameLabelIfNeeded();
        this.findIconSpriteIfNeeded();
        this.findButtonLabelIfNeeded('');

        if (this.frameSprite) {
            this.frameSprite.color = new Color(56, 60, 68, 180);
        }
        if (this.nameLabel) {
            this.nameLabel.string = label;
            this.fitNameLabel();
        }
        if (this.priceLabel) {
            this.priceLabel.string = '';
        }
        if (this.actionLabel) {
            this.actionLabel.string = '';
        }
        if (this.iconSprite) {
            this.iconSprite.spriteFrame = null;
            this.iconSprite.node.active = false;
        }
        if (this._animator) {
            this._animator.stop();
        }
        this.rebindActionButton(false);
    }

    private handleAction() {
        if (this._item && this._onAction) {
            this._onAction(this._item);
        }
    }

    private rebindActionButton(interactable: boolean) {
        this.unbindActionButton();
        this.ensureClickButtonIfNeeded();
        this.setActionInteractable(interactable);
        this.bindActionButton();
    }

    private bindActionButton() {
        const target = this.getClickTarget();
        if (!target || !target.getComponent(Button)) {
            return;
        }

        target.on(Button.EventType.CLICK, this.handleAction, this);
        this._boundTarget = target;
    }

    private unbindActionButton() {
        if (this._boundTarget?.getComponent(Button)) {
            this._boundTarget.off(Button.EventType.CLICK, this.handleAction, this);
        }
        this._boundTarget = null;
    }

    private getClickTarget(): Node | null {
        return this.actionButtonNode || (this.useWholeNodeClick ? this.node : null);
    }

    private ensureClickButtonIfNeeded() {
        const target = this.getClickTarget();
        if (target && !target.getComponent(Button)) {
            target.addComponent(Button);
        }
    }

    private setActionInteractable(interactable: boolean) {
        const target = this.getClickTarget();
        const button = target?.getComponent(Button);
        if (button) {
            button.interactable = interactable;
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
        this.iconSprite.node.setPosition(this.iconOffsetX, this.iconOffsetY, this.iconSprite.node.position.z);
        this.iconSprite.node.setScale(1, 1, 1);
    }

    private findIconSpriteIfNeeded() {
        if (this.iconSprite) {
            return;
        }

        const iconNode = this.findChildByNames(this.node, ['Icon', 'IconSprite', 'ItemIcon']);
        this.iconSprite = iconNode?.getComponent(Sprite) || this.createIconSprite();
    }

    private findNameLabelIfNeeded() {
        if (this.nameLabel) {
            return;
        }

        const nameNode = this.findChildByNames(this.node, ['NameLabel', 'Name', 'ItemNameLabel']);
        this.nameLabel = nameNode?.getComponent(Label) || null;
        if (!this.nameLabel && this.autoCreateNameLabel) {
            this.nameLabel = this.createNameLabel();
        }
    }

    private fitNameLabel() {
        if (!this.nameLabel) {
            return;
        }

        this.nameLabel.node.active = true;
        const transform = this.nameLabel.node.getComponent(UITransform) || this.nameLabel.node.addComponent(UITransform);
        transform.setContentSize(Math.max(20, this.nameWidth), Math.max(16, this.nameHeight));
        this.nameLabel.node.setPosition(this.nameOffsetX, this.nameOffsetY, this.nameLabel.node.position.z);

        if (this.bringLabelsToFront) {
            this.nameLabel.node.setSiblingIndex(this.node.children.length - 1);
        }
    }

    private createNameLabel(): Label {
        const labelNode = new Node('NameLabel');
        labelNode.layer = this.node.layer;
        labelNode.parent = this.node;
        labelNode.setPosition(this.nameOffsetX, this.nameOffsetY, 0);

        const transform = labelNode.addComponent(UITransform);
        transform.setContentSize(Math.max(20, this.nameWidth), Math.max(16, this.nameHeight));

        const label = labelNode.addComponent(Label);
        label.fontSize = 20;
        label.lineHeight = 24;
        return label;
    }

    private findButtonLabelIfNeeded(actionText: string) {
        if (this.actionLabel) {
            return;
        }
        if (actionText.length <= 0 || !this.actionButtonNode) {
            return;
        }

        this.actionLabel = this.findFirstComponentInChildren(this.actionButtonNode, Label);
    }

    private createIconSprite(): Sprite {
        const iconNode = new Node('Icon');
        iconNode.layer = this.node.layer;
        iconNode.parent = this.node;
        iconNode.setPosition(0, 12, 0);

        const transform = iconNode.addComponent(UITransform);
        const size = Math.max(8, this.iconMaxSize);
        transform.setContentSize(size, size);

        const sprite = iconNode.addComponent(Sprite);
        sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        iconNode.setPosition(this.iconOffsetX, this.iconOffsetY, 0);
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

    private findFirstComponentInChildren<T extends Component>(root: Node, componentClass: new (...args: never[]) => T): T | null {
        const component = root.getComponent(componentClass);
        if (component) {
            return component;
        }

        for (const child of root.children) {
            const found = this.findFirstComponentInChildren(child, componentClass);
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
