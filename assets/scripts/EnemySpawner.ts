import { _decorator, Color, Component, Enum, instantiate, Node, Prefab, randomRange, Vec3 } from 'cc';
import { Enemy, EnemySpawnTuning } from './Enemy';
import { GameContext } from './GameContext';
import { GameEvents } from './GameEvents';
const { ccclass, property } = _decorator;

export enum EnemySpawnMode {
    AroundPlayer = 0,
    RandomInMap = 1,
}
Enum(EnemySpawnMode);

@ccclass('EnemySpawnConfig')
export class EnemySpawnConfig {
    @property
    public label = 'Enemy';

    @property(Prefab)
    public prefab: Prefab | null = null;

    @property
    public weight = 1;

    @property
    public enemyTypeName = '普通鸭子';

    @property
    public maxHp = 24;

    @property
    public moveSpeed = 150;

    @property
    public contactDamage = 8;

    @property
    public scoreReward = 1;

    @property
    public goldReward = 1;

    @property
    public scaleMultiplier = 1;

    @property
    public useTintColor = false;

    @property(Color)
    public tintColor = new Color(255, 255, 255, 255);
}

export interface EnemySpawnRuntimeConfig extends EnemySpawnTuning {
    label: string;
    prefab: Prefab | null;
    weight: number;
}

@ccclass('EnemySpawner')
export class EnemySpawner extends Component {
    @property(Prefab)
    public enemyPrefab: Prefab | null = null;

    @property({ type: [EnemySpawnConfig] })
    public enemyConfigs: EnemySpawnConfig[] = [];

    @property(Node)
    public player: Node | null = null;

    @property(Node)
    public enemyParent: Node | null = null;

    @property
    public spawnInterval = 1;

    @property({ type: Enum(EnemySpawnMode) })
    public spawnMode = EnemySpawnMode.RandomInMap;

    @property
    public mapWidth = 3000;

    @property
    public mapHeight = 5000;

    @property
    public minSpawnDistance = 450;

    @property
    public maxSpawnDistance = 650;

    @property
    public maxEnemies = 12;

    @property
    public maxEnemiesLimit = 70;

    @property
    public maxEnemiesGrowthInterval = 10;

    @property
    public maxEnemiesGrowthAmount = 5;

    @property
    public debugLogSpawn = false;

    @property
    public useInternalWaveSchedule = true;

    @property
    public waveDuration = 20;

    @property
    public restDuration = 8;

    @property
    public totalWavesPerRound = 3;

    private _spawnTimer = 0;
    private _elapsedTime = 0;
    private _waveTimer = 0;
    private _currentRound = 1;
    private _currentWave = 1;
    private _isResting = false;
    private _externalWaveControlled = false;
    private _playerWorldPosition = new Vec3();
    private _spawnWorldPosition = new Vec3();
    private _runtimeConfigs: EnemySpawnRuntimeConfig[] | null = null;

    start() {
        if (this.useInternalWaveSchedule && !this._externalWaveControlled) {
            this.startInternalWave(1, 1);
        }
    }

    update(deltaTime: number) {
        if (!this.hasSpawnPrefab() || !this.player || GameContext.isGameOver || GameContext.isRunPaused) {
            return;
        }

        this._elapsedTime += deltaTime;
        this.updateInternalWave(deltaTime);
        if (this._isResting) {
            return;
        }

        this._spawnTimer += deltaTime;
        if (this._spawnTimer < this.spawnInterval) {
            return;
        }

        this._spawnTimer = 0;
        this.spawnEnemy();
    }

    private spawnEnemy() {
        const currentMaxEnemies = this.getCurrentMaxEnemies();
        const spawnConfig = this.pickSpawnConfig();
        const prefab = spawnConfig ? spawnConfig.prefab : this.enemyPrefab;

        if (!prefab || !this.player || GameContext.isGameOver || Enemy.activeEnemies.length >= currentMaxEnemies) {
            return;
        }

        const enemyNode = instantiate(prefab);
        const enemy = enemyNode.getComponent(Enemy);

        this.pickSpawnWorldPosition();

        const parent = this.enemyParent || this.player.parent || this.node.parent || this.node;
        parent.addChild(enemyNode);
        enemyNode.setWorldPosition(this._spawnWorldPosition);

        if (enemy) {
            this.applySpawnConfig(enemy, spawnConfig);
            enemy.setup(this.player);
        }

        if (this.debugLogSpawn) {
            const label = spawnConfig ? spawnConfig.label : 'Default';
            console.log(
                `Spawn ${label} at (${Math.round(this._spawnWorldPosition.x)}, ${Math.round(this._spawnWorldPosition.y)}), has Enemy: ${!!enemy}, active: ${Enemy.activeEnemies.length}/${currentMaxEnemies}`,
            );
        }
    }

