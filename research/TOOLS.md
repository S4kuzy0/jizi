# 工具与可执行入口

以下 INPUT 是用户合法本地原件与清册，OUTPUT 为正式 checkout 外的新隔离目录。Python工具仅 NumPy/Pillow；JS仅标准库。运行时不联网、不自动入库。

## AutoCut 与几何审核

```sh
python research/toolkit/autocut.py INPUT/page.json OUTPUT/proposal
python research/toolkit/gap_review_cli.py OUTPUT/proposal OUTPUT/gaps.json
python research/toolkit/review_stage.py OUTPUT/proposal/input.json INPUT/geometry-decisions.json OUTPUT/reviewed
python research/toolkit/ink_integrity.py INPUT/crop.png INPUT/alpha.png OUTPUT/ink-risk
python research/toolkit/proposal_exchange.py hanloc OUTPUT/proposal/input.json INPUT/engine.json INPUT/page.png DIGEST OUTPUT/external-comparison.json
python research/toolkit/plate_seams.py INPUT/photos --order INPUT/ordered-filenames.json --out OUTPUT/overlap.json
```

page.json 至少含 workKey,name,image（相对配置或明确本地原件）、body 原生XYXY、polarity、inkFloor、columnsRTL（右起各列草稿释文、字数或 null），可补 columnGuidesNativeX/rowGuidesNativeY 与有SHA的原生诊断alpha。输出原彩图、alpha、候选框、清册和离线校框页面；全属待核，字数对不代表原位与字义正确。JIZI_REVIEW_FONT 可指定字体，无机器专属绝对路径。

几何审核必须匹配case/source/稳定原位哈希；只产生隔离原彩图不入库。宽空白仅在搜索空间调整候选边界，原图不变。hanloc/chopping外部输出适配不复制无许可证实现、不假证来源。order 为右起文件名数组；跨照片重叠只提示人工核对，不自动删除实体列。

## FrameQA V1.3

设置环境变量 JIZI_FRAMEQA_WORKSPACE 指向 OUTPUT/qa，新子目录才允许写入。schema jizi-frameqa-native-v1 包括原图SHA/尺寸、alpha区和hash、稳定单元ID/原框、归属状态。诊断alpha不能标成exact真墨。

```sh
python research/toolkit/frameqa_cli.py scan OUTPUT/proposal/input.json --out OUTPUT/qa/case
python research/toolkit/frameqa_cli.py report OUTPUT/qa/case
python research/toolkit/frameqa_cli.py scan INPUT/exact/input.json --out OUTPUT/qa/candidate --config research/toolkit/config-v13-frozen.json --auto
python research/toolkit/frameqa_cli.py rollback OUTPUT/qa/candidate
python research/toolkit/frameqa_cli.py stage-reviewed OUTPUT/qa/candidate --input INPUT/exact/input.json --decisions INPUT/human-decisions.json --out OUTPUT/qa/reviewed
```

默认 scan 只诊断；--auto 只为exact原墨生成隔离扩框候选及可回退旧掩膜，并非自动批准。局部风险、真实共墨、弱细笔/朱印等仍需人工核。

## 最少逻辑来源、混体与贡献者

```sh
node research/toolkit/source_plan_cli.cjs INPUT/source-pools.json OUTPUT/source-plan.json
```

输入 JSON books[]、columns[][]（每位 {ch,pool:[...]}）、options。book含key,artist,script,real,nativeOriginal,sourceSHA,lockSHA,fixtureSHA；池含work,id,form,line,order,box,sourceSHA,lockSHA,fixtureSHA,alphaSHA,outlineSHA,approved,complete,real等。必须是已经独立锁验、compose解析的真实池；工具不能核实调用者写入的hash是真是假。

混体/贡献者要明确 physicalView:true、physicalWorkKey；贡献者有 sourceArtist,contributorKey,contributorRole，源字有 physicalRowID/sourceScript/作者/角色及物理key。一物理位仅有一个逻辑ID。options 支持 script,artist,book,strict,peer,physicalScope,contributorKey,budget。严格物理pin须明确匹配书体/作者，默认同物不同手不借；不混书体，显式非strict peer仍区分逻辑来源数和物理来源数。

## AI及清晰度：测量不修复

