# Dream Canvas

面向 AI 短视频 / 漫剧生产的无限画布工作台。

用节点编排提示词、参考图、图片与视频生成流程，在浏览器里完成从文生图、图生图到图生视频的创作链路。当前为可本地运行的开源 MVP：前后端分离，数据默认落在本地 JSON，供应商密钥服务端加密存储。

[English summary](#english-summary) · [快速开始](#快速开始) · [功能](#功能) · [架构](#架构)

---

## 功能

### 项目管理
- 创建 / 重命名 / 更换封面 / 删除项目
- 项目列表与最近更新时间

### 无限画布
- 双击空白处添加节点
- 拖拽连线；从节点拉出可直接创建下游节点
- 缩放、平移、Shift 多选
- 右键节点：复制 / 删除
- 多选工具栏：成组、解组、横向 / 纵向整理、批量删除
- 结构变更与拖拽结束后自动保存

### 节点类型
| 节点 | 说明 |
|------|------|
| 文本 | 旁白 / 提示词草稿 |
| 图片生成 | 文生图、图生图（读取上游参考图） |
| 视频生成 | 文生视频、图生视频（读取上游参考图） |
| 音频生成 | 预留（UI 已有，供应商适配待接入） |
| 媒体上传 | 本地图片 / 视频 / 音频 |
| 图层编辑 / 视频合成 | 预留扩展位 |

### 生成能力（已接通）
当前已接通 **Agnes** 图片与视频：

- **文生图**：图片节点填写提示词后生成
- **图生图**：上游图片节点（或上传图）连到图片节点，自动带上参考图
- **图生视频**：上游图片连到视频节点，自动带上参考图与时长 / 分辨率参数

本地上传的参考图会在服务端转为 data URL 再交给供应商（外网无法直接访问本机 `/api/uploads`）。

### 资产库
- 项目级资产抽屉：上传媒体 + 画布生成结果
- 单条删除（二次确认）
- 删除画布节点时同步清理关联资产 / 生成记录

### API 配置
- 多供应商配置入口（Agnes / OpenAI 兼容 / 火山 / 可灵 / MiniMax 等类型位）
- API Key 仅服务端保存，AES 类加密后落盘，前端只见预览

---

## 技术栈

| 层 | 技术 |
|----|------|
| Web | React 19、TypeScript、Vite、React Flow（`@xyflow/react`）、Radix UI、Lucide |
| API | NestJS 11、TypeScript |
| 存储（MVP） | 本地 JSON 原子写入 + `data/uploads` 文件 |
| 包管理 | pnpm workspace monorepo |

生产环境建议演进为：PostgreSQL + Redis/BullMQ + S3/MinIO + 独立媒体 Worker（仓库内 `docker-compose.yml` 已预置 Postgres / Redis / MinIO，供后续接入）。

---

## 仓库结构

```text
dreamCanvas/
├── apps/
│   ├── web/                 # 前端（Vite + React）
│   └── api/                 # 后端（NestJS）
│       ├── data/            # 本地数据库与上传文件（默认 gitignore）
│       └── src/
├── docker-compose.yml       # 可选基础设施
├── .env.example
└── package.json
```

---

## 快速开始

### 环境要求

- Node.js **≥ 20.19**（建议 22 LTS）
- [pnpm](https://pnpm.io/) 9+（仓库声明 `packageManager: pnpm@11.9.0`）

### 安装与启动

```bash
# 克隆
git clone <your-repo-url> dreamCanvas
cd dreamCanvas

# 安装依赖
pnpm install

# 环境变量（任选其一）
cp .env.example .env
# 或
cp apps/api/.env.example apps/api/.env

# 开发模式：同时启动 Web + API
pnpm dev
```

启动后：

| 服务 | 地址 |
|------|------|
| 前端 | http://localhost:5173 |
| API | http://localhost:4100/api |
| 健康检查 | http://localhost:4100/api/health |

前端开发服务器已将 `/api` 代理到后端，一般无需改 `VITE_API_BASE_URL`。

### 环境变量

根目录 `.env.example`：

```env
PORT=4100
WEB_ORIGIN=http://localhost:5173
APP_ENCRYPTION_KEY=replace-with-a-long-random-secret
VITE_API_BASE_URL=/api
```

可选：指定数据库文件绝对路径（避免从 monorepo 根目录启动时读到错误库）：

```env
DATABASE_FILE=/absolute/path/to/apps/api/data/dream-canvas.json
```

> **安全提示**：生产环境务必使用高强度随机 `APP_ENCRYPTION_KEY`，且不要将 `.env`、密钥、本地 `data/*.json` 提交到 Git。

### 配置 Agnes 并开始生成

1. 打开前端 → **API 配置**（或设置页）
2. 新增 / 编辑供应商，类型选 **Agnes**
3. 填写 Base URL、图片模型、视频模型与 API Key
4. 回到项目画布，双击添加「图片生成」节点，输入提示词并生成

示例模型名（以你账号可用模型为准）：

- 图片：`agnes-image-2.1-flash`
- 视频：`agnes-video-v2.0`

### 常用脚本

```bash
pnpm dev          # 前后端一起开发
pnpm dev:web      # 仅前端
pnpm dev:api      # 仅后端
pnpm build        # 全量构建
pnpm typecheck    # 类型检查
pnpm test         # 单元测试
pnpm format       # Prettier 格式化
```

单独启动已构建的 API：

```bash
pnpm --filter @dream-canvas/api build
pnpm --filter @dream-canvas/api start
```

---

## 生成链路说明

```text
文生图     图片节点 + prompt
              │
              ▼
图生图     图片A (mediaUrl) ──edge──► 图片B + prompt
              │
              ▼
图生视频   图片 (mediaUrl) ──edge──► 视频节点 + prompt + duration/resolution
```

前端会通过连线查找上游第一张可用参考图；后端在调用供应商前解析参考图（HTTPS URL 直传，本地上传转 base64）。

---

## 数据与隐私

- 默认数据库：`apps/api/data/dream-canvas.json`
- 上传文件：`data/uploads/`（相对 API 进程工作目录）
- API Key：加密存储于数据库 JSON，不以明文返回前端
- `.gitignore` 已忽略 `.env`、本地 JSON 数据与日志

开源克隆后首次运行会自动创建空数据库。

---

## 当前限制 / Roadmap

- [x] 无限画布与项目 CRUD
- [x] Agnes 文生图 / 图生图 / 图生视频
- [x] 资产库与节点级联清理
- [ ] 音频生成、视频合成真实接入
- [ ] 更多供应商 Adapter（OpenAI 兼容、可灵、火山等）
- [ ] 用户系统与多租户
- [ ] PostgreSQL + 对象存储 + 异步队列生产架构
- [ ] 协作与版本历史

欢迎 Issue / PR。较大改动建议先开 Issue 讨论。

---

## 贡献

1. Fork 本仓库  
2. 创建分支：`git checkout -b feature/your-change`  
3. 开发并确保 `pnpm typecheck` 与 `pnpm test` 通过  
4. 提交 PR，说明动机与验证方式  

---

## License

建议使用 MIT License。若仓库根目录尚无 `LICENSE` 文件，发布前请自行添加并与本声明保持一致。

---

## English Summary

**Dream Canvas** is an open-source infinite-canvas workstation for AI short-video / comic-drama production.

Compose text, reference images, image generation, and video generation as nodes on a graph. The MVP runs locally with a React + NestJS monorepo, JSON file storage, encrypted provider API keys, and a working **Agnes** adapter for text-to-image, image-to-image, and image-to-video.

```bash
pnpm install
pnpm dev
# Web http://localhost:5173
# API http://localhost:4100/api/health
```

Configure an Agnes provider in the settings UI, then generate from the canvas.
