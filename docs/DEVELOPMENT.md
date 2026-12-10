# 拾念 · 产品与工程流程

这份文档规定需求如何进入、代码如何提交、版本如何发布和回退。目标是让每次改动都可追溯、可验证、可回退。

## 1. 文档分工

| 路径 | 作用 |
| --- | --- |
| `docs/ROADMAP.md` | 需求池与版本计划，每条需求带验收标准 |
| `docs/CHANGELOG.md` | 已发布版本的变更、数据影响、验证范围、回退方式 |
| `docs/DEVELOPMENT.md` | 本流程 |
| `README.md` | 安装、运行、构建、当前边界 |

需求只在 ROADMAP 里维护，不散落在聊天记录或代码注释里。

## 2. 需求分析

每个版本开工前，在 ROADMAP 的该版本小节写清六件事，控制在十行以内：

1. 场景：谁在什么情况下遇到什么问题。
2. 要做：本次范围内的事。
3. 不做：明确排除的事。
4. 验收：能观察、能自动化的判定。
5. 数据：存储位置、格式、是否迁移。
6. 备份：旧备份能否导入，新备份能否被旧版读取。

每条需求一行：状态、一句话、验收、目标版本。状态只有四种：

- `[ ]` 待做
- `[~]` 做中，同一时间只有一条
- `[x]` 已实现并通过发布前验证；真机未验证时，版本标题写“候选”
- `[-]` 放弃或延后，写一句原因

## 3. 分支

- `main`：只放已发布状态，任何时候都能构建出可安装的 APK。
- `feat/<版本>-<短名>`：一个版本一个分支，例如 `feat/v1.2-quick-capture`。
- `hotfix/<短名>`：从上一个标签切出，修完合并回 `main` 并发布补丁版本。

不直接在 `main` 上改代码。合并使用 `git merge --no-ff`，保留版本边界。

## 4. 提交

Conventional Commits。标题一行，不超过 50 个字符，句末不加句号。

| 类型 | 用途 |
| --- | --- |
| `feat` | 用户可感知的新功能 |
| `fix` | 缺陷修复 |
| `docs` | 文档 |
| `test` | 测试 |
| `build` | 依赖与构建配置 |
| `refactor` | 不改变行为的重构 |
| `chore` | 版本号、图标等杂项 |

数据格式或旧备份兼容性被破坏时，标题加 `!`，正文写 `BREAKING CHANGE: ...`。

一次提交只做一件事。流程文档、功能、发布准备分开提交，方便单独回退。

## 5. 开发与验证

顺序：先让验收标准可执行，再实现，再回归。

| 命令 | 检查内容 |
| --- | --- |
| `npm test` | 记录模型、查询、备份规则 |
| `npm run build` | TypeScript 类型与生产构建 |
| `npm run test:e2e` | 浏览器实际操作：新建、编辑、搜索、回收站、备份、离线、失败保护 |
| `npm run android:sync` | 把网页产物同步进安卓工程 |
| `cd android && ./gradlew :app:assembleDebug` | 安卓安装包 |

`npm run test:e2e` 需要先在另一个终端运行 `npm run preview`，并安装本机 Chrome。

## 6. 发布

1. ROADMAP 中该版本需求全部 `[x]`，`git status` 干净。
2. 依次通过上表全部命令。
3. `package.json` 的 `version`、`android/app/build.gradle` 的 `versionName` 与标签一致；`versionCode` 每次加一。
4. CHANGELOG 写好该版本条目：用户可感知变更、数据与备份影响、验证范围、真机验证情况。
5. 合并到 `main`：`git switch main && git merge --no-ff feat/<分支>`。
6. 打标签：`git tag -a v<版本> -m "拾念 <版本> <一句话>"`。
7. 构建 APK，`apksigner verify` 确认签名与上一版一致，复制到 `releases/拾念-<版本>-debug.apk` 并生成 `.sha256`。
8. 手机上覆盖安装，不卸载，确认旧记录还在、能新建、能导出备份。

第 8 步没有做，就在 CHANGELOG 写明“真机验证未完成”，不算正式发布。

## 7. 回退

| 情况 | 命令 |
| --- | --- |
| 查看两个版本的差异 | `git diff v1.1.0..v1.2.0 -- src/` |
| 从某个版本继续开发 | `git switch -c rollback/v1.1.0 v1.1.0` |
| 撤销 `main` 上的一次合并并继续前进 | `git revert -m 1 <合并提交>` |
| 找回误删的提交 | `git reflog`，再 `git switch -c rescue/<名> <提交>` |
| 丢弃未提交的改动 | `git restore <路径>` |

代码回退不等于数据回退。APP 数据保存在手机本地，版本只决定读写格式。回退前先确认旧版能读取当前备份；不能读取时，先在当前版本导出备份并保留，再决定是否回退。

## 8. 安装包与签名

- `versionCode` 只增不减，决定能否覆盖安装。
- `versionName`、标签、`package.json` 的 `version` 三者一致。
- 当前使用本机 debug 签名 `~/.android/debug.keystore`，自用足够。不要清理该文件，否则无法覆盖更新。
- 对外分发使用 `npm run android:release` 生成独立密钥和正式包。密码只在本机终端输入，不写入仓库或配置；文件在仓库外备份。详细步骤见 `docs/PUBLISHING.md`。
- APK、截图、构建产物不入库，见 `.gitignore`。

## 9. 不入库的内容

`node_modules/`、`dist/`、`releases/`、`test-results/`、`android/.gradle/`、`android/.idea/`、`android/local.properties`、密钥文件、`.env*`、个人备份 JSON 所在的 `backups/`。

判断标准：能从入库内容重新生成的，不入库；包含正文或密钥的，绝不入库。

## 10. 远端

当前远端状态以 `git remote -v` 为准。首次公开发布流程见 `docs/PUBLISHING.md`；新版本先人工评审源码与安装包，再运行 `npm run github:publish -- 账号/仓库名`。密钥不上传 GitHub，也未配置云端签名。
