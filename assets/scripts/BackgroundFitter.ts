import { _decorator, Component, Sprite, UITransform, view } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('BackgroundFitter')
export class BackgroundFitter extends Component {
    @property
    public extraScale = 1;

    @property
    public sendToBack = true;

    @property
    public fitToMap = true;

    @property
    public mapWidth = 3000;

    @property
    public mapHeight = 5000;

    start() {
        this.fitToScreen();
    }

    public fitToScreen() {
        if (this.sendToBack) {
            this.node.setSiblingIndex(0);
        }

        const transform = this.getComponent(UITransform);
        if (!transform) {
            console.warn('BackgroundFitter needs a UITransform on the same node.');
            return;
        }

        const visibleSize = view.getVisibleSize();
        const sprite = this.getComponent(Sprite);
        if (sprite) {
            sprite.sizeMode = Sprite.SizeMode.CUSTOM;
        }

        const width = this.fitToMap ? this.mapWidth : visibleSize.width;
        const height = this.fitToMap ? this.mapHeight : visibleSize.height;
        transform.setContentSize(width * this.extraScale, height * this.extraScale);
    }
}
