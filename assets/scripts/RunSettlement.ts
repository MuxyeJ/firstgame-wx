import { _decorator, Component, director, Node } from 'cc';
import { GameContext } from './GameContext';
import { GameEvents, PlayerDiedEvent } from './GameEvents';
import { MetaInventory } from './MetaInventory';
import { RunInventory } from './RunInventory';
import { RunState } from './RunState';
import { calculateSettlement } from './SettlementRules';
const { ccclass, property } = _decorator;

@ccclass('RunSettlement')
export class RunSettlement extends Component {
    @property(RunState)
    public runState: RunState | null = null;

    @property(RunInventory)
    public runInventory: RunInventory | null = null;

    @property(MetaInventory)
    public metaInventory: MetaInventory | null = null;

    @property
    public debugLogSettlement = false;

    private _hasSettled = false;

    onEnable() {
        this.findSceneReferencesIfNeeded();
        GameEvents.onPlayerDied(this.onPlayerDied, this);
    }

    onDisable() {
        GameEvents.offPlayerDied(this.onPlayerDied, this);
    }

    public resetSettlementForDebug() {
        this._hasSettled = false;
    }

    private onPlayerDied(_event: PlayerDiedEvent) {
        if (this._hasSettled) {
            return;
        }

        this._hasSettled = true;
        this.findSceneReferencesIfNeeded();

        if (!this.runState) {
            console.warn('RunSettlement 缺少 RunState，无法结算本局数据。');
            return;
        }
        if (!this.runInventory) {
            console.warn('RunSettlement 缺少 RunInventory，无法结算战利品。');
            return;
        }
        if (!this.metaInventory) {
            console.warn('RunSettlement 缺少 MetaInventory，无法保存局外收益。');
            return;
        }

        this.metaInventory.markRunEnded();

        const result = calculateSettlement({
            runGold: this.runState.gold,
            bossKillCount: this.runInventory.bossKillCount,
            loots: this.runInventory.getLoots(),
            equippedTreasureCarryRate: this.metaInventory.getEquippedTreasureCarryRate(),
        });

        this.metaInventory.applySettlement(result, {
            killCount: this.runState.killCount,
            elapsedTime: this.runState.elapsedTime,
        });

        if (this.debugLogSettlement) {
            console.log(`本局结算：金币 +${result.goldToSave}，保留装备 ${result.keptEquipment.length}，损失装备 ${result.lostEquipment.length}。`);
        }

        GameEvents.emitRunSettlementCompleted({
            result,
            killCount: this.runState.killCount,
            runGold: this.runState.gold,
            elapsedTime: this.runState.elapsedTime,
            totalOutsideGold: this.metaInventory.outsideGold,
        });
    }

    private findSceneReferencesIfNeeded() {
        this.runState = this.runState || GameContext.runState || null;
        this.metaInventory = MetaInventory.primary || this.metaInventory;

        if (this.runInventory && this.metaInventory) {
            return;
        }

        const scene = director.getScene();
        if (!scene) {
            return;
        }

        this.runInventory = this.runInventory || this.findComponentInChildren(scene, RunInventory);
        this.metaInventory = MetaInventory.primary || this.metaInventory || MetaInventory.resolve(scene);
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
