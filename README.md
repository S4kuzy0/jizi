# 集字

**简体中文** · [English](README.en.md)

把一句话排成竖写作品，点开每个字就能对照它在原帖里的上下文。选帖、换字、调整章法和导出都在浏览器里完成。下载一个 HTML 文件即可离线使用，无需登录。

**[下载完整版](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html)** · [下载纯原帖版](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) · [作品示例与逐字出处](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-samples.zip) · [使用指南](docs/GUIDE.md)

![王维《山居秋暝》前四句，按米芾《蜀素帖》的行书笔意从右向左排成四列](docs/preview.png)

这幅作品里，15 个字出自米芾《蜀素帖》，「空、雨、晚、明、间」借自赵孟頫的行书。[放大看 SVG](docs/wangwei.svg) · [核对 20 个字的出处](docs/wangwei.json) · [查看图版署名](docs/图版署名.md)

## 选一个版本

| 适合的用法 | 下载 | 收录内容 |
| --- | --- | --- |
| 对照原帖临写，逐字核查来处 | [纯原帖版，约 90 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) | 103 件原帖，1,057 条例句 |
| 题字时希望多些写法，缺字时可选字库补齐 | [完整版，约 198 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html) | 同一批原帖，另有 15 款字库，共 1,281 条例句 |

两版都能导入自己的字帖和导出矢量图。内置原帖取自 57 份图版，同册的不同尺牍或题跋可分开选用。[按书体和书家查帖](docs/GUIDE.md#103-件原帖) · [52 件原帖及独立段落的核验记录](docs/图版核验.md)

## 试排《山居秋暝》

用新版 Chrome 或 Edge 打开下载的 HTML，在「题字」里粘贴以下两行。

```text
空山新雨后，天气晚来秋。
明月松间照，清泉石上流。
```

1. 保留默认的「米芾优先」和「同书体补字」。标点处会换列，从右向左读。展开「书体」，看每种书体还缺几个字。「已齐」表示按当前取字范围能写全。
2. 点纸上的字，查看原行、改选另一种写法，或调整大小和位置。试着切换「随帖调距」，比较主帖留白对字距和列距的影响。
3. 点「导出作品」保存整幅 SVG、纸本或透明 PNG，同时保留逐字出处 JSON。只想取一个字时，选中它再点「单字 SVG」。

## 怎样让一幅字的笔意连贯

自动择帖时，「米芾优先」会先比较米芾原字的可用数量，条件相同时优先《蜀素帖》。取消勾选后以全篇能取到的字数为先。手选书家、书体或主帖时，按你的选择取字。

| 取字范围 | 遇到缺字时怎么处理 |
| --- | --- |
| 只用本帖 | 保留空位，方便对照一件作品临写 |
| 同书家同书体 | 到同一书家的其他同体原帖里找 |
| 同书体补字（默认） | 从主帖、同册、同书家依次查找，最后向其他书家借同体原字 |

全篇保持同一书体。行楷、行书、行草、草书和章草分别检索。原行相连的字尽量沿用原来的位置，来自不同原行的字保留长宽比，按墨迹重心和轮廓调整间距。

例如《静夜思》全文默认能从行书原帖取到 19 字。完整版勾选「用同体字库补缺」后可补「举」。字库书家名称是风格标签，无法核定单字原帖，所以补缺默认关闭。仍然缺少的字在预览里标出，导出时留白。

![从大篆到章草，十一种书体的原帖字例](docs/scripts.png)

## 导入自己的字帖

点「导入字帖」试用内置示例，或下载[樊增祥七言联练习包](https://github.com/S4kuzy0/jizi/releases/latest/download/fan.jizi.json)。也可以拖入图片或选择 PDF 页码，填写释文后检查自动分字结果。手动修正连笔处的字框，再点「加入书架」。

**换浏览器、移动 HTML 或清理浏览数据前，先在「我的字帖」导出 `.jizi.json` 备份。** 备份包含处理后的图版、释文和字框。作品的逐字出处 JSON 只能查来源，无法恢复字帖。原始照片与 PDF 请另存。[校字、批量导入与备份](docs/GUIDE.md#导入自己的字帖)

## 单字与矢量文件

「章法」里的「矢量字」默认开启。整幅透明 SVG 按列分组，每字一条路径，可在矢量编辑器里单独缩放。描摹会简化墨色和细小笔锋，核对飞白时可关闭矢量字、对照原字和原行。

批量取字可以直接下载 [16,308 个原帖字例，约 50 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-works.zip)或 [104,145 个字库字例，约 335 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-styles.zip)。同字不同写法分别计数。解压后在 `字形索引.csv` 按字、书体或书家筛选，根据「相对路径」取用。字库包需要支持 ZIP64 的解压工具。[字包说明](docs/GUIDE.md#矢量字和单字下载)

## 从源码构建

[页面源码](src/)包括[集字逻辑](src/compose.js)、[章法计算](src/layout.js)和[导入界面](src/importer.js)。[构建入口](build.cjs)按[来源索引](src/sources.cjs)读取[字库](字库/)，将字图、脚本和样式合并成离线网页。图版处理、示例生成和整包导出脚本集中在 [tools/](tools/)。

使用 Node.js 24。在仓库根目录运行以下命令生成 `集字.html` 并检查核心功能。仓库包含处理好的图版和索引，这两步无需安装 npm 依赖。

```sh
node build.cjs
node --test test.cjs
```

纯原帖版用 `node build.cjs --works` 生成 `集字-墨迹.html`。需要页面测试和示例时，安装锁定的开发依赖后执行以下命令。

```sh
npm ci
npm run test:all
node tools/sample.cjs
```

批量生成 SVG 字包可用 `node tools/svg-pack.cjs 字包`，目标目录须尚未创建。[本地验证与原图再制](docs/GUIDE.md#本地构建和验证) · [下载文件校验值](https://github.com/S4kuzy0/jizi/releases/latest/download/SHA256SUMS.txt) · [版本记录](https://github.com/S4kuzy0/jizi/releases)

## 图版署名与许可

原帖取自国立故宫博物院（台北）的开放图版和维基共享资源。字图经过裁切、分字、去底、等比缩放和重排，矢量版另按墨迹描摹。发布作品时请按[图版署名清单](docs/图版署名.md)保留实际品名、出处、许可与改动说明。图片平台可能移除内嵌信息，建议同时附上可读的署名。

S4kuzy0 编写的代码和文档采用 [MITNC-1.0（MIT + NO CLAUDE）](LICENSE)。图版、字图、字库、字典和 PDF 组件沿用各自的许可。15 款字库的字图权属未逐张独立核实，详见[第三方素材与许可](THIRD_PARTY.md)。用户自行导入的内容不在本项目许可范围内。
