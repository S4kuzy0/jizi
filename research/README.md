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
