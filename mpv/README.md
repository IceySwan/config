# mpv 精简便携配置

从日常使用的 `dyphire/mpv-config` 抽象精简而来，去除大体积字体、着色器、缓存与冗余脚本，仅保留核心画质参数、个人按键习惯及少量跨平台纯 Lua 脚本（总计 ~1 MB）。

## 包含组件

- **核心配置**: `mpv.conf` / `input.conf` / `inputevent_key.conf` / `umpv.conf`
- **轻量脚本 (`scripts/`)**:
  - `uosc` (+ `fonts/` 图标字体): 现代界面、进度条、菜单与文件浏览器
  - `thumbfast.lua`: 进度条缩略图预览
  - `inputevent.lua`: 单击 / 长按 / 条件键位事件
  - `evafast.lua`: 长按方向右键平滑倍速（含字幕减速上限）
  - `autoload.lua`: 自动加载同目录同类媒体文件到播放列表
  - `auto-save-state.lua`: 定时保存播放进度并在播完后自动清理
  - `undoredo.lua`: 撤销 / 重做误触跳转 (`Ctrl+Z` / `Ctrl+X`)
  - `fix-avsync.lua`: 切换音频设备时修复滤镜导致的音画不同步

## 部署方式

### Windows（推荐）

1. 下载 [shinchiro mpv](https://github.com/shinchiro/mpv-winbuild-cmake/releases)（或 `winget install mpv`）
2. 任选一种配置方式：
   - **便携模式**：将本目录全部内容复制到 `mpv.exe` 同级下的 `portable_config/` 目录
   - **全局模式**：将本目录全部内容复制到 `%APPDATA%\mpv\`
   - **单实例模式（可选）**：如使用 [umpv](https://github.com/zhongfly/umpv-go)，将 `umpv.conf` 复制到 `umpv.exe` 同级目录

### Linux / macOS

1. 将本目录内容复制到 `~/.config/mpv/`
2. 打开 `mpv.conf`，注释 `Windows 平台专属` 4 行，并取消注释 `input-ipc-server=/tmp/mpvsocket`

## 个人常用按键速查

| 按键 | 功能 |
| --- | --- |
| `1` | 退出全屏并恢复视频 1:1 原始分辨率窗口 |
| `2` / `Enter` | 切换全屏 |
| `Space` 单击 / 空闲单击 / 长按 | 播放暂停 / 打开观看历史 / 切至 3 倍速 |
| `→` 单击 / 长按 | 快进 5 秒 / 平滑加速（有字幕时限速 1.5x） |
| `Tab` 单击 / 长按 | 开关统计信息 / 临时显隐 uosc 界面 |
| `` ` `` / `o` | 打开 uosc 文件浏览器 |
| `PgUp` / `PgDn` | 上/下一章（首尾章或长按切换上/下一个文件） |
| `Ctrl+Z` / `Ctrl+X` | 撤销 / 重做进度跳转 |
| `Alt+T` | 切换窗口置顶（默认开启，暂停自动取消置顶） |
| 鼠标右键 | 打开 uosc 菜单 |
