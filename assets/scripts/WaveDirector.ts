import { _decorator, Color, Component, director, instantiate, Node, Prefab, randomRange, Vec3 } from 'cc';
import { BossEnemy } from './BossEnemy';
import { DropManager } from './DropManager';
import { Enemy } from './Enemy';
import { EnemySpawner, EnemySpawnRuntimeConfig } from './EnemySpawner';
import { GameContext } from './GameContext';
import { BossKilledEvent, GameEvents } from './GameEvents';
const { ccclass, property } = _decorator;

type WaveDirectorPhase = 'wave' | 'rest' | 'boss';

@ccclass('WaveDirector')
export class WaveDirector extends Component {
    @property(EnemySpawner)
    public enemySpawner: EnemySpawner | null = null;

    @property(Prefab)
    public defaultEnemyPrefab: Prefab | null = null;

    @property(Prefab)
    public normalDuckPrefab: Prefab | null = null;

    @property(Prefab)
    public fastDuckPrefab: Prefab | null = null;

    @property(Prefab)
    public bigDuckPrefab: Prefab | null = null;

    @property(Prefab)
    public bossPrefab: Prefab | null = null;

    @property
    public waveDuration = 20;

    @property
    public restDuration = 8;

    @property
    public totalWavesPerRound = 3;

    @property
    public bossSpawnDistance = 680;

    @property
    public bossBaseHp = 300;

    @property
    public bossHpGrowthPerRound = 0.25;

    @property
    public bossBaseMoveSpeed = 90;

    @property
    public bossBaseContactDamage = 18;

    @property
    public bossScaleMultiplier = 1.55;

    @property
    public bossScaleXMultiplier = 1;

    @property
    public bossScaleYMultiplier = 1;

    public currentRound = 1;
    public currentWave = 1;
    public isResting = false;
    public isBossActive = false;

    private _timer = 0;
    private _phase: WaveDirectorPhase = 'wave';

    onLoad() {
        this.findSceneReferencesIfNeeded();
        this.ensureDropManager();
    }

    onEnable() {
        GameEvents.onBossKilled(this.onBossKilled, this);
    }

    start() {
        this.ensureDropManager();
        this.startWave(1, 1);
    }

    onDisable() {
        GameEvents.offBossKilled(this.onBossKilled, this);
    }

    update(deltaTime: number) {
        if (GameContext.isGameOver || GameContext.isRunPaused) {
            return;
        }

        this._timer += deltaTime;
        if (this._phase === 'rest') {
            if (this._timer >= this.restDuration) {
                this.startBoss();
            }
            return;
        }

        if (this._phase !== 'wave') {
            return;
        }

        if (this._timer >= this.waveDuration) {
            if (this.currentWave >= this.totalWavesPerRound) {
                this.enterRest();
                return;
            }

            this.startNextWave();
        }
    }

    public startNextWave() {
        const nextWave = this.currentWave >= this.totalWavesPerRound ? 1 : this.currentWave + 1;
        const nextRound = this.currentWave >= this.totalWavesPerRound ? this.currentRound + 1 : this.currentRound;
        this.startWave(nextRound, nextWave);
    }

    public resetDirectorForNewRun() {
        this.currentRound = 1;
        this.currentWave = 1;
        this.isResting = false;
        this.isBossActive = false;
        this._timer = 0;
        this._phase = 'wave';
        this.startWave(1, 1);
    }

    public enterRest() {
        this._phase = 'rest';
        this.isResting = true;
        this.isBossActive = false;
        this._timer = 0;
        if (this.enemySpawner) {
            this.enemySpawner.clearSpawnConfigs();
        }

        GameEvents.emitRunRestStarted({
            round: this.currentRound,
            completedWave: this.currentWave,
            restDuration: this.restDuration,
        });
        this.emitWaveChanged();
    }

    private startWave(round: number, wave: number) {
        this.findSceneReferencesIfNeeded();
        this.ensureDropManager();
        this.currentRound = Math.max(1, round);
        this.currentWave = Math.max(1, Math.min(wave, this.totalWavesPerRound));
        this.isResting = false;
        this.isBossActive = false;
        this._phase = 'wave';
        this._timer = 0;

        if (this.enemySpawner) {
            this.enemySpawner.setSpawnConfigs(this.createWaveConfigs(this.currentRound, this.currentWave));
            this.enemySpawner.setSpawnInterval(this.getWaveSpawnInterval(this.currentRound, this.currentWave));
            this.enemySpawner.setMaxEnemies(this.getWaveMaxEnemies(this.currentRound, this.currentWave));
        }

        this.emitWaveChanged();
    }

