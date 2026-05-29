import { _decorator, BlockInputEvents, Button, Camera, Color, Component, director, Graphics, Label, Node, UITransform, Vec3, warn } from 'cc';
import type { SkillDefinition } from './SkillManager';
import type { SkillManager } from './SkillManager';
const { ccclass, property } = _decorator;

@ccclass('SkillOptionView')
export class SkillOptionView {
    @property(Label)
    public nameLabel: Label | null = null;

    @property(Label)
    public descriptionLabel: Label | null = null;

    @property(Label)
    public levelLabel: Label | null = null;

    @property(Button)
    public button: Button | null = null;
}

@ccclass('SkillSelectionPanel')
export class SkillSelectionPanel extends Component {
    @property(Node)
    public panelRoot: Node | null = null;

    @property(Node)
    public dimOverlayNode: Node | null = null;

    @property(Label)
    public titleLabel: Label | null = null;

    @property(Node)
    public targetCamera: Node | null = null;

    @property
    public centerOnCamera = true;

    @property
    public keepOnTop = true;

    @property
    public topLayerName = 'TopPopupLayer';

    @property
    public debugLogPanel = false;

    @property
    public dimOverlayOpacity = 175;

    @property
    public descriptionWidth = 130;

    @property
    public descriptionFontSize = 18;

    @property
    public descriptionLineHeight = 24;

    @property({ type: [SkillOptionView] })
    public optionViews: SkillOptionView[] = [];

    private _manager: SkillManager | null = null;
    private _cameraWorldPosition = new Vec3();
    private _panelWorldPosition = new Vec3();
    private _topLayer: Node | null = null;

    onLoad() {
        this.ensurePanelRoot();
        this.findCameraIfNeeded();
        this.autoBindMissingButtons();
        this.hide();
    }

    lateUpdate() {
        if (!this.centerOnCamera || !this.panelRoot || !this.panelRoot.activeInHierarchy) {
            return;
        }

        this.centerPanelOnCamera();
    }

    public setup(manager: SkillManager) {
        this._manager = manager;
        this.ensurePanelRoot();
        this.findCameraIfNeeded();
        this.autoBindMissingButtons();
    }

    public show(skills: readonly SkillDefinition[], skillLevels: ReadonlyMap<string, number>) {
        this.ensurePanelRoot();
        this.findCameraIfNeeded();
        this.autoBindMissingButtons();

        this.node.active = true;
        if (this.panelRoot) {
            this.panelRoot.active = true;
            this.movePanelToTopLayer();
            this.showDimOverlay();
        }

        this.centerPanelOnCamera();

        if (this.titleLabel) {
            this.titleLabel.string = '选择一个技能';
        } else {
            warn('[技能面板] TitleLabel 未绑定，标题不会显示。');
        }

        for (let i = 0; i < this.optionViews.length; i += 1) {
            this.refreshOption(i, skills[i], skillLevels);
        }

        if (this.debugLogPanel) {
            const activeText = this.panelRoot ? `${this.panelRoot.active}/${this.panelRoot.activeInHierarchy}` : '无面板根节点';
            console.log(`[技能面板] show 已调用，选项=${skills.length}，active=${activeText}`);
        }
    }

    public hide() {
        this.ensurePanelRoot();
        this.hideDimOverlay();
        if (this.panelRoot) {
            this.panelRoot.active = false;
        }
    }

    private ensurePanelRoot() {
        if (!this.panelRoot) {
            this.panelRoot = this.node;
        }
    }

    private movePanelToTopLayer() {
        if (!this.keepOnTop || !this.panelRoot) {
            return;
        }

        const canvas = this.findCanvasNode();
        if (!canvas) {
            if (this.panelRoot.parent) {
                this.panelRoot.setSiblingIndex(this.panelRoot.parent.children.length - 1);
            }
            return;
        }

        const topLayer = this.getOrCreateTopLayer(canvas);
        if (!topLayer) {
            return;
        }

        this.panelRoot.getWorldPosition(this._panelWorldPosition);
        if (this.panelRoot.parent !== topLayer) {
            this.panelRoot.parent = topLayer;
        }

        topLayer.setSiblingIndex(canvas.children.length - 1);
        this.panelRoot.setSiblingIndex(topLayer.children.length - 1);
        this.panelRoot.setWorldPosition(this._panelWorldPosition);
    }

    private showDimOverlay() {
        if (!this.panelRoot) {
            return;
        }

        const overlay = this.ensureDimOverlay();
        overlay.active = true;
        overlay.setSiblingIndex(0);
        this.drawDimOverlay(overlay, Math.max(0, Math.min(255, this.dimOverlayOpacity)));
    }

    private hideDimOverlay() {
        if (this.dimOverlayNode) {
            this.dimOverlayNode.active = false;
        }
    }

    private ensureDimOverlay(): Node {
        if (this.dimOverlayNode && this.dimOverlayNode.isValid) {
            return this.dimOverlayNode;
        }

        const root = this.panelRoot || this.node;
        this.dimOverlayNode = root.getChildByName('DimOverlay') || this.createDimOverlay(root);
        return this.dimOverlayNode;
    }

