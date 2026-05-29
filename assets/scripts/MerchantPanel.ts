import { _decorator, Button, Component, director, instantiate, Label, Layout, Node } from 'cc';
import { DropArtConfig } from './DropArtConfig';
import { LootPool } from './LootPool';
import { DEFAULT_SHOP_ITEM_COUNT } from './MerchantRules';
import { MerchantItemSlot } from './MerchantItemSlot';
import { MetaInventory } from './MetaInventory';
const { ccclass, property } = _decorator;

@ccclass('MerchantPanel')
export class MerchantPanel extends Component {
    @property(MetaInventory)
    public metaInventory: MetaInventory | null = null;

    @property(LootPool)
    public lootPool: LootPool | null = null;

    @property(DropArtConfig)
    public dropArtConfig: DropArtConfig | null = null;

    @property(Node)
    public panelRoot: Node | null = null;

    @property(Node)
    public merchantImageNode: Node | null = null;

    @property(Label)
    public goldLabel: Label | null = null;

    @property(Label)
    public hintLabel: Label | null = null;

    @property(Label)
    public autoRefreshCountdownLabel: Label | null = null;

    @property(Label)
    public paidRefreshCountLabel: Label | null = null;

    @property(Node)
    public shopContent: Node | null = null;

    @property(Node)
    public shopSlotTemplate: Node | null = null;

    @property(Node)
    public refreshButtonNode: Node | null = null;

    @property(Label)
    public refreshCostLabel: Label | null = null;

    @property(Node)
    public closeButtonNode: Node | null = null;

    @property
    public shopItemCount = DEFAULT_SHOP_ITEM_COUNT;

    private readonly _createdShopSlots: Node[] = [];
    private _countdownTimer = 0;

    onLoad() {
        this.findReferencesIfNeeded();
        if (this.shopSlotTemplate) {
            this.shopSlotTemplate.active = false;
        }
        this.setPanelActive(false);
    }

    onEnable() {
        this.bindButton(this.refreshButtonNode, this.refreshShop);
        this.bindButton(this.closeButtonNode, this.close);
    }

    onDisable() {
        this.unbindButton(this.refreshButtonNode, this.refreshShop);
        this.unbindButton(this.closeButtonNode, this.close);
    }

    update(deltaTime: number) {
        const root = this.panelRoot || this.node;
        if (!root.activeInHierarchy) {
            return;
        }

        this._countdownTimer += deltaTime;
        if (this._countdownTimer >= 1) {
            this._countdownTimer = 0;
            this.refreshCountdownOnly();
        }
    }

    public open() {
        this.findReferencesIfNeeded();
        this.setPanelActive(true);

        if (!this.metaInventory || !this.lootPool) {
            this.setHint('商店缺少存档或掉落池');
            this.refreshViewOnly();
            return;
        }

        this.metaInventory.ensureShopItems(this.lootPool, this.shopItemCount);
        this.refresh();
    }

    public close = () => {
        this.setPanelActive(false);
    };

    public refresh() {
        this.findReferencesIfNeeded();
        this.refreshViewOnly();
        this.refreshShopSlots();
    }

    public refreshShop = () => {
        if (!this.metaInventory || !this.lootPool) {
            this.setHint('商店缺少存档或掉落池');
            return;
        }

        if (this.metaInventory.getRemainingShopPaidRefreshes() <= 0) {
            this.setHint('今日刷新次数已用完');
            this.refreshViewOnly();
            return;
        }

        if (!this.metaInventory.refreshShopItems(this.lootPool, this.shopItemCount)) {
            this.setHint('金币不足，无法刷新');
            this.refreshViewOnly();
            return;
        }

        this.setHint('商店已刷新');
        this.refresh();
    };

    private buyShopItem(index: number) {
        if (!this.metaInventory) {
            return;
        }

        const result = this.metaInventory.buyShopItem(index);
        if (result === 'success') {
            this.setHint('购买成功');
        } else if (result === 'not-enough-gold') {
            this.setHint('金币不足');
        } else if (result === 'backpack-full') {
            this.setHint('背包已满');
        } else {
            this.setHint('商品已售出');
        }
        this.refresh();
    }

    private refreshViewOnly() {
        if (this.goldLabel && this.metaInventory) {
            this.goldLabel.string = `金币：${this.metaInventory.outsideGold}`;
        }
        if (this.refreshCostLabel && this.metaInventory) {
            this.refreshCostLabel.string = `金币刷新：${this.metaInventory.getCurrentShopRefreshCost()}`;
        }
        if (this.paidRefreshCountLabel && this.metaInventory) {
            this.paidRefreshCountLabel.string = `今日剩余：${this.metaInventory.getRemainingShopPaidRefreshes()}/3`;
        }
        this.refreshCountdownOnly();
    }

    private refreshCountdownOnly() {
        if (this.autoRefreshCountdownLabel && this.metaInventory) {
            this.autoRefreshCountdownLabel.string = `刷新倒计时：${this.metaInventory.getShopCountdownText()}`;
        }
    }

    private refreshShopSlots() {
        this.clearCreated(this._createdShopSlots);
        if (!this.metaInventory || !this.shopContent || !this.shopSlotTemplate) {
            return;
        }

        const items = this.metaInventory.getShopItems();
        const count = Math.max(1, Math.floor(this.shopItemCount || DEFAULT_SHOP_ITEM_COUNT));
        for (let index = 0; index < count; index += 1) {
            const node = instantiate(this.shopSlotTemplate);
            node.active = true;
            this.shopContent.addChild(node);
            this._createdShopSlots.push(node);

            const slot = node.getComponent(MerchantItemSlot) || node.addComponent(MerchantItemSlot);
            const item = items[index];
            if (!item) {
                slot.setupEmpty('已售出');
                continue;
            }

            const art = this.dropArtConfig?.getEquipmentArt(item);
            slot.useWholeNodeClick = true;
            slot.setup(item, `金币：${item.price}`, '', () => this.buyShopItem(index), art?.frames || [], art?.fps || 7, true);
        }

        this.shopContent.getComponent(Layout)?.updateLayout();
    }

    private clearCreated(nodes: Node[]) {
        for (const node of nodes) {
            node.destroy();
        }
        nodes.length = 0;
    }

    private setHint(text: string) {
        if (this.hintLabel) {
            this.hintLabel.string = text;
        }
    }

    private setPanelActive(active: boolean) {
        const root = this.panelRoot || this.node;
        root.active = active;
    }

    private bindButton(node: Node | null, callback: () => void) {
        const button = node?.getComponent(Button);
        if (button) {
            node!.on(Button.EventType.CLICK, callback, this);
        }
    }

    private unbindButton(node: Node | null, callback: () => void) {
        const button = node?.getComponent(Button);
        if (button) {
            node!.off(Button.EventType.CLICK, callback, this);
        }
    }

    private findReferencesIfNeeded() {
        const scene = director.getScene();
        if (!scene) {
            return;
        }

        if (!this.metaInventory) {
            this.metaInventory = MetaInventory.resolve(scene);
        }
        if (!this.lootPool) {
            this.lootPool = this.findComponentInChildren(scene, LootPool);
        }
        if (!this.dropArtConfig) {
            this.dropArtConfig = this.findComponentInChildren(scene, DropArtConfig);
        }
    }

    private findComponentInChildren<T extends Component>(root: Node, componentClass: new (...args: never[]) => T): T | null {
        const component = root.getComponent(componentClass);
        if (component) {
            return component;
        }

        for (const child of root.children) {
            const found = this.findComponentInChildren(child, componentClass);
            if (found) {
                return found;
            }
        }

        return null;
    }
}
