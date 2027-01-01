# 集字研发交接与实验工具

本目录是独立、可审核的研究工具，不是正式字库。现阶段采集和下一批正式入库暂停。运行合成测试不读取原帖、网络、私有证据或正式字库。

- [研发架构](ARCHITECTURE.md)
- [工具及命令](TOOLS.md)
- [验证与历史实测](VALIDATION.md)
- [未完成事项](ROADMAP.md)

在自己的隔离虚拟环境安装 Pillow、NumPy（已有环境无需另安装），Node.js 24 经过实测。

```sh
python -m pip install -r research/requirements.txt
python research/run_checks.py
```

工具仅生成待核候选，不自动采集、认字、修笔、审批、发布。候选输出须放在正式 checkout 外的新隔离目录。本公开目录仅包含代码、许可证和合成测试，不随库发布任何原馆图片、字库包、私有索引、原墨证据/个人资料、模型权重。切勿用 git add . 把本机大量未审数据混入公开提交。

`runtime/` 是小运行时模块的研究副本，不替换现有 `build.cjs`、远端 `src/compose.js` 或正式 HTML。

公开树中 UI/来源模块现置于 src/，与本机正式研究代际旧顶层布局有区别；本目录不覆盖现有任何模块，参见架构页中的已核路径与未重新验证的语义边界。

新的同源旧验收证据复看与显式导出提速仍属于研究工具；详见工具页后两节。公开分支仅提代码和合成测试，未迁移/修改生产库。

### Research review branch CI（不是正式发布门）

仅在 `dot/jizi-research-review-20270102` 分支的 research/** 或审阅CI定义发生 push 时运行。GitHub runner 先读取Git tree元数据、校验路径类型/尺寸，再用固定官方action、精确稀疏路径和 blob:none 只检出允许的研究文本；验证实际工作区和每个blob与触发提交一致。正式字库、图版、媒体、私有证据、其他仓库文件不检出。权限只有 contents: read；不部署、不上传artifact、不发release/tag。

GitHub Ubuntu 24.04 x64 CI使用已本机实测的CPython3.14.7与Node24.20.0，`requirements-ci-linux-x64-py314.txt` 固定 NumPy/Pillow 官方Linux x64 wheel SHA256。仅runner安装；原 `requirements.txt` 保留本地环境范围。此锁并非全平台或runner系统镜像锁；升级Python/平台/依赖须核验公开包来源与哈希、完整回归。动作全部按官方commit SHA固定。

失败即CI不通过；即使通过，也只证明隔离合成的研究入口，不能代替真实全库/人工归属、版权审阅、正式发布授权。

同源旧审定层与纯诊断FrameQA可以进一步生成统一优先审阅索引；需要两者的同一物理页证据，不适用于未审的新扫描。见[统一优先审阅](TOOLS.md#统一优先审阅同源已审核层--frameqa明确选择)。CLI为显式选用，原切框与原审阅不被覆盖。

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