```sh
python research/toolkit/sample_quality_measure.py --samples INPUT/sample-set --manifest-sha256 HEX --anchors-sha256 HEX --output OUTPUT/quality.json
python research/toolkit/ink_topology_eval.py INPUT/cases.json OUTPUT/topology.json --threshold 128
```

质量样本目录中 manifest.json / manual-anchors.json 两文件实际小写SHA须提供，每张图文件/RGB SHA及尺寸也核验。同一观察图合成二次JPEG、2/4倍降采样对照，清晰度代理不代表历史真笔尖。拓扑schema jizi-manually-anchored-connectivity-v1：cases[] 含id, expected（connected,separate,unknown）, anchorA/B,radius,roi?，masks[] 含method,file,sha256,size。只评价同源注册ROI8连通，缺锚、假连、真断、未知分列。不运行生成模型、不改掩膜。

## 性能与运行时

- partition_candidate.py：原AutoCut低墨切线DP等价候选；默认仍用原版。可明确选择 `--partition-engine vectorized`。
- `--png-workers 2`：至多两个并发、两份待完成PNG编码，保留原文件路径和压缩参数；写图失败原样抛出，不发完成回执。默认单线程，不在生产全库默认启用。
- artifact_gate.py 可检查每个原生RGB裁片、alpha和提案文件集是否保持；仅比较两方案时排除动态计时字段。

- digest-html-utf8.cjs：精确分段UTF-8 hash，保完整原页独立验。
- runtime/catalog-codec.js 与 runtime/tools/catalog-bundle.cjs：已实测运行时精简副本、每册gzip/原数据SHA、Node候选canonical Base64门。
- runtime/outline-groups.cjs：实际纯16级/二值路径分组，不是完整生产原墨锁。
- python research/run_checks.py：全套纯合成及真实CLI入口回归。

## 复用不变的原生核验、同源旧审定层差分

```sh
python research/toolkit/autocut.py INPUT/page.json OUTPUT/proposal --partition-engine vectorized --png-workers 2
python research/toolkit/artifact_gate.py OUTPUT/proposal OUTPUT/other-proposal
python research/toolkit/verified_propose.py INPUT/page.json OUTPUT/new-proposal OUTPUT/new-witness.json --partition-engine vectorized --png-workers 2
```

verified_propose 首次生成时做完整源像素核验，并封存配置、原扫、外部诊断JSON/alpha、版本/字体、工具和每份输出的完整字节。第二次完全相同才返回 UNCHANGED_EVIDENCE_ONLY；变更或缺失即拒绝，不覆盖。选择新的候选路径和见证，不把“证据未变”解释成造型正确或专家审核。不防恶意协同修改见证与所有文件。

若存在**同一原扫描、已审阅的同代 accepted-list.json**，先用 protected_review 查原候选框排除了多少已有归属的alpha>0像素，再建立同源对照审阅队列。不同版本、行列或释文不一致、缺旧原裁或独字掩膜等情况拒绝。审阅范围如与邻字已审定墨层或不确定/共享原组范围有冲突，只记录人工进一步检查。对原组不输出拆分建议、不认可独字。对尚无同源审定层的新帖不能由此推出正确的字框。

```sh
python research/toolkit/protected_review.py OUTPUT/proposal INPUT/accepted-list.json --out OUTPUT/reference-comparison.json
# Set JIZI_REFERENCE_REVIEW_WORKSPACE to an explicit isolated local directory outside any Jizi production checkout.
python research/toolkit/reference_queue.py build OUTPUT/proposal INPUT/accepted-list.json reviewed-generation-1
python research/toolkit/reference_queue.py verify reviewed-generation-1
# Open JIZI_REFERENCE_REVIEW_WORKSPACE/reviewed-generation-1/index.html locally, after verify.
python research/toolkit/reference_queue.py verify reviewed-generation-1 --notes INPUT/local-review-notes.json
```

审阅页面只提供原生RGB、实际漏墨像素定位、旧框、建议证据框、邻框与组范围，支持优先看旧工具未告警项、聚合原组、导出复看备注。备注格式不兼容正式验收，不会转成入库操作。离线页面本身不代替CLI内容验证。所有输出是用户私有本地档案，严禁提交输出目录、索引、墨层或原帖。合成 fixtures 不包含真实字帖。

### 统一优先审阅：同源已审核层 + FrameQA（明确选择）

