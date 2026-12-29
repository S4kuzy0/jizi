# 第三方素材与许可

本页说明集字工具收录的图版、字库、字典和 PDF 组件。下列许可只适用于各自的材料，不代表项目原创代码或用户导入内容的许可。

仓库原创代码及有权授权的原创文档适用根目录 [MITNC-1.0](LICENSE)。该许可不覆盖古籍图版、字形、释文原文、第三方程序或个人导入内容。各素材按原有许可和署名要求使用。

## 原帖与图版

104 件原帖及独立段落取自 58 份图版。同册不同尺牍、题跋分别登记。逐件署名、馆藏记录和图版链接见[图版署名清单](docs/图版署名.md)、[来源索引](src/sources.cjs)及工具内的「字帖与出处」。原图经裁切、分字、去底、去印、等比缩放和重排。部分墨拓反相取字，原行缩图保留纸色供核对。

- **国立故宫博物院（台北）**。102 件取自 56 份图版。馆方开放的中阶图像及相关文字按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。[馆方署名示例](https://digitalarchive.npm.gov.tw/opendata/Pub/Detail/690?dep=P&mode=full)为「元趙孟頫自書詩帖 卷。國立故宮博物院，台北，CC BY 4.0 @ www.npm.gov.tw」。再发布时请换成所用图版的实际品名，保留来源、署名、许可链接并说明改动。请勿暗示馆方制作或认可本项目。
- **维基共享资源**。[赵孟頫《洛神赋》](https://commons.wikimedia.org/wiki/File:趙孟頫洛神賦.jpg)和[王羲之《兰亭序》神龙本，传冯承素摹](https://commons.wikimedia.org/wiki/File:神龍蘭亭序全.JPG)的文件页将其标为公有领域平面作品的忠实复制。不同地区对复制图像的规定可能有别，参阅 [Commons 的使用说明](https://commons.wikimedia.org/wiki/Commons:Reuse_of_PD-Art_photographs)。

## 字库与繁简索引

- **15 款字库**。数据由 [zhuojg 整理](https://github.com/zhuojg/chinese-calligraphy-dataset)，本项目从 [neil-zt 的固定版本](https://github.com/neil-zt/calligraphy-community/tree/f098221767ccf46a56dfde325c60563de1f11f1d)按[风格标签](src/collections.json)选取字图，转为透明 PNG，重建索引并压缩。[上游声明](https://github.com/neil-zt/calligraphy-community/blob/f098221767ccf46a56dfde325c60563de1f11f1d/README.md)将字库合辑及索引按 [Apache License 2.0](字库/Apache-2.0.txt) 发布。初始字图采自网络，未逐字核定原帖及图像权属。书家名称仅表示上游风格标签。
- **繁简索引**。构建时用 [opencc-js 1.4.2](https://github.com/nk2028/opencc-js/tree/v1.4.2) 从 [opencc-data](https://github.com/nk2028/opencc-data) 生成单字转换表。字典数据按 [Apache License 2.0](字库/Apache-2.0.txt) 分发，详见[上游声明](https://github.com/nk2028/opencc-js/blob/v1.4.2/THIRD_PARTY_LICENSES.md)。转换器代码由 The nk2028 Project 以 [MIT 许可](https://github.com/nk2028/opencc-js/blob/v1.4.2/LICENSE) 发布，离线页面仅内置转换表。

## PDF 读取

[Mozilla PDF.js 6.5.438](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438)（Copyright 2024 Mozilla Foundation）按 [Apache License 2.0](vendor/pdfjs/LICENSE.txt) 分发。项目将主模块、工作线程和选用的本地资源压缩打包。Adobe CMap、Foxit 字体、JBIG2、OpenJPEG 等组件的版权及许可见[随附声明](vendor/pdfjs/NOTICES.txt)。

本项目在重新打包时将 PDF.js 原配的四个 Liberation Sans 字体文件替换为 [Liberation Fonts 2.1.5 官方发行版](https://github.com/liberationfonts/liberation-fonts/releases/tag/2.1.5)的完整原文件。Digitized data copyright (c) 2010 Google Corporation. Copyright (c) 2012 Red Hat, Inc. 字体适用 [SIL Open Font License 1.1](https://github.com/liberationfonts/liberation-fonts/blob/2.1.5/LICENSE)，版权、保留字体名称和许可全文同见[随附声明](vendor/pdfjs/NOTICES.txt)。

## 分享作品

导出的 PNG 嵌有出处信息。部分平台会清除图片元数据，发布时请一并附上所用图版的出处和改动说明。自行导入的字帖、文字及备份由导入者核对授权后再分享。
