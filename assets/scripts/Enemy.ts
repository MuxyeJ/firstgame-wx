import { _decorator, CircleCollider2D, Collider2D, Color, Component, Contact2DType, ERigidBody2DType, IPhysics2DContact, Node, RigidBody2D, Sprite, SpriteFrame, UITransform, Vec3 } from 'cc';
import { EnemyVisual } from './EnemyVisual';
import { FrameAnimator } from './FrameAnimator';
import { GameContext } from './GameContext';
import { GameEvents } from './GameEvents';
import { PlayerStats } from './PlayerStats';
const { ccclass, property } = _decorator;

export interface EnemySpawnTuning {
    enemyTypeName?: string;
    maxHp?: number;
    moveSpeed?: number;
    contactDamage?: number;
    scoreReward?: number;
    goldReward?: number;
    scaleMultiplier?: number;
    scaleXMultiplier?: number;
    scaleYMultiplier?: number;
    tintColor?: Color | null;
}

@ccclass('Enemy')
export class Enemy extends Component {
    public static activeEnemies: Enemy[] = [];

    @property
    public enemyTypeName = '普通鸭子';

    @property
    public maxHp = 24;

    @property
    public moveSpeed = 150;

    @property
    public contactDamage = 8;

    @property
    public contactInterval = 0.5;

    @property
    public attackRange = 115;

    @property
    public stopDistance = 90;

    @property
    public contactRadius = 45;

    @property
    public hitKnockbackDistance = 24;

    @property
    public hitKnockbackDuration = 0.08;

    @property
    public scoreReward = 1;

    @property
    public goldReward = 1;

    @property(Node)
    public player: Node | null = null;

    @property([SpriteFrame])
    public burnEffectFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public thunderEffectFrames: SpriteFrame[] = [];

    @property
    public burnEffectScale = 0.8;

    @property
    public burnEffectOffsetY = 22;

    @property
    public thunderEffectScale = 0.9;

    @property
    public thunderEffectOffsetY = 8;

    @property
    public statusEffectFramesPerSecond = 8;

    public hp = 0;
    public isDead = false;

    private _playerStats: PlayerStats | null = null;
    private _touchingPlayerStats: PlayerStats | null = null;
    private _contactTimer = 0;
    private _isAttacking = false;
    private _distanceToPlayerSqr = Number.MAX_VALUE;
    private _flashTimer = 0;
    private _collider: CircleCollider2D | null = null;
    private _sprite: Sprite | null = null;
    private _visual: EnemyVisual | null = null;
    private _defaultColor = new Color(255, 255, 255, 255);
    private _burnColor = new Color(255, 120, 40, 255);
    private _slowColor = new Color(120, 210, 255, 255);
    private _selfWorldPosition = new Vec3();
    private _playerWorldPosition = new Vec3();
    private _moveDirection = new Vec3();
    private _nextPosition = new Vec3();
    private _knockbackVelocity = new Vec3();
    private _knockbackTimer = 0;
    private _burnTimer = 0;
    private _burnTickTimer = 0;
    private _burnTickInterval = 0.5;
    private _burnDamagePerTick = 0;
    private _slowTimer = 0;
    private _slowMultiplier = 1;
    private _burnEffectNode: Node | null = null;
    private _burnEffectSprite: Sprite | null = null;
    private _burnEffectAnimator: FrameAnimator | null = null;
    private _thunderEffectNode: Node | null = null;
    private _thunderEffectSprite: Sprite | null = null;
    private _thunderEffectAnimator: FrameAnimator | null = null;

    onLoad() {
        this.hp = this.maxHp;
        this.isDead = false;
        this.ensurePhysicsBody();
        this._sprite = this.getComponent(Sprite) || this.getComponentInChildren(Sprite);
        this._visual = this.getComponent(EnemyVisual) || this.getComponentInChildren(EnemyVisual);
        this._collider = this.getComponent(CircleCollider2D);
        if (this._collider) {
            this._collider.radius = this.contactRadius;
            this._collider.sensor = true;
        }

        if (this._sprite) {
            this._defaultColor.set(this._sprite.color);
        }
    }

