import { _decorator, Component, Vec3 } from 'cc';
import { Enemy } from './Enemy';
import { GameContext } from './GameContext';
import { GameEvents } from './GameEvents';
const { ccclass, property } = _decorator;

type BossDashState = 'idle' | 'prepare' | 'dash';

@ccclass('BossEnemy')
export class BossEnemy extends Component {
    @property
    public bossName = '潮流兔首领';

    @property
    public dashPrepareTime = 0.65;

    @property
    public dashDuration = 0.42;

    @property
    public dashCooldown = 3;

    @property
    public dashSpeed = 520;

    @property
    public dashDamage = 18;

    @property
    public dashHitRadius = 135;

    private _enemy: Enemy | null = null;
    private _round = 1;
    private _isActiveBoss = false;
    private _killedEventEmitted = false;
    private _lastHp = -1;
    private _dashState: BossDashState = 'idle';
    private _stateTimer = 0;
    private _cooldownTimer = 0;
    private _hasHitPlayerThisDash = false;
    private readonly _selfWorldPosition = new Vec3();
    private readonly _playerWorldPosition = new Vec3();
    private readonly _dashDirection = new Vec3(1, 0, 0);
    private readonly _nextPosition = new Vec3();

    onLoad() {
        this._enemy = this.getComponent(Enemy);
    }

    onEnable() {
        this._enemy = this._enemy || this.getComponent(Enemy);
    }

    update(deltaTime: number) {
        if (!this._isActiveBoss || !this._enemy) {
            return;
        }

        if (this._enemy.isDead) {
            this.emitBossKilledOnce();
            return;
        }

        this.emitHpChangedIfNeeded();
        if (GameContext.isGameOver || GameContext.isRunPaused) {
            return;
        }

        this.updateDash(deltaTime);
    }

    public activateBoss(round: number) {
        this._enemy = this._enemy || this.getComponent(Enemy);
        if (!this._enemy) {
            console.warn('BossEnemy 需要和 Enemy 挂在同一个节点上。');
            return;
        }

        this._round = Math.max(1, round);
        this._isActiveBoss = true;
        this._killedEventEmitted = false;
        this._dashState = 'idle';
        this._stateTimer = 0;
        this._cooldownTimer = Math.max(0.8, this.dashCooldown);
        this._lastHp = -1;
        this.emitHpChangedIfNeeded();

        GameEvents.emitBossSpawned({
            bossNodeName: this.node.name,
            round: this._round,
            enemy: this._enemy,
            hp: this._enemy.hp,
            maxHp: this._enemy.maxHp,
        });
    }

    private updateDash(deltaTime: number) {
        if (!GameContext.playerNode || !GameContext.playerStats || GameContext.playerStats.isDead) {
            return;
        }

        if (this._dashState === 'prepare') {
            this._stateTimer -= deltaTime;
            if (this._stateTimer <= 0) {
                this.startDash();
            }
            return;
        }

        if (this._dashState === 'dash') {
            this.updateDashMove(deltaTime);
            return;
        }

        this._cooldownTimer -= deltaTime;
        if (this._cooldownTimer <= 0) {
            this.prepareDash();
        }
    }

    private prepareDash() {
        this._dashState = 'prepare';
        this._stateTimer = Math.max(0.05, this.dashPrepareTime);
        this.captureDirectionToPlayer();
    }

    private startDash() {
        this._dashState = 'dash';
        this._stateTimer = Math.max(0.05, this.dashDuration);
        this._hasHitPlayerThisDash = false;
        this.captureDirectionToPlayer();
    }

    private updateDashMove(deltaTime: number) {
        this._stateTimer -= deltaTime;
        const moveTime = Math.min(deltaTime, Math.max(0, this._stateTimer + deltaTime));
        this._nextPosition.set(this.node.position);
        this._nextPosition.x += this._dashDirection.x * this.dashSpeed * moveTime;
        this._nextPosition.y += this._dashDirection.y * this.dashSpeed * moveTime;
        this.node.setPosition(this._nextPosition);
        this.tryDashHitPlayer();

        if (this._stateTimer <= 0) {
            this._dashState = 'idle';
            this._cooldownTimer = Math.max(0.1, this.dashCooldown);
        }
    }

    private captureDirectionToPlayer() {
        if (!GameContext.playerNode) {
            return;
        }

        this.node.getWorldPosition(this._selfWorldPosition);
        GameContext.playerNode.getWorldPosition(this._playerWorldPosition);
        Vec3.subtract(this._dashDirection, this._playerWorldPosition, this._selfWorldPosition);
        if (this._dashDirection.lengthSqr() <= 0.001) {
            this._dashDirection.set(1, 0, 0);
            return;
        }

        this._dashDirection.normalize();
    }

    private tryDashHitPlayer() {
        if (this._hasHitPlayerThisDash || !GameContext.playerNode || !GameContext.playerStats || GameContext.playerStats.isDead) {
            return;
        }

        this.node.getWorldPosition(this._selfWorldPosition);
        GameContext.playerNode.getWorldPosition(this._playerWorldPosition);
        if (Vec3.squaredDistance(this._selfWorldPosition, this._playerWorldPosition) > this.dashHitRadius * this.dashHitRadius) {
            return;
        }

        this._hasHitPlayerThisDash = true;
        GameContext.playerStats.takeDamage(this.dashDamage);
    }

    private emitHpChangedIfNeeded() {
        if (!this._enemy || this._enemy.hp === this._lastHp) {
            return;
        }

        this._lastHp = this._enemy.hp;
        GameEvents.emitBossHpChanged({
            round: this._round,
            hp: Math.max(0, this._enemy.hp),
            maxHp: this._enemy.maxHp,
        });
    }

    private emitBossKilledOnce() {
        if (this._killedEventEmitted || !this._enemy) {
            return;
        }

        this._killedEventEmitted = true;
        GameEvents.emitBossKilled({
            bossNodeName: this.node.name,
            round: this._round,
            enemy: this._enemy,
        });
    }
}
