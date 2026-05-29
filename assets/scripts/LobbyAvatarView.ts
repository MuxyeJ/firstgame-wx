import { _decorator, assetManager, Button, Component, director, ImageAsset, Node, Sprite, SpriteFrame, Texture2D } from 'cc';
import { MetaInventory } from './MetaInventory';
const { ccclass, property } = _decorator;

interface WeChatUserProfileResult {
    userInfo?: {
        avatarUrl?: string;
    };
}

interface WeChatApi {
    getUserProfile?: (options: {
        desc: string;
        success?: (result: WeChatUserProfileResult) => void;
        fail?: (error: unknown) => void;
    }) => void;
}

@ccclass('LobbyAvatarView')
export class LobbyAvatarView extends Component {
    @property(MetaInventory)
    public metaInventory: MetaInventory | null = null;

    @property(Sprite)
    public defaultAvatarSprite: Sprite | null = null;

    @property(Sprite)
    public wechatAvatarSprite: Sprite | null = null;

    @property(Node)
    public clickNode: Node | null = null;

    @property
    public requestDesc = '用于在主页面展示你的微信头像';

    @property
    public debugLog = false;

    onLoad() {
        this.findMetaInventoryIfNeeded();
        this.showDefaultAvatar();
        this.tryLoadSavedWechatAvatar();
    }

    onEnable() {
        const node = this.clickNode || this.node;
        if (node.getComponent(Button)) {
            node.on(Button.EventType.CLICK, this.requestWechatAvatar, this);
        }
    }

    onDisable() {
        const node = this.clickNode || this.node;
        if (node.getComponent(Button)) {
            node.off(Button.EventType.CLICK, this.requestWechatAvatar, this);
        }
    }

    public requestWechatAvatar() {
        const wxApi = this.getWechatApi();
        if (!wxApi?.getUserProfile) {
            this.log('当前不是微信小游戏环境，继续显示猫咪头像。');
            this.showDefaultAvatar();
            return;
        }

        wxApi.getUserProfile({
            desc: this.requestDesc,
            success: (result) => {
                const avatarUrl = result.userInfo?.avatarUrl || '';
                if (!avatarUrl) {
                    this.showDefaultAvatar();
                    return;
                }

                this.findMetaInventoryIfNeeded();
                this.metaInventory?.setPlayerAvatarUrl(avatarUrl);
                this.loadRemoteAvatar(avatarUrl);
            },
            fail: (error) => {
                this.log(`微信头像获取失败：${String(error)}`);
                this.showDefaultAvatar();
            },
        });
    }

    private tryLoadSavedWechatAvatar() {
        this.findMetaInventoryIfNeeded();
        const avatarUrl = this.metaInventory?.playerAvatarUrl || '';
        if (!avatarUrl) {
            this.showDefaultAvatar();
            return;
        }

        this.loadRemoteAvatar(avatarUrl);
    }

    private loadRemoteAvatar(url: string) {
        assetManager.loadRemote<ImageAsset>(url, { ext: '.png' }, (error, imageAsset) => {
            if (error || !imageAsset) {
                this.log(`微信头像加载失败：${error?.message || 'unknown'}`);
                this.showDefaultAvatar();
                return;
            }

            const texture = new Texture2D();
            texture.image = imageAsset;
            const frame = new SpriteFrame();
            frame.texture = texture;

            if (this.wechatAvatarSprite) {
                this.wechatAvatarSprite.spriteFrame = frame;
                this.wechatAvatarSprite.node.active = true;
            }
            if (this.defaultAvatarSprite) {
                this.defaultAvatarSprite.node.active = false;
            }
        });
    }

    private showDefaultAvatar() {
        if (this.defaultAvatarSprite) {
            this.defaultAvatarSprite.node.active = true;
        }
        if (this.wechatAvatarSprite) {
            this.wechatAvatarSprite.node.active = false;
        }
    }

    private findMetaInventoryIfNeeded() {
        const primary = MetaInventory.primary;
        if (primary) {
            this.metaInventory = primary;
            return;
        }

        if (this.metaInventory) {
            return;
        }

        const scene = director.getScene();
        this.metaInventory = MetaInventory.resolve(scene);
    }

    private findComponentInChildren<T extends Component>(root: Node, componentClass: new (...args: never[]) => T): T | null {
        const component = root.getComponent(componentClass);
        if (component) {
            return component;
        }

        for (const child of root.children) {
            const found = this.findComponentInChildren(child, componentClass);
            if (found) {
                return found;
            }
        }

        return null;
    }

    private getWechatApi(): WeChatApi | null {
        const candidate = globalThis as typeof globalThis & { wx?: WeChatApi };
        return candidate.wx || null;
    }

    private log(message: string) {
        if (this.debugLog) {
            console.log(message);
        }
    }
}
