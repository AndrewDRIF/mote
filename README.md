# 拾念

给每个念头一个去处。一个本地优先的记录与待办 APP，适配安卓手机，也可以在 Mac 浏览器使用。

项目主页：<https://github.com/AndrewDRIF/shinian>
版本下载与更新：<https://github.com/AndrewDRIF/shinian/releases>

正式签名发布使用项目根目录的 `正式签名打包.command`，第一次签名与 GitHub Release 的完整步骤见 `docs/PUBLISHING.md`。源码采用 MIT 许可证。

## 已实现

- 待办、灵感、待查、文案四类记录，统一快速新建入口。
- 直接输入正文；标题可不填，自动取正文开头 20 个字作为名字。
- 标签、星标、紧急/高/普通/低四档优先级、可选的截止日期。
- 记录、星标、完成三个主入口；全文搜索、标签筛选、日期/优先级排序。
- 保存成功和移入回收站的提示都在约 1.4 秒后自动淡出；回收站内容可从设置恢复。
- 截止日期使用可展开日历，可随时取消；排序菜单显示具体排序规则。
- 完成与重新打开、回收站、恢复、二次确认永久删除。
- 本地持久化、JSON 导入导出、版本校验、按 ID 和更新时间合并备份。新版本可读取 v1 旧记录和旧备份，继续保留 ID 与高/普通优先级；新备份使用 v2 格式，旧版 APP 无法导入。
- Mac 侧边栏布局、手机底部导航、原生安卓返回键处理、离线 PWA。

**当前边界**：截止日期只用于列表整理，不会弹出系统通知；尚未接入账号、云同步、AI 整理、语音转写、图片附件或桌面小组件。可以用安卓输入法自带的语音输入填写内容。数据不自动在 Mac 和手机间同步。

## 1.2.0（2026-12-10）

- 移入回收站的提示约 1.4 秒后淡出；删除的记录在“设置 → 回收站”恢复。
- 新建页改为短页面，保存按钮固定在可视区底部；标题、优先级、日期、标签、星标收在“补充信息”里。
- 安卓 Activity 明确使用 `adjustResize`，让页面可视区随软键盘缩小。
- 数据格式不变，直接覆盖安装，不要卸载旧版。
- 真机 vivo V2323A 已确认：新建时键盘自动弹出，保存按钮在键盘上方，无需下滑。

1.2.0 安装包：`releases/拾念-1.2.0-debug.apk`。已通过前端构建、9 项核心规则测试、浏览器交互回归、安卓 debug 构建和签名校验；签名与 1.1.0 一致。

## 1.1.0（2026-12-10）

- 保存成功提示约 1.4 秒后淡出，不再需要手动关闭。
- 新建时直接聚焦正文，标题可不填，自动取正文开头 20 字；标题放在可展开的可选项中。
- 移除今日聚焦，手机主导航仅保留记录、星标、完成；回收站仍可从设置进入。
- 优先级扩展为紧急、高、普通、低，按此顺序排序，同档按创建时间倒序。
- 日期改为可展开日历，默认不设日期，支持清除；排序菜单增加图标、选中状态和规则提示，并适配短屏手机。
- 数据存储位置保持不变；新版本读取 v1 本地记录/旧备份后，写入 v2 格式。旧有 ID、正文和高/普通优先级保持不变。

1.1.0 安装包：`releases/拾念-1.1.0-debug.apk`。

版本计划见 `docs/ROADMAP.md`，更新记录见 `docs/CHANGELOG.md`，工程流程见 `docs/DEVELOPMENT.md`。

## 本机环境（2026-12-10 已配置）

- Node.js 24.24.0 / npm 11.21.3，安装在 `~/.local/opt/`，命令链接在 `~/.local/bin/`。
- Android Studio Rabbit 3 / 2026.2.3，安装在 `/Applications/Android Studio.app`，首次启动向导已完成。
- SDK：`~/Library/Android/sdk`，已安装 Android 36、Build Tools 35.0.0 / 36.0.0、Platform Tools。
- Java：独立安装 Zulu OpenJDK 21。当前 Android Studio 自带 Java 25，因此本项目使用独立 Java 21；Gradle 8.14.3 已验证可正常启动并成功构建 debug APK。
- 终端环境变量位于 `~/.zprofile`。新开终端生效；已有终端可执行 `source ~/.zprofile`。
- 本机 SDK 路径写在 `android/local.properties`；Android Studio 的 Gradle Java 路径写在 `android/.gradle/config.properties`，均为本机配置，不应提交到 Git。

## 1. 先在 Mac 运行

