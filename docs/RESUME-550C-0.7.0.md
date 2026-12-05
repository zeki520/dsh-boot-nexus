# Nexus 0.7.0 续接入口

截至 2026-12-03 14:42（Asia/Shanghai），三引擎源码位于 `F:/dsh插件工作区/_work/nexus-550c-20261203`，基线为 `e14631ac400e6f91ba9cb3b79b2fd285bdc35a76`。本任务没有修改 DSH 主程序，没有提交或推送。

## 当前安装与备份

当前 desktop 仍为 0.6.2；0.7.0 最终包尚在包装完整性验证。已验证备份入口为 `C:/Users/97292/.dsh/nexus-before-070-20261203-1415/backup-manifest.json`，21 个文件、214681684 字节逐项 SHA-256 相等。旧 0.6.2 包为 `C:/Users/97292/dsh-plugins/dsh-boot-nexus-0.6.2.tgz`，SHA-256 `576c439b6c3430cda3c538398342f1b509c912e1fb7900ddc3eb7e8d98ff9945`。

## 已确认的验证层次

- 已修复并回归：首次跳过后的预览、禁用后重启用的预览、同步所有权转移防止禁用后动画复活、Desktop 同源 CSP。
- 真实已安装 Cordis/WebServer/Connection 组合服务验证通过；这不是完整 Desktop 启动。
- 真实 Edge 隔离页面已看到 550C 和 UEG 原画面，自然完成及 Nexus 跳过后 frame 数归零，failed=false，pageErrors 为空。精确时间及截图见 `BROWSER-EVIDENCE-550C-0.7.0.json`。
- 旧 65303 测试进程停止后曾产生 timeout；退出原因未知，该结果不归为已证实产品缺陷。父会话改为自己保活测试服务。

## 下一步顺序

1. 完成 npm 自动省略两个上游 `.gitignore` 的完整源码归档修复，真实 pack→解包→build；保持全部 86 份原件 SHA 门。
2. 最终全量 npm test，另用实际 Electron Node 运行真实服务夹具；生成包并核验许可证、来源、运行时预算及 SHA-256。
3. 对最终包完成隔离安装与回滚，再按原授权更新 desktop；只更改 Nexus 依赖，逐项复核其他插件、配置和素材。
4. 写回最终安装记录与包 hash 后才安排完整退出并重开 DSH。没有真实观测的冷启动、native 标题栏、音频和 CPU/GPU/内存项目继续标未验证。

## 工具与约束

工具经 run_code 调用，首行为 plan 注释；文件读写用 OPS。当前 GUI `http://127.0.0.1:55093` 的浏览器 lane 已明确受限，不经桌面、shell 或其他通道绕过。仅使用本任务独立创建的隔离服务进行浏览器测试。禁止升级/降级/修改 DSH core；保留用户主题、预设、全部素材和原偏好。
