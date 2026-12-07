# 更新 dsh-boot-nexus 至 0.9.2

> 本地候选稿，待发布质量门禁通过后补入真实资产数字并更新既有 PR #21374。当前未提交此正文；不要用候选字眼作为最终 PR 状态。

## 变更

将既有 `data/plugins/zeki520__dsh-boot-nexus.yml` 的安装 tarball 更新至 v0.9.2，刷新中英文简介并标注最低宿主 `DSH >=0.2.2-rc.1`。继续使用原 repo URL、条目文件、名称、作者、图标和 ui 分类，沿用原收藏身份和评论线程。

该 PR 继续承载既有 0.9.1 升级请求，最终目标改为 0.9.2；不另建重复条目。两个生成 README 的改动按贡献规范交回上游流程，最终源 diff 仅包含自身 YAML。

## 发行与兼容依据

- 目标 Release：https://github.com/zeki520/dsh-boot-nexus/releases/tag/v0.9.2
- 目标 tarball：https://github.com/zeki520/dsh-boot-nexus/releases/download/v0.9.2/dsh-boot-nexus-0.9.2.tgz
- 最低 DSH 从该 tag 的 package manifest 派生，未添加非官方 YAML engines/version 字段。
- 本轮实际 rc.5 安装器预发布准入：rc.0=false，rc.1–rc.5 和 0.2.2=true；真实 GUI 回归与性能证据按发布工程报告分别登记。

## 提交前需填入的验证结果

- 发行 commit/tag：pending。
- tgz 精确 bytes / SHA-256：pending。
- 公开下载复验、包源/媒体清单、自动化、独立终审：pending。
- 正式 rc.5 安装/GUI 与数据保留/回滚：pending。

## 上游验收

合并和网站构建后，检查同一 repo URL 的 catalog version=0.9.2、固定 tarball 与 releaseManifest.tarball 相等、releaseManifest.enginesDsh=`>=0.2.2-rc.1`，公开详情页与本机市场最低宿主不再显示未声明。若上游尚未合并或部署，发布账本保持 MARKET PENDING。
