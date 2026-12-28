# 集字

输入一句话，从古代字帖里找出原字，按原行的笔势和字距排成一幅竖写作品。下载一个 HTML 文件，用浏览器打开就能离线使用。

**[下载完整版](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html)**　·　[纯原帖版](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html)　·　[SVG、PNG 示例与出处](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-samples.zip)　·　[使用指南](GUIDE.md)

| 选哪个版本 | 包含内容 | 下载大小 |
| --- | --- | ---: |
| [完整版](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html) | 103 件原帖、15 款字库、1,281 条例句，可选同体字库补缺 | 约 198 MiB |
| [纯原帖版](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) | 103 件原帖、1,057 条例句，只取可回看原帖的字 | 约 90 MiB |

两个版本都能导入自己的字帖、逐字换形，默认用矢量字排版。可导出整幅或单字 SVG、纸本或透明 PNG。无需登录，文字和导入的图版在本机处理。

![集字界面。右起四列排出王维《山居秋暝》前四句，主帖是赵孟頫《自书诗帖》](docs/preview.png)

上图的 20 个字里，13 个出自赵孟頫《自书诗帖》，5 个来自他的其他行书。「新」「泉」取自米芾《蜀素帖》。[打开这幅作品的 SVG](docs/wangwei.svg) · [查看逐字出处](docs/wangwei.json) · [查看图版署名](图版署名.md)

## 试写一首诗

1. 把下载的 HTML 保存到本地，用新版 Chrome 或 Edge 打开。在「题字」粘贴下文，也可以在「试一例」里搜「山居秋暝」。
2. 默认按标点分列，从右向左排。想指定主帖，展开「取帖」，搜索「赵孟頫」「蜀素帖」或一个字。书家、书体都能单独选。
3. 点纸上的字看原行、换写法或调大小和位置。点「单字 SVG」保存一种写法，「导出作品」可保存整幅 SVG、PNG 和逐字出处 JSON。

```text
空山新雨后，天气晚来秋。
明月松间照，清泉石上流。
```

## 缺字时从哪里找

| 取字范围 | 会用哪些字 |
| --- | --- |
| **同书体补字**（默认） | 先用主帖，再查同册、同书家，仍有空位才向其他书家借同一书体的原字 |
| 同书家同书体 | 只在同一书家的同一书体中找，适合保留个人笔意 |
| 只用本帖 | 限定一件作品，适合对照临写 |

**整篇保持一种书体。** 行楷、行书、行草、草书、章草分别检索。原帖里相连的字尽量保留原有位置。来自不同原行的字保留长宽比，按墨迹重心和上下轮廓调整间距。字身偏窄、墨量又轻的独立字会参照同列的字等比放大。

例如输入《静夜思》全文，限同书家能取到 16 字，默认同书体能取到 19 字。完整版再勾选「用同体字库补缺」，可补上「举」。字库只有风格标签，无法核定单字原帖，默认关闭。缺字会在预览中标出，导出时留白。

![大篆、篆书、隶书、六分半书、楷书、小楷、行楷、行书、行草、草书、章草的原帖字例](docs/scripts.png)

[按书体和书家查阅 103 件原帖](GUIDE.md#103-件原帖) · [52 件图版的分字核验](图版核验.md)

## 把自己的字帖放上书架

点「导入字帖」，先试用内置示例，或[下载樊增祥七言联练习包](https://github.com/S4kuzy0/jizi/releases/latest/download/fan.jizi.json)。可以拖入图片、选择 PDF 页码，或恢复 `.jizi.json` 备份。

整页字帖需要填写释文。程序会根据墨迹分字，连笔处可以手动改框。选择「加入书架」后即可搜帖取字。**更换浏览器、移动 HTML 或清理浏览数据前，请在「我的字帖」导出备份。** [校字和批量导入步骤](GUIDE.md#导入自己的字帖)

## 矢量字

「章法」里的「矢量字」默认开启。放大到 600% 仍由轮廓曲线绘制。取消勾选可对照原字图，手选写法和字距都会保留。纸面上的墨迹可导出为透明 SVG，按列分组，每字一条路径，能在矢量编辑器中单独选中和缩放。

也可以直接下载单字文件。解压后打开 `字形索引.csv`，按字、书体或书家筛选，用「相对路径」找到对应写法。

| 单字 SVG | 字例数 | 下载大小 |
| --- | ---: | ---: |
| [原帖字包](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-works.zip) | 16,308 | 约 50 MiB |
| [字库字包](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-styles.zip) | 104,145 | 约 335 MiB |

字例数包含同字的不同写法。SVG 保存字形轮廓，不需要安装字体。描摹会简化墨色变化，低清图版缺失的笔画无法恢复。需要核对笔锋、飞白时，点字查看原行。[矢量导出与字包说明](GUIDE.md#矢量字和单字下载)

## 从源码构建

使用 Node.js 24。在仓库根目录运行以下命令，生成 `集字.html`。仓库已包含处理好的图版和索引，构建与核心测试无需安装依赖。

```sh
node build.cjs
node --test test.cjs
```

需要批量生成两份 SVG 字包时运行 `node tools/svg-pack.cjs 字包`，目标目录须为新目录。

只构建纯原帖版用 `node build.cjs --works`。运行页面测试与生成样例需要先安装锁定的开发依赖。

```sh
npm ci
npm run test:all
node tools/sample.cjs
```

[构建、校验和从原图再制](GUIDE.md#本地构建和验证) · [下载文件校验值](https://github.com/S4kuzy0/jizi/releases/latest/download/SHA256SUMS.txt) · [版本记录](https://github.com/S4kuzy0/jizi/releases)

## 素材与署名

原帖取自国立故宫博物院（台北）开放图版和维基共享资源。字图经裁切、分字、去底、等比缩放和重排，矢量版另按墨迹描摹轮廓。PNG 和 SVG 内嵌出处信息，发布作品时建议同时保留可读的图版署名。

15 款字库沿用上游风格标签，逐张字图的权属未独立核实。原创代码暂未另行指定开源许可。详见[第三方素材与许可](THIRD_PARTY.md)和[图版署名清单](图版署名.md)。