    private createDimOverlay(root: Node): Node {
        const overlay = new Node('DimOverlay');
        overlay.parent = root;
        overlay.setPosition(0, 0, 0);
        overlay.addComponent(UITransform).setContentSize(2200, 2200);
        overlay.addComponent(BlockInputEvents);
        this.drawDimOverlay(overlay, Math.max(0, Math.min(255, this.dimOverlayOpacity)));
        return overlay;
    }

    private drawDimOverlay(node: Node, alpha: number) {
        const transform = node.getComponent(UITransform) || node.addComponent(UITransform);
        const width = Math.max(2200, transform.width || 0);
        const height = Math.max(2200, transform.height || 0);
        transform.setContentSize(width, height);

        const graphics = node.getComponent(Graphics) || node.addComponent(Graphics);
        graphics.clear();
        graphics.fillColor = new Color(0, 0, 0, alpha);
        graphics.rect(-width * 0.5, -height * 0.5, width, height);
        graphics.fill();
    }

    private findCanvasNode(): Node | null {
        let current: Node | null = this.panelRoot || this.node;
        while (current) {
            if (current.name === 'Canvas') {
                return current;
            }
            current = current.parent;
        }

        const scene = director.getScene();
        return scene ? this.findNodeByName(scene, 'Canvas') : null;
    }

    private getOrCreateTopLayer(canvas: Node): Node | null {
        if (this._topLayer && this._topLayer.isValid && this._topLayer.parent === canvas) {
            return this._topLayer;
        }

        let topLayer = canvas.getChildByName(this.topLayerName);
        if (!topLayer) {
            topLayer = new Node(this.topLayerName);
            topLayer.layer = canvas.layer;
            topLayer.parent = canvas;
            topLayer.addComponent(UITransform).setContentSize(0, 0);
        }

        topLayer.setSiblingIndex(canvas.children.length - 1);
        this._topLayer = topLayer;
        return topLayer;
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

    private centerPanelOnCamera() {
        if (!this.centerOnCamera || !this.panelRoot) {
            return;
        }

        this.findCameraIfNeeded();
        if (!this.targetCamera) {
            return;
        }

        this.targetCamera.getWorldPosition(this._cameraWorldPosition);
        this.panelRoot.getWorldPosition(this._panelWorldPosition);
        this._panelWorldPosition.x = this._cameraWorldPosition.x;
        this._panelWorldPosition.y = this._cameraWorldPosition.y;
        this.panelRoot.setWorldPosition(this._panelWorldPosition);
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

    private autoBindMissingButtons() {
        for (let i = 0; i < this.optionViews.length; i += 1) {
            const view = this.optionViews[i];
            if (!view.button) {
                view.button = this.findButtonFromOptionView(view);
            }

            const button = view.button;
            if (!button) {
                continue;
            }

            button.node.off(Button.EventType.CLICK, this.chooseFirstOption, this);
            button.node.off(Button.EventType.CLICK, this.chooseSecondOption, this);
            button.node.off(Button.EventType.CLICK, this.chooseThirdOption, this);
            const callback = i === 0 ? this.chooseFirstOption : (i === 1 ? this.chooseSecondOption : this.chooseThirdOption);
            button.node.on(Button.EventType.CLICK, callback, this);
        }
    }

    private findButtonFromOptionView(view: SkillOptionView): Button | null {
        const sourceNode = view.nameLabel?.node || view.descriptionLabel?.node || view.levelLabel?.node;
        const optionNode = sourceNode ? sourceNode.parent : null;
        return optionNode ? optionNode.getComponent(Button) : null;
    }

    private refreshOption(index: number, skill: SkillDefinition | undefined, skillLevels: ReadonlyMap<string, number>) {
        const view = this.optionViews[index];
        if (!view) {
            warn(`[技能面板] 第 ${index + 1} 个选项没有配置 SkillOptionView。`);
            return;
        }

        const active = !!skill;
        if (view.button) {
            view.button.interactable = active;
            view.button.node.active = active;
        }
        this.configureDescriptionLabel(view.descriptionLabel);

        if (!skill) {
            if (view.nameLabel) {
                view.nameLabel.string = '';
            }
            if (view.descriptionLabel) {
                view.descriptionLabel.string = '';
            }
            if (view.levelLabel) {
                view.levelLabel.string = '';
            }
            return;
        }

        const currentLevel = skillLevels.get(skill.id) || 0;
        if (view.nameLabel) {
            view.nameLabel.string = skill.name;
        }
        if (view.descriptionLabel) {
            view.descriptionLabel.string = skill.description;
        }
        if (view.levelLabel) {
            view.levelLabel.string = `等级：${currentLevel + 1}/${skill.maxLevel}`;
        }
    }

    private configureDescriptionLabel(label: Label | null) {
        if (!label) {
            return;
        }

        label.enableWrapText = true;
        label.overflow = Label.Overflow.RESIZE_HEIGHT;
        label.fontSize = this.descriptionFontSize;
        label.lineHeight = this.descriptionLineHeight;

        const transform = label.getComponent(UITransform);
        if (transform) {
            transform.setContentSize(this.descriptionWidth, Math.max(transform.height, this.descriptionLineHeight * 2));
        }
    }

    private choose(index: number) {
        if (this._manager) {
            this._manager.chooseSkill(index);
        }
    }

    private chooseFirstOption() {
        this.choose(0);
    }

    private chooseSecondOption() {
        this.choose(1);
    }

    private chooseThirdOption() {
        this.choose(2);
    }
}