安装 [Node.js 24 LTS](https://nodejs.org/)（带 npm），重新打开终端。项目用 Capacitor 8；Node 至少需要 22，推荐使用 24。

```bash
cd "/Users/liguangfei/CodexProjects/AI与算法/代码项目/daiban_app"
npm ci
npm run dev
```

打开终端显示的地址，通常是 http://localhost:5173 。首次打开是空白个人空间，没有预装虚构记录。

安卓和 Mac 在同一个 Wi-Fi 时，也可先访问终端显示的 Network 地址，例如 `http://192.168.1.10:5173` 体验手机布局。此方式需要 Mac 持续运行；不同地址/端口的网页数据互相独立，也与 APK 的数据独立。HTTP 局域网预览不提供离线安装能力。跨环境使用请导出再导入备份。

## 2. 安装到安卓手机（推荐）

### 准备 Android Studio

1. 在 Mac 安装 [Android Studio](https://developer.android.com/studio)，使用 2025.2.1 或更新版本；首次启动选择 Standard，完成 SDK 下载。
2. 打开 Android Studio → Settings → Languages & Frameworks → Android SDK，安装 **Android SDK Platform 36**，以及 SDK Build-Tools、Android SDK Platform-Tools。项目实际版本以 `android/variables.gradle` 为准。
3. Gradle JDK 使用 **Java 21**，位置在 Settings → Build, Execution, Deployment → Build Tools → Gradle。本机已设置为 `GRADLE_LOCAL_JAVA_HOME` 并指向独立安装的 Java 21。较新的 Android Studio 自带 Java 25，与本项目的 Gradle 8.14.3 不兼容，不要把本项目的 Gradle JDK 改成 Java 25。

参考：[Capacitor 8 环境要求](https://capacitorjs.com/docs/v8/getting-started/environment-setup)、[Capacitor Android 使用说明](https://capacitorjs.com/docs/v8/android)。本项目最低安卓版本以生成工程的 `minSdkVersion` 为准。

### 方式 A：USB 直接安装（第一次推荐）

在项目终端执行：

```bash
npm run android:sync
npm run android:open
```

安卓工程已包含在 `android/`。若自行删掉该目录，可先执行 `npm run build`、`npx cap add android` 重新生成。

1. 手机进入「设置 → 关于手机」，连续点击「版本号」开启开发者选项；回到开发者选项开启 **USB 调试**。不同品牌名称可能不同。
2. 用支持数据传输的 USB 线连接 Mac 与手机，在手机上允许这台电脑进行 USB 调试。部分品牌还需开启「通过 USB 安装」。
3. 等 Android Studio 的 Gradle Sync 完成，在顶部设备列表选择你的手机，点击绿色 **Run ▶**。
4. 手机桌面会出现「拾念」。之后断开数据线、关闭 Mac，也能独立记录和查看。

### 方式 B：生成 APK，再发到手机安装

1. 先执行 `npm run android:sync` 并打开安卓工程。
2. 在 Android Studio 的 Build 菜单中找到 **Build Bundle(s) / APK(s) → Build APK(s)**（新版可能显示为 Generate APKs）。
3. 构建成功后，APK 通常在 `android/app/build/outputs/apk/debug/app-debug.apk`。
4. 通过 USB、网盘或发给自己，将这个 APK 传到手机。手机点击 APK，为负责打开它的文件管理器临时允许「安装未知来源应用」，然后安装。

这是用于自己体验的 debug APK。正式分发时使用 **Build → Generate Signed App Bundle / APK** 创建 release 签名包。妥善保管签名密钥，以后覆盖安装必须使用相同包名和签名。不要把密钥提交到 Git。

**2026-12-10 已完成本机配置和安卓编译**：`./gradlew :app:assembleDebug` 成功，最新版 APK 位于 `releases/拾念-1.1.0-debug.apk`（约 4.1 MB），也可在上述默认输出目录找到。安装包已检查签名与应用信息，Android Studio 已识别连接的 vivo V2323A，尚未安装到手机进行运行验证。你可以直接把 `releases/` 中的 APK 传到手机安装，无需再次完成环境安装。

### 后续更新

```bash
npm run android:sync
npm run android:open
```

重新 Run 或构建 APK 覆盖安装。保持 `com.shinian.app` 包名、使用同一签名，通常可保留应用数据；更新前仍建议备份。**不要先卸载旧版**，卸载、清除应用数据都会导致本地记录丢失。

## 3. 数据备份与恢复

点右上角设置（Mac 是侧栏底部）→ 导出全部记录。

- 安卓：调用系统分享面板，选择可保存文件的应用或发给自己的设备，确认备份文件确实保存成功。系统面板中取消分享不会产生有效备份。
- 浏览器：下载 JSON 文件。
- 恢复：设置 → 从备份导入 → 选择 JSON → 检查条数 → 确认合并。不会直接清空当前空间；相同 ID 保留较新的更新时间，包含完成/删除状态。永久删除记录不生成同步墓碑，旧备份仍可能将其导回。

备份包含正文，是明文文件。定期备份，妥善保存。浏览器无痕模式、清除网站数据或系统清理可能丢失网页记录。网页与 APK 的存储各自独立。

## 4. 工程与扩展

```text
src/domain.ts        记录模型、查询、校验、合并规则
src/storage.ts       EntryRepository 接口、本地与原生存储、备份出口
src/App.tsx          记录界面和交互
src/styles.css       设计变量、桌面和移动端布局
src/controls.tsx     日期日历、排序菜单、自动消散提示
src/domain.test.ts   查询与备份规则测试
android/             Capacitor 原生安卓工程
capacitor.config.ts  包名、名称与网页输出配置
scripts/             图标、浏览器验证、正式签名与 GitHub 发布脚本
docs/                需求、版本流程和首次发布指南
```

界面不直接读写存储。可以替换 `EntryRepository` 为 SQLite/远端同步实现，同时保留记录结构。当前 Preferences（安卓）/localStorage（网页）适合个人文字记录，记录量大或接入附件时应迁移到数据库，不应把图片直接塞进 JSON。未来添加云同步需要设备时钟冲突处理、永久删除墓碑、认证和加密设计；当前备份合并不是实时同步协议。

```bash
npm test              # 数据与查询规则
npm run build         # TypeScript 检查与生产构建
npm run preview       # 生产网页预览，含离线缓存
npm run test:e2e      # 另开终端运行 preview 后执行，需安装本机 Chrome
```

浏览器安装版需将 `dist/` 部署到 HTTPS 站点，再用安卓 Chrome 的「安装应用/添加到主屏幕」。`localhost` 可用于 Mac 离线测试；普通手机局域网 HTTP 不能注册 Service Worker。无需部署网站即可通过上面的 APK 方式使用。

图标来自项目内 SVG 与 Pillow 绘图脚本，无外部图片/字体依赖。可选运行 `python3 scripts/generate-icons.py` 重新生成图标（需 `pip install Pillow`）。