若同一已封存 proposal 同时具有 verified_propose 见证、FrameQA纯诊断 scan/report、以及同源 reference_queue 的旧审定墨层差分，可合并展示而不用重新切框。入口接受明确的本地证据路径；输出必须为独立的新目录。
```sh
python research/toolkit/priority_review.py build OUTPUT/proposal OUTPUT/witness.json OUTPUT/reference/old-generation OUTPUT/qa/diagnostic OUTPUT/priority-queue
python research/toolkit/priority_review.py verify OUTPUT/priority-queue
```
先核对同一原扫/alpha/字位、内容见证、FrameQA实际诊断回执、同源旧审定层来源和所有文件。浏览器只看生成的index.html；任何输入或输出变化都拒绝旧代，建立新目录。不能从没有同源旧审定归属的页面推断金标，该情形继续使用原FrameQA流程。

P0：已审定旧墨被新框排除；扩框冲突明确锁住。P1：共享墨/不确定归属组，保持原组。P2：其他光学待核。P3：仅防护或低提示，保留而不认证完整。只有同源组件及owner集合、坐标、所有量测、阈值、动作、等级和理由完全相同（或原记录完全一致）才合并显示；原条目、owner、mask和坐标均保留。统一事件索引不重复计数，不能被误解为删告警或节省了实测人工时间。AutoCut未告警和FrameQA无待核是不同指标。

仅组合与排序既有证据，不改墨、框或原待核标记；没有批准、写库、矢量化或正式发布权限。优先级和合并器的算法是可独立测试的纯函数。已有完整原队列和FrameQA页面始终可访问。新版页面/输出也属于私有本机工作，不提交结果文件或真实证据。

### Read-only source-position completeness audit

The tool consumes sealed text projections and verified historical file receipts, not images. It keeps physical works separate from script/contributor views, strict recorded scope separate from legacy unknown denominators, independently indexed glyphs separate from retained positions and repetition/placeholder marks. Unmapped source/runtime positions are review cues, never automatically missing glyphs or grounds for promotion. The compressed data are checked by prior receipt digest plus current length only, explicitly not a fresh content hash. Reports are local private artifacts; only fictional fixtures enter repository tests.

```sh
node --test research/toolkit/test-coverage.cjs research/toolkit/test-coverage-cli.cjs
node research/toolkit/audit-catalogue.cjs --root FORMAL_ROOT --index SEALED_INDEX --commit HISTORICAL_COMMIT_JSON --out NEW_DIRECTORY
node research/toolkit/audit-catalogue.cjs --root FORMAL_ROOT --index SEALED_INDEX --commit HISTORICAL_COMMIT_JSON --verify EXISTING_DIRECTORY
```

The audit refuses output to either formal root and verifies text receipts; validation failure never writes to production or repairs glyphs. The generated HTML and JSON can contain private source addresses, so do not publish them.

### Source identity and edition review (read-only)

The historical coverage report field `physicalWorks` counts internal recorded work keys, NOT a deduplicated count of independent museum objects. The latter is unknown without object/part/edition/contributor evidence. Shared catalogue routes, source SHA, PDF containers, and albums are separate relation types: do not infer identical calligraphic work. A historical digital-source lock does not authenticate the historical writer. A missing field only denotes unproved provenance. Similar transcription and limited same-PDF-page, same-dimension bounding-box comparisons are manual cues, not merge/delete/approval decisions.

```sh
node --test research/toolkit/test-identity-core.cjs research/toolkit/test-identity-cli.cjs research/toolkit/test-coverage-terminology-view.cjs
node research/toolkit/identity-audit.cjs --root FORMAL --index SEALED --commit HISTORICAL_COMMIT_JSON --out NEW_IDENTITY_REVIEW
node research/toolkit/identity-audit.cjs --root FORMAL --index SEALED --commit HISTORICAL_COMMIT_JSON --verify EXISTING_IDENTITY_REVIEW
node research/toolkit/coverage-terminology-view.cjs --coverage OLD_COVERAGE_REVIEW --identity NEW_IDENTITY_REVIEW --out NEW_DISPLAY
```

The versioned terminology-only view verifies and preserves earlier report bytes, without re-running the earlier source-position audit; it links to the independent identity report. Newly derived display names distinguish recorded keys/declared logical views from unknown unique museum objects. Current source-image bytes are not re-read or certified. The local reports contain private sources/coordinates; never publish them. No new source download, formal corpus mutation or automatic identity merger is performed.