    public setSpawnConfigs(configs: readonly EnemySpawnRuntimeConfig[]) {
        this._externalWaveControlled = true;
        this._runtimeConfigs = configs
            .filter((config) => !!config.prefab && config.weight > 0)
            .map((config) => ({ ...config }));
        this._spawnTimer = 0;
    }

    public clearSpawnConfigs() {
        this._externalWaveControlled = true;
        this._runtimeConfigs = [];
        this._spawnTimer = 0;
    }

    public setSpawnInterval(interval: number) {
        this.spawnInterval = Math.max(0.1, interval);
        this._spawnTimer = 0;
    }

    public setMaxEnemies(maxEnemies: number) {
        this.maxEnemies = Math.max(0, Math.floor(maxEnemies));
        this.maxEnemiesLimit = Math.max(this.maxEnemies, this.maxEnemiesLimit);
    }

    public resetSpawnerForNewRun() {
        this._spawnTimer = 0;
        this._elapsedTime = 0;
        this._waveTimer = 0;
        this._currentRound = 1;
        this._currentWave = 1;
        this._isResting = false;
        this._runtimeConfigs = null;
        this._externalWaveControlled = false;

        if (this.useInternalWaveSchedule) {
            this.startInternalWave(1, 1);
        }
    }

    private pickSpawnWorldPosition() {
        if (!this.player) {
            this._spawnWorldPosition.set(0, 0, 0);
            return;
        }

        this.player.getWorldPosition(this._playerWorldPosition);

        if (this.spawnMode === EnemySpawnMode.RandomInMap) {
            this.pickRandomMapPosition();
            return;
        }

        const angle = randomRange(0, Math.PI * 2);
        const distance = randomRange(this.minSpawnDistance, this.maxSpawnDistance);
        this._spawnWorldPosition.set(
            this._playerWorldPosition.x + Math.cos(angle) * distance,
            this._playerWorldPosition.y + Math.sin(angle) * distance,
            this._playerWorldPosition.z,
        );
    }

    private pickRandomMapPosition() {
        const halfWidth = this.mapWidth * 0.5;
        const halfHeight = this.mapHeight * 0.5;
        const minDistanceSqr = this.minSpawnDistance * this.minSpawnDistance;
        const maxAttempts = 10;

        for (let i = 0; i < maxAttempts; i += 1) {
            this._spawnWorldPosition.set(
                randomRange(-halfWidth, halfWidth),
                randomRange(-halfHeight, halfHeight),
                this._playerWorldPosition.z,
            );

            if (Vec3.squaredDistance(this._spawnWorldPosition, this._playerWorldPosition) >= minDistanceSqr) {
                return;
            }
        }

        const angle = randomRange(0, Math.PI * 2);
        const distance = Math.max(this.minSpawnDistance, Math.min(halfWidth, halfHeight) * 0.5);
        this._spawnWorldPosition.set(
            this._playerWorldPosition.x + Math.cos(angle) * distance,
            this._playerWorldPosition.y + Math.sin(angle) * distance,
            this._playerWorldPosition.z,
        );
    }

    private hasSpawnPrefab(): boolean {
        if (this._runtimeConfigs) {
            return this._runtimeConfigs.some((config) => !!config.prefab && config.weight > 0);
        }

        if (this.enemyPrefab) {
            return true;
        }

        return this.enemyConfigs.some((config) => !!config.prefab && config.weight > 0);
    }

    private pickSpawnConfig(): EnemySpawnRuntimeConfig | EnemySpawnConfig | null {
        if (this._runtimeConfigs) {
            return this.pickWeightedConfig(this._runtimeConfigs);
        }

        let totalWeight = 0;
        for (const config of this.enemyConfigs) {
            if (config.prefab && config.weight > 0) {
                totalWeight += config.weight;
            }
        }

        if (totalWeight <= 0) {
            return null;
        }

        let roll = randomRange(0, totalWeight);
        for (const config of this.enemyConfigs) {
            if (!config.prefab || config.weight <= 0) {
                continue;
            }

            roll -= config.weight;
            if (roll <= 0) {
                return config;
            }
        }

        return null;
    }

    private pickWeightedConfig(configs: readonly EnemySpawnRuntimeConfig[]): EnemySpawnRuntimeConfig | null {
        let totalWeight = 0;
        for (const config of configs) {
            if (config.prefab && config.weight > 0) {
                totalWeight += config.weight;
            }
        }

        if (totalWeight <= 0) {
            return null;
        }

        let roll = randomRange(0, totalWeight);
        for (const config of configs) {
            if (!config.prefab || config.weight <= 0) {
                continue;
            }

            roll -= config.weight;
            if (roll <= 0) {
                return config;
            }
        }

        return null;
    }

