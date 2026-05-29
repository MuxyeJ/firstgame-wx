import { _decorator, Component, EventKeyboard, input, Input, KeyCode, Node, SpriteFrame, Vec3 } from 'cc';
import { Enemy } from './Enemy';
import { FrameAnimator } from './FrameAnimator';
import { GameContext } from './GameContext';
import { GameEvents, PlayerMoveEvent } from './GameEvents';
import { PlayerStats } from './PlayerStats';
const { ccclass, property } = _decorator;

@ccclass('AutoAttack')
export class AutoAttack extends Component {
    @property
    public attackInterval = 0.8;

    @property
    public enableAutoAttack = true;

    @property
    public enableKeyboardAttack = true;

    @property
    public attackRange = 120;

    @property
    public showSlashWhenNoTarget = true;

    @property(Node)
    public slashEffect: Node | null = null;

    @property([SpriteFrame])
    public slashFrames: SpriteFrame[] = [];

    @property
    public slashFps = 18;

    @property
    public slashOffsetDistance = 95;

    @property
    public slashHitRadius = 110;

    @property
    public slashDamageDelay = 0.08;

    @property
    public slashDamageBonus = 0;

    @property
    public enemyDamageBonus = 0;

    @property
    public enableBurn = false;

    @property
    public burnDamagePerTick = 2;

    @property
    public burnDuration = 2;

    @property
    public burnTickInterval = 0.5;

    @property
    public enableSlow = false;

    @property
    public slowMultiplier = 0.55;

    @property
    public slowDuration = 1.2;

    @property
    public slashKnockbackBonus = 0;

    @property
    public slashEffectScale = 1;

    @property
    public slashFacesRightByDefault = true;

    private _playerStats: PlayerStats | null = null;
    private _slashAnimator: FrameAnimator | null = null;
    private _attackTimer = 0;
    private _cooldownTimer = 0;
    private _effectTimer = 0;
    private _playerWorldPosition = new Vec3();
    private _enemyWorldPosition = new Vec3();
    private _slashWorldPosition = new Vec3();
    private _pendingSlashWorldPosition = new Vec3();
    private _pendingPlayerWorldPosition = new Vec3();
    private _attackDirection = new Vec3(1, 0, 0);
    private _lastFacingDirection = new Vec3(1, 0, 0);

    onLoad() {
        this._playerStats = this.getComponent(PlayerStats);
        if (this.slashEffect && this.slashEffect.getComponent(Enemy)) {
            console.warn('AutoAttack.slashEffect should be a visual effect node, not an Enemy node.');
            this.slashEffect = null;
        }
        this._slashAnimator = this.slashEffect ? this.slashEffect.getComponent(FrameAnimator) : null;
        this.hideSlashEffect();
    }

    onEnable() {
        GameEvents.onPlayerMoveChanged(this.onPlayerMoveChanged, this);
        if (this.enableKeyboardAttack) {
            input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        }
    }

    onDisable() {
        GameEvents.offPlayerMoveChanged(this.onPlayerMoveChanged, this);
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
    }

    update(deltaTime: number) {
        if (this._playerStats && this._playerStats.isDead) {
            return;
        }

        if (GameContext.isRunPaused) {
            return;
        }

        if (this._cooldownTimer > 0) {
            this._cooldownTimer -= deltaTime;
        }

        this.updateSlashEffect(deltaTime);

        if (!this.enableAutoAttack) {
            return;
        }

        this._attackTimer += deltaTime;
        if (this._attackTimer < this.attackInterval) {
            return;
        }

        this._attackTimer = 0;
        this.attackNow();
    }

    public attackNow() {
        if (GameContext.isRunPaused || this._cooldownTimer > 0) {
            return;
        }

        if (!this._playerStats) {
            console.warn('AutoAttack needs PlayerStats on the same node.');
            return;
        }

        if (this._playerStats.isDead) {
            return;
        }

        const rangeSqr = this.attackRange * this.attackRange;
        this.node.getWorldPosition(this._playerWorldPosition);

        const enemies = Enemy.activeEnemies.slice();
        const target = this.findNearestEnemyInRange(enemies, rangeSqr);
        this.updateAttackDirection(target);
        this.updateSlashWorldPosition();

        if (!this.hasEnemyInSlashArea(enemies) && !this.showSlashWhenNoTarget) {
            return;
        }

        this.showSlashEffect();
        this.queueSlashDamage();
        GameEvents.emitPlayerAttack({
            attackRange: this.attackRange,
            attackInterval: this.attackInterval,
        });
        this._cooldownTimer = this.attackInterval;
    }

    public resetForNewRun() {
        this.unschedule(this.applyQueuedSlashDamage);
        this._playerStats = this.getComponent(PlayerStats);
        this._attackTimer = 0;
        this._cooldownTimer = 0;
        this._effectTimer = 0;
        this._attackDirection.set(1, 0, 0);
        this._lastFacingDirection.set(1, 0, 0);
        this.hideSlashEffect();
    }

    private queueSlashDamage() {
        this._pendingSlashWorldPosition.set(this._slashWorldPosition);
        this._pendingPlayerWorldPosition.set(this._playerWorldPosition);
        this.unschedule(this.applyQueuedSlashDamage);

        if (this.slashDamageDelay <= 0) {
            this.applyQueuedSlashDamage();
            return;
        }

        this.scheduleOnce(this.applyQueuedSlashDamage, this.slashDamageDelay);
    }