    onEnable() {
        if (Enemy.activeEnemies.indexOf(this) < 0) {
            Enemy.activeEnemies.push(this);
        }

        if (this._collider) {
            this._collider.on(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
            this._collider.on(Contact2DType.END_CONTACT, this.onEndContact, this);
        } else {
            console.warn('Enemy needs a CircleCollider2D for player contact damage.');
        }
    }

    onDisable() {
        const index = Enemy.activeEnemies.indexOf(this);
        if (index >= 0) {
            Enemy.activeEnemies.splice(index, 1);
        }

        if (this._collider) {
            this._collider.off(Contact2DType.BEGIN_CONTACT, this.onBeginContact, this);
            this._collider.off(Contact2DType.END_CONTACT, this.onEndContact, this);
        }

        this._touchingPlayerStats = null;
    }

    update(deltaTime: number) {
        if (this.isDead || GameContext.isRunPaused) {
            return;
        }

        this.updateFlash(deltaTime);
        this.updateBurn(deltaTime);
        this.updateSlow(deltaTime);
        this.updateStatusVisual();
        if (this.isDead) {
            return;
        }

        if (this.updateKnockback(deltaTime)) {
            return;
        }

        this.findPlayerIfNeeded();

        if (!this.player || !this._playerStats) {
            return;
        }

        if (!this.updateTargetVector()) {
            return;
        }

        if (this._distanceToPlayerSqr > this.stopDistance * this.stopDistance) {
            this.moveToPlayer(deltaTime);
            if (this._visual) {
                this._visual.playMove();
            }
        }

        this.tryAttackPlayer(deltaTime);
    }

    public setup(player: Node) {
        this.player = player;
        this._playerStats = player.getComponent(PlayerStats);
    }

    public applySpawnTuning(tuning: EnemySpawnTuning) {
        if (tuning.enemyTypeName) {
            this.enemyTypeName = tuning.enemyTypeName;
        }
        if (tuning.maxHp !== undefined && tuning.maxHp > 0) {
            this.maxHp = tuning.maxHp;
            this.hp = tuning.maxHp;
        }
        if (tuning.moveSpeed !== undefined && tuning.moveSpeed > 0) {
            this.moveSpeed = tuning.moveSpeed;
        }
        if (tuning.contactDamage !== undefined && tuning.contactDamage >= 0) {
            this.contactDamage = tuning.contactDamage;
        }
        if (tuning.scoreReward !== undefined && tuning.scoreReward >= 0) {
            this.scoreReward = tuning.scoreReward;
        }
        if (tuning.goldReward !== undefined && tuning.goldReward >= 0) {
            this.goldReward = tuning.goldReward;
        }
        if (tuning.scaleMultiplier !== undefined && tuning.scaleMultiplier > 0) {
            this.node.setScale(tuning.scaleMultiplier, tuning.scaleMultiplier, this.node.scale.z);
        }
        if (
            (tuning.scaleXMultiplier !== undefined && tuning.scaleXMultiplier > 0)
            || (tuning.scaleYMultiplier !== undefined && tuning.scaleYMultiplier > 0)
        ) {
            const scaleX = tuning.scaleXMultiplier !== undefined && tuning.scaleXMultiplier > 0 ? tuning.scaleXMultiplier : this.node.scale.x;
            const scaleY = tuning.scaleYMultiplier !== undefined && tuning.scaleYMultiplier > 0 ? tuning.scaleYMultiplier : this.node.scale.y;
            this.node.setScale(scaleX, scaleY, this.node.scale.z);
        }
        if (tuning.tintColor) {
            this.applyTintColor(tuning.tintColor);
        }
    }

    public takeDamage(damage: number, hitSourceWorldPosition: Vec3 | null = null, knockbackBonus = 0) {
        if (this.isDead || damage <= 0) {
            return;
        }

        this.hp -= damage;
        this.startKnockback(hitSourceWorldPosition, knockbackBonus);
        this.playHitFlash();
        if (this._visual) {
            this._visual.playHit();
        }

        if (this.hp <= 0) {
            this.die();
        }
    }

    public applyBurn(damagePerTick: number, duration: number, tickInterval = 0.5) {
        if (this.isDead || damagePerTick <= 0 || duration <= 0) {
            return;
        }

        this._burnDamagePerTick = Math.max(this._burnDamagePerTick, damagePerTick);
        this._burnTimer = Math.max(this._burnTimer, duration);
        this._burnTickInterval = Math.max(0.1, tickInterval);
        this._burnTickTimer = Math.min(this._burnTickTimer, 0.08);
        this.showBurnFlash();
        this.showBurnEffect();
    }

    public applySlow(speedMultiplier: number, duration: number) {
        if (this.isDead || speedMultiplier <= 0 || duration <= 0) {
            return;
        }

        this._slowMultiplier = Math.min(this._slowMultiplier, Math.max(0.1, speedMultiplier));
        this._slowTimer = Math.max(this._slowTimer, duration);
        this.showSlowFlash();
        this.showThunderEffect();
    }

    private findPlayerIfNeeded() {
        if (this.player && this._playerStats) {
            return;
        }

        if (GameContext.playerNode && GameContext.playerStats) {
            this.player = GameContext.playerNode;
            this._playerStats = GameContext.playerStats;
        }
    }

    private moveToPlayer(deltaTime: number) {
        if (this._moveDirection.lengthSqr() <= 0.001) {
            return;
        }

        this._moveDirection.normalize();
        this._nextPosition.set(this.node.position);
        const currentMoveSpeed = this.moveSpeed * this.getMoveSpeedMultiplier();
        this._nextPosition.x += this._moveDirection.x * currentMoveSpeed * deltaTime;
        this._nextPosition.y += this._moveDirection.y * currentMoveSpeed * deltaTime;
        this.node.setPosition(this._nextPosition);
    }

    private onBeginContact(selfCollider: Collider2D, otherCollider: Collider2D, contact: IPhysics2DContact | null) {
        const playerStats = otherCollider.getComponent(PlayerStats);
        if (!playerStats) {
            return;
        }

        this._touchingPlayerStats = playerStats;
        this._playerStats = playerStats;
        this.player = playerStats.node;
    }

    private onEndContact(selfCollider: Collider2D, otherCollider: Collider2D, contact: IPhysics2DContact | null) {
        const playerStats = otherCollider.getComponent(PlayerStats);
        if (playerStats && playerStats === this._touchingPlayerStats) {
            this._touchingPlayerStats = null;
        }
    }

    private tryAttackPlayer(deltaTime: number) {
        if (!this._playerStats || this._playerStats.isDead || this._isAttacking) {
            return;
        }

        this._contactTimer -= deltaTime;
        if (this._contactTimer > 0) {
            return;
        }

        if (this._distanceToPlayerSqr > this.attackRange * this.attackRange) {
            return;
        }

        this._contactTimer = this.contactInterval;
        this._isAttacking = true;

        if (this._visual) {
            this._visual.playAttack(() => {
                this.applyAttackDamage();
            });
            return;
        }

        this.applyAttackDamage();
    }

    private applyAttackDamage() {
        this._isAttacking = false;
        if (this.isDead || !this._playerStats || this._playerStats.isDead) {
            return;
        }

        if (!this.updateTargetVector()) {
            return;
        }

        if (this._distanceToPlayerSqr <= this.attackRange * this.attackRange) {
            this._playerStats.takeDamage(this.contactDamage);
        }
    }

    private updateTargetVector(): boolean {
        if (!this.player) {
            return false;
        }

        this.node.getWorldPosition(this._selfWorldPosition);
        this.player.getWorldPosition(this._playerWorldPosition);
        Vec3.subtract(this._moveDirection, this._playerWorldPosition, this._selfWorldPosition);
        this._distanceToPlayerSqr = this._moveDirection.lengthSqr();

        if (this._distanceToPlayerSqr > 0.001) {
            this._moveDirection.normalize();
        }

        if (this._visual) {
            this._visual.setFacingDirection(this._moveDirection.x);
        }

        return true;
    }

    private startKnockback(hitSourceWorldPosition: Vec3 | null, knockbackBonus = 0) {
        if (!hitSourceWorldPosition || this.hitKnockbackDistance <= 0 || this.hitKnockbackDuration <= 0) {
            return;
        }

        this.node.getWorldPosition(this._selfWorldPosition);
        Vec3.subtract(this._knockbackVelocity, this._selfWorldPosition, hitSourceWorldPosition);
        if (this._knockbackVelocity.lengthSqr() <= 0.001) {
            this._knockbackVelocity.set(this._moveDirection);
        }

        if (this._knockbackVelocity.lengthSqr() <= 0.001) {
            return;
        }

        this._knockbackVelocity.normalize();
        this._knockbackVelocity.multiplyScalar((this.hitKnockbackDistance + Math.max(0, knockbackBonus)) / this.hitKnockbackDuration);
        this._knockbackTimer = this.hitKnockbackDuration;
    }

    private updateKnockback(deltaTime: number): boolean {
        if (this._knockbackTimer <= 0) {
            return false;
        }

        const moveTime = Math.min(deltaTime, this._knockbackTimer);
        this._knockbackTimer -= deltaTime;
        this._nextPosition.set(this.node.position);
        this._nextPosition.x += this._knockbackVelocity.x * moveTime;
        this._nextPosition.y += this._knockbackVelocity.y * moveTime;
        this.node.setPosition(this._nextPosition);
        return true;
    }

    private playHitFlash() {
        if (!this._sprite) {
            return;
        }

        this._sprite.color = new Color(255, 80, 80, 255);
        this._flashTimer = 0.08;
    }

    private updateFlash(deltaTime: number) {
        if (!this._sprite || this._flashTimer <= 0) {
            return;
        }

        this._flashTimer -= deltaTime;
        if (this._flashTimer <= 0) {
            this._sprite.color = this._defaultColor;
        }
    }

    private updateSlow(deltaTime: number) {
        if (this._slowTimer <= 0) {
            return;
        }

        this._slowTimer -= deltaTime;
        if (this._slowTimer <= 0) {
            this._slowMultiplier = 1;
            this.hideThunderEffect();
            if (this._flashTimer <= 0 && this._sprite && this._burnTimer <= 0) {
                this._sprite.color = this._defaultColor;
            }
        }
    }

    private updateBurn(deltaTime: number) {
        if (this._burnTimer <= 0) {
            return;
        }

        this._burnTimer -= deltaTime;
        this._burnTickTimer -= deltaTime;
        if (this._burnTimer <= 0) {
            this.hideBurnEffect();
            if (this._flashTimer <= 0 && this._sprite) {
                this._sprite.color = this._defaultColor;
            }
            return;
        }

        if (this._burnTickTimer > 0) {
            return;
        }

        this._burnTickTimer = this._burnTickInterval;
        this.takeDamage(this._burnDamagePerTick);
        if (!this.isDead) {
            this.showBurnFlash();
        }
    }

    private updateStatusVisual() {
        if (!this._sprite || this._flashTimer > 0) {
            return;
        }

        if (this._burnTimer > 0) {
            this._sprite.color = this._burnColor;
            return;
        }

        if (this._slowTimer > 0) {
            this._sprite.color = this._slowColor;
        }
    }

    private showBurnFlash() {
        if (!this._sprite) {
            return;
        }

        this._sprite.color = this._burnColor;
        this._flashTimer = Math.max(this._flashTimer, 0.18);
    }

    private showSlowFlash() {
        if (!this._sprite || this._burnTimer > 0) {
            return;
        }

        this._sprite.color = this._slowColor;
        this._flashTimer = Math.max(this._flashTimer, 0.12);
    }

    private getMoveSpeedMultiplier(): number {
        return this._slowTimer > 0 ? this._slowMultiplier : 1;
    }

    private showBurnEffect() {
        const slot = this.getOrCreateBurnEffect();
        if (!slot) {
            return;
        }

        this.playStatusEffect(
            slot.node,
            slot.sprite,
            slot.animator,
            this.burnEffectFrames,
            true,
            this.burnEffectScale,
            this.burnEffectOffsetY,
        );
    }

    private hideBurnEffect() {
        if (this._burnEffectNode) {
            this._burnEffectNode.active = false;
        }
        if (this._burnEffectAnimator) {
            this._burnEffectAnimator.stop();
        }
    }

    private showThunderEffect() {
        const slot = this.getOrCreateThunderEffect();
        if (!slot) {
            return;
        }

        this.playStatusEffect(
            slot.node,
            slot.sprite,
            slot.animator,
            this.thunderEffectFrames,
            true,
            this.thunderEffectScale,
            this.thunderEffectOffsetY,
        );
    }

    private hideThunderEffect() {
        if (this._thunderEffectNode) {
            this._thunderEffectNode.active = false;
        }
        if (this._thunderEffectAnimator) {
            this._thunderEffectAnimator.stop();
        }
    }

    private playStatusEffect(
        node: Node,
        sprite: Sprite,
        animator: FrameAnimator | null,
        frames: SpriteFrame[],
        loop: boolean,
        scale: number,
        offsetY: number,
    ) {
        node.active = true;
        node.setPosition(0, offsetY, 0);
        node.setScale(scale, scale, 1);
        node.setSiblingIndex(this.node.children.length - 1);

        if (frames.length <= 0 || !animator) {
            sprite.enabled = false;
            node.active = false;
            return;
        }

        sprite.enabled = true;
        animator.playFrames(frames, loop, this.statusEffectFramesPerSecond, null, true);
    }

    private getOrCreateBurnEffect(): { node: Node; sprite: Sprite; animator: FrameAnimator | null } | null {
        if (this._burnEffectNode && this._burnEffectSprite && this._burnEffectNode.isValid && this._burnEffectSprite.isValid) {
            return {
                node: this._burnEffectNode,
                sprite: this._burnEffectSprite,
                animator: this._burnEffectAnimator,
            };
        }

        const slot = this.createStatusEffectNode('BurnEffect');
        this._burnEffectNode = slot.node;
        this._burnEffectSprite = slot.sprite;
        this._burnEffectAnimator = slot.animator;
        return slot;
    }

    private getOrCreateThunderEffect(): { node: Node; sprite: Sprite; animator: FrameAnimator | null } | null {
        if (this._thunderEffectNode && this._thunderEffectSprite && this._thunderEffectNode.isValid && this._thunderEffectSprite.isValid) {
            return {
                node: this._thunderEffectNode,
                sprite: this._thunderEffectSprite,
                animator: this._thunderEffectAnimator,
            };
        }

        const slot = this.createStatusEffectNode('ThunderEffect');
        this._thunderEffectNode = slot.node;
        this._thunderEffectSprite = slot.sprite;
        this._thunderEffectAnimator = slot.animator;
        return slot;
    }

    private createStatusEffectNode(name: string): { node: Node; sprite: Sprite; animator: FrameAnimator | null } {
        const effectNode = new Node(name);
        effectNode.layer = this.node.layer;
        effectNode.parent = this.node;
        effectNode.addComponent(UITransform).setContentSize(128, 128);

        const sprite = effectNode.addComponent(Sprite);
        const animator = effectNode.addComponent(FrameAnimator);
        animator.sprite = sprite;
        animator.playOnLoad = false;
        effectNode.active = false;

        return {
            node: effectNode,
            sprite,
            animator,
        };
    }

    private applyTintColor(color: Color) {
        if (!this._sprite) {
            this._sprite = this.getComponent(Sprite) || this.getComponentInChildren(Sprite);
        }

        if (!this._sprite) {
            return;
        }

        this._sprite.color = color;
        this._defaultColor.set(color);
    }

    private die() {
        if (this.isDead) {
            return;
        }

        this.isDead = true;
        GameEvents.emitEnemyKilled({
            enemy: this,
            scoreReward: this.scoreReward,
            goldReward: this.goldReward,
        });

        if (this._visual) {
            this._visual.playDeath(() => {
                this.node.destroy();
            });
            return;
        }

        this.node.destroy();
    }

    private ensurePhysicsBody() {
        let rigidBody = this.getComponent(RigidBody2D);
        if (!rigidBody) {
            rigidBody = this.node.addComponent(RigidBody2D);
        }

        rigidBody.type = ERigidBody2DType.Kinematic;
        rigidBody.gravityScale = 0;
        rigidBody.enabledContactListener = true;
    }
}
