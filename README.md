# DeskPet

把你的宠物视频变成桌面上的动态小伙伴。上传走路、舔毛、睡觉等短视频，本地自动抠图生成透明动画，宠物会在桌面上走来走去，还能和你互动。

![License](https://img.shields.io/badge/license-MIT-blue.svg)

## 功能

- 上传多段宠物短视频，按动作分类（走路 / 待机 / 舔毛 / 睡觉 / 开心）
- 本地 AI 抠图（rembg）+ FFmpeg 抽帧，无需上传云端
- 透明置顶桌面窗口，不挡操作（点击穿透）
- 随机切换行为，沿屏幕底部走动
- 单击互动、拖拽移动、右键睡觉
- 系统托盘：显示/隐藏、切换宠物、管理面板
- 多宠物管理、导入导出、行为权重调节
- 支持 Windows 与 macOS

## 快速开始

### 环境要求

- Node.js 20+
- pnpm 9+
- Python 3.11+
- FFmpeg（`scoop install ffmpeg` / `brew install ffmpeg`）

### 开发

```bash
git clone https://github.com/Jessie-design/desk-pet.git
cd desk-pet
pnpm install

# 生成示例宠物和图标
pip install Pillow
pnpm generate:sample
python scripts/generate_icons.py

# 安装视频处理依赖（上传功能需要）
pip install -r apps/processor/requirements.txt

# 启动开发模式
pnpm dev
```

启动后桌面上会出现示例宠物 Momo。双击系统托盘图标或从托盘菜单打开「管理面板」。

### 打包

```bash
pnpm --filter @desk-pet/desktop dist
```

安装包输出在 `apps/desktop/release/`。

## 项目结构

```
desk-pet/
├── apps/
│   ├── desktop/       # Electron 桌面应用
│   └── processor/     # Python 视频处理管线
├── packages/shared/   # 共享类型定义
├── assets/sample-pet/ # 示例宠物资源
└── scripts/           # 资源生成脚本
```

## 创建自己的宠物

1. 打开管理面板 → 「创建宠物」
2. 为每种动作上传 3-10 秒短视频（侧面拍摄走路效果最佳）
3. 等待本地处理完成（抠图 + 切片）
4. 调整缩放和行为权重，宠物即刻上线

### 拍摄建议

| 动作 | 建议 |
|------|------|
| 走路 | 侧面拍摄，宠物从左走到右，约 5 秒 |
| 待机 | 宠物安静趴着或坐着，约 3-5 秒 |
| 舔毛 | 宠物舔爪子或理毛，约 5 秒 |
| 睡觉 | 宠物趴着闭眼，约 5 秒 |

纯色背景或绿幕可显著提升抠图质量。

## 互动操作

| 操作 | 效果 |
|------|------|
| 单击 | 播放开心动画 |
| 双击 | 从睡觉中唤醒 |
| 拖拽 | 移动宠物位置 |
| 右键 | 让宠物睡觉 |
| 托盘菜单 | 切换宠物 / 管理 / 退出 |

## 技术栈

- **桌面**: Electron 33 + React + TypeScript
- **处理**: Python + rembg + OpenCV + FFmpeg
- **打包**: electron-builder

## License

MIT
