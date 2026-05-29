import { _decorator, Component, Node, Vec3, view } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('CameraFollow')
export class CameraFollow extends Component {
    @property(Node)
    public target: Node | null = null;

    @property
    public followSpeed = 10;

    @property
    public useMapBounds = true;

    @property
    public mapWidth = 3000;

    @property
    public mapHeight = 5000;

    private _targetPosition = new Vec3();
    private _nextPosition = new Vec3();

    lateUpdate(deltaTime: number) {
        if (!this.target) {
            return;
        }

        this._targetPosition.set(this.target.position);
        this._nextPosition.set(this.node.position);

        const t = Math.min(1, this.followSpeed * deltaTime);
        this._nextPosition.x += (this._targetPosition.x - this._nextPosition.x) * t;
        this._nextPosition.y += (this._targetPosition.y - this._nextPosition.y) * t;
        this.clampToMapBounds(this._nextPosition);
        this.node.setPosition(this._nextPosition.x, this._nextPosition.y, this.node.position.z);
    }

    private clampToMapBounds(position: Vec3) {
        if (!this.useMapBounds) {
            return;
        }

        const visibleSize = view.getVisibleSize();
        const halfCameraWidth = visibleSize.width * 0.5;
        const halfCameraHeight = visibleSize.height * 0.5;
        const halfMapWidth = this.mapWidth * 0.5;
        const halfMapHeight = this.mapHeight * 0.5;
        const maxX = Math.max(0, halfMapWidth - halfCameraWidth);
        const maxY = Math.max(0, halfMapHeight - halfCameraHeight);

        position.x = Math.min(maxX, Math.max(-maxX, position.x));
        position.y = Math.min(maxY, Math.max(-maxY, position.y));
    }
}