    private startBoss() {
        this.findSceneReferencesIfNeeded();
        const prefab = this.bossPrefab || this.bigDuckPrefab || this.defaultEnemyPrefab || this.normalDuckPrefab;
        const playerNode = GameContext.playerNode;
        if (!prefab || !playerNode) {
            console.warn('WaveDirector 缺少 Boss Prefab 或 Player，无法生成 Boss。');
            this.startWave(this.currentRound + 1, 1);
            return;
        }

        this._phase = 'boss';
        this.isResting = false;
        this.isBossActive = true;
        this._timer = 0;
        if (this.enemySpawner) {
            this.enemySpawner.clearSpawnConfigs();
        }

        const bossNode = instantiate(prefab);
        bossNode.name = `Boss_第${this.currentRound}轮`;
        const parent = this.enemySpawner?.enemyParent || playerNode.parent || this.node.parent || this.node;
        parent.addChild(bossNode);
        bossNode.setWorldPosition(this.pickBossSpawnWorldPosition(playerNode));

        const enemy = bossNode.getComponent(Enemy);
        if (!enemy) {
            console.warn('Boss Prefab 根节点需要挂 Enemy 组件。');
            bossNode.destroy();
            this.startWave(this.currentRound + 1, 1);
            return;
        }

        enemy.setup(playerNode);
        enemy.applySpawnTuning({
            enemyTypeName: '潮流兔首领',
            maxHp: this.getBossHpForRound(this.currentRound),
            moveSpeed: this.bossBaseMoveSpeed,
            contactDamage: this.bossBaseContactDamage + Math.max(0, this.currentRound - 1) * 2,
            scoreReward: 0,
            goldReward: 12 + this.currentRound * 3,
            scaleMultiplier: this.bossScaleMultiplier,
            scaleXMultiplier: this.bossScaleMultiplier * this.bossScaleXMultiplier,
            scaleYMultiplier: this.bossScaleMultiplier * this.bossScaleYMultiplier,
            tintColor: new Color(255, 170, 110, 255),
        });

        const boss = bossNode.getComponent(BossEnemy) || bossNode.addComponent(BossEnemy);
        boss.activateBoss(this.currentRound);
        this.emitWaveChanged();
    }

    private onBossKilled(event: BossKilledEvent) {
        if (!this.isBossActive || event.round !== this.currentRound) {
            return;
        }

        this.getDropManager().spawnBossLoot(event);
        this.isBossActive = false;
        this._timer = 0;
        this.startWave(this.currentRound + 1, 1);
    }

    private createWaveConfigs(round: number, wave: number): EnemySpawnRuntimeConfig[] {
        const normalPrefab = this.normalDuckPrefab || this.defaultEnemyPrefab;
        const fastPrefab = this.fastDuckPrefab || normalPrefab;
        const bigPrefab = this.bigDuckPrefab || normalPrefab;
        const hpBonus = Math.max(0, round - 1) * 4;
        const damageBonus = Math.max(0, round - 1);

        const normal = this.createConfig('普通鸭子', normalPrefab, 10, 24 + hpBonus, 150, 8 + damageBonus, 1, 1, 1, new Color(255, 255, 255, 255));
        const fast = this.createConfig('快速鸭子', fastPrefab, 3, 16 + hpBonus, 210, 6 + damageBonus, 1, 1, 0.82, new Color(180, 245, 255, 255));
        const big = this.createConfig('发光大鸭', bigPrefab, 2, 48 + hpBonus * 2, 105, 12 + damageBonus, 2, 2, 1.25, new Color(255, 230, 150, 255));

        if (wave <= 1) {
            return [normal];
        }

        if (wave === 2) {
            normal.weight = 5;
            fast.weight = 2;
            return [normal, fast];
        }

        normal.weight = 5;
        fast.weight = 3;
        big.weight = 2;
        return [normal, fast, big];
    }

    private createConfig(
        label: string,
        prefab: Prefab | null,
        weight: number,
        maxHp: number,
        moveSpeed: number,
        contactDamage: number,
        scoreReward: number,
        goldReward: number,
        scaleMultiplier: number,
        tintColor: Color,
    ): EnemySpawnRuntimeConfig {
        return {
            label,
            prefab,
            weight,
            enemyTypeName: label,
            maxHp,
            moveSpeed,
            contactDamage,
            scoreReward,
            goldReward,
            scaleMultiplier,
            tintColor,
        };
    }

    private getWaveSpawnInterval(round: number, wave: number): number {
        const baseInterval = wave === 1 ? 1.15 : (wave === 2 ? 0.95 : 0.75);
        return Math.max(0.45, baseInterval - Math.max(0, round - 1) * 0.06);
    }

    private getWaveMaxEnemies(round: number, wave: number): number {
        const baseMax = wave === 1 ? 10 : (wave === 2 ? 14 : 18);
        return Math.min(70, baseMax + Math.max(0, round - 1) * 4);
    }

    private getBossHpForRound(round: number): number {
        return Math.round(this.bossBaseHp * (1 + Math.max(0, round - 1) * this.bossHpGrowthPerRound));
    }

    private pickBossSpawnWorldPosition(playerNode: Node): Vec3 {
        const playerWorld = new Vec3();
        playerNode.getWorldPosition(playerWorld);
        const angle = randomRange(0, Math.PI * 2);
        return new Vec3(
            playerWorld.x + Math.cos(angle) * this.bossSpawnDistance,
            playerWorld.y + Math.sin(angle) * this.bossSpawnDistance,
            playerWorld.z,
        );
    }

    private emitWaveChanged() {
        GameEvents.emitRunWaveChanged({
            round: this.currentRound,
            wave: this.currentWave,
            totalWaves: this.totalWavesPerRound,
            isResting: this.isResting,
            isBossActive: this.isBossActive,
        });
    }

    private ensureDropManager() {
        this.getDropManager().activateRuntime();
    }

    private getDropManager(): DropManager {
        const scene = director.getScene();
        const manager = this.getComponent(DropManager)
            || (scene ? this.findComponentInChildren(scene, DropManager) : null)
            || this.node.addComponent(DropManager);
        manager.activateRuntime();
        return manager;
    }

    private findSceneReferencesIfNeeded() {
        if (this.enemySpawner) {
            return;
        }

        const scene = director.getScene();
        if (!scene) {
            return;
        }

        this.enemySpawner = this.enemySpawner || this.findComponentInChildren(scene, EnemySpawner);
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
