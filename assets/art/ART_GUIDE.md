# 阶段 1.5 美术资源接入说明

本目录只放直接拖到场景或 prefab 上的美术资源，不放进 `assets/resources`，避免微信小游戏主包被动态加载目录撑大。

## 命名建议

- 玩家待机：`player_idle_01.png` ~ `player_idle_04.png`
- 玩家奔跑：`player_run_01.png` ~ `player_run_06.png`
- 玩家攻击：`player_attack_01.png` ~ `player_attack_05.png`
- 快怪移动：`fast_move_01.png` ~ `fast_move_04.png`
- 肉盾移动：`tank_move_01.png` ~ `tank_move_04.png`
- 高伤怪移动：`brute_move_01.png` ~ `brute_move_04.png`
- 挥砍特效：`slash_01.png` ~ `slash_05.png`
- 背景：`hell_lava_bg.png`

## AI 生成提示词基准

角色和怪物都使用透明背景、同一朝向、同一尺寸。建议先生成整张序列帧图，再切成单张 PNG，避免每帧风格漂移。

```text
2D game sprite animation sheet, transparent background, 256x256 per frame, same character, same facing direction, dark lava dungeon roguelike style, readable silhouette, crisp stylized fantasy mobile game asset, no text, no scenery
```

## Cocos 挂载提醒

- 导入 PNG 后，在 Cocos 的资源管理器里选中图片，确认类型可作为 `SpriteFrame` 使用。
- 玩家 `Visual` 子节点挂 `Sprite`、`FrameAnimator`、`PlayerVisual`，把 idle/run/attack 图片按顺序拖进数组。
- 每种怪物 prefab 的视觉子节点挂 `Sprite`、`FrameAnimator`、`EnemyVisual`，把 move/hit/death 图片按顺序拖进数组。
- 第一版如果没有 hit/death 帧，可以先留空；脚本会用闪红和直接销毁兜底。
