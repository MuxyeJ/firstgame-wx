import { _decorator, Component, Sprite, SpriteFrame } from 'cc';
const { ccclass, property } = _decorator;

type AnimationComplete = (() => void) | null;

@ccclass('FrameAnimator')
export class FrameAnimator extends Component {
    @property(Sprite)
    public sprite: Sprite | null = null;

    @property([SpriteFrame])
    public frames: SpriteFrame[] = [];

    @property
    public framesPerSecond = 8;

    @property
    public loop = true;

    @property
    public playOnLoad = true;

    public isPlaying = false;

    private _frames: SpriteFrame[] = [];
    private _frameIndex = 0;
    private _timer = 0;
    private _loop = true;
    private _fps = 8;
    private _onComplete: AnimationComplete = null;

    onLoad() {
        if (!this.sprite) {
            this.sprite = this.getComponent(Sprite);
        }

        if (this.playOnLoad) {
            this.playDefault();
        }
    }

    update(deltaTime: number) {
        if (!this.isPlaying || this._frames.length <= 0 || this._fps <= 0) {
            return;
        }

        const frameDuration = 1 / this._fps;
        this._timer += deltaTime;

        while (this._timer >= frameDuration && this.isPlaying) {
            this._timer -= frameDuration;
            this.advanceFrame();
        }
    }

    public playDefault() {
        this.playFrames(this.frames, this.loop, this.framesPerSecond, null, true);
    }

    public playFrames(
        frames: SpriteFrame[],
        loop = true,
        framesPerSecond = this.framesPerSecond,
        onComplete: AnimationComplete = null,
        forceRestart = false,
    ) {
        if (!frames || frames.length <= 0) {
            this.stop();
            if (onComplete) {
                onComplete();
            }
            return;
        }

        if (!forceRestart && this.isPlaying && this._frames === frames && this._loop === loop && this._fps === framesPerSecond) {
            return;
        }

        this._frames = frames;
        this._loop = loop;
        this._fps = Math.max(1, framesPerSecond);
        this._onComplete = onComplete;
        this._frameIndex = 0;
        this._timer = 0;
        this.isPlaying = true;
        this.applyCurrentFrame();
    }

    public stop() {
        this.isPlaying = false;
        this._onComplete = null;
        this._timer = 0;
    }

    private advanceFrame() {
        this._frameIndex += 1;

        if (this._frameIndex >= this._frames.length) {
            if (this._loop) {
                this._frameIndex = 0;
            } else {
                this._frameIndex = this._frames.length - 1;
                this.isPlaying = false;
                this.applyCurrentFrame();

                const onComplete = this._onComplete;
                this._onComplete = null;
                if (onComplete) {
                    onComplete();
                }
                return;
            }
        }

        this.applyCurrentFrame();
    }

    private applyCurrentFrame() {
        if (!this.sprite || this._frames.length <= 0) {
            return;
        }

        this.sprite.spriteFrame = this._frames[this._frameIndex];
    }
}
