import { _decorator, Button, Component, director, instantiate, Label, Layout, Node, UITransform } from 'cc';
import { DropArtConfig } from './DropArtConfig';
import { EquipmentSlotView } from './EquipmentSlotView';
import { InventoryItemSlot } from './InventoryItemSlot';
import { MetaInventory } from './MetaInventory';
import { getLootSellPrice } from './MerchantRules';
import type { EquipmentSlot, LootItem } from './LootTypes';
const { ccclass, property } = _decorator;

@ccclass('RoleInventoryPanel')
export class RoleInventoryPanel extends Component {
    @property(MetaInventory)
    public metaInventory: MetaInventory | null = null;

    @property(DropArtConfig)
    public dropArtConfig: DropArtConfig | null = null;

    @property(Node)
    public panelRoot: Node | null = null;

    @property(Node)
    public slotTemplate: Node | null = null;

    @property(Node)
    public bagContent: Node | null = null;

    @property([EquipmentSlotView])
    public equipmentSlotViews: EquipmentSlotView[] = [];

    @property(Label)
    public backpackCountLabel: Label | null = null;

    @property(Label)
    public detailNameLabel: Label | null = null;

    @property(Label)
    public detailDescLabel: Label | null = null;

    @property(Node)
    public sortButtonNode: Node | null = null;

    @property(Node)
    public equipButtonNode: Node | null = null;

    @property(Node)
    public unequipButtonNode: Node | null = null;

    @property(Node)
    public sellButtonNode: Node | null = null;

    @property(Node)
    public closeButtonNode: Node | null = null;

    @property
    public autoConfigureBagLayout = true;

    @property
    public bagColumnCount = 6;

    @property
    public bagCellSize = 86;

    @property
    public bagSpacingX = 10;

    @property
    public bagSpacingY = 10;

    @property
    public bagPaddingX = 12;

    @property
    public bagPaddingTop = 10;

    @property
    public bagViewportWidth = 650;

    @property
    public bagViewportHeight = 360;

    private readonly _createdSlots: InventoryItemSlot[] = [];
    private _selectedItem: LootItem | null = null;
    private _sortByRarity = true;

    onLoad() {
        this.findMetaInventoryIfNeeded();
        if (this.slotTemplate) {
            this.slotTemplate.active = false;
        }
        this.setPanelActive(false);
    }

    onEnable() {
        this.bindButton(this.sortButtonNode, this.toggleSort);
        this.bindButton(this.equipButtonNode, this.equipSelected);
        this.bindButton(this.unequipButtonNode, this.unequipSelected);
        this.bindButton(this.sellButtonNode, this.sellSelected);
        this.bindButton(this.closeButtonNode, this.close);
    }

    onDisable() {
        this.unbindButton(this.sortButtonNode, this.toggleSort);
        this.unbindButton(this.equipButtonNode, this.equipSelected);
        this.unbindButton(this.unequipButtonNode, this.unequipSelected);
        this.unbindButton(this.sellButtonNode, this.sellSelected);
        this.unbindButton(this.closeButtonNode, this.close);
    }

    public open() {
        this.findMetaInventoryIfNeeded();
        this.setPanelActive(true);
        this.refresh();
    }

    public close = () => {
        this.setPanelActive(false);
    };

    public refresh() {
        this.findMetaInventoryIfNeeded();
        this.findDropArtConfigIfNeeded();
        this.refreshEquippedSlots();
        this.refreshBackpackCount();
        this.refreshBagList();
        this.refreshDetail();
    }

    public toggleSort = () => {
        this._sortByRarity = !this._sortByRarity;
        this.refreshBagList();
    };

    public equipSelected = () => {
        if (!this.metaInventory || !this._selectedItem) {
            return;
        }

        this.metaInventory.equipEquipment(this._selectedItem.uid || this._selectedItem.id);
        this.refresh();
    };

    public unequipSelected = () => {
        if (!this.metaInventory || !this._selectedItem?.slot) {
            return;
        }

        this.metaInventory.unequipEquipment(this._selectedItem.slot);
        this.refresh();
    };

