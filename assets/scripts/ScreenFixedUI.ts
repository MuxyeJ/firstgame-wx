import { _decorator, Camera, Component, director, Node, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('ScreenFixedUI')
export class ScreenFixedUI extends Component {
    @property(Node)
    public targetCamera: Node | null = null;

    @property
    public followX = true;

    @property
    public followY = true;

    private _nextPosition = new Vec3();
    private _warnTimer = 0;

    onLoad() {
        this.findCameraIfNeeded();
    }

    lateUpdate(deltaTime: number) {
        this.findCameraIfNeeded();

        if (!this.targetCamera) {
            this._warnTimer -= deltaTime;
            if (this._warnTimer <= 0) {
                this._warnTimer = 2;
                console.warn('ScreenFixedUI needs a Camera node. Drag Camera to Target Camera or keep a node named Camera in the scene.');
            }
            return;
        }

        this._nextPosition.set(this.node.position);
        if (this.followX) {
            this._nextPosition.x = this.targetCamera.position.x;
        }
        if (this.followY) {
            this._nextPosition.y = this.targetCamera.position.y;
        }
        this._nextPosition.z = 0;

        this.node.setPosition(this._nextPosition);
    }

    private findCameraIfNeeded() {
        if (this.targetCamera && this.targetCamera.isValid) {
            return;
        }

        const scene = director.getScene();
        if (!scene) {
            return;
        }

        const cameraNode = this.findNodeByName(scene, 'Camera');
        if (cameraNode && cameraNode.getComponent(Camera)) {
            this.targetCamera = cameraNode;
        }
    }

    private findNodeByName(root: Node, name: string): Node | null {
        if (root.name === name) {
            return root;
        }

        for (const child of root.children) {
            const found = this.findNodeByName(child, name);
            if (found) {
                return found;
            }
        }

        return null;
    }
}
