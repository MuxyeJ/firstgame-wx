import { _decorator, Color, Component, Sprite, SpriteFrame, Vec3 } from 'cc';
import { FrameAnimator } from './FrameAnimator';
const { ccclass, property } = _decorator;

@ccclass('EnemyVisual')
export class EnemyVisual extends Component {
    @property(FrameAnimator)
    public animator: FrameAnimator | null = null;

    @property(Sprite)
    public sprite: Sprite | null = null;

    @property([SpriteFrame])
    public moveFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public hitFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public attackFrames: SpriteFrame[] = [];

    @property([SpriteFrame])
    public deathFrames: SpriteFrame[] = [];

    @property
    public moveFps = 8;

    @property
    public hitFps = 12;

    @property
    public attackFps = 10;

    @property
    public deathFps = 10;

    @property
    public facesRightByDefault = true;

    private _isLocked = false;
    private _defaultColor = new Color(255, 255, 255, 255);
    private _baseScale = new Vec3(1, 1, 1);

    onLoad() {
        if (!this.animator) {
            this.animator = this.getComponent(FrameAnimator);
        }

        if (!this.sprite) {
            this.sprite = this.getComponent(Sprite);
        }

        if (this.sprite) {
            this._defaultColor.set(this.sprite.color);
        }

        this._baseScale.set(this.node.scale);
    }

    public setFacingDirection(directionX: number) {
        if (Math.abs(directionX) < 0.01) {
            return;
        }

        const desiredFacingSign = directionX > 0 ? 1 : -1;
        const defaultFacingSign = this.facesRightByDefault ? 1 : -1;
        const scaleX = Math.abs(this._baseScale.x) * desiredFacingSign * defaultFacingSign;
        this.node.setScale(scaleX, this._baseScale.y, this._baseScale.z);
    }

    public playMove() {
        if (this._isLocked || !this.animator || this.moveFrames.length <= 0) {
            return;
        }

        this.animator.playFrames(this.moveFrames, true, this.moveFps, null, false);
    }

    public playHit() {
        if (this._isLocked) {
            this.flashHitColor();
            return;
        }

        if (this.animator && this.hitFrames.length > 0) {
            this._isLocked = true;
            this.animator.playFrames(this.hitFrames, false, this.hitFps, () => {
                this._isLocked = false;
                this.playMove();
            }, true);
            return;
        }

        this.flashHitColor();
    }

    public playAttack(onComplete: () => void) {
        if (this._isLocked) {
            return;
        }

        if (this.animator && this.attackFrames.length > 0) {
            this._isLocked = true;
            this.animator.playFrames(this.attackFrames, false, this.attackFps, () => {
                this._isLocked = false;
                onComplete();
                this.playMove();
            }, true);
            return;
        }

        onComplete();
    }

    public playDeath(onComplete: () => void) {
        this._isLocked = true;

        if (this.animator && this.deathFrames.length > 0) {
            this.animator.playFrames(this.deathFrames, false, this.deathFps, onComplete, true);
            return;
        }

        onComplete();
    }

    private flashHitColor() {
        if (!this.sprite) {
            return;
        }

        this.sprite.color = new Color(255, 80, 80, 255);
        this.scheduleOnce(() => {
            if (this.sprite) {
                this.sprite.color = this._defaultColor;
            }
        }, 0.08);
    }
}
