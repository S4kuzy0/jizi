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

- partition_candidate.py：原AutoCut低墨切线DP等价候选；默认仍用原版。
- digest-html-utf8.cjs：精确分段UTF-8 hash，保完整原页独立验。
- runtime/catalog-codec.js 与 runtime/tools/catalog-bundle.cjs：已实测运行时精简副本、每册gzip/原数据SHA、Node候选canonical Base64门。
- runtime/outline-groups.cjs：实际纯16级/二值路径分组，不是完整生产原墨锁。
- python research/run_checks.py：全套纯合成及真实CLI入口回归。
