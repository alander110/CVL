# CVL - 轻量级剪贴板管理器

一款基于 Tauri 2.x 构建的高性能桌面剪贴板管理器，专为开发者和效率型用户打造。

## 特性

- ⚡ **极致轻量** — 安装包 < 8MB，运行内存 < 80MB
- 🦀 **原生性能** — Rust 后端直接调用 Windows API，无中间层
- 🎨 **现代化 UI** — React 19 + Tailwind CSS，支持深色/浅色主题
- 🔍 **智能搜索** — SQLite FTS5 全文索引，毫秒级响应
- 📋 **多格式支持** — 文本、HTML、RTF、图片、文件、代码片段
- 🏷️ **标签系统** — 灵活的标签分组和自动标签
- 🔀 **内容对比** — Myers diff 算法，支持行级/词级对比
- 🖱️ **拖拽交互** — 支持拖拽内容到外部应用

## 技术栈

| 层级 | 技术 |
|------|------|
| 前端框架 | React 19 + TypeScript 5.x |
| 状态管理 | Zustand 5 |
| UI 样式 | Tailwind CSS 3.4 |
| 虚拟滚动 | @tanstack/react-virtual |
| 桌面框架 | Tauri 2.x |
| 后端语言 | Rust |
| 数据库 | SQLite (rusqlite) + FTS5 全文搜索 |
| 系统 API | windows-sys (Win32) |

## 系统要求

- Windows 10 1809+ / Windows 11
- WebView2 运行时（Windows 10/11 通常已预装）

## 开发环境

### 前置条件

- [Rust](https://rustup.rs/) (最新稳定版)
- [Node.js](https://nodejs.org/) >= 18
- [Tauri CLI](https://tauri.app/) (`cargo install tauri-cli`)

### 安装依赖

```bash
# 安装前端依赖
npm install

# 验证 Rust 编译
cd src-tauri && cargo check
```

### 启动开发

```bash
npm run tauri dev
```

### 构建发布

```bash
npm run tauri build
```

构建产物位于 `src-tauri/target/release/bundle/`。

## 项目结构

```
CVL/
├── src/                    # React 前端
│   ├── components/         # UI 组件
│   ├── stores/             # Zustand 状态管理
│   ├── hooks/              # 自定义 Hooks
│   ├── types/              # TypeScript 类型定义
│   ├── utils/              # 工具函数
│   └── styles/             # 全局样式
├── src-tauri/              # Rust 后端
│   └── src/
│       ├── clipboard/      # 剪贴板监控模块
│       ├── commands/       # Tauri IPC 命令
│       ├── db/             # 数据库模块
│       └── models/         # 数据模型
├── assets/icons/           # 应用图标
└── docs/                   # 文档
```

## 快捷键

| 快捷键 | 功能 |
|--------|------|
| `Ctrl+Shift+V` | 唤出/隐藏主窗口 |
| `Ctrl+Shift+P` | 暂停/恢复剪贴板捕获 |
| `Ctrl+Shift+1~9` | 快速粘贴最近第 N 条 |
| `↑` / `↓` | 列表导航 |
| `Enter` | 复制并粘贴 |
| `Escape` | 隐藏窗口 |

## 数据存储

- 数据库：`%APPDATA%/CVL/clipboard.db`
- 图片：`%APPDATA%/CVL/images/`

## 许可证

MIT License
