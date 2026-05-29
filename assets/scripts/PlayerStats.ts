import { _decorator, CircleCollider2D, Component, ERigidBody2DType, Node, RigidBody2D, Vec3 } from 'cc';
import { GameContext } from './GameContext';
import { GameEvents } from './GameEvents';
const { ccclass, property } = _decorator;

@ccclass('PlayerStats')
export class PlayerStats extends Component {
    @property
    public maxHp = 100;

    @property
    public hp = 100;

    @property
    public attackDamage = 12;

    @property
    public invincibleTime = 0.5;

    @property
    public contactRadius = 85;

    @property(Node)
    public gameOverNode: Node | null = null;

    @property
    public gameOverFallbackDelay = 0.8;

    public isDead = false;

    private _invincibleTimer = 0;
    private _gameOverShown = false;

    onLoad() {
        this.hp = this.maxHp;
        this.isDead = false;
        this._invincibleTimer = 0;
        this._gameOverShown = false;
        this.ensurePhysicsBody();
        GameContext.registerPlayer(this);

        if (this.gameOverNode) {
            this.gameOverNode.active = false;
        }

        this.emitHpChanged();
    }

    onEnable() {
        GameEvents.onPlayerDeathAnimationComplete(this.showGameOver, this);
    }

    onDisable() {
        GameEvents.offPlayerDeathAnimationComplete(this.showGameOver, this);
    }

    update(deltaTime: number) {
        if (this._invincibleTimer > 0) {
            this._invincibleTimer -= deltaTime;
        }
    }

    public takeDamage(amount: number) {
        if (this.isDead || amount <= 0 || this._invincibleTimer > 0) {
            return;
        }

        this._invincibleTimer = this.invincibleTime;
        this.hp = Math.max(0, this.hp - amount);
        this.emitHpChanged();
        console.log(`玩家生命：${this.hp}/${this.maxHp}`);

        if (this.hp <= 0) {
            this.die();
        }
    }

    public heal(amount: number) {
        if (this.isDead || amount <= 0) {
            return;
        }

        this.hp = Math.min(this.maxHp, this.hp + amount);
        this.emitHpChanged();
    }

    public resetForNewRun(respawnPosition?: Vec3) {
        this.unschedule(this.showGameOver);
        this.hp = this.maxHp;
        this.isDead = false;
        this._invincibleTimer = 0;
        this._gameOverShown = false;
        if (respawnPosition) {
            this.node.setPosition(respawnPosition);
        }
        if (this.gameOverNode) {
            this.gameOverNode.active = false;
        }
        GameContext.registerPlayer(this);
        this.emitHpChanged();
    }

    public die() {
        if (this.isDead) {
            return;
        }

        this.isDead = true;
        GameContext.markGameOver();
        console.log('游戏结束');
        GameEvents.emitPlayerDied({
            playerNodeName: this.node.name,
        });

        this.scheduleOnce(this.showGameOver, Math.max(0, this.gameOverFallbackDelay));
    }

    private ensurePhysicsBody() {
        const collider = this.getComponent(CircleCollider2D);
        if (!collider) {
            console.warn('PlayerStats needs a CircleCollider2D on the player node for contact damage.');
            return;
        }

        collider.radius = this.contactRadius;
        collider.sensor = true;

        let rigidBody = this.getComponent(RigidBody2D);
        if (!rigidBody) {
            rigidBody = this.node.addComponent(RigidBody2D);
        }

        rigidBody.type = ERigidBody2DType.Kinematic;
        rigidBody.gravityScale = 0;
        rigidBody.enabledContactListener = true;
    }

    private emitHpChanged() {
        GameEvents.emitPlayerHpChanged({
            hp: this.hp,
            maxHp: this.maxHp,
        });
    }

    private showGameOver() {
        if (this._gameOverShown) {
            return;
        }

        this._gameOverShown = true;
        this.unschedule(this.showGameOver);

        if (this.gameOverNode) {
            this.gameOverNode.active = true;
        }
    }
}
