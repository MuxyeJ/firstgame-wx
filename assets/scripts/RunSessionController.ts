import { _decorator, Component, director, Node, Vec3 } from 'cc';
import { AutoAttack } from './AutoAttack';
import { Enemy } from './Enemy';
import { EnemySpawner } from './EnemySpawner';
import { EquipmentBonusCalculator } from './EquipmentBonusCalculator';
import { GameContext } from './GameContext';
import { MetaInventory } from './MetaInventory';
import { PlayerMove } from './PlayerMove';
import { PlayerStats } from './PlayerStats';
import { PlayerVisual } from './PlayerVisual';
import { RunInventory } from './RunInventory';
import { RunSettlement } from './RunSettlement';
import { RunState } from './RunState';
import { SkillManager } from './SkillManager';
import { WaveDirector } from './WaveDirector';
const { ccclass, property } = _decorator;

@ccclass('RunSessionController')
export class RunSessionController extends Component {
    @property(PlayerStats)
    public playerStats: PlayerStats | null = null;

    @property(PlayerMove)
    public playerMove: PlayerMove | null = null;

    @property(AutoAttack)
    public autoAttack: AutoAttack | null = null;

    @property(PlayerVisual)
    public playerVisual: PlayerVisual | null = null;

    @property(RunState)
    public runState: RunState | null = null;

    @property(RunInventory)
    public runInventory: RunInventory | null = null;

    @property(RunSettlement)
    public runSettlement: RunSettlement | null = null;

    @property(MetaInventory)
    public metaInventory: MetaInventory | null = null;

    @property(SkillManager)
    public skillManager: SkillManager | null = null;

    @property(EnemySpawner)
    public enemySpawner: EnemySpawner | null = null;

    @property(WaveDirector)
    public waveDirector: WaveDirector | null = null;

    @property(Node)
    public enemyParent: Node | null = null;

    @property(Node)
    public dropsParent: Node | null = null;

    @property(Vec3)
    public playerStartPosition = new Vec3(0, 0, 0);

    @property
    public clearEnemyParentChildren = true;

    @property
    public clearDropsOnStart = true;

    @property
    public debugLogFlow = false;

    onLoad() {
        this.findSceneReferencesIfNeeded();
    }

    public startNewRun() {
        this.findSceneReferencesIfNeeded();
        this.clearEnemies();
        if (this.clearDropsOnStart) {
            this.clearDrops();
        }

        this.runSettlement?.resetSettlementForDebug();
        this.runInventory?.resetRunInventory();
        this.runState?.resetRun();
        this.skillManager?.resetSkillsForNewRun();
        this.playerMove?.resetInputState();
        this.playerStats?.resetForNewRun(this.playerStartPosition);
        this.autoAttack?.resetForNewRun();
        this.applyEquipmentBonuses();
        this.playerVisual?.resetForNewRun();

        GameContext.isGameOver = false;
        if (this.waveDirector) {
            this.waveDirector.resetDirectorForNewRun();
        } else {
            this.enemySpawner?.resetSpawnerForNewRun();
        }
        GameContext.resumeRun();
        this.log('新一局已开始。');
    }

    private clearEnemies() {
        for (const enemy of Enemy.activeEnemies.slice()) {
            if (enemy?.node?.isValid) {
                enemy.node.destroy();
            }
        }
        Enemy.activeEnemies.length = 0;

        if (!this.clearEnemyParentChildren || !this.enemyParent) {
            return;
        }

        for (const child of this.enemyParent.children.slice()) {
            child.destroy();
        }
    }

    private clearDrops() {
        const parent = this.dropsParent || this.findDropsParent();
        if (!parent) {
            return;
        }

        for (const child of parent.children.slice()) {
            child.destroy();
        }
    }

    private findSceneReferencesIfNeeded() {
        const scene = director.getScene();
        if (!scene) {
            return;
        }

        this.playerStats = this.playerStats || GameContext.playerStats || this.findComponentInChildren(scene, PlayerStats);
        this.playerMove = this.playerMove || this.playerStats?.getComponent(PlayerMove) || this.findComponentInChildren(scene, PlayerMove);
        this.autoAttack = this.autoAttack || this.playerStats?.getComponent(AutoAttack) || this.findComponentInChildren(scene, AutoAttack);
        this.playerVisual = this.playerVisual || this.playerStats?.getComponentInChildren(PlayerVisual) || this.findComponentInChildren(scene, PlayerVisual);
        this.runState = this.runState || GameContext.runState || this.findComponentInChildren(scene, RunState);
        this.runInventory = this.runInventory || this.findComponentInChildren(scene, RunInventory);
        this.runSettlement = this.runSettlement || this.findComponentInChildren(scene, RunSettlement);
        this.metaInventory = MetaInventory.primary || this.metaInventory || MetaInventory.resolve(scene);
        this.skillManager = this.skillManager || this.findComponentInChildren(scene, SkillManager);
        this.enemySpawner = this.enemySpawner || this.findComponentInChildren(scene, EnemySpawner);
        this.waveDirector = this.waveDirector || this.findComponentInChildren(scene, WaveDirector);

        if (!this.enemyParent && this.enemySpawner?.enemyParent) {
            this.enemyParent = this.enemySpawner.enemyParent;
        }
        if (!this.dropsParent) {
            this.dropsParent = this.findDropsParent();
        }
    }

    private applyEquipmentBonuses() {
        const bonus = EquipmentBonusCalculator.applyToRun(this.metaInventory, this.playerStats, this.playerMove, this.autoAttack);
        if (this.debugLogFlow) {
            console.log(`[RunSessionController] 装备加成：生命 +${bonus.maxHp}，攻击 +${bonus.attackDamage}，移速 +${bonus.moveSpeed}，刀光 +${bonus.slashDamage}`);
        }
    }

    private findDropsParent(): Node | null {
        const scene = director.getScene();
        const canvas = scene?.getChildByName('Canvas');
        return canvas?.getChildByName('Drops') || null;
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
            console.log(`[RunSessionController] ${message}`);
        }
    }
}
