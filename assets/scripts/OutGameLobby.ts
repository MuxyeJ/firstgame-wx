import { _decorator, Button, Camera, Component, director, Label, Node } from 'cc';
import { GameContext } from './GameContext';
import { MerchantPanel } from './MerchantPanel';
import { MetaInventory } from './MetaInventory';
import { RoleInventoryPanel } from './RoleInventoryPanel';
import { RunSessionController } from './RunSessionController';
const { ccclass, property } = _decorator;

@ccclass('OutGameLobby')
export class OutGameLobby extends Component {
    @property(MetaInventory)
    public metaInventory: MetaInventory | null = null;

    @property(Node)
    public lobbyRoot: Node | null = null;

    @property(Node)
    public battleRoot: Node | null = null;

    @property(RunSessionController)
    public runSessionController: RunSessionController | null = null;

    @property(Node)
    public rolePanel: Node | null = null;

    @property(Node)
    public meritWallPanel: Node | null = null;

    @property(Node)
    public merchantPanel: Node | null = null;

    @property(Node)
    public startButtonNode: Node | null = null;

    @property(Node)
    public roleButtonNode: Node | null = null;

    @property(Node)
    public battleButtonNode: Node | null = null;

    @property(Node)
    public meritWallButtonNode: Node | null = null;

    @property(Node)
    public merchantButtonNode: Node | null = null;

    @property(Label)
    public staminaLabel: Label | null = null;

    @property(Label)
    public collectionLabel: Label | null = null;

    @property(Label)
    public goldLabel: Label | null = null;

    @property(Label)
    public hintLabel: Label | null = null;

    @property(Label)
    public dungeonNameLabel: Label | null = null;

    @property
    public dungeonName = '地狱熔岩';

    @property
    public staminaCostPerRun = 5;

    @property
    public autoShowLobbyOnLoad = true;

    @property
    public pauseRunWhenLobbyOpen = true;

    @property
    public activateParentChainOnShow = true;

    @property
    public centerRootOnShow = true;

    @property(Node)
    public targetCamera: Node | null = null;

    @property
    public debugLogFlow = false;

    @property
    public startButtonLockSeconds = 0.5;

    @property
    public merchantComingSoonText = '商人即将开放';

    @property
    public meritWallComingSoonText = '功勋墙即将开放';

    @property
    public rolePanelMissingText = '角色面板尚未绑定';

    private _isStartingBattle = false;

    onLoad() {
        this.findMetaInventoryIfNeeded();
        this.closeOptionalPanels();
        if (this.autoShowLobbyOnLoad) {
            this.showLobby();
        } else {
            this.refreshView();
        }
    }

    onEnable() {
        this.bindButton(this.startButtonNode, this.startBattle);
        this.bindButton(this.battleButtonNode, this.showLobby);
        this.bindButton(this.roleButtonNode, this.openRolePanel);
        this.bindButton(this.meritWallButtonNode, this.openMeritWallPanel);
        this.bindButton(this.merchantButtonNode, this.openMerchantPanel);
    }

    onDisable() {
        this.unbindButton(this.startButtonNode, this.startBattle);
        this.unbindButton(this.battleButtonNode, this.showLobby);
        this.unbindButton(this.roleButtonNode, this.openRolePanel);
        this.unbindButton(this.meritWallButtonNode, this.openMeritWallPanel);
        this.unbindButton(this.merchantButtonNode, this.openMerchantPanel);
    }

    public showLobby() {
        this.findMetaInventoryIfNeeded();
        this.setRootActive(true);
        this.centerLobbyRootIfNeeded();
        this.log('显示局外大厅');
        if (this.battleRoot) {
            this.battleRoot.active = false;
        }
        if (this.pauseRunWhenLobbyOpen) {
            GameContext.pauseRun();
        }
        this.closeOptionalPanels();
        this.setHint('');
        this.refreshView();
    }

    public startBattle() {
        const root = this.lobbyRoot || this.node;
        if (!root.activeInHierarchy) {
            this.log('大厅未显示，忽略开始战斗。');
            return;
        }

        if (this._isStartingBattle) {
            this.log('开始战斗正在处理中，忽略重复点击。');
            return;
        }

        this.findMetaInventoryIfNeeded();
        this.findRunSessionControllerIfNeeded();
        if (!this.metaInventory) {
            this.setHint('缺少局外存档组件');
            return;
        }

        this._isStartingBattle = true;
        this.setStartButtonInteractable(false);
        this.metaInventory.refreshStaminaRecovery();
        const startResult = this.metaInventory.beginRunWithStaminaCost(this.staminaCostPerRun);
        if (startResult === 'already-running') {
            this.log('已有一局正在进行，忽略重复开始。');
            this.unlockStartButtonSoon();
            return;
        }

        if (startResult === 'not-enough-stamina') {
            this.setHint('体力不足');
            this.refreshView();
            this.unlockStartButtonSoon();
            return;
        }

        this.setHint('');
        this.closeOptionalPanels();
        this.setRootActive(false);
        if (this.battleRoot) {
            this.battleRoot.active = true;
        }
        if (this.runSessionController) {
            this.runSessionController.startNewRun();
        } else {
            GameContext.isGameOver = false;
            GameContext.resumeRun();
        }
        this.refreshView();
        this.unlockStartButtonSoon();
    }

