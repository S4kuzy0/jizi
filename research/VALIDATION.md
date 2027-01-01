# 实测、验证与限制

此次公开包的测试均使用临时目录和生成的合成小图/字位，未读取原帖数据或正式库。Python 3.14.7, NumPy 2.5.2, Pillow 12.3.0, Node v24.20.0 环境实跑。

- AutoCut/几何、宽空白、交换、稳定原位与原墨风险原15个 unittest 通过。
- FrameQA V1.3 15个受控case及局部row/column、强/细/弱seam，危险override拒绝。
- 新真实CLI流程：AutoCut -> FrameQA scan/report、原图不变、旧输出不可覆盖，正式目录旧顶层和远端src/两种结构防写；源清晰度/人工连通锚点评价、邻页合成重叠以及切线候选等价。
- DP 400固定种子随机穷举、贪心陷阱、预算截止、缺字/严格pin/同ID或锁破坏；新增同卷两手/两体、显式peer、旧纯体/CLI无覆盖。
- 48个合成UTF-8分段SHA等价、离线分册标准Web API和Node读器、坏清册/SHA/canonical Base64拒绝，纯轮廓分组。这里是Node模拟标准Web API，不冒称本轮真浏览器或真实全库验收。

## 既有真实聚合指标（历史实测，不随代码带原件）

|项|实测|范围|
|---|---|---|
|AutoCut 0.4.3 DP|7真实profile全等，165边界样例95有效70预期错误0不一致；84.718→23.565ms中位3.60×|独立候选非全流程|
|原墨groups|5帖116字同16级回绘、401合成/故障；96.133→30.445ms中位3.16×|此后真实全36锁2562字与两页字节等价，正式guard启用|
|UTF8分段hash|2040合成、17损坏拒；11.53MB样例20.978→16.395ms|小内存函数非全页|
|FrameQA V1.3|新独立整帖159位、15确证问题14/15检出，16严格负控零自动违规；5隔离候选新增墨皆通过独立复核，但3整字完整、1仍缺、1牵丝不确定|非自动修复率，未默认改库|
|小屑风险排序|真实两留出外屑3/44→41/44、0/71→63/71；清字误提醒35/223、53/220|只排序，不自动删或审批|
|智永双体全卷|2034读取位，1328独立（楷草各664），706原保；一物两逻辑视图，真实跨书体缺字不借|正式历史结果，不重放图库|
|AI保护小样|11 crop、13人工观察锚7真连5纸隙1未知；Otsu与SauvolaNet均保4/7真连、5/5间隙，真实细牵丝误断|小样单阅非专家金标；不接入入库、不发布权重|
|离线分册|旧真实字符串548721617超过Node约536870888上限；逐册gzip、分块/源SHA、真实双Edge入口通过|实际开页有顺序解压代价，尚非惰性|

最近闭合的本地正式216物理/218逻辑/39065字（62现代严锁5721字、154目录级33344不能混严格）。下一批五件隔离候选943读取位（622独立、321原保）拟221/39687，核心95与额外原墨实门已过，完整44/UI、真实双DOM/Edge及正式事务没有最终闭合，采集暂停。不要宣称221已入库。

任何新AI方案以可核原图、同物真实多拍、人工明确定义的真实连通/纸隙小样先验证；不同摹本拓本不可盲融合；保原图库和掩膜、未知保持未知，不让生成或自动阈值补写历史字。

### 新增合成回归（无源图输入）

实际 CLI 入口分别跑默认模式和显式向量化+双PNG工作线程，检查原生RGB、alpha位置、完整路径和字节（仅动态计时除外）。队列测试涵盖同源裁断像素、确切独字归属与共享组边界冲突、旧代备注和禁止覆盖的新目录。重复见证检查配置、源、诊断数据/alpha、裁片、掩膜、回执、HTML和额外或缺失文件；已有路径和新旧两种正式目录结构禁止写入。并发PNG测试有串并字节等价、错误传播、待完成任务数量限制。命令统一纳入 run_checks.py。真实页面的私有源图和审阅回执不作为公开测试夹具。

### 自动化运行门

审阅分支 CI 运行 `python -X utf8 research/run_checks.py`。先按Git tree元数据批准不超过256份、每份不超过256KiB且合计不超过2MiB的研究源码/合成测试/说明，checkout只fetch所选文本blob；之后按Git blob SHA逐个核对。允许的唯一workflow是本CI，不触发正式构建或Release。

CI锁定Linux x64 CPython3.14.7的两个公开wheel与SHA256，并使用Node24.20.0；不是全平台锁，Ubuntu系统镜像和官方语言运行时发布可能更新，不能宣称完全可重现。需要更新时重新验证公开版本和哈希。远端实际run结果以GitHub检查页面为准，而不是本文件自动声明通过。

### 优先队列合成回归

使用生成的微小矩形与虚构释读做端到端 verified_propose → FrameQA纯诊断/report → 同源旧审定证据模拟 → priority_review build/verify；无真实字帖数据。检查全部物理位置、原告警索引及记录均保留；相同组件、owner和证据可合并，不同组件、阈值、风险等级、诊断动作或owner集合不合并；低级证据不能覆盖旧确认漏框或拆原组。缺见证、错源/错mask/重复物理位、输入或结果变字节、错误正式目录、已有输出分别守门。仅合成测试与真实CLI入口纳入 run_checks.py，不携带历史原帖、私有比较回执或用户审阅数据。CI metadata门明确要求新入口、排名器、HTML源码模板和合成测试存在。

### Source-position audit

12 fictional test cases exercise absent denominators, physical/logical partition, indexed repeat/placeholder handling, source/runtime count mismatch, duplicate row IDs, metadata/receipt/length mutation rejection, exact report verification, known same-length compressed-mutation uncertainty and refusal to write either formal root. No real source projection or report is committed. `run_checks.py` executes both Node test modules.

### Source identity and terminology display

14 fictional tests cover recognized/foreign catalogue route namespaces, shared hash and explicit disjoint paper region, independent work-key counts despite shared record, same text distinct record, contributor binding, unproved provenance, limited same-PDF coordinates, hashed input mutations and dual-root output refusal, and report-verified terminology-only display. Earlier source-position reports remain sealed; the display adapter does not reread their source pool. All tests are included in the existing research gate.
