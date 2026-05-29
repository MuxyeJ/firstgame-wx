import { _decorator, Component, EventKeyboard, EventTouch, input, Input, KeyCode, Node, UITransform, Vec2, Vec3, view } from 'cc';
import { GameContext } from './GameContext';
import { GameEvents } from './GameEvents';
const { ccclass, property } = _decorator;

@ccclass('PlayerMove')
export class PlayerMove extends Component {
    @property
    public moveSpeed = 260;

    @property
    public enableTouchDrag = true;

    @property
    public useWorldMapMovement = true;

    @property
    public mapWidth = 3000;

    @property
    public mapHeight = 5000;

    @property
    public constrainToScreen = false;

    @property
    public boundaryPadding = 50;

    @property(Node)
    public boundaryNode: Node | null = null;

    private _keyboardDir = new Vec2();
    private _touchDir = new Vec2();
    private _pressedKeys = new Set<KeyCode>();
    private _tempPosition = new Vec3();
    private _lastFacing = new Vec2(1, 0);
    private _lastReportedMoving = false;
    private _lastReportedX = 1;
    private _lastReportedY = 0;

    onEnable() {
        input.on(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.on(Input.EventType.KEY_UP, this.onKeyUp, this);

        if (this.enableTouchDrag) {
            input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
            input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
            input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        }
    }

    onDisable() {
        input.off(Input.EventType.KEY_DOWN, this.onKeyDown, this);
        input.off(Input.EventType.KEY_UP, this.onKeyUp, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        this.resetInputState();
    }

    public resetInputState() {
        this._pressedKeys.clear();
        this._keyboardDir.set(0, 0);
        this._touchDir.set(0, 0);
        this._lastFacing.set(1, 0);
        this._lastReportedMoving = false;
        this._lastReportedX = 1;
        this._lastReportedY = 0;
        this.emitMoveState(false, 1, 0);
    }

    update(deltaTime: number) {
        if (GameContext.isGameOver || GameContext.isRunPaused) {
            this._keyboardDir.set(0, 0);
            this._touchDir.set(0, 0);
            this._pressedKeys.clear();
            this.emitMoveState(false, this._lastFacing.x, this._lastFacing.y);
            return;
        }

        const moveDir = this._keyboardDir.lengthSqr() > 0 ? this._keyboardDir : this._touchDir;
        if (moveDir.lengthSqr() <= 0) {
            this.emitMoveState(false, this._lastFacing.x, this._lastFacing.y);
            return;
        }

        this._lastFacing.set(moveDir.x, moveDir.y);
        this.emitMoveState(true, moveDir.x, moveDir.y);
        this._tempPosition.set(this.node.position);
        this._tempPosition.x += moveDir.x * this.moveSpeed * deltaTime;
        this._tempPosition.y += moveDir.y * this.moveSpeed * deltaTime;
        this.clampToMovementBounds(this._tempPosition);
        this.node.setPosition(this._tempPosition);
    }

    private onKeyDown(event: EventKeyboard) {
        this._pressedKeys.add(event.keyCode);
        this.refreshKeyboardDir();
    }

    private onKeyUp(event: EventKeyboard) {
        this._pressedKeys.delete(event.keyCode);
        this.refreshKeyboardDir();
    }

    private onTouchMove(event: EventTouch) {
        const delta = event.getDelta();
        this._touchDir.set(delta.x, delta.y);

        if (this._touchDir.lengthSqr() > 0) {
            this._touchDir.normalize();
        }
    }

    private onTouchEnd() {
        this._touchDir.set(0, 0);
    }

    private refreshKeyboardDir() {
        let x = 0;
        let y = 0;

        if (this.hasAnyKey(KeyCode.KEY_A, KeyCode.ARROW_LEFT)) {
            x -= 1;
        }
        if (this.hasAnyKey(KeyCode.KEY_D, KeyCode.ARROW_RIGHT)) {
            x += 1;
        }
        if (this.hasAnyKey(KeyCode.KEY_W, KeyCode.ARROW_UP)) {
            y += 1;
        }
        if (this.hasAnyKey(KeyCode.KEY_S, KeyCode.ARROW_DOWN)) {
            y -= 1;
        }

        this._keyboardDir.set(x, y);
        if (this._keyboardDir.lengthSqr() > 0) {
            this._keyboardDir.normalize();
        }
    }

    private hasAnyKey(first: KeyCode, second: KeyCode): boolean {
        return this._pressedKeys.has(first) || this._pressedKeys.has(second);
    }

    private emitMoveState(isMoving: boolean, directionX: number, directionY: number) {
        if (
            this._lastReportedMoving === isMoving
            && Math.abs(this._lastReportedX - directionX) < 0.001
            && Math.abs(this._lastReportedY - directionY) < 0.001
        ) {
            return;
        }

        this._lastReportedMoving = isMoving;
        this._lastReportedX = directionX;
        this._lastReportedY = directionY;
        GameEvents.emitPlayerMoveChanged({
            isMoving,
            directionX,
            directionY,
        });
    }

    private clampToMovementBounds(position: Vec3) {
        if (this.useWorldMapMovement) {
            const halfWidth = Math.max(0, this.mapWidth * 0.5 - this.boundaryPadding);
            const halfHeight = Math.max(0, this.mapHeight * 0.5 - this.boundaryPadding);
            position.x = Math.min(halfWidth, Math.max(-halfWidth, position.x));
            position.y = Math.min(halfHeight, Math.max(-halfHeight, position.y));
            return;
        }

        if (!this.constrainToScreen) {
            return;
        }

        const boundsNode = this.boundaryNode || this.node.parent;
        const uiTransform = boundsNode ? boundsNode.getComponent(UITransform) : null;
        const visibleSize = view.getVisibleSize();
        const width = uiTransform ? uiTransform.contentSize.width : visibleSize.width;
        const height = uiTransform ? uiTransform.contentSize.height : visibleSize.height;
        const halfWidth = Math.max(0, width * 0.5 - this.boundaryPadding);
        const halfHeight = Math.max(0, height * 0.5 - this.boundaryPadding);

        position.x = Math.min(halfWidth, Math.max(-halfWidth, position.x));
        position.y = Math.min(halfHeight, Math.max(-halfHeight, position.y));
    }
}

