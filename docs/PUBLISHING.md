# 第一次公开发布拾念

## 这些名字分别是什么

| 名字 | 可以理解为 | 用来做什么 |
| --- | --- | --- |
| Git 仓库 | 源码的版本档案 | 保存每次修改，并回到旧版本 |
| GitHub 仓库 | 放在网上的版本档案 | 别人看源码、提出问题、参与开发 |
| Git 标签 | 固定的版本书签 | `v1.2.0` 永远指向当时的发布代码 |
| GitHub Release | 某版本的下载页 | 放更新说明、APK 和校验文件 |
| debug 构建 | 开发时使用的安装包 | 调试和本机测试 |
| release 构建 | 面向用户分发的构建 | 关闭调试功能，使用开发者正式签名 |
| APK | 安卓安装文件 | 用户下载后直接安装 |
| AAB | 应用商店的上传文件 | 交给 Google Play，由商店生成安装包；不能直接点开安装 |
| 密钥库 `.p12` | 带密码保护的签名文件 | 保存正式私钥和公开证书 |
| 私钥 | 开发者的电子签字工具 | 用来签安装包，必须保密 |
| 密钥别名 | 文件里面这把钥匙的名字 | 新密钥默认 `mote`，已有密钥沿用配置中的别名 |
| 密码 | 打开签名文件的密码 | 自己设置，并保存在密码管理器中 |
| 证书指纹 | 签名的公开识别码 | 可以公开，用来核对来源，不能用来冒充签名 |

GitHub Release 和 Android release 构建是两回事：前者是网页，后者是构建方式。安装包上传到 GitHub，不代表通过应用商店审核，也不会自动获得用户。

## 1. 第一次生成自己的正式密钥

双击项目根目录的 `正式签名打包.command`，或在自己的终端运行：

```bash
npm run android:release
```

脚本会依次询问：

1. 密钥文件保存路径。新密钥默认放在 `~/Library/Application Support/MOTE/signing/`，已有密钥沿用签名配置中的原路径；必须在项目目录之外。
2. 别名。新密钥直接回车使用 `mote`；已有密钥会自动沿用原别名。
3. 密码及确认。输入时没有星号也没有字符，这是正常的，不要把密码发到聊天或提交到 Git。

项目内的 `android/signing.local.json` 只记录路径、别名和公开证书指纹，已被 Git 忽略，不含密码。再次打包使用原密钥，只询问密码。

将 `.p12` 文件备份到另一处安全位置，密码另存。GitHub 不需要你的私钥。丢失本项目的签名私钥或密码，通常无法继续给现有安装者正常覆盖更新。

## 2. 找到安装包

构建成功后生成：

```text
releases/v1.2.1/
  mote-1.2.1-release.apk
  mote-1.2.1-release.aab
  SHA256SUMS.txt
  SIGNING-CERTIFICATE.txt
```

以上文件都可以作为 GitHub Release 附件。`.p12`、密码、本机签名配置、个人 JSON 备份都不能上传。

脚本会验证 APK 签名和 AAB 签名，并检查正式证书没有被意外更换。若同版本归档已存在，会保留原文件并停止；下一次正式发布应提升版本号。

## 3. 从 debug 版切换

第一次更换正式签名时，原 debug 版通常不能直接覆盖。请先在旧版「设置 → 导出全部记录」，确认备份文件已保存，再卸载 debug 版、安装正式版、导入备份。只卸载不备份会丢失本地记录。

正式版使用同一个包名和同一把正式签名密钥，之后即可覆盖更新。当前没有自动更新功能，需要下载新版 APK 手动安装。

## 4. 登录 GitHub

使用官方 [GitHub CLI](https://cli.github.com/)：

```bash
gh auth login --hostname github.com --git-protocol https --web
gh auth setup-git
```

按终端提示在浏览器完成登录与授权。不需要把 GitHub 密码、令牌或一次性验证码发到聊天里。

## 5. 发布到公开仓库

先确认要公开的账号/仓库名称和源码许可证。公开源码不等于自动允许别人修改或再分发；采用 MIT 等开源许可证是另一项明确决定。

在功能分支完成准备，真机确认正式包运行正常后，按 `docs/DEVELOPMENT.md` 提交、合并到 main 并打新标签。不要移动已经发布过的旧标签。

```bash
npm run github:publish -- 你的GitHub用户名/mote
```

也可以先完成正式签名和真机验证、合并新版本标签后，直接双击项目根目录的 `发布到GitHub.command`。若尚未登录，它会在终端启动 GitHub 官方网页登录流程；登录完成后继续发布。

脚本会检查：main 工作区干净、当前标签指向 HEAD、安装包校验值正确、APK 使用你的正式密钥、没有密钥文件被 Git 跟踪。随后创建或连接指定的公开仓库，推送 main 和本次标签，发布 Release 并附加四个下载文件。已有同名 Release 时不会覆盖其文件。

本脚本不上传以前的 debug 安装包或其它历史标签。Git 提交历史仍会随 main 一起推送，首次公开前应检查历史中没有私人内容。源码检索和忽略规则不能替代发布前审查。

## 6. 收反馈与下次迭代

用户从 Releases 下载 APK，从 Issues 提交「问题反馈」或「功能建议」。你将采纳的建议记入 ROADMAP，在新功能分支实现，完成验证后提升 `package.json`、`package-lock.json`、Android `versionName` 和单调递增的 `versionCode`，写更新说明，打新标签再发布。

GitHub 不会自动推送安装更新；商店的评价体系、账号认证、备案等另按目标平台要求准备。

参考：[Android 官方签名说明](https://developer.android.com/studio/publish/app-signing)、[GitHub Release 创建命令](https://cli.github.com/manual/gh_release_create)。
