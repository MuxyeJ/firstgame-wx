import { _decorator, Button, Camera, Color, Component, director, Graphics, Label, Node, UITransform, UIOpacity, Vec3 } from 'cc';
import { DropArtConfig } from './DropArtConfig';
import { GameEvents, RunSettlementCompletedEvent } from './GameEvents';
import type { LootItem } from './LootTypes';
import { OutGameLobby } from './OutGameLobby';
import { SettlementRewardSlot, SettlementRewardSlotData } from './SettlementRewardSlot';
const { ccclass, property } = _decorator;

@ccclass('SettlementPanel')
export class SettlementPanel extends Component {
    @property(Node)
    public panelRoot: Node | null = null;

    @property(Node)
    public dimOverlayNode: Node | null = null;

    @property(Label)
    public titleLabel: Label | null = null;

    @property(Label)
    public summaryLabel: Label | null = null;

    @property(Label)
    public equipmentLabel: Label | null = null;

    @property(Label)
    public treasureLabel: Label | null = null;

    @property(Node)
    public confirmButtonNode: Node | null = null;

    @property(OutGameLobby)
    public outGameLobby: OutGameLobby | null = null;

    @property([SettlementRewardSlot])
    public rewardSlots: SettlementRewardSlot[] = [];

    @property(DropArtConfig)
    public dropArtConfig: DropArtConfig | null = null;

    @property
    public maxRewardSlots = 5;

    @property
    public dimOverlayOpacity = 120;

    @property
    public keepOnTop = true;

    @property
    public topLayerName = 'TopPopupLayer';

    @property
    public showLobbyOnConfirm = true;

    @property
    public centerOnShow = true;

    @property
    public resetScaleOnShow = true;

    @property(Vec3)
    public panelScale = new Vec3(1, 1, 1);

    @property(Node)
    public targetCamera: Node | null = null;

    @property
    public debugLogFlow = false;

    private _topLayer: Node | null = null;
    private _panelWorldPosition = new Vec3();

    onLoad() {
        this.hidePanel();
    }

    onEnable() {
        GameEvents.onRunSettlementCompleted(this.showSettlement, this);
        if (this.confirmButtonNode) {
            this.confirmButtonNode.on(Button.EventType.CLICK, this.confirm, this);
        }
    }

    onDisable() {
        GameEvents.offRunSettlementCompleted(this.showSettlement, this);
        if (this.confirmButtonNode) {
            this.confirmButtonNode.off(Button.EventType.CLICK, this.confirm, this);
        }
    }

    public confirm() {
        this.hidePanel();
        if (this.showLobbyOnConfirm) {
            this.log('确认结算，准备显示局外大厅。');
            this.showOutGameLobby();
        }
    }

    private showSettlement(event: RunSettlementCompletedEvent) {
        this.showPanel();
        this.findDropArtConfigIfNeeded();

        const result = event.result;
        if (this.titleLabel) {
            this.titleLabel.string = '恭喜获得';
        }

        this.hideTextLabel(this.summaryLabel);

        const rewardData = this.createRewardData(event);
        this.refreshRewardSlots(rewardData);

        this.hideTextLabel(this.equipmentLabel);
        this.hideTextLabel(this.treasureLabel);
    }

    private showPanel() {
        const root = this.panelRoot || this.node;
        root.active = true;
        this.movePanelToTopLayer(root);
        this.normalizePanelTransform(root);
        this.showDimOverlay(root);
        this.setPanelOpacity(root, 255);
        this.setButtonsInteractable(root, true);
    }

    private hidePanel() {
        const root = this.panelRoot || this.node;
        if (root === this.node && !this.panelRoot) {
            this.hideDimOverlay();
            this.setPanelOpacity(root, 0);
            this.setButtonsInteractable(root, false);
            return;
        }

        this.hideDimOverlay();
        root.active = false;
    }

