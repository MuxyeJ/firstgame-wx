import { _decorator, Component, EventTouch, Node, tween, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('ScaleButtonFeedback')
export class ScaleButtonFeedback extends Component {
    @property
    public pressedScale = 0.9;

    @property
    public duration = 0.06;

    @property(Node)
    public target: Node | null = null;

    private _normalScale = new Vec3(1, 1, 1);
    private _pressedScale = new Vec3(0.9, 0.9, 1);
    private _targetNode: Node | null = null;

    onLoad() {
        this._targetNode = this.target || this.node;
        this._normalScale.set(this._targetNode.scale);
        this.refreshPressedScale();
    }

    onEnable() {
        this.node.on(Node.EventType.TOUCH_START, this.onPress, this);
        this.node.on(Node.EventType.TOUCH_END, this.onRelease, this);
        this.node.on(Node.EventType.TOUCH_CANCEL, this.onRelease, this);
    }

    onDisable() {
        this.node.off(Node.EventType.TOUCH_START, this.onPress, this);
        this.node.off(Node.EventType.TOUCH_END, this.onRelease, this);
        this.node.off(Node.EventType.TOUCH_CANCEL, this.onRelease, this);
        this.restoreScale();
    }

    private onPress(event: EventTouch) {
        this.refreshPressedScale();
        this.animateTo(this._pressedScale);
    }

    private onRelease(event: EventTouch) {
        this.animateTo(this._normalScale);
    }

    private animateTo(scale: Vec3) {
        if (!this._targetNode) {
            return;
        }

        tween(this._targetNode)
            .stop()
            .to(this.duration, { scale })
            .start();
    }

    private restoreScale() {
        if (this._targetNode) {
            this._targetNode.setScale(this._normalScale);
        }
    }

    private refreshPressedScale() {
        this._pressedScale.set(
            this._normalScale.x * this.pressedScale,
            this._normalScale.y * this.pressedScale,
            this._normalScale.z,
        );
    }
}
