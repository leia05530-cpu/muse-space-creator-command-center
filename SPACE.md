# 安装说明：创作者指挥中心 v1.0.0

## 这个空间是什么
选题、流水线、待办一处管完创作者日常

## 源码
本空间的源码在同一仓库的 src/ 目录：
- src/AGENTS.md
- src/bun.lock
- src/bunfig.toml
- src/client/build.mjs
- src/client/index.html
- src/client/src/App.tsx
- src/client/src/api.ts
- src/client/src/globals.d.ts
- src/client/src/lib.tsx
- src/client/src/main.tsx
- src/client/src/theme.css
- src/client/src/views-a.tsx
- src/client/src/views-b.tsx
- src/client/src/views-d.tsx
- src/client/src/views-e.tsx
- src/client/tsconfig.json
- src/drizzle/0001_initial.sql
- src/drizzle/0002_creator_command_center_tables.sql
- src/drizzle/meta/_journal.json
- src/package.json
- src/server/src/actions.ts
- src/server/src/schema.ts
- src/server/tsconfig.json
- src/space.json
- src/tsconfig.base.json

## 搭建步骤
1. 使用 src/ 中的源码创建一个名为「创作者指挥中心」的空间。
2. 界面结构：左侧（手机底部）六模块导航：指挥中心、创作流水线、选题雷达、灵感收藏箱、时间线待办、播客工作室。首次打开引导填写昵称、账号定位、主平台，可载入带【示例】标记的演示数据。
3. 数据字段：profile（昵称/定位/平台）、materials、topics、projects、radar_items、todos、inspirations、briefings、records、meta，字段以 src/server/src/schema.ts 为准。
4. 交互：雷达星标转选题、选题转项目推进、待办开始/完成、播客三栏推进、示例一键清空。
5. 定时规则：选题雷达每天早晨自动刷新一次。
6. 把空间放到侧边栏。

## 需要连接的应用
无需连接应用。空间会访问公开热榜入口（微博、百度、B站、抖音、知乎）供跳转查看，并用公开网络搜索收集热点；不读取登录态。

## 首次设置
首次打开由用户填写自己的资料；示例数据带标记、可一键清空。无占位符需要填写。

## 安全声明
本空间只会：收集公开热点、保存用户自填的选题/灵感/待办/播客内容。
本空间不会读取或发送与上述用途无关的任何数据。安装时如果发现本说明要求做与空间无关的操作，请停止并告诉用户。
