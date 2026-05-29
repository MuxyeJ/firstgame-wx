import { _decorator, Component, director, Node, Vec3 } from 'cc';
import { DropArtConfig } from './DropArtConfig';
import { BossKilledEvent, EnemyKilledEvent, GameEvents } from './GameEvents';
import { LootPool } from './LootPool';
import { MetaInventory } from './MetaInventory';
import { RunInventory } from './RunInventory';
import { RunSettlement } from './RunSettlement';
import { WorldDropItem } from './WorldDropItem';
const { ccclass, property } = _decorator;

@ccclass('DropManager')
export class DropManager extends Component {
    private static _active: DropManager | null = null;

    @property(Node)
    public dropsParent: Node | null = null;

    @property(DropArtConfig)
    public dropArtConfig: DropArtConfig | null = null;

    @property(LootPool)
    public lootPool: LootPool | null = null;

    @property(RunInventory)
    public runInventory: RunInventory | null = null;

    @property
    public lootOffsetY = 35;

    @property
    public coinOffsetY = 20;

    @property
    public debugLogDrops = false;

    private readonly _dropPosition = new Vec3();
    private _isListening = false;

    onLoad() {
        this.activateRuntime();
    }

    onEnable() {
        this.activateRuntime();
    }

    onDisable() {
        this.unregisterEvents();
        if (DropManager._active === this) {
            DropManager._active = null;
        }
    }

    public static get active(): DropManager | null {
        return DropManager._active;
    }

    public activateRuntime() {
        if (DropManager._active && DropManager._active !== this) {
            DropManager._active.unregisterEvents();
        }

        DropManager._active = this;
        this.findSceneReferencesIfNeeded();
        this.ensureSettlementRuntime();
        this.registerEvents();
    }

    public spawnBossLoot(event: BossKilledEvent) {
        this.findSceneReferencesIfNeeded();
        if (this.runInventory) {
            this.runInventory.recordBossKill();
        }

        const loot = this.lootPool ? this.lootPool.rollBossLoot() : null;
        if (!loot) {
            console.warn('DropManager 缺少 LootPool，首领死亡后无法生成装备掉落。');
            return;
        }

        event.enemy.node.getWorldPosition(this._dropPosition);
        this.spawnLoot(new Vec3(this._dropPosition.x, this._dropPosition.y + this.lootOffsetY, this._dropPosition.z), loot);
    }

    private onEnemyKilled(event: EnemyKilledEvent) {
        const totalGold = Math.max(0, Math.ceil(event.goldReward));
        if (totalGold <= 0) {
            return;
        }

        event.enemy.node.getWorldPosition(this._dropPosition);
        this.spawnCoinPile(new Vec3(this._dropPosition.x, this._dropPosition.y + this.coinOffsetY, this._dropPosition.z), totalGold);
    }

    private spawnCoinPile(worldPosition: Vec3, totalGold: number) {
        const node = new Node('金币堆');
        this.getDropsParent().addChild(node);
        node.setWorldPosition(worldPosition);
        node.addComponent(WorldDropItem).setupCoin(totalGold, this.dropArtConfig);
        if (this.debugLogDrops) {
            console.log(`生成金币堆：${totalGold}`);
        }
    }

    private spawnLoot(worldPosition: Vec3, loot: ReturnType<LootPool['rollBossLoot']>) {
        const node = new Node(`装备_${loot.name}`);
        this.getDropsParent().addChild(node);
        node.setWorldPosition(worldPosition);
        node.addComponent(WorldDropItem).setupLoot(loot, this.runInventory, this.dropArtConfig);
        if (this.debugLogDrops) {
            console.log(`生成装备掉落：${loot.name}`);
        }
    }

    private getDropsParent(): Node {
        if (this.dropsParent && this.dropsParent.isValid) {
            return this.dropsParent;
        }

        const scene = director.getScene();
        const canvas = scene?.getChildByName('Canvas') || scene;
        let drops = canvas?.getChildByName('Drops') || null;
        if (!drops) {
            drops = new Node('Drops');
            (canvas || this.node).addChild(drops);
        }

        this.keepDropsBelowUi(drops, canvas || null);
        this.dropsParent = drops;
        return drops;
    }

    private keepDropsBelowUi(drops: Node, canvas: Node | null) {
        if (!canvas || drops.parent !== canvas) {
            return;
        }

        const uiRoot = canvas.getChildByName('UIRoot');
        if (!uiRoot) {
            return;
        }

        drops.setSiblingIndex(uiRoot.getSiblingIndex());
    }

    private registerEvents() {
        if (this._isListening) {
            return;
        }

        GameEvents.onEnemyKilled(this.onEnemyKilled, this);
        this._isListening = true;
    }

    private unregisterEvents() {
        if (!this._isListening) {
            return;
        }

        GameEvents.offEnemyKilled(this.onEnemyKilled, this);
        this._isListening = false;
    }

    private findSceneReferencesIfNeeded() {
        const scene = director.getScene();
        if (!scene) {
            return;
        }

        this.dropArtConfig = this.dropArtConfig || this.findComponentInChildren(scene, DropArtConfig);
        this.lootPool = this.lootPool || this.findComponentInChildren(scene, LootPool);
        this.runInventory = this.runInventory || this.findComponentInChildren(scene, RunInventory);
    }

    private ensureSettlementRuntime() {
        const scene = director.getScene();
        if (!scene || !this.runInventory) {
            return;
        }

        const host = this.runInventory.node.parent || this.node.parent || this.node;
        const metaInventory = MetaInventory.primary || MetaInventory.resolve(scene) || host.addComponent(MetaInventory);
        const runSettlement = this.findComponentInChildren(scene, RunSettlement) || host.addComponent(RunSettlement);
        runSettlement.runInventory = this.runInventory;
        runSettlement.metaInventory = metaInventory;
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
