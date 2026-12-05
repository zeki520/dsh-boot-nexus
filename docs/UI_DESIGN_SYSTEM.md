# Nexus Studio UI 设计系统

来源: UI 设计师对 0.8.2 源码、真实 React 夹具及既有截图的独立审阅。下列是实施规格，宿主视觉/DPI/听感尚待实测。

## 信息架构

八区采用卡片内部导航: 总览；播放与编排；视觉与动效；音频；身份与品牌；素材库；屏保与壁纸；高级与诊断。保留 plugins.item / plugins.bundle.config 原入口、单一全宽 .dbn-cfg 根，不注册第二个 settings 页面。

每个字段只拥有一个编辑位置。总览显示真实引擎、频率、已启用素材数、音频及 dirty 状态并跳转到所属区。Suite 品牌/Bigfish/UEG 分组编辑；音频按 Animation/Suite/550C/屏保分组；曲库编辑只在素材区，播放偏好在音频区。

## 视觉 tokens

4 px 基础间距: 4/8/12/16/24/32/48。正文 14/20，区标题 20/28，组标题 16/24，说明 12/18，路径 mono 12/20。控件目标高 44 px，field/group/shell 圆角 8/12/16。

Light: surface #FFFFFF、text #182230、secondary #526079、border #7B879C、accent #006C80。Dark: surface #141B24、text #F1F5F9、secondary #A8B6C8、border #62728A、accent #67E8F9。根、工具栏、输入框使用不透明表面；卡外壁纸保留。CSS 仅作用于 .dbn-cfg，自身 isolation:isolate；颜色与层级不污染原引擎演出。

## 导航、布局与键盘

卡宽 >=1024 px 为 176 px 侧栏与 minmax(0,1fr) 内容。更窄使用水平导航，只有导航自身横滚。内部表单以命名容器统一断点；避免仅按浏览器视口判断窄宿主面板。工具栏窄屏换行，无覆盖内容；主内容沿宿主纵滚。

tablist/tabpanel 使用稳定 ID、roving tabindex、方向/Home/End 移动，Enter/Space 手动激活。隐藏区 hidden/inert。切区保留父层草稿；错误摘要可跳转并聚焦字段；预览关闭恢复触发按钮；曲目删除聚焦邻项。focus-visible、减少动态效果、live 状态与键盘路径必须用真实 React 浏览器交互核验。

## 保存与媒体语义

draft / saved baseline / effective runtime 分别显示。永久工具栏提供重读、撤销、保存、预览；保存以快照与 editRevision 处理，后续编辑不被旧回包覆盖。重读前保留可撤销草稿。模块/全局重置仅编辑草稿，危险即时曲目删除用卡内确认。

预览使用临时 plan 与 550C 临时 storage，不调用保存、不改变频率。导入/改名/删除曲目明确标注“即时生效”；首次导入会启用并选中原生默认值。目录精确显示与复制；没有真实后端支持的操作不渲染可用按钮。

素材中心需提供已启用池、搜索/筛选/排序/网格列表、有限懒加载缩略图、实际 duration/resolution/size/codec/status、批量启用与故障提示。照片沿用真实本地解码与 256×256 输出；二维码沿用原生成器/jsQR，最长 400 字符，不向外部服务发送用户内容。

## 验收尺寸与边界

目标包含 1280×720、1920×1080、2560×1440、3840×2160；100/125/150/200% 缩放与独立 320/480/640 px 卡宽。真实 browser fixture 与正式宿主分别记账。旧夹具 22 项通过仅是基线，不能作为新导航/视觉通过证据。
