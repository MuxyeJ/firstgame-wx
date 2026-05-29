import { _decorator, Component } from 'cc';
import { GameContext } from './GameContext';
import { EnemyKilledEvent, GameEvents } from './GameEvents';
const { ccclass, property } = _decorator;

@ccclass('RunState')
export class RunState extends Component {
    private static _primary: RunState | null = null;

    @property
    public baseLevelScore = 10;

    @property
    public levelScoreGrowth = 5;

    public killCount = 0;
    public killScore = 0;
    public gold = 0;
    public elapsedTime = 0;
    public level = 1;
    public levelProgress = 0;
    public nextLevelScore = 10;

    public goldMultiplier = 1;

    private _isLevelUpPending = false;

    private _timeNotifyTimer = 0;

    onLoad() {
        if (RunState._primary && RunState._primary !== this) {
            this.enabled = false;
            return;
        }

        RunState._primary = this;
        this.resetRun();
        GameContext.registerRunState(this);
    }

    onEnable() {
        if (RunState._primary && RunState._primary !== this) {
            this.enabled = false;
            return;
        }

        GameEvents.onEnemyKilled(this.onEnemyKilled, this);
    }

    onDisable() {
        GameEvents.offEnemyKilled(this.onEnemyKilled, this);
        if (RunState._primary === this) {
            RunState._primary = null;
        }
    }

    update(deltaTime: number) {
        if (GameContext.isGameOver || GameContext.isRunPaused) {
            return;
        }

        this.elapsedTime += deltaTime;
        this._timeNotifyTimer += deltaTime;

        if (this._timeNotifyTimer >= 0.2) {
            this._timeNotifyTimer = 0;
            GameEvents.emitRunTimeChanged(this);
        }
    }

    public resetRun() {
        this.killCount = 0;
        this.killScore = 0;
        this.gold = 0;
        this.elapsedTime = 0;
        this.level = 1;
        this.levelProgress = 0;
        this.nextLevelScore = this.getRequiredScoreForLevel(this.level);
        this.goldMultiplier = 1;
        this._isLevelUpPending = false;
        this._timeNotifyTimer = 0;
        GameEvents.emitRunStatsChanged(this);
        GameEvents.emitRunTimeChanged(this);
    }

    public completeLevelUp() {
        if (!this._isLevelUpPending) {
            return;
        }

        this._isLevelUpPending = false;
        this.level += 1;
        this.levelProgress = Math.max(0, this.levelProgress - this.nextLevelScore);
        this.nextLevelScore = this.getRequiredScoreForLevel(this.level);
        GameEvents.emitRunStatsChanged(this);
        this.checkLevelUpReady();
    }

    public addGoldMultiplier(amount: number) {
        this.goldMultiplier = Math.max(0, this.goldMultiplier + amount);
        GameEvents.emitRunStatsChanged(this);
    }

    public addGold(amount: number) {
        const finalAmount = Math.max(0, Math.ceil(amount * this.goldMultiplier));
        if (finalAmount <= 0) {
            return;
        }

        this.gold += finalAmount;
        GameEvents.emitRunStatsChanged(this);
    }

    private onEnemyKilled(event: EnemyKilledEvent) {
        this.killCount += 1;
        const scoreReward = Math.max(0, event.scoreReward);
        this.killScore += scoreReward;
        this.levelProgress += scoreReward;
        GameEvents.emitRunStatsChanged(this);
        this.checkLevelUpReady();
    }

    private checkLevelUpReady() {
        if (this._isLevelUpPending || GameContext.isGameOver) {
            return;
        }

        if (this.levelProgress < this.nextLevelScore) {
            return;
        }

        this._isLevelUpPending = true;
        GameEvents.emitRunLevelUpReady({
            runState: this,
            level: this.level,
            progress: this.levelProgress,
            required: this.nextLevelScore,
        });
    }

    private getRequiredScoreForLevel(level: number): number {
        return Math.max(1, this.baseLevelScore + Math.max(0, level - 1) * this.levelScoreGrowth);
    }
}
