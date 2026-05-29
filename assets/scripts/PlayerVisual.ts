import { _decorator, Component, SpriteFrame, Vec3 } from 'cc';
import { FrameAnimator } from './FrameAnimator';
import { GameEvents, PlayerAttackEvent, PlayerDiedEvent, PlayerMoveEvent } from './GameEvents';
const { ccclass, property } = _decorator;

@ccclass('PlayerVisual')
export class PlayerVisual extends Component {
    @property(FrameAnimator)
    public animator: FrameAnimator | null = null;

    @property([SpriteFrame])
    public idleFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public runFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public attackFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public deathFrames: SpriteFrame[] = [];

    @property
    public idleFps = 6;

    @property
    public runFps = 10;

    @property
    public attackFps = 12;

    @property
    public deathFps = 8;

    private _isMoving = false;
    private _isAttacking = false;
    private _isDead = false;
    private _facingX = 1;
    private _baseScale = new Vec3(1, 1, 1);

    onLoad() {
        if (!this.animator) {
            this.animator = this.getComponent(FrameAnimator);
        }

        this._baseScale.set(this.node.scale);
        this.tryUseAnimatorFramesAsFallback();
        this.refreshLocomotion(true);
    }

    onEnable() {
        GameEvents.onPlayerMoveChanged(this.onPlayerMoveChanged, this);
        GameEvents.onPlayerAttack(this.onPlayerAttack, this);
        GameEvents.onPlayerDied(this.onPlayerDied, this);
    }

    onDisable() {
        GameEvents.offPlayerMoveChanged(this.onPlayerMoveChanged, this);
        GameEvents.offPlayerAttack(this.onPlayerAttack, this);
        GameEvents.offPlayerDied(this.onPlayerDied, this);
    }

    private onPlayerMoveChanged(event: PlayerMoveEvent) {
        if (this._isDead) {
            return;
        }

        this._isMoving = event.isMoving;

        if (Math.abs(event.directionX) > 0.01) {
            this._facingX = event.directionX > 0 ? 1 : -1;
            this.applyFacing();
        }

        if (!this._isAttacking) {
            this.refreshLocomotion(false);
        }
    }

    private onPlayerAttack(event: PlayerAttackEvent) {
        if (this._isDead) {
            return;
        }

        if (!this.animator || this.attackFrames.length <= 0) {
            return;
        }

        this._isAttacking = true;
        this.animator.playFrames(this.attackFrames, false, this.attackFps, () => {
            this._isAttacking = false;
            this.refreshLocomotion(true);
        }, true);
    }

    private onPlayerDied(_event: PlayerDiedEvent) {
        if (this._isDead) {
            return;
        }

        this._isDead = true;
        this._isAttacking = false;
        this._isMoving = false;

        if (!this.animator || this.deathFrames.length <= 0) {
            GameEvents.emitPlayerDeathAnimationComplete();
            return;
        }

        this.animator.playFrames(this.deathFrames, false, this.deathFps, () => {
            GameEvents.emitPlayerDeathAnimationComplete();
        }, true);
    }

    public resetForNewRun() {
        this._isDead = false;
        this._isAttacking = false;
        this._isMoving = false;
        this._facingX = 1;
        this.applyFacing();
        if (this.animator) {
            this.animator.stop();
        }
        this.refreshLocomotion(true);
    }

    private refreshLocomotion(forceRestart: boolean) {
        if (!this.animator || this._isDead) {
            return;
        }

        if (this._isMoving && this.runFrames.length > 0) {
            this.animator.playFrames(this.runFrames, true, this.runFps, null, forceRestart);
            return;
        }

        if (this.idleFrames.length > 0) {
            this.animator.playFrames(this.idleFrames, true, this.idleFps, null, forceRestart);
        }
    }

    private tryUseAnimatorFramesAsFallback() {
        if (!this.animator || this.animator.frames.length < 15) {
            return;
        }

        // If the user accidentally puts the full 15-frame sheet into FrameAnimator.frames,
        // split it into idle/run/attack groups so the character does not cycle every action.
        if (this.idleFrames.length <= 0) {
            this.idleFrames = this.animator.frames.slice(0, 4);
        }
        if (this.runFrames.length <= 0) {
            this.runFrames = this.animator.frames.slice(4, 10);
        }
        if (this.attackFrames.length <= 0) {
            this.attackFrames = this.animator.frames.slice(10, 15);
        }
    }

    private applyFacing() {
        this.node.setScale(Math.abs(this._baseScale.x) * this._facingX, this._baseScale.y, this._baseScale.z);
    }
}