    private getCurrentMaxEnemies(): number {
        if (this.useInternalWaveSchedule && !this._externalWaveControlled) {
            return Math.min(this.maxEnemies, this.maxEnemiesLimit);
        }

        if (this.maxEnemiesGrowthInterval <= 0) {
            return Math.min(this.maxEnemies, this.maxEnemiesLimit);
        }

        const growthSteps = Math.floor(this._elapsedTime / this.maxEnemiesGrowthInterval);
        return Math.min(this.maxEnemies + growthSteps * this.maxEnemiesGrowthAmount, this.maxEnemiesLimit);
    }

    private applySpawnConfig(enemy: Enemy | null, config: EnemySpawnRuntimeConfig | EnemySpawnConfig | null) {
        if (!enemy || !config) {
            return;
        }

        enemy.applySpawnTuning({
            enemyTypeName: config.enemyTypeName,
            maxHp: config.maxHp,
            moveSpeed: config.moveSpeed,
            contactDamage: config.contactDamage,
            scoreReward: config.scoreReward,
            goldReward: config.goldReward,
            scaleMultiplier: config.scaleMultiplier,
            tintColor: config instanceof EnemySpawnConfig && !config.useTintColor ? null : config.tintColor,
        });
    }

    private updateInternalWave(deltaTime: number) {
        if (!this.useInternalWaveSchedule || this._externalWaveControlled) {
            return;
        }

        this._waveTimer += deltaTime;
        if (this._isResting) {
            if (this._waveTimer >= this.restDuration) {
                this.startInternalWave(this._currentRound + 1, 1);
            }
            return;
        }

        if (this._waveTimer < this.waveDuration) {
            return;
        }

        if (this._currentWave >= this.totalWavesPerRound) {
            this.enterInternalRest();
            return;
        }

        this.startInternalWave(this._currentRound, this._currentWave + 1);
    }

    private startInternalWave(round: number, wave: number) {
        this._currentRound = Math.max(1, round);
        this._currentWave = Math.max(1, Math.min(wave, this.totalWavesPerRound));
        this._isResting = false;
        this._waveTimer = 0;
        this._spawnTimer = 0;
        this._runtimeConfigs = this.createInternalWaveConfigs(this._currentRound, this._currentWave);
        this.spawnInterval = this.getInternalWaveSpawnInterval(this._currentRound, this._currentWave);
        this.maxEnemies = this.getInternalWaveMaxEnemies(this._currentRound, this._currentWave);

        GameEvents.emitRunWaveChanged({
            round: this._currentRound,
            wave: this._currentWave,
            totalWaves: this.totalWavesPerRound,
            isResting: false,
        });
    }

    private enterInternalRest() {
        this._isResting = true;
        this._waveTimer = 0;
        this._spawnTimer = 0;
        this._runtimeConfigs = null;

        GameEvents.emitRunRestStarted({
            round: this._currentRound,
            completedWave: this._currentWave,
            restDuration: this.restDuration,
        });
        GameEvents.emitRunWaveChanged({
            round: this._currentRound,
            wave: this._currentWave,
            totalWaves: this.totalWavesPerRound,
            isResting: true,
        });
    }

    private createInternalWaveConfigs(round: number, wave: number): EnemySpawnRuntimeConfig[] {
        const hpBonus = Math.max(0, round - 1) * 4;
        const damageBonus = Math.max(0, round - 1);
        const normal = this.createInternalConfig('普通鸭子', 10, 24 + hpBonus, 150, 8 + damageBonus, 1, 1, 1, new Color(255, 255, 255, 255));
        const fast = this.createInternalConfig('快速鸭子', 3, 16 + hpBonus, 210, 6 + damageBonus, 1, 1, 0.82, new Color(180, 245, 255, 255));
        const big = this.createInternalConfig('发光大鸭', 2, 48 + hpBonus * 2, 105, 12 + damageBonus, 2, 2, 1.25, new Color(255, 230, 150, 255));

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

    private createInternalConfig(
        label: string,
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
            prefab: this.enemyPrefab,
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

    private getInternalWaveSpawnInterval(round: number, wave: number): number {
        const baseInterval = wave === 1 ? 1.15 : (wave === 2 ? 0.95 : 0.75);
        return Math.max(0.45, baseInterval - Math.max(0, round - 1) * 0.06);
    }

    private getInternalWaveMaxEnemies(round: number, wave: number): number {
        const baseMax = wave === 1 ? 10 : (wave === 2 ? 14 : 18);
        return Math.min(70, baseMax + Math.max(0, round - 1) * 4);
    }
}
