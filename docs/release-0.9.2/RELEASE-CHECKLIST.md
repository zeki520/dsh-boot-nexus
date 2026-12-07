# v0.9.2 发布门禁清单

本清单与[工程报告](<RELEASE-REPORT.md>)配套。勾选只表示本轮证据实际存在；历史通过不代填。所有发布写操作在质量门禁后执行。

## 基线与保护

- [x] 定位插件 Git origin 与默认分支，建立独立发布工作树。
- [x] 保留原工作副本和既存未提交文件。
- [x] 只读核实 GitHub 认证及各仓库 push 权限，未披露密钥。
- [x] 核实正式 ASAR 宿主为 rc.5，记录原文件哈希。
- [x] 备份实际安装插件、profile 与配置到仓库外私密目录。
- [x] 旧官方 0.9.1 tgz/配置/profile/14 媒体指纹已登记，[双轨回滚命令](<ROLLBACK.md>)已准备。
- [ ] 补全浏览器本机存储恢复与正式 desktop 双轨恢复演练。

## 源码与质量

- [x] 最低宿主在唯一 manifest 源声明 `>=0.2.2-rc.1`，生成工件一致。
- [x] 用实际 rc.5 检查器与已安装 dshmarket 纯函数核对版本输入 rc.0 false、rc.1–rc.5/0.2.2 true；最终包安装另验。
- [ ] package/锁文件（若有）/manifest/index/UI/当前徽章/install/notes 均为 0.9.2。
- [ ] 历史版本说明保留；当前安装指针不残留旧版。
- [x] 本轮确认项有定位、触发、影响和证据并去重：P0=0/P1=0/P2=8/P3=1；产品 P2 6、工程 P2 2、工程 P3 1。原 8 项既有；N092-P2-08 基线已有/本轮引入待定，不作全历史断言。
- [x] N092-P2-08 固定 NativeDog1 BSD 全文已补入源码，1851 bytes、Git blob 42e61dc0151ad38253be77d731771ccc1d1d9391；原 NOTICE/媒体/业务代码未改。
- [ ] r3 prepack 后核验全文 SHA-256、版权/三条件/免责声明 6 标记及根 CREDITS 引用在最终包完整存在；r2 缺失记录保留。
- [ ] whale 确切 2K 变换链/原始权属、bigfish 对 Nexus 的分发范围证据齐备；BSD 覆盖 media/*.mp4 的范围子项已有原文依据。
- [x] 解决测试接入失败并保留 before；最新完整测试 530：529 pass/0 fail/1 skip，39320.0846ms。
- [ ] build、包、迁移、生命周期与错误注入实测；skip/not-run 独立列明。
- [ ] 正式 rc.5 实装、三引擎、音频、屏保、配置重读、刷新/重启和禁用清理证据齐备。
- [ ] 同素材同配置性能对照齐备，无降画质或关闭特效。
- [ ] 文档格式、隐私/临时文件、依赖和许可证检查完成。
- [x] 独立 Standards/Spec 最新源码及生成物终审：候选代码合入 PASS。
- [ ] 正式 GUI/媒体/数据保护等必需门禁齐备，正式发布裁决允许发行。

## 候选包与 Git

- [ ] r3 prepack pending：文档冻结后统一打包、核验和实装；最终候选从最终提交构建，安装测试使用的资产与待上传字节一致。
- [ ] 包 manifest、所有声明媒体、Suite/550C 来源和许可证完整；包内文件按清单比对源码。
- [ ] 文档冻结后重包/实装，在包外 receipt 记录最终路径、bytes、SHA-256、commit；Release 校验附件不入包，避免自指。
- [x] 原基准 CRLF 已验证；一次性 cr-at-eol 检查保留尾空格/tab 规则，Standards 独立执行 exit 0；不宣称默认 diff --check 已通过。
- [ ] `git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check 5a994b0b61ae78fafc7c83dbedf6548ce7546dc9`、最终 diff 和状态已复核，无用户配置/密钥/私密路径。
- [ ] 发布前重新读取 origin/main，确认推送可快进；无强推。
- [ ] 最后重新查 v0.9.2 远端 tag 和 Release；任何已存在的冲突均停止。
- [ ] 用户授权范围内提交并 push 最终实现，记录完整 commit SHA。
- [ ] 新建 annotated v0.9.2 tag 指向最终 commit，push 新 tag。

## GitHub Release

现有 `.github/workflows/release-asset.yml` 不创建 Release，仅手动构建上传。首选一次上传已验收的本地包，避免 CI 重建和本地上传争抢。下面是门禁后执行形态，`<...>` 由真实工件填入：

```bash
git -c core.whitespace=blank-at-eol,blank-at-eof,space-before-tab,cr-at-eol diff --check 5a994b0b61ae78fafc7c83dbedf6548ce7546dc9
git fetch origin main
git merge-base --is-ancestor origin/main HEAD
git ls-remote --tags origin refs/tags/v0.9.2 'refs/tags/v0.9.2^{}'
gh release view v0.9.2 --repo zeki520/dsh-boot-nexus --json tagName,url,assets
```

精确 Release 查询以 `release not found` 作为预期的尚未占用状态；网络/认证失败不等同于不存在。人工核对结果后，在最终已提交 HEAD 上：

```bash
git push origin HEAD:main
git tag -a v0.9.2 <RELEASE_COMMIT> -m 'dsh-boot-nexus v0.9.2'
git push origin refs/tags/v0.9.2
gh release create v0.9.2 <VERIFIED_ARTIFACT_DIR>/dsh-boot-nexus-0.9.2.tgz <VERIFIED_ARTIFACT_DIR>/SHA256SUMS-0.9.2.txt --repo zeki520/dsh-boot-nexus --verify-tag --title 'dsh-boot-nexus v0.9.2' --notes-file docs/release-0.9.2/RELEASE-NOTES.md
```

- [ ] Release 创建成功且 tag/commit/资产名一致，中文说明只写已验证事实。
- [ ] 下载工具下载公开资产到验证目录，核对 SHA-256、bytes、包 manifest 和媒体清单。
- [ ] 不删除/重写历史 Release、tag 或不同字节同名资产。
- [ ] 本地实装字节上传与 workflow 重建上传只选一种；硬化后的 workflow 已移除 clobber，仍避免并行争抢。

## 既有市场条目

- [ ] GitHub 资产公开下载及 hash 验收完成后，才应用[候选 YAML](<market-entry-candidate.yml>)。
- [ ] 复用 [PR #21374](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/pull/21374)，同 fork 分支原地追加提交。
- [ ] upstream main 上最终 diff 只保留自身 YAML；原 PR 的生成 README 变更按官方流程消除。
- [ ] 保留 URL/name/分类/图标/条目文件，更新 tarball 与准确双语简介。
- [ ] `gh pr checks 21374 --repo awesome-dsh-plugin/awesome-dsh-plugin` 所需检查通过。
- [ ] 上游审查/合并/网站构建状态分别记录；合并不是最终用户可见验收。
- [ ] 公开 plugins.json 中 version 0.9.2、正确 tarball、releaseManifest.version 0.9.2、enginesDsh `>=0.2.2-rc.1` 且 manifest.tarball 精确相等。
- [ ] 公开详情页安装命令、原 URL、star 来源和评论线程一致；本机刷新后卡片替代未声明并可安装/更新。
- [ ] 实际 dshmarket 1.86.1 卡片与网站 plugins.json 验收；原生 format-1 index 当前不收 GitHub-only Nexus，单列上游能力缺口，不互相代替。
- [ ] 最终报告区分 GitHub 已发布、市场已提交/审核中/已同步/用户可安装，给出对应链接。