    private showDimOverlay(root: Node) {
        const overlay = this.ensureDimOverlay(root);
        overlay.active = true;
        overlay.setSiblingIndex(Math.max(0, root.getSiblingIndex()));
        root.setSiblingIndex(overlay.getSiblingIndex() + 1);
        this.drawDimOverlay(overlay, Math.max(0, Math.min(255, this.dimOverlayOpacity)));
        this.setPanelOpacity(overlay, 255);
    }

    private hideDimOverlay() {
        if (this.dimOverlayNode) {
            this.dimOverlayNode.active = false;
        }
    }

    private ensureDimOverlay(root: Node): Node {
        if (this.dimOverlayNode && this.dimOverlayNode.isValid) {
            return this.dimOverlayNode;
        }

        const parent = root.parent || root;
        const existingChildOverlay = root.getChildByName('DimOverlay');
        if (existingChildOverlay && existingChildOverlay.parent !== parent) {
            existingChildOverlay.parent = parent;
        }

        this.dimOverlayNode = parent.getChildByName('DimOverlay') || this.createDimOverlay(parent);
        return this.dimOverlayNode;
    }

    private createDimOverlay(root: Node): Node {
        const overlay = new Node('DimOverlay');
        overlay.parent = root;
        overlay.setPosition(0, 0, 0);
        overlay.addComponent(UITransform).setContentSize(2200, 2200);
        this.drawDimOverlay(overlay, Math.max(0, Math.min(255, this.dimOverlayOpacity)));
        return overlay;
    }

    private drawDimOverlay(node: Node, alpha: number) {
        const transform = node.getComponent(UITransform) || node.addComponent(UITransform);
        const width = Math.max(2200, transform.width || 0);
        const height = Math.max(2200, transform.height || 0);
        transform.setContentSize(width, height);

        const graphics = node.getComponent(Graphics) || node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(0, 0, 0, alpha);
        graphics.rect(-width * 0.5, -height * 0.5, width, height);
        graphics.fill();
    }

    private movePanelToTopLayer(root: Node) {
        if (!this.keepOnTop) {
            return;
        }

        const canvas = this.findCanvasNode(root);
        if (!canvas) {
            if (root.parent) {
                root.setSiblingIndex(root.parent.children.length - 1);
            }
            return;
        }

        const topLayer = this.getOrCreateTopLayer(canvas);
        root.getWorldPosition(this._panelWorldPosition);
        if (root.parent !== topLayer) {
            root.parent = topLayer;
        }

        topLayer.setSiblingIndex(canvas.children.length - 1);
        root.setSiblingIndex(topLayer.children.length - 1);
        root.setWorldPosition(this._panelWorldPosition);
    }

    private normalizePanelTransform(root: Node) {
        if (this.resetScaleOnShow) {
            root.setScale(this.panelScale);
        }

        if (!this.centerOnShow) {
            return;
        }

        const uiRoot = this.findAncestorByName(root, 'UIRoot');
        if (uiRoot) {
            root.setPosition(0, 0, root.position.z);
            return;
        }

        this.findCameraIfNeeded();
        if (this.targetCamera) {
            root.setWorldPosition(this.targetCamera.worldPosition.x, this.targetCamera.worldPosition.y, root.worldPosition.z);
            return;
        }

        root.setPosition(0, 0, root.position.z);
    }

    private findCanvasNode(start: Node): Node | null {
        let current: Node | null = start;
        while (current) {
            if (current.name === 'Canvas') {
                return current;
            }
            current = current.parent;
        }

        const scene = director.getScene();
        return scene ? this.findNodeByName(scene, 'Canvas') : null;
    }

    private getOrCreateTopLayer(canvas: Node): Node {
        if (this._topLayer && this._topLayer.isValid && this._topLayer.parent === canvas) {
            return this._topLayer;
        }

        let topLayer = canvas.getChildByName(this.topLayerName);
        if (!topLayer) {
            topLayer = new Node(this.topLayerName);
            topLayer.layer = canvas.layer;
            topLayer.parent = canvas;
            topLayer.addComponent(UITransform).setContentSize(0, 0);
        }

        topLayer.setSiblingIndex(canvas.children.length - 1);
        this._topLayer = topLayer;
        return topLayer;
    }

