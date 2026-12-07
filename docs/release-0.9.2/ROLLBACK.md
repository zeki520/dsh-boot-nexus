# v0.9.2 回滚与数据恢复指南

记录日期：2026-12-07。这是已核验备份配套的执行步骤；本轮仅对隔离 profile 使用真实 rc.5 CLI，未切换或重启正式 desktop。最终候选包实装与双轨恢复演练的结果写包外 receipt。

## 备份与环境绑定

公开文档使用环境变量。操作者从私密交付记录填入已有真实路径，不把个人目录、媒体名称或配置内容抄进仓库。DSH_CLI 指向真实 rc.5 的 node_modules/@deepseek-ai/dsh/lib/bin.js；该包 manifest 的 bin 已确认。DSH_HOME 指向目标 DSH home，ROLLBACK_PROFILE 指向相同目标 profile。PRIVATE_BACKUP_ROOT 是已存在的私密备份根，ROLLBACK_TGZ 是已有官方 0.9.1 包，NEXUS_CONFIG_FILE/NEXUS_MEDIA_ROOT 是目标插件的配置/媒体位置。正式切换前先停止目标实例写入并保留故障现场，避免并发保存覆盖恢复值。

| 已验证备份项 | bytes | SHA-256 |
| --- | --- | --- |
| 官方 dsh-boot-nexus-0.9.1.tgz | 272281194 | 8ce45866561495c7653951e9a3a83dd753f739bce7351166f854cf109cd7eef5 |
| dsh-boot-nexus.json | 3525 | 74fd01fe80ad21e4e618de57bfb0b95a173f1598810f5c1ee82414aa718b3f71 |
| desktop-cordis.patch.yml | 89971 | c1d67566879903b61afc30558324a936ed3ebdc8b276f5bdaeafd98957ee8dd0 |
| desktop-package.json | 5454 | dc99ad6f1533d9a9fff7f6679cb55b6415557bdeb41ba527598bb6a3c8cb890c |
| desktop-pnpm-lock.yaml | 151290 | 87492d5b33d188e37c237ede70c0bcd145ff60e5f5f18861e2d42366ee35dd4a |
| user-media-inventory.json | 8502 | d18f522ec4c2eb3c58cdfbfe846a86f4756e30caebe740a0c61f118f1e7778c4 |
| rollback-baseline-manifest.json | 2283 | 3907e729c2c2f4cc605b816336323eed0390206c0ac9cb0b390e730bd96c3acc |

原插件完整副本 logical bytes=282128499；user-media 14 项合计 205998801 bytes。manifest 记录七个文件的原路径、大小、SHA-256、两个目录和真实 CLI 入口。正式用户 config/patch/package/lock+14 媒体在最终安装前 18/18 与基线一致；原始证据留仓库外。浏览器 localStorage/IndexedDB 与这些文件备份是不同数据轨，尚缺正式 GUI 恢复演练。

## 1. 先验证备份

以下为 MSYS Bash，环境变量均由操作者按私密记录设置；任一 test、哈希或 CLI 非零均停止，不接着切换。

```bash
set -euo pipefail
: "${DSH_CLI:?Set the real rc.5 CLI entry}"
: "${DSH_HOME:?Set the target DSH home}"
: "${ROLLBACK_PROFILE:?Set the target profile}"
: "${PRIVATE_BACKUP_ROOT:?Set the existing backup root}"
: "${ROLLBACK_TGZ:?Set the verified 0.9.1 tarball}"
test -f "$DSH_CLI"
test -f "$ROLLBACK_TGZ"
test -d "$PRIVATE_BACKUP_ROOT"
printf '%s  %s\n' '8ce45866561495c7653951e9a3a83dd753f739bce7351166f854cf109cd7eef5' "$ROLLBACK_TGZ" | sha256sum --check -
(
  cd "$PRIVATE_BACKUP_ROOT"
  sha256sum --check - <<'SHA256'
74fd01fe80ad21e4e618de57bfb0b95a173f1598810f5c1ee82414aa718b3f71  dsh-boot-nexus.json
c1d67566879903b61afc30558324a936ed3ebdc8b276f5bdaeafd98957ee8dd0  desktop-cordis.patch.yml
dc99ad6f1533d9a9fff7f6679cb55b6415557bdeb41ba527598bb6a3c8cb890c  desktop-package.json
87492d5b33d188e37c237ede70c0bcd145ff60e5f5f18861e2d42366ee35dd4a  desktop-pnpm-lock.yaml
d18f522ec4c2eb3c58cdfbfe846a86f4756e30caebe740a0c61f118f1e7778c4  user-media-inventory.json
3907e729c2c2f4cc605b816336323eed0390206c0ac9cb0b390e730bd96c3acc  rollback-baseline-manifest.json
SHA256
)
```