    public sellSelected = () => {
        if (!this.metaInventory || !this._selectedItem) {
            this.setDetailHint('请先选择装备');
            return;
        }

        const price = getLootSellPrice(this._selectedItem);
        const result = this.metaInventory.sellEquipment(this._selectedItem.uid || this._selectedItem.id);
        if (result === 'success') {
            this._selectedItem = null;
            this.refresh();
            this.setDetailHint(`出售成功，获得金币：${price}`);
            return;
        }

        if (result === 'equipped') {
            this.setDetailHint('请先卸下装备');
            return;
        }

        this.setDetailHint('装备已失效');
    };

    private refreshEquippedSlots() {
        if (!this.metaInventory) {
            return;
        }

        const equippedItems = this.metaInventory.getEquippedEquipmentItems();
        for (const view of this.equipmentSlotViews) {
            const slot = view.slot as EquipmentSlot;
            const item = equippedItems[slot] || null;
            const art = item ? this.dropArtConfig?.getEquipmentArt(item) : null;
            view.show(item, art?.frames || [], art?.fps || 7);
        }
    }

    private refreshBackpackCount() {
        if (!this.backpackCountLabel || !this.metaInventory) {
            return;
        }

        this.backpackCountLabel.string = `背包：${this.metaInventory.getBackpackUsedCount()}/${this.metaInventory.getBackpackCapacity()}`;
    }

    private refreshBagList() {
        this.clearCreatedSlots();
        if (!this.metaInventory || !this.bagContent || !this.slotTemplate) {
            console.warn('RoleInventoryPanel 缺少 MetaInventory、BagContent 或 SlotTemplate，无法刷新背包装备。');
            return;
        }

        this.hideLegacyContentPlaceholders();
        const items = this.getSortedEquipmentItems();
        const slotCount = Math.max(this.metaInventory.getBackpackCapacity(), items.length);
        this.configureBagLayout(slotCount);
        for (let index = 0; index < slotCount; index += 1) {
            const item = items[index];
            const node = instantiate(this.slotTemplate);
            node.active = true;
            this.bagContent.addChild(node);

            const slot = node.getComponent(InventoryItemSlot) || node.addComponent(InventoryItemSlot);
            if (!item) {
                slot.setupEmpty();
                this._createdSlots.push(slot);
                continue;
            }

            const selected = this.isSameItem(item, this._selectedItem);
            const art = this.dropArtConfig?.getEquipmentArt(item);
            slot.setup(item, selected, this.selectItem, art?.frames || [], art?.fps || 7, this.isItemEquipped(item));
            this._createdSlots.push(slot);
        }

        this.bagContent.getComponent(Layout)?.updateLayout();
    }

    private configureBagLayout(itemCount: number) {
        if (!this.autoConfigureBagLayout || !this.bagContent || !this.slotTemplate) {
            return;
        }

        const columns = Math.max(1, Math.floor(this.bagColumnCount || 6));
        const cellSize = Math.max(24, this.bagCellSize);
        const spacingX = Math.max(0, this.bagSpacingX);
        const spacingY = Math.max(0, this.bagSpacingY);
        const paddingX = Math.max(0, this.bagPaddingX);
        const paddingTop = Math.max(0, this.bagPaddingTop);
        const rowCount = Math.max(1, Math.ceil(Math.max(0, itemCount) / columns));
        const contentWidth = paddingX * 2 + columns * cellSize + (columns - 1) * spacingX;
        const contentHeight = paddingTop * 2 + rowCount * cellSize + (rowCount - 1) * spacingY;

        const bagTransform = this.bagContent.getComponent(UITransform) || this.bagContent.addComponent(UITransform);
        bagTransform.setContentSize(contentWidth, Math.max(contentHeight, this.bagViewportHeight));

        const templateTransform = this.slotTemplate.getComponent(UITransform) || this.slotTemplate.addComponent(UITransform);
        templateTransform.setContentSize(cellSize, cellSize);

        const viewTransform = this.bagContent.parent?.getComponent(UITransform);
        if (viewTransform) {
            viewTransform.setContentSize(Math.max(contentWidth, this.bagViewportWidth), Math.max(120, this.bagViewportHeight));
        }

        const layout = this.bagContent.getComponent(Layout) || this.bagContent.addComponent(Layout);
        layout.type = Layout.Type.GRID;
        layout.resizeMode = Layout.ResizeMode.CONTAINER;
        layout.startAxis = Layout.AxisDirection.HORIZONTAL;
        layout.constraint = Layout.Constraint.FIXED_COL;
        layout.constraintNum = columns;
        layout.cellSize.set(cellSize, cellSize);
        layout.paddingLeft = paddingX;
        layout.paddingRight = paddingX;
        layout.paddingTop = paddingTop;
        layout.paddingBottom = paddingTop;
        layout.spacingX = spacingX;
        layout.spacingY = spacingY;
    }