    private findNodeByName(root: Node, name: string): Node | null {
        if (root.name === name) {
            return root;
        }

        for (const child of root.children) {
            const found = this.findNodeByName(child, name);
            if (found) {
                return found;
            }
        }

        return null;
    }

    private findAncestorByName(node: Node, name: string): Node | null {
        let current: Node | null = node;
        while (current) {
            if (current.name === name) {
                return current;
            }
            current = current.parent;
        }
        return null;
    }

    private findCameraIfNeeded() {
        if (this.targetCamera && this.targetCamera.isValid) {
            return;
        }

        const scene = director.getScene();
        if (!scene) {
            return;
        }

        const cameraNode = this.findNodeByName(scene, 'Camera');
        if (cameraNode && cameraNode.getComponent(Camera)) {
            this.targetCamera = cameraNode;
        }
    }

    private setPanelOpacity(root: Node, opacity: number) {
        let uiOpacity = root.getComponent(UIOpacity);
        if (!uiOpacity) {
            uiOpacity = root.addComponent(UIOpacity);
        }
        uiOpacity.opacity = opacity;
    }

    private setButtonsInteractable(root: Node, interactable: boolean) {
        const buttons = root.getComponentsInChildren(Button);
        for (const button of buttons) {
            button.interactable = interactable;
        }
    }

    private createRewardData(event: RunSettlementCompletedEvent): SettlementRewardSlotData[] {
        const result = event.result;
        const rewards: SettlementRewardSlotData[] = [];

        if (result.goldToSave > 0) {
            rewards.push({
                rarity: 'normal',
                frames: this.dropArtConfig?.coinFrames || [],
                fps: this.dropArtConfig?.coinFps || 8,
                amountText: `${result.goldToSave}`,
            });
        }

        for (const loot of result.keptTreasures) {
            rewards.push(this.createLootRewardData(loot));
        }

        for (const loot of result.keptEquipment) {
            rewards.push(this.createLootRewardData(loot));
        }

        return rewards.slice(0, Math.max(1, this.maxRewardSlots));
    }

    private createLootRewardData(loot: LootItem): SettlementRewardSlotData {
        const art = this.dropArtConfig?.getEquipmentArt(loot);
        return {
            rarity: loot.rarity,
            frames: art?.frames || [],
            fps: art?.fps || 7,
            amountText: 'x1',
        };
    }

    private refreshRewardSlots(rewards: SettlementRewardSlotData[]) {
        for (let i = 0; i < this.rewardSlots.length; i += 1) {
            const slot = this.rewardSlots[i];
            const data = rewards[i];
            if (slot && data) {
                slot.show(data);
            } else if (slot) {
                slot.clear();
            }
        }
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

    private showOutGameLobby() {
        this.findOutGameLobbyIfNeeded();
        if (!this.outGameLobby) {
            console.warn('SettlementPanel 缺少 OutGameLobby，确认结算后无法回到主页面。');
            return;
        }

        this.log('已找到 OutGameLobby，调用 showLobby。');
        this.outGameLobby.showLobby();
    }

    private findOutGameLobbyIfNeeded() {
        if (this.outGameLobby) {
            return;
        }

        const scene = director.getScene();
        if (!scene) {
            return;
        }

        this.outGameLobby = this.findComponentInChildren(scene, OutGameLobby);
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

    private hideTextLabel(label: Label | null) {
        if (!label) {
            return;
        }

        label.string = '';
        label.node.active = false;
    }

    private log(message: string) {
        if (this.debugLogFlow) {
            console.log(`[SettlementPanel] ${message}`);
        }
    }
}