## 2. 插件包轨：恢复官方 0.9.1

先在隔离 home/profile 走相同命令验证，不把隔离成功当作正式 desktop 成功。正式切换使用正式 DSH_HOME 与 desktop，入口仍为上面实证的 rc.5 CLI。命令继承已 export 的 DSH_HOME：

```bash
export DSH_HOME ROLLBACK_PROFILE
node "$DSH_CLI" plugin --profile "$ROLLBACK_PROFILE" remove dsh-boot-nexus
node "$DSH_CLI" plugin --profile "$ROLLBACK_PROFILE" add "file:$ROLLBACK_TGZ"
node -e 'const fs=require("node:fs"); const p=process.env.DSH_HOME+"/profiles/"+process.env.ROLLBACK_PROFILE+"/node_modules/dsh-boot-nexus/package.json"; const m=JSON.parse(fs.readFileSync(p,"utf8")); if(m.version!=="0.9.1") throw Error("Rollback version mismatch"); console.log(m.name+"@"+m.version)'
```

安装会刷新 profile 依赖与 patch；执行后对比失败前现场，确认改动只涉及目标插件。整份 profile package/lock/patch 仅在其他插件状态与切换前完全一致、差异已审查的恢复窗口内作为灾难恢复输入，正常回滚优先走受支持的 plugin remove/add，避免把别的插件变更覆盖成旧快照。

## 3. 用户数据轨：恢复配置和媒体

先保留候选安装后的配置/媒体现场；目标实例静止后再执行以下复制。文件备份和用户浏览器存储分开验收。

```bash
: "${NEXUS_CONFIG_FILE:?Set the target plugin config file}"
: "${NEXUS_MEDIA_ROOT:?Set the target plugin media root}"
test -d "$(dirname "$NEXUS_CONFIG_FILE")"
test -d "$NEXUS_MEDIA_ROOT"
cp -p -- "$PRIVATE_BACKUP_ROOT/dsh-boot-nexus.json" "$NEXUS_CONFIG_FILE"
cp -a -- "$PRIVATE_BACKUP_ROOT/user-media/." "$NEXUS_MEDIA_ROOT/"
printf '%s  %s\n' '74fd01fe80ad21e4e618de57bfb0b95a173f1598810f5c1ee82414aa718b3f71' "$NEXUS_CONFIG_FILE" | sha256sum --check -
```

复制保留候选期间新增原件；新文件需随故障现场留存，不以恢复为由删除。按 user-media-inventory 中 14 项 revision 逐项重算目标 SHA-256、大小并在私密 receipt 记通过数量；媒体路径从原清单与目标媒体根映射，禁止用文件数/总字节代替逐项内容核对。若环境路径迁移，原绝对路径仅作来源，恢复到当前设置实际指向的位置。

浏览器数据轨应在原 profile 的同一 origin 下核验：曲库、身份卡、照片引用、保存设置和旧数据可见，刷新/重启后仍在。复制 JSON 与媒体文件不恢复 localStorage/IndexedDB；这部分以正式 UI 导出/导入或已有浏览器备份及真实复测为准，本轮标记 not-run。

## 4. 回滚成功的可见验收

- 目标 profile manifest 显示 dsh-boot-nexus@0.9.1，安装来源与旧包 SHA 一致；动态模块重新加载后的实际 UI 版本同为 0.9.1。
- config hash 与备份一致，14 项媒体逐项 hash 匹配，配置、曲库、照片和二维码入口无丢失；浏览器持久化单列证据。
- Animation/Suite/550C 至少各播一轮，退出后页面交互恢复；启用/禁用、刷新/目标重启无残留覆盖层，声音与六类音量符合原值。
- 用户的其他插件、profile 和素材不被回滚改写；若恢复前发生独立变更，先审查差异再作选择性恢复。
- 将 CLI exit code、真实版本、文件逐项结果、正式 GUI 证据及尚未覆盖项写私密 receipt。GitHub Release、tag 和市场 PR 仅按其独立状态推进；本地回滚不删除历史发布或重写 tag。

参考[工程报告](<RELEASE-REPORT.md>)和[发布清单](<RELEASE-CHECKLIST.md>)。旧包与文件备份已核验；正式 desktop 双轨恢复演练仍 pending。