    private getSortedEquipmentItems(): readonly LootItem[] {
        if (!this.metaInventory) {
            return [];
        }

        const items = [...this.metaInventory.getEquipmentItems()];
        const rarityScore: Record<string, number> = {
            legendary: 4,
            epic: 3,
            rare: 2,
            normal: 1,
        };
        return items.sort((a, b) => {
            const equippedDiff = Number(this.isItemEquipped(b)) - Number(this.isItemEquipped(a));
            if (equippedDiff !== 0) {
                return equippedDiff;
            }

            if (!this._sortByRarity) {
                return 0;
            }

            return (rarityScore[b.rarity] || 0) - (rarityScore[a.rarity] || 0) || b.price - a.price;
        });
    }

    private refreshDetail() {
        const item = this._selectedItem;
        if (this.detailNameLabel) {
            this.detailNameLabel.string = item ? item.name : '请选择装备';
        }
        if (this.detailDescLabel) {
            this.detailDescLabel.string = item ? `${item.description}\n出售可得：${getLootSellPrice(item)} 金币` : '';
        }
    }

    private selectItem = (item: LootItem) => {
        this._selectedItem = item;
        for (const slot of this._createdSlots) {
            slot.setSelected(slot.isShowing(item));
        }
        this.refreshDetail();
    };

    private isItemEquipped(item: LootItem): boolean {
        if (!this.metaInventory || !item.slot) {
            return false;
        }

        const equipped = this.metaInventory.getEquippedEquipment();
        return equipped[item.slot] === (item.uid || item.id);
    }

    private isSameItem(left: LootItem | null, right: LootItem | null): boolean {
        if (!left || !right) {
            return false;
        }

        return (left.uid || left.id) === (right.uid || right.id);
    }

    private clearCreatedSlots() {
        for (const slot of this._createdSlots) {
            slot.node.destroy();
        }
        this._createdSlots.length = 0;
    }

    private hideLegacyContentPlaceholders() {
        if (!this.bagContent) {
            return;
        }

        for (const child of this.bagContent.children) {
            if (child === this.slotTemplate) {
                continue;
            }
            if (child.name === 'item' || child.name.indexOf('ScrollView') >= 0) {
                child.active = false;
            }
        }
    }

    private setPanelActive(active: boolean) {
        const root = this.panelRoot || this.node;
        root.active = active;
    }

    private setDetailHint(text: string) {
        if (this.detailDescLabel) {
            this.detailDescLabel.string = text;
        }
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

    private findMetaInventoryIfNeeded() {
        const primary = MetaInventory.primary;
        if (primary) {
            this.metaInventory = primary;
            return;
        }

        if (this.metaInventory) {
            return;
        }

        this.metaInventory = MetaInventory.resolve();
    }

    private findDropArtConfigIfNeeded() {
        if (this.dropArtConfig) {
            return;
        }

        const scene = director.getScene();
        if (!scene) {
            return;
        }

        this.dropArtConfig = this.findComponentInChildren(scene, DropArtConfig);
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
