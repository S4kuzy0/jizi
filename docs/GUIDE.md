# 集字使用指南

从[发布页](https://github.com/S4kuzy0/jizi/releases/latest)下载 `jizi.html` 或 `jizi-works.html`。双击文件，用浏览器打开，把「题字」中的例句换成想写的话。文字会自动排成从右至左的竖列，原帖、单字图和排版程序全在这一个文件中。

完整版的「取帖」可搜 104 件原帖和 15 款整篇字库。共 68 个书家条目，其中 61 个收有原帖，另外 7 个仅有字库风格标签。11 个检索选项为楷书、小楷、行楷、行书、行草、草书、章草、隶书、篆书、大篆、六分半书。

纯原帖版只含原帖和相应例句。两个版本的取字、导入与排版都可离线使用。若从源码构建，请参阅[本地构建和验证](#本地构建和验证)。

## 搜帖与试写

「取帖」上方保留主帖书家和书体两个筛选框。点搜索框或右边的箭头展开候选，选定后列表自动收起。再次点箭头、点列表外面或按 Esc 都能直接收起。输入只改变候选，选定才会改动作品。

- 可以搜书家、别称、拼音、书体、帖名、原句和要集的字。试试「苏东坡」「欧体」「王右軍蘭亭」「文征明 草书」「管道升」「Zhao Mengfu」或「山茶花」。也能搜「祝枝山」「宋四家」「第七札」「寒食题跋」和「自录」。多项条件用空格分隔。繁简字和已登记异体字都能搜。
- 每行先看原字小样，再看书家和书体。右边分数按「题字」计，显示这件作品本身能取出的字数。用上下键移到候选，回车选定。中文输入法选词期间不会切换字帖。
- 「试一例」可以搜例句、书家、书体、帖名和诗文篇名。也可搜「四字」「7字」「长段」（至少 20 字，不计标点）或「苏轼 四字」。搜完整书家名会限定主帖书家。想看诗句的不同书写来源，搜篇名，如「定风波」。已选书家、书体或主帖时，默认只列当前范围内能写全的例句。取消勾选可浏览其他来源。试写后点「还原题字」返回之前的文字和选字，继续手动输入会结束试写。
- 「字帖与出处」也能搜索。展开单件可看书家、书体、采录数、藏品著录和图版链接。只有主动点开外部链接才需要网络。

## 三稿对照与换字

点「三稿对照」可同时试排同一段话、同一书体，保留取字范围、手选主帖书家和锁定字。采用时替换固定的主帖。稿面显示实际来源、本帖字位、原连排处数和缺字。两种策略得到相同字形时会注明。整篇字库只有一款，改选原帖后再比较。

- **米芾优先**沿用默认取帖规则。先指定其他书家时，首稿按这位书家比较。没有米芾原帖的书体按覆盖择帖。
- **同帖优先**先看当前范围内能写齐多少字，再看有多少字能留在同一主帖。想严格限定一帖，可同时选「只用本帖」。
- **行气优先**在可写齐相同字数的主帖中，比较同一原行连续字组的长度和位置。标点停顿与分列切开原行。计数按相邻处，原行四字相接计三处。

点作品中的字，「合看上下字」最多列五个替代写法。相邻字淡显，选中的一字按实际比例放回这一列。可比较上下墨迹的方向、重心、欹侧、粗细、疏密、飞白和原行关系。判断来自静态字图，不能据此确认真实笔顺、力度或速度。候选来自当前取字范围，未列入前五的写法仍在下方「换个写法」里。点「看完整原行」可核对墨迹。

## 作品夹

输入或调整后自动留一份草稿。下次打开时点「恢复上次草稿」。若直接改新稿，原草稿会转进存稿列表。已存满时先下载或移除不用的版本。页面提示存储受限时，离开前请下载稿件。

| 要做的事 | 操作 |
| --- | --- |
| 回退或重做 | 编排栏左、右箭头。输入框外用 Ctrl/Cmd + Z、Ctrl/Cmd + Shift + Z。最多撤回 64 步，连续拖动可合为一步 |
| 换一版 | 先点字选「锁定此字」，再点「再排一稿」。自动换形尽量保留原行相接的字组，只有一个可用字形时保持原样。改换书体后超出取字范围的锁定会解除，可撤销 |
| 并排对照 | 命名后「保存此稿」，可留 24 份。在存稿前勾一至两份，点「与当前稿对照」 |
| 复用字形 | 点字后「收藏字形」。「藏字」可按字、书家或帖名查找，最多 600 个。点选正文中相同的字，若范围允许即可替换 |
| 补缺 | 「缺字册」按书体和字累计缺少原帖的字位，保留至多 400 项。可定位、导出清单，或点「补录」预填字与书体。导入后自动返回原句，核对书体和取字范围 |

缺字累计只统计「同书体补字」下原帖缺少的字，包含已用同体字库补上的位置。重复字按字位计。一次打开中去重最近 240 组书体和题字。较严范围的缺字只在本篇提示，历史次数可清空。

「下载可编辑稿」保存 `.jizi-work.json`，包括题字、取帖范围、章法、款印、锁字和微调。用「打开本地稿件」继续。稿件按打开时的书架重排，自动选字可能随书架改变。使用自录原帖时，先单独导出并恢复 `.jizi.json` 字帖包。保留原样还可另存 SVG。不要将授予私用的字图、含私人题字或姓名章的稿件随意发布。

浏览器对本地 HTML 的[本地存储规则](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)可能不同。更换浏览器、移动文件、清理浏览数据或结束隐私浏览前，先下载重要稿件和字帖备份。

## 导入自己的字帖

点右上角「导入字帖」，窄屏上叫「导入」。想先练习可点「试用一页示例」，也可以选取 [樊增祥七言联练习包](https://github.com/S4kuzy0/jizi/releases/latest/download/fan.jizi.json)。这份备份含原帖右、左两列的裁图、释文和字框，可直接校字或试写。

1. **选图。** 选择或拖入 JPG、PNG、WebP、BMP 图片，可多选。在导入窗口内也能粘贴图片。PDF 可先翻页，输入 `1,3-5` 只取所需页。每件字帖只录一位书家的一种书体，题签、落款或题跋的书体不同就分开录。
2. **标明出处。** 填帖名、书家、书体。无署名时书家可留空，仅在这一帖内取字。书家和书体按录入内容归类，可用下拉提示选已有书家。录入自己临写的字时填实际书写者，可在「墨色、拓本与出处」注明所临的原帖。
3. **框正文，填释文。** 点「框正文」，在图上拖出只含正文的区域。竖排默认为右起，每列换行。也可改为竖排左起或横排左起。单字图命名如 `山.png`、`山-2.png` 会填入该字。整页书法需要提供释文，程序按墨迹与留白自动分字，未提供整页文字识别。标点不占格，跳过一个字填 `·`。
4. **整册可批填。** 有两页以上图版时，点「批填多页」，粘贴全文或读取 UTF-8 的 TXT。每页之间留一个空行。版面规整时也可填每列字数及每页列数，程序自动分页。若版式相同，可勾选让其他页沿用当前页的正文框、分字方法和阅读顺序。确认页数一致后应用，再逐页校对。
5. **校字。** 图上点字框，或点「分字预览」里的去底字形。拖角点调整，或用「重框此字」重画。选中字可改释字、跳过，框错可撤回。格纸可用「方格等分」。黑底白字的拓本可以手选底色，淡墨可调墨色。若去装裱边线或淡去朱印伤及笔画，可取消对应勾选。连绵草书请放大逐字检查，难分处可跳过。
6. **使用。** 「加入书架」保留题字，「保存并试写」先排一段帖中字，可点「还原题字」。自录帖参与自动择帖，也能在「取帖」「试一例」「字帖与出处」里搜「自录」、帖名或原文。要一直用自己的图版，选中它并点「只用本帖」。

**保存和迁移。** 导入、取字和 PDF 读取均在本机完成。勾选「在此浏览器保留」后，图版和校字记录存入当前浏览器的 IndexedDB。浏览器限制存储时可仅在本次打开期间使用。文件地址、浏览器、用户配置或浏览数据变更可能导致旧记录不可见。重要字帖请在「我的字帖」逐件导出 `.jizi.json` 备份。备份包含处理过的图版、释文和字框，请自行保存原始照片及 PDF。重新导入备份会另建一件，原件保留。导出作品时的逐字出处 JSON 只记录取字信息，不能恢复字帖。

每件可收 64 页、1,600 个字位。单个输入文件和单帖内编码后的图版合计各限 150 MB。超大页会等比缩到长边 4,608 像素、约 1,050 万像素以内。长卷宜先按段取图，便于保留细笔。「我的字帖」中可以校订、添页、导出备份和移除自录帖。

## 怎么取字

- **米芾优先**默认开启。书家和主帖都选「自动」时，先在米芾的原帖里比较同一书体能取出的米芾原字数，再看全篇可取字数、本帖字数和原行连写。条件相同时优先《蜀素帖》。选草书可用《致伯充尺牍》《崇德郡君帖》。当前书体没有合用的米芾原字，或取消勾选时，先比较各帖在当前范围内能写出的字数，再看同书家、本帖和原行关系。手选主帖、书家或书体优先。
- **书体菜单**按当前题字标明「已齐」或「缺几字」。换书体后不能继续用的主帖会解除固定。手选书家仍生效，没有收录的书体显示「未收」。数字按排版空位计算，重复缺两次算两处，标点不计。更改取字范围或字库开关会重新计算。取帖右上角的「主帖」只统计这件原帖自己的字。
- **同书体补字**是默认规则。先取主帖原字，再查同册同体和同书家同体作品，仍缺字才借其他书家的同体原字。跨书家时优先让同一位书家、同一件作品补足更多空位，减少书风跳动。
- **同书家同书体**只接受主帖书家同一种书体的字。同册若有不同的书体，也会分开查找。未署名的自录字帖始终单独取字。手选、同简字的其他写法和旧选字记录都受当前范围约束。
- **主帖书家、书体、主帖**都能单独指定。在「同书体补字」中，选书家会限定主帖，仍可向其他书家的同体原帖借字。只想用这位书家的字时，请同时选「同书家同书体」。固定主帖后，点「自动择帖」回到自动选择。
- **只用本帖**会关闭一切借字。无论哪种模式，仍缺的字在预览中用红框提示，导出留白。全篇都取不到字时只提供出处清单。
- **用同体字库补缺**只在完整版的「同书体补字」中提供，默认关闭。存在能补字的同体字库时会显示可补多少字。勾选后用一款字库填补空位，保留原帖字形。字库字会在预览、出处和导出提示中单独注明。切到较严的两种范围会关闭该选项。
- **整篇换体**只在没有指定主帖和书体，并且另一种书体配合同体字库能取到更多字时提供。点提示按钮才会整篇重排，切换前可看到两类字各有多少。
- **整篇字库**需要手动选择。一次只用同一款字库，所有原帖字形和单字微调都会重新选择。字库只有风格标签，无法核定单字出处。
- **点一个字**可看原行、对照其他写法、手选字形或调整左右、上下和大小。字义容易混淆时，展开「同简字的其他写法」自行选择。用上、下方向键切换字，Esc 返回编排。增删标点或在末尾续写时，会保留前后未改文字中仍符合当前取字范围的手选结果。切换主帖或取字范围会重新择字。
- **导出作品**可保存矢量 SVG、纸本 PNG、透明 PNG 和逐字出处 JSON。清单记录实际书家、书体、图版、列次、字序和是否同册借字。`primary` 是本帖，`other` 是同书家同体，`peer` 是跨书家同体，`style` 是字库，`missing` 是缺字。PNG 的 Source 元数据写有来源。公开使用图像时建议同时保留可读的作者和图版署名，转存、截图或社交平台压缩可能丢失元数据。

### 试一例

共 1,304 条内置例句。1,080 条可用原帖集齐，其中 17 条需开启同书体借字。另有 224 条标明整篇字库，点击后切换到对应字库。四字题字 418 条，20 字以上的长段 131 条。[下载示例包](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-samples.zip)，内有 64 份 SVG、58 张 PNG、55 份逐字出处、9 份可编辑稿和一份导入练习。也可先看[书体总览](scripts.png)。

| 题字 | 取字结果 |
| --- | --- |
| 山、茶、花三字连写 | 取消「米芾优先」后，自动选赵孟頫《致中峰和尚尺牍》第十一札的「茶、花」，从第七札取「山」。三字同册行书。第二札也有「山」，因属草书而排除。|
| 空山新雨后，天气晚来秋。明月松间照，清泉石上流。 | 直接粘贴题字，默认取米芾《蜀素帖》15 字，从赵孟頫的行书补 5 字。「试一例」另有以赵孟頫为主帖的写法。[看逐字清单](wangwei.json) |
| 床前明月光，疑是地上霜。举头望明月，低头思故乡。 | 行书原帖可取齐 20 字。「举」取自赵孟頫《行书赤壁二赋》册。 |
| 清风著书 | 取消「米芾优先」后可从苏轼《养生论》取齐。选隶书则用何绍基《临西狭颂》的「清風」接《隶书七言联》的「著書」，各自保留原行的两字关系。 |
| 天地玄黄 | 选行草用赵孟頫《行草书千字文》，选章草用赵雍《草书千文》。输入同样的四字即可比较。 |
| 江茶 | 指定《前后赤壁赋》时，行楷的「江」照常排出，「茶」保留空位。固定第十一札时，两字可由赵孟頫的行书尺牍配齐。 |
| 春江晚景 | 固定苏轼《黄州寒食诗帖》可取「春江」，「晚景」同为苏轼行书，取自《渡海帖》。只用本帖时后两字留白。 |
| 于水一方 | 王澍《临石鼓文》的大篆。 |
| 疾风劲草 | 欧阳询《皇甫诞碑》反相去底，点字可看黑底白字的原行。 |
| 千变万化 | 刘墉《小楷行书》卷首段的小楷。 |

示例包中可比较吕世宜隶书和李瑞清行书的「海为龙世界，天是鹤家乡」。另有《山居秋暝》节选、「春暖花开」的行书，以及《春夜喜雨》和《望庐山瀑布》节选的楷书示例。

## 章法与幅式款印

在「编排」选章法。默认「自然行气」参考原帖字距和行轴。「端庄疏朗」行轴较稳，字间留白较多。「错落开张」放开字径与横向位置的变化。「疏密纵逸」让相邻字组的疏密起伏更明显。四种排法都保留字形长宽比和原行中相邻字的相对位置。

在「幅式款印」选纸形，随后可改厘米尺寸、纸色、边幅与裱色。留空一边按纸形推算。可输入 3 至 300 厘米。正文会等比适配。带尺寸的 SVG 写入厘米，PNG 使用导出框标出的像素数。

| 纸形 | 初始尺寸（厘米） | 用法 |
| --- | --- | --- |
| 随文 | 随字数 | 短句和题签 |
| 斗方 | 68 × 68 | 句读分列，方幅居中 |
| 条幅 | 34 × 100 | 竖长纸，换行另起一列 |
| 扇面 | 60 × 25 | 沿扇骨排整列，字形随列转动，保持原比例 |
| 对联 | 68 × 104 | 尺寸为两联合计。上联在右，建议手动换行分开两联，字数不合会提示 |
| 横卷 | 136 × 44 | 短列自右向左铺开 |

小字落款最多 24 字，可随正文取帖或另选书体。引首章、姓名章、闲章各用一至四字，可选朱文或白文。每方先找能写齐的篆书，再查其他书体，一方内保持同体。印文用书架中的字形排成，供试样用。为了保留姓名和语义，某一款或印缺字时整层暂不排入，其他层照常显示。「款印缺字时允许同体字库补字」单独控制，与正文分开。

## 矢量字和单字下载

- **对照原图**　在「章法」里取消「矢量字」，纸面就会切换到分字后的墨迹图，取字和位置保持不变。重新勾选可放大检查曲线。点字后，原行仍显示扫描图。
- **导出整幅**　点「导出作品」里的「矢量 SVG」。文件是透明底，按竖列分组，每个字是一条独立路径。同字重复出现时可以分别移动，缺字留空。SVG 不含图片、纸纹、辅助线或系统字体。选「纸本 PNG」可以连同纸色一起保存。勾选或取消「矢量字」只改变对照方式。SVG 和 PNG 均从矢量轮廓生成。选定幅式或自定义纸色后，「纸本 SVG」还保留纸形、纸色和装裱。透明版只保留墨迹、落款和印章。
- **导出单字**　点纸上的字，再点「换个写法」右侧的「单字 SVG」。导出的是选中写法的原始长宽比。整幅里的大小、平移和相邻字位置只保存在整幅文件中。
- **按字找文件**　下载[原帖 17,243 个字例](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-works.zip)或[字库 104,145 个字例](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-styles.zip)。同一个字的各次落笔都单独存放。两个包都按书体、书家、来源分目录，附 `字形索引.csv`、署名及使用说明。字库包超过 65,535 个文件，解压工具需支持 ZIP64。字库书家沿用风格标签，使用前请核对字义与素材许可。
- **保留出处**　SVG 的 `metadata` 记录来源。整幅 SVG 附逐字出处，`opacity` 为排字时的深浅调整，`inkOpacity` 为描摹时的原墨浓度。自录帖的署名和来源备注也可随文件导出，分享前请检查备注。

两个 HTML 版本都能离线描摹内置和自录字图，无需另装字包。程序按需识别墨迹边界，用[二次贝塞尔曲线](https://www.w3.org/TR/SVG2/paths.html#PathDataQuadraticBezierCommands)连接轮廓，靠[奇偶填充](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/fill-rule)保留字内空白。淡墨按整字墨量调整透明度。个别极细的笔锋、飞白和断笔会有差异。单个自录字图超过约 150 万像素时会先缩小工作图，再把轮廓映回原坐标，备份中的图版不变。

## 字与字怎么接

「随帖调距」默认开启。程序从主帖的连续原字估计上下留白，从同页的相邻原列估计列距，取中位数，结合新接缝处的笔画和墨量微调。等长诗句中，若有整列出自同一原行，就以它的高度为参照，只调整相邻列中新接的字缝。图版采录尺度明显偏小时，按整帖的典型字身等比换算。字形的长宽比、原图和出处坐标保留。

相邻等字数的列（每列至少三字）适当靠拢收尾，只在重新拼接的字组之间分配差值。原帖连写的内部间隔不参与分配。长短句与句内停顿保留自己的节奏。字距和列距滑杆可在这个基础上加减。关闭「随帖调距」可回到固定的基础间距。每字的手动调整在自动排版后生效。

同一列里相邻的原帖字默认沿用图版中的相对位置，包括偏离行轴的距离和上下间隙。其他字按原长宽比放置，用墨迹重心、上下轮廓和墨量调节新接缝，不强行填满方格。原来不相邻的字之间不会凭空生成牵丝。调整字距、单字大小或位置会改变相邻关系。

遇到细长的竖笔或长钩，程序会看笔画集中的部分有多大，再和同列的字宽、墨量比较。字身偏小、墨量又轻的独立字会等比放大，最多增加 35%。同列可供比较的字太少时，参考整幅作品。原帖里连排的字保持原来的大小关系。点字后，大小滑杆的 100% 对应自动排好的尺寸。点「还原此字」也会取消手选的写法。

《寒食帖》里「入、戶、雨」和「葦、那」的笔画上下穿插。沿笔画间的空隙记录分界，原行连排保留字形间的错位。两个字的外接矩形有重合时，点击按这条分界选字。单独移动或缩放后重新计算字距。

默认按标点分列，换行一定另起一列。「标点处留白」保留语气停顿，「忽略标点」按连续文字排。自动列宽下，整段不带标点的 20、28、40、56 字按常见五言或七言诗处理。散文可以自行指定每列 1 至 28 字。一次最多输入 1,600 个字符，含标点与换行。过长时会保留原文并提示分段。

书写追求自然留白，四字列的末字未必等高。可开启「行轴」查看字心偏移，辅助线和选框不会写进 PNG 或 SVG。PNG 导出使用与预览相同的坐标，单边最多 12,600 像素，总面积约 3,600 万像素。清单的 placed 为逻辑坐标，按导出物实际宽高与清单 width、height 的比例换算为像素。

## 104 件原帖

共取 1,869 列、17,243 个字例。简繁和部分异体合并后，原帖有 2,451 个检索键，含 15 款整篇字库共 6,975 个。不同写法、同字多次出现和不同书家写的同一个字均按字例分别保存。采录列指本次收录的图版列，含《兰亭序》旁补的「崇山」，与出版物的通用行号可能不同。

| 书家及作品 | 检索书体 | 采录列 | 字例 | 图版及著录 |
| --- | --- | ---: | ---: | --- |
| 赵孟頫《摹黄庭经》 | 楷书 | 58 | 1,140 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/592?dep=P) · [图版第 2 至 5 页](https://commons.wikimedia.org/wiki/File:NPM-故書000622_元趙孟頫摹黃庭經並寫羲之換鵝圖_冊.pdf) |
| 赵孟頫《前后赤壁赋》 | 行楷 | 92 | 889 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/373?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000081_元趙孟頫書前後赤壁賦_卷.pdf) |
| 赵孟頫《行书赤壁二赋》 | 行书 | 81 | 935 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/425?dep=P) · [图版第 1 至 11 开](https://commons.wikimedia.org/wiki/File:NPM-故書000155_元趙孟頫行書赤壁二賦_冊.pdf) |
| 赵孟頫《洛神赋》 | 行书 | 67 | 882 | [公有领域图版](https://commons.wikimedia.org/wiki/File:趙孟頫洛神賦.jpg) |
| 赵孟頫《自书诗帖》 | 行书 | 44 | 395 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/690?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000412_元趙孟頫自書詩帖_卷.pdf) |
| 赵孟頫《致中峰和尚尺牍（八）》 | 行书 | 20 | 228 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/80?dep=P) · [图版第 9 页](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（十）》 | 行书 | 15 | 151 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/82?dep=P) · [图版第 11 页](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（十一）》 | 行书 | 15 | 162 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/83?dep=P) · [图版第 12 页](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《行草书千字文》 | 行草 | 117 | 1,003 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/593?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000615_元趙孟頫行草書千字文_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（二）》 | 草书 | 14 | 137 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/103?dep=P) · [图版第 3 页](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 王羲之《兰亭序》神龙本，唐摹本，传冯承素摹 | 行书 | 29 | 321 | [故宫博物院，北京](https://www.dpm.org.cn/collection/handwriting/228279.html) · [图版](https://commons.wikimedia.org/wiki/File:神龍蘭亭序全.JPG) |
| 米芾《蜀素帖》 | 行书 | 71 | 634 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/912?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000071_宋米芾蜀素帖_卷.pdf) |
| 赵雍《草书千文》 | 章草 | 83 | 987 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/400?dep=P) · [图版第 1 至 8 页](https://commons.wikimedia.org/wiki/File:NPM-故書000161_元趙雍草書千文_冊.pdf) |
| 何绍基《临西狭颂》 | 隶书 | 123 | 367 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31252?dep=P) · [图版第 1 至 21 页](https://commons.wikimedia.org/wiki/File:NPM-贈書000205_清何紹基臨西狹頌_冊.pdf) |
| 何绍基《隶书七言联》 | 隶书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/19128?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000417_清何紹基隸書七言聯_軸.pdf) |
| 吴昌硕《篆书七言联》 | 篆书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/18697?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000386_清吳昌碩篆書七言聯_軸.pdf) |
| 赵之谦《篆书七言联》 | 篆书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/32400?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書000985_清趙之謙篆書七言聯_軸.pdf) |
| 杨沂孙《篆书八言联》 | 篆书 | 2 | 16 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31835?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書000957_清楊沂孫篆書八言聯_軸.pdf) |
| 杨沂孙《篆书七言联》 | 篆书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31405?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001207_清楊沂孫篆書七言聯_軸.pdf) |
| 杨沂孙《行楷七言联》 | 行楷 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/32417?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001010_清楊沂孫行楷七言聯_軸.pdf) |
| 赵雍《怀净土诗》 | 行书 | 16 | 166 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/85?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 邓石如《隶书五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/30513?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001035_清鄧石如隸書五言聯_軸.pdf) |
| 陈鸿寿《隶书五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/19057?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000365_清陳鴻壽隸書五言聯_軸.pdf) |
| 伊秉绶《行书五言联》 | 行书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/30508?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001032_清伊秉綬行書五言聯_軸.pdf) |
| 何绍基《行书七言联》 | 行书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/17537?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000211_清何紹基行書七言聯_軸.pdf) |
| 刘墉《行书五言联》 | 行书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/18276?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000441_清劉墉行書五言聯_軸.pdf) |
| 永瑆《行书五言联》 | 行书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/27451?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000598_清成親王行書五言聯_軸.pdf) |
| 钱大昕《隶书七言联》 | 隶书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31169?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001318_清錢大昕隸書七言聯_軸.pdf) |
| 樊增祥《楷书七言联》 | 楷书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/32751?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000662_清樊增祥楷書七言聯_軸.pdf) |
| 蒋和《隶书五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31525?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001316_清蔣和隸書五言聯_軸.pdf) |
| 奚冈《隶书五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31247?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001343_清奚岡隸書五言聯_軸.pdf) |
| 黄易《隶书五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31250?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001346_清黃易隸書五言聯_軸.pdf) |
| 管道昇《致中峰和尚尺牍》 | 行书 | 20 | 276 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/84?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 郑簠《隶书五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31324?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001357_清鄭簠隸書五言聯_軸.pdf) |
| 李瑞清《行书五言联》 | 行书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/32279?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書000982_清李瑞清行書五言聯_軸.pdf) |
| 王鸿翔《楷书七言联》 | 楷书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/27983?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000634_清王鴻翔楷書七言聯_軸.pdf) |
| 郑燮《六分半书怀素自序中堂》 | 六分半书 | 6 | 69 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/34267?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000842_清鄭燮六分半書懷素自序中堂_軸.pdf) |
| 文徵明《七言律诗》 | 行书 | 4 | 56 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2500?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000039_明文徵明書七言律詩_軸.pdf) |
| 文徵明《草书七言诗》 | 草书 | 5 | 55 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/1532?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-中書000011_明文徵明草書七言詩_軸.pdf) |
| 苏轼《渡海帖（致梦得尺牍）》 | 行书 | 12 | 81 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/40?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000001_宋蘇軾尺牘_軸.pdf) |
| 苏轼《黄州寒食诗帖》 | 行书 | 17 | 123 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14714?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001001_北宋蘇東坡書黃州寒食詩_卷.pdf) |
| 王澍《临石鼓文》 | 大篆 | 27 | 116 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2926?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000719_清王澍臨石鼓文_冊.pdf) |
| 黄庭坚《松风阁诗》 | 行书 | 29 | 150 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 林则徐《行书中堂》 | 行书 | 4 | 40 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31122?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001102_清林則徐行書中堂_軸.pdf) |
| 董其昌《七言律诗册》 | 行书 | 8 | 77 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2603?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000225_明董其昌書七言律詩_冊.pdf) |
| 传褚遂良《倪宽传赞（传本）》 | 楷书 | 18 | 121 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14846?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000054_唐褚遂良書倪寬傳贊_卷.pdf) |
| 蔡襄《尺牍（连日山中）》 | 行书 | 4 | 27 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/875?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000066_宋蔡襄尺牘_卷.pdf) |
| 颜真卿《祭侄文稿》 | 行书 | 12 | 99 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/3?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000060_唐顏真卿祭姪文稿_卷.pdf) |
| 吴作樟《草书五言联》 | 草书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/30948?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001091_清吳作樟草書五言聯_軸.pdf) |
| 郑燮《行书七言联》 | 行书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/30503?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001031_清鄭燮行書七言聯_軸.pdf) |
| 刘墉《滟滪堆赋并序（节选）》 | 小楷 | 11 | 182 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/17743?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000140_清劉墉小楷行書_卷.pdf) |
| 欧阳询《皇甫诞碑（墨拓）》 | 楷书 | 27 | 149 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/32067?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈拓000302_唐歐陽詢書皇甫誕府君碑墨拓本_冊.pdf) |
| 赵之谦《登瑞安南门城楼、风痴三首（节选）》 | 行楷 | 10 | 139 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/18890?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000409_清趙之謙楷書_卷.pdf) |
| 祝允明《楷书千字文》 | 楷书 | 167 | 991 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2555?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000177_明祝允明書千字文_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（归自吴门）》 | 行书 | 18 | 125 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/74?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（报国寺）》 | 行书 | 16 | 159 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/75?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（南还）》 | 行书 | 19 | 175 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/76?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（登天目）》 | 行书 | 19 | 203 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/79?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（悼亡）》 | 行书 | 19 | 223 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/77?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（披读如对）》 | 行书 | 24 | 241 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/78?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 赵孟頫《致中峰和尚尺牍（雨后渐凉）》 | 行书 | 24 | 313 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/81?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000253_元趙孟頫趙氏一門法書_冊.pdf) |
| 董其昌《论书册》 | 行书 | 111 | 905 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2600?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000222_明董其昌論書_冊.pdf) |
| 郑燮《行书苏轼尺牍、记事二则》 | 行书 | 10 | 72 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31430?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001420_清鄭燮行書蘇軾尺牘記事二則中堂_軸.pdf) |
| 苏轼《养生论》 | 行书 | 116 | 1,290 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/13933?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000600_宋蘇軾書養生論真蹟_冊.pdf) |
| 蔡襄《东园帖（尺牍）》 | 草书 | 6 | 41 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24783?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 蔡襄《谢郎帖》 | 草书 | 11 | 69 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24795?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 苏轼《与长官董侯札》 | 草书 | 11 | 64 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24843?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 苏轼《东武帖（尺牍）》 | 草书 | 5 | 45 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24844?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 黄庭坚《花气薰人帖（七言诗）》 | 草书 | 5 | 28 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24846?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 米芾《致伯充尺牍》 | 草书 | 6 | 41 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24847?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 米芾《崇德郡君帖》 | 草书 | 8 | 74 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/24848?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000904_宋蔡蘇黃米四家書_冊.pdf) |
| 黄庭坚《黄州寒食诗题跋》 | 行书 | 9 | 59 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14714?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001001_北宋蘇東坡書黃州寒食詩_卷.pdf) |
| 董其昌《黄州寒食诗题跋》 | 楷书 | 2 | 36 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14714?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001001_北宋蘇東坡書黃州寒食詩_卷.pdf) |
| 弘历《黄州寒食诗题跋》 | 行书 | 8 | 93 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14714?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001001_北宋蘇東坡書黃州寒食詩_卷.pdf) |
| 张縯《黄州寒食诗题跋》 | 楷书 | 18 | 192 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14714?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001001_北宋蘇東坡書黃州寒食詩_卷.pdf) |
| 鲜于枢《祭侄文稿跋（戊子）》 | 行书 | 8 | 83 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/3?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000060_唐顏真卿祭姪文稿_卷.pdf) |
| 鲜于枢《祭侄文稿记（丙戌）》 | 楷书 | 3 | 55 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/3?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000060_唐顏真卿祭姪文稿_卷.pdf) |
| 赵孟坚《倪宽传赞题跋》 | 行书 | 10 | 110 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14846?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000054_唐褚遂良書倪寬傳贊_卷.pdf) |
| 邓文原《倪宽传赞题跋》 | 行书 | 4 | 38 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14846?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000054_唐褚遂良書倪寬傳贊_卷.pdf) |
| 柳贯《倪宽传赞题跋》 | 楷书 | 4 | 58 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14846?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000054_唐褚遂良書倪寬傳贊_卷.pdf) |
| 杨士奇《倪宽传赞题跋》 | 楷书 | 8 | 135 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/14846?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000054_唐褚遂良書倪寬傳贊_卷.pdf) |
| 宋克《养生论题跋》 | 草书 | 10 | 124 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/13933?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000600_宋蘇軾書養生論真蹟_冊.pdf) |
| 李昌祺《养生论题跋》 | 楷书 | 3 | 30 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/13933?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000600_宋蘇軾書養生論真蹟_冊.pdf) |
| 王澍《题祝京兆千字文额》 | 篆书 | 8 | 15 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2555?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000177_明祝允明書千字文_冊.pdf) |
| 王澍《题祝京兆千字文额款》 | 行书 | 4 | 32 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2555?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000177_明祝允明書千字文_冊.pdf) |
| 王澍《跋祝允明千字文》 | 草书 | 17 | 195 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/2555?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000177_明祝允明書千字文_冊.pdf) |
| 汪士慎《方床石鼎七言联》 | 行书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31249?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001345_清汪士慎行書七言聯_軸.pdf) |
| 吕世宜《海为龙世界五言联》 | 隶书 | 2 | 10 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/34934?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001015_清呂世宜隸書五言聯_軸.pdf) |
| 蒋仁《凡事都有七言联》 | 行书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31418?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001260_清蔣仁行書七言聯_軸.pdf) |
| 钱沣《清讌三益七言联》 | 行书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/28509?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-贈書000015_清錢灃行書七言聯_軸.pdf) |
| 高垲《自提修绠七言联》 | 行书 | 2 | 14 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/31151?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-購書001129_清高塏行書七言聯_軸.pdf) |
| 魏必复《题松风阁诗（筑阁依山）》 | 行书 | 3 | 28 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 李泂《题松风阁诗（东坡游惠州）》 | 行书 | 5 | 49 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 张珪《题松风阁诗（阁上风来）》 | 行书 | 3 | 28 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 王约《题松风阁诗（千古说苏黄）》 | 行书 | 3 | 20 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 冯子振《题松风阁诗（长松阁）》 | 行书 | 3 | 19 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 陈颢《题松风阁诗（知音自有松风和）》 | 行书 | 3 | 28 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 陈庭实《题松风阁诗（松风高阁）》 | 隶书 | 2 | 27 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 邓文原《题松风阁诗（山雨溪云）》 | 行书 | 3 | 28 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 赵岩《题松风阁诗（听秋声）》 | 行书 | 4 | 28 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 孛术鲁翀《题松风阁诗（晨钟暮鼓）》 | 行书 | 4 | 26 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 李源道《题松风阁诗（江山之助）》 | 行书 | 4 | 54 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 袁桷《题松风阁诗（松动风动）》 | 行书 | 5 | 66 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |
| 柳赞《题松风阁诗（清标能起予）》 | 行书 | 3 | 39 | [国立故宫博物院](https://digitalarchive.npm.gov.tw/Collection/Detail/43?dep=P) · [图版](https://commons.wikimedia.org/wiki/File:NPM-故書000069_宋黃庭堅自書松風閣詩_卷.pdf) |

这里把不同书家或不同书体的独立段落分别列为书目。104 件原帖和段落来自 58 份图版文件。例如《黄州寒食诗》本幅与黄庭坚等人的题跋分别登记。赵孟頫《致中峰和尚尺牍》十一札中，第二札归草书，余札归行书。其中首批单独核验的 52 件含 6,959 个字例。新增行书《赤壁二赋》册另收 935 个字例，含 7 处重文号，详见[图版页码、书体和释文说明](图版核验.md)。

检索书体按作品或独立尺牍划分。同册的不同尺牍可分属不同书体。赵孟頫《行草书千字文》按作品题名单列为行草，与纯草书分开。赵雍《草书千文》单列为章草，只取可辨的赵雍正文，排除了第七开由缪曰藻补写的十二字，参见[卢素芬《古体新韵——赵雍〈章草千文〉》](https://www.xn--9krt9f03etqmwqq10lz60c.tw/NewChineseArtDownload.ashx?bid=2501#page=1)。同一件作品内各字的快慢、连带、墨色仍有自然变化。

为避免混用，作品内有不同风格的独立段落也分开处理。刘墉[《小楷行书》卷](https://digitalarchive.npm.gov.tw/Collection/Detail/17603?dep=P)只取首段，按字形列为小楷。郑燮《六分半书》按作品题名单列，馆藏书体栏作隶书。王澍《临石鼓文》按[石鼓文的书体](https://www.dpm.org.cn/gugongforum/detail/245912.html)单列大篆。传褚遂良《倪宽传赞》按著录题名保留传款，馆方说明此本可能出自南宋。表中大部分作品只录选段，详见页面内「字帖与出处」。

国立故宫博物院图版署名为「國立故宮博物院，台北，CC BY 4.0 @ www.npm.gov.tw」，采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。另两件使用维基共享资源所列公有领域图版。以上均经过分字、去底、尽量去除界栏及朱印、透明度转换、等比缩放和重排。原行缩图保留纸色，便于复核。逐件署名和图版链接见[图版署名清单](图版署名.md)。

「·」表示重文号、涂改或未另取字处。部分图版墨色褪损，字际有牵丝，断字、异体及字义仍可能出现误差。赵孟頫《行草书千字文》中「女慕」后的一字据图形索引为「貞」，与图版所附释文的「清」有出入。严谨引用请对照图版。未核定原帖的字库字形在页面和清单中单独标明。

## 字库和字形索引

完整版的 15 款字库来自 [Chinese Calligraphy Dataset](https://github.com/zhuojg/chinese-calligraphy-dataset) 与 [calligraphy-community 固定版本](https://github.com/neil-zt/calligraphy-community/tree/f098221767ccf46a56dfde325c60563de1f11f1d)，每类每个目录最多取两例，转成透明字图。合计 104,145 例。作者和书体沿用数据集的风格标签，无法据此认定单字出自某件作品。图像来源和使用限制见[第三方素材与许可](../THIRD_PARTY.md)。

| 字库风格标签 | 字例 |
| --- | ---: |
| 赵孟頫款楷书 | 7,119 |
| 王羲之款行书 | 7,009 |
| 米芾款行书 | 7,497 |
| 何绍基款隶书 | 7,460 |
| 颜真卿款楷书 | 6,326 |
| 柳公权款楷书 | 6,183 |
| 虞世南款楷书 | 6,744 |
| 智永款楷书 | 6,539 |
| 张即之款楷书 | 6,630 |
| 赵之谦款楷书 | 6,555 |
| 王铎款行书 | 8,200 |
| 傅山款行书 | 8,277 |
| 郑燮款行书 | 7,073 |
| 金农款隶书 | 6,905 |
| 伊秉绶款隶书 | 5,628 |

简繁索引由 [opencc-js](https://github.com/nk2028/opencc-js) 所带 [opencc-data](https://github.com/nk2028/opencc-data) 转出，另加异体、字义和个别字库图号的人工校对。字库与字典数据的许可见 [Apache License 2.0](../字库/Apache-2.0.txt)。数据已转换，构建工具及页面不会上传输入文字。

## 本地构建和验证

使用 Node.js 24。日常构建读取已打包的字库，不依赖 npm 安装、原图或 Python。HTML 和示例是本地生成物。

```sh
node build.cjs
node --test test.cjs
```

要测试页面交互、生成示例或重新取字，先用锁文件安装开发依赖。页面测试使用独立的内存 DOM 和 Canvas，不操作用户的浏览器或桌面。

```sh
npm ci
npm run test:all
node tools/sample.cjs
```

无需安装 npm 依赖即可生成内置单字 SVG。下列命令分别生成抽样包和全量包，只读取仓库中的字图。每次使用新目录，避免覆盖旧包。附加 `--works` 或 `--styles` 可只生成原帖包或字库包。抽样模式从每个来源取首、中、末三个字例。

```sh
node tools/svg-pack.cjs svg-sample --sample
node tools/svg-pack.cjs svg-library
```

示例生成器会跳过完全相同的文件并保护已有异版，另存到新目录可用 `node tools/sample.cjs 新目录`。仅生成新款印和对照例稿可运行 `node tools/sample.cjs 例稿 --art`。需要文档版书体总览时可运行 `node tools/sample.cjs 预览 --overview`。

`node build.cjs --works` 生成只带 104 件原帖的精简版。`node build.cjs --out=目标路径` 可指定新的 HTML 位置。[页面模板](../src/page.html.in)与脚本、样式由[构建脚本](../build.cjs)合并，独立单文件的运行不依赖其他项目。

### PDF 离线读取

页面内置 [Mozilla PDF.js 6.5.438](https://github.com/mozilla/pdf.js/releases/tag/v6.5.438) 的模块、工作线程、字形映射、标准字体与图像解码资源，只在选取 PDF 后加载。相关许可见 [Apache-2.0](../vendor/pdfjs/LICENSE.txt) 及[各组件声明](../vendor/pdfjs/NOTICES.txt)。图片导入和校字不需要 PDF 模块。

日常构建直接从 `vendor/pdfjs` 读取。若需重新生成资源，可在工作盘用 `npm pack pdfjs-dist@6.5.438 --ignore-scripts` 取得固定分发包。核对压缩包 SHA-256 为 `7461AEFCD27C4EF0DD76F9CA5760F09466EB6B3F934432670C12132E7B3D6FAA` 后解压。另下载 [Liberation Fonts 2.1.5](https://github.com/liberationfonts/liberation-fonts/files/7261482/liberation-fonts-ttf-2.1.5.tar.gz)，压缩包 SHA-256 为 `7191c669bf38899f73a2094ed00f7b800553364f90e2637010a69c0e268f25d0`。本项目使用其中的四份 Liberation Sans 字体及 SIL Open Font License 1.1。将两个解压目录作为参数运行 `node tools/pdf-assets.cjs 解压位置/package 解压位置/liberation-fonts-ttf-2.1.5`。脚本会核对字体和许可文件的哈希值。

## 从原图再制

若只改版面或选择逻辑，可跳过本节。复现原始取字时，在独立工作目录放好表内 58 份原图（同册作品可共用一份 PDF），文件名见 [prepare.py](../tools/prepare.py) 和 [works.json](../tools/works.json)。整篇字库使用 [固定提交的 ZIP](https://codeload.github.com/neil-zt/calligraphy-community/zip/f098221767ccf46a56dfde325c60563de1f11f1d)，命名为 `data.zip`。脚本会先核对所有输入的 SHA-256，再创建新的中间目录。已验证的 Python PDF 读取器为 pypdf 6.18.1，Python 需 3.11 或更高。

```sh
python -m pip install pypdf==6.18.1
python tools/prepare.py 原图 work
node tools/extract.cjs work work
node tools/pack.cjs work all 再制
```

只核对原帖时在第一条 Python 取字命令后加 `--works` 并将最后一行的 `all` 改为 `works`。比对再制目录和 `字库` 的散列后再决定是否采用。原图不随仓库分发。新增图版用 [shelf.cjs](../tools/shelf.cjs) 和 [works.json](../tools/works.json) 登记选段、校对和裁切边界。字库分组见 [collections.json](../src/collections.json)。字例坐标、分列和人工复核参数见 [lines.txt](../tools/lines.txt)、[plates.txt](../tools/plates.txt)、[plates.cjs](../tools/plates.cjs) 与 [review.json](../tools/review.json)。