    public openRolePanel() {
        this.openPanelOrHint(this.rolePanel, this.rolePanelMissingText);
        const roleInventoryPanel = this.rolePanel ? this.findComponentInChildren(this.rolePanel, RoleInventoryPanel) : null;
        if (roleInventoryPanel) {
            roleInventoryPanel.open();
        }
    }

    public openMeritWallPanel() {
        this.openPanelOrHint(this.meritWallPanel, this.meritWallComingSoonText);
    }

    public openMerchantPanel() {
        this.openPanelOrHint(this.merchantPanel, this.merchantComingSoonText);
        const merchantPanel = this.merchantPanel ? this.findComponentInChildren(this.merchantPanel, MerchantPanel) : null;
        if (merchantPanel) {
            merchantPanel.open();
        }
    }

    public refreshView() {
        this.findMetaInventoryIfNeeded();
        if (!this.metaInventory) {
            return;
        }

        this.metaInventory.refreshStaminaRecovery(false);
        if (this.staminaLabel) {
            this.staminaLabel.string = `体力：${this.metaInventory.getStaminaText()}`;
        }
        if (this.collectionLabel) {
            this.collectionLabel.string = `收藏值：${this.metaInventory.getCollectionValue()}`;
        }
        if (this.goldLabel) {
            this.goldLabel.string = `金币：${this.metaInventory.outsideGold}`;
        }
        if (this.dungeonNameLabel) {
            this.dungeonNameLabel.string = this.dungeonName;
        }
    }

    private setRootActive(active: boolean) {
        const root = this.lobbyRoot || this.node;
        if (active && this.activateParentChainOnShow) {
            this.activateParentChain(root);
        }
        root.active = active;
    }

    private centerLobbyRootIfNeeded() {
        if (!this.centerRootOnShow) {
            return;
        }

        const root = this.lobbyRoot || this.node;
        const uiRoot = this.findAncestorByName(root, 'UIRoot');
        if (uiRoot) {
            root.setPosition(0, 0, root.position.z);
            this.log('大厅已按 UIRoot 本地坐标居中。');
            return;
        }

        this.findCameraIfNeeded();
        if (this.targetCamera) {
            root.setWorldPosition(this.targetCamera.worldPosition.x, this.targetCamera.worldPosition.y, root.worldPosition.z);
            this.log('大厅已按摄像机世界坐标居中。');
            return;
        }

        root.setPosition(0, 0, root.position.z);
        this.log('大厅已按本地坐标居中。');
    }

    private activateParentChain(root: Node) {
        let current: Node | null = root;
        while (current && current.parent) {
            current.active = true;
            if (current.name === 'Canvas') {
                break;
            }
            current = current.parent;
        }
    }

    private closeOptionalPanels() {
        if (this.rolePanel) {
            this.rolePanel.active = false;
        }
        if (this.meritWallPanel) {
            this.meritWallPanel.active = false;
        }
        if (this.merchantPanel) {
            this.merchantPanel.active = false;
        }
    }

    private openPanelOrHint(panel: Node | null, hint: string) {
        this.closeOptionalPanels();
        if (panel) {
            panel.active = true;
            this.setHint('');
        } else {
            this.setHint(hint);
        }
        this.refreshView();
    }

    private setHint(text: string) {
        if (this.hintLabel) {
            this.hintLabel.string = text;
        }
    }

    private setStartButtonInteractable(interactable: boolean) {
        const button = this.startButtonNode?.getComponent(Button);
        if (button) {
            button.interactable = interactable;
        }
    }

    private unlockStartButtonSoon() {
        this.unschedule(this.unlockStartButton);
        this.scheduleOnce(this.unlockStartButton, Math.max(0.05, this.startButtonLockSeconds));
    }

    private unlockStartButton = () => {
        this._isStartingBattle = false;
        this.setStartButtonInteractable(true);
    };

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

        const scene = director.getScene();
        this.metaInventory = MetaInventory.resolve(scene);
    }

    private findRunSessionControllerIfNeeded() {
        if (this.runSessionController) {
            return;
        }

        const scene = director.getScene();
        this.runSessionController = scene ? this.findComponentInChildren(scene, RunSessionController) : null;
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

    private log(message: string) {
        if (this.debugLogFlow) {
            console.log(`[OutGameLobby] ${message}`);
        }
    }
}