    private applyQueuedSlashDamage = () => {
        if (!this._playerStats || this._playerStats.isDead) {
            return;
        }

        const damage = this._playerStats.attackDamage + this.slashDamageBonus + this.enemyDamageBonus;
        const enemies = Enemy.activeEnemies.slice();
        for (const enemy of enemies) {
            if (this.isEnemyInSlashArea(enemy, this._pendingSlashWorldPosition)) {
                enemy.takeDamage(damage, this._pendingPlayerWorldPosition, this.slashKnockbackBonus);
                if (this.enableBurn) {
                    enemy.applyBurn(this.burnDamagePerTick, this.burnDuration, this.burnTickInterval);
                }
                if (this.enableSlow) {
                    enemy.applySlow(this.slowMultiplier, this.slowDuration);
                }
            }
        }
    };

    private hasEnemyInSlashArea(enemies: Enemy[]) {
        for (const enemy of enemies) {
            if (this.isEnemyInSlashArea(enemy, this._slashWorldPosition)) {
                return true;
            }
        }

        return false;
    }

    private isEnemyInSlashArea(enemy: Enemy, slashWorldPosition: Vec3) {
        if (enemy.isDead || !enemy.node.activeInHierarchy) {
            return false;
        }

        enemy.node.getWorldPosition(this._enemyWorldPosition);
        return Vec3.squaredDistance(slashWorldPosition, this._enemyWorldPosition) <= this.slashHitRadius * this.slashHitRadius;
    }

    private showSlashEffect() {
        if (!this.slashEffect) {
            return;
        }

        this.slashEffect.active = true;
        this.slashEffect.setWorldPosition(this._slashWorldPosition);
        this.applySlashFacing();
        const frames = this.slashFrames.length > 0 ? this.slashFrames : (this._slashAnimator ? this._slashAnimator.frames : []);
        if (this._slashAnimator && frames.length > 0) {
            this._effectTimer = frames.length / Math.max(1, this.slashFps);
            this._slashAnimator.playFrames(frames, false, this.slashFps, () => {
                this.hideSlashEffect();
            }, true);
            return;
        }

        this._effectTimer = 0.12;
    }

    private applySlashFacing() {
        if (!this.slashEffect) {
            return;
        }

        const attackAngle = Math.atan2(this._attackDirection.y, this._attackDirection.x) * 180 / Math.PI;
        const isFacingLeft = this._attackDirection.x < -0.01;
        const shouldFlipForLeft = this.slashFacesRightByDefault ? isFacingLeft : !isFacingLeft;

        if (shouldFlipForLeft) {
            this.slashEffect.setRotationFromEuler(0, 0, 0);
            this.slashEffect.setScale(this.slashEffectScale, -this.slashEffectScale, 1);
            return;
        }

        this.slashEffect.setRotationFromEuler(0, 0, attackAngle);
        this.slashEffect.setScale(this.slashEffectScale, this.slashEffectScale, 1);
    }

    private updateSlashEffect(deltaTime: number) {
        if (!this.slashEffect || !this.slashEffect.active) {
            return;
        }

        this._effectTimer -= deltaTime;
        if (this._effectTimer <= 0) {
            this.hideSlashEffect();
        }
    }

    private hideSlashEffect() {
        if (this.slashEffect) {
            this.slashEffect.active = false;
        }
    }

    private onPlayerMoveChanged(event: PlayerMoveEvent) {
        if (!event.isMoving || Math.abs(event.directionX) + Math.abs(event.directionY) <= 0.01) {
            return;
        }

        this._lastFacingDirection.set(event.directionX, event.directionY, 0);
        this._lastFacingDirection.normalize();
    }

    private onKeyDown(event: EventKeyboard) {
        if (event.keyCode !== KeyCode.SPACE && event.keyCode !== KeyCode.KEY_J) {
            return;
        }

        this.attackNow();
    }

    private findNearestEnemyInRange(enemies: Enemy[], rangeSqr: number): Enemy | null {
        let nearest: Enemy | null = null;
        let nearestDistanceSqr = Number.MAX_VALUE;

        for (const enemy of enemies) {
            if (enemy.isDead || !enemy.node.activeInHierarchy) {
                continue;
            }

            enemy.node.getWorldPosition(this._enemyWorldPosition);
            const distanceSqr = Vec3.squaredDistance(this._playerWorldPosition, this._enemyWorldPosition);
            if (distanceSqr > rangeSqr || distanceSqr >= nearestDistanceSqr) {
                continue;
            }

            nearest = enemy;
            nearestDistanceSqr = distanceSqr;
        }

        return nearest;
    }

    private updateAttackDirection(target: Enemy | null) {
        if (target) {
            target.node.getWorldPosition(this._enemyWorldPosition);
            Vec3.subtract(this._attackDirection, this._enemyWorldPosition, this._playerWorldPosition);
        } else {
            this._attackDirection.set(this._lastFacingDirection);
        }

        if (this._attackDirection.lengthSqr() <= 0.001) {
            this._attackDirection.set(this._lastFacingDirection);
        }

        this._attackDirection.normalize();
    }

    private updateSlashWorldPosition() {
        this._slashWorldPosition.set(
            this._playerWorldPosition.x + this._attackDirection.x * this.slashOffsetDistance,
            this._playerWorldPosition.y + this._attackDirection.y * this.slashOffsetDistance,
            this._playerWorldPosition.z,
        );
    }
}
