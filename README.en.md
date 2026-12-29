# Jizi · Chinese Calligraphy Composer

[简体中文](README.md) · **English**

Arrange a line of text in vertical columns using characters from historical calligraphy. Click a character to see it in its original line. Choose a work, swap glyphs, adjust spacing, and export the composition in your browser. Download one HTML file to work offline without an account.

**[Download the full edition](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html)** · [Original works only](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) · [Sample compositions with character sources](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-samples.zip) · [User guide](docs/GUIDE.md)

![The opening four lines of Wang Wei's Autumn Evening in the Mountains, arranged right to left in the running script of Mi Fu's Shusu Scroll](docs/preview.png)

Fifteen characters in this piece come from Mi Fu's *Shusu Scroll* (蜀素帖). The other five, 空、雨、晚、明、间, come from Zhao Mengfu's running script. [Zoom in on the SVG](docs/wangwei.svg) · [Check the sources of all 20 characters](docs/wangwei.json) · [View image credits](docs/图版署名.md)

## Choose an edition

| What you want to do | Download | Included |
| --- | --- | --- |
| Practice from original works and trace each character to its source | [Original works only, about 90 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) | 103 works and 1,057 sample texts |
| Choose from more forms and optionally fill gaps with a glyph collection | [Full edition, about 198 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html) | The same works, plus 15 glyph collections and 1,281 sample texts in total |

Both editions let you import your own calligraphy and export vector artwork. The built-in works come from 57 source images. You can select individual letters and inscriptions from the same album separately. [Browse by script and calligrapher](docs/GUIDE.md#103-件原帖) · [Verification notes for 52 works and excerpts](docs/图版核验.md)

## Try Wang Wei's *Autumn Evening in the Mountains*

Open the downloaded HTML file in a recent version of Chrome or Edge. Paste these two lines into **题字** (text).

```text
空山新雨后，天气晚来秋。
明月松间照，清泉石上流。
```

1. Keep **米芾优先** (prefer Mi Fu) and **同书体补字** (fill gaps from the same script) enabled. Punctuation starts a new column. Read from right to left. Open **书体** (script) to see how many characters are missing in each script. **已齐** means your current selection covers the entire text.
2. Click a character on the page to see its original line, choose a different form, or adjust its size and position. Toggle **随帖调距** to see how the source work's spacing affects the gaps between characters and columns.
3. Use **导出作品** to save the composition as an SVG or a PNG with a paper or transparent background. Keep the JSON listing each character's source. To save a single glyph, select it and click **单字 SVG**.

## Keep the writing consistent

With automatic selection and **米芾优先** enabled, Jizi first compares how many characters it can draw from Mi Fu's works. The *Shusu Scroll* wins a tie. Turn the option off to prioritize coverage of the whole text. A manual choice of calligrapher, script, or primary work takes precedence.

| Source selection | How Jizi handles a missing character |
| --- | --- |
| 只用本帖 · This work only | Leaves a gap so you can practice from a single work |
| 同书家同书体 · Same calligrapher and script | Searches the calligrapher's other works in the same script |
| 同书体补字 · Same script (default) | Searches the primary work, the same album, and other works by the same calligrapher, then checks other calligraphers using that script |

Each composition uses a single script. Jizi searches 行楷, 行书, 行草, 草书, and 章草 separately. It keeps adjacent characters from the same line close to their original positions. Characters from different lines retain their proportions, with spacing adjusted to the visual center and outline of the ink.

For example, the default search finds 19 characters from *Quiet Night Thoughts* (静夜思) in historical examples of running script. In the full edition, enable **用同体字库补缺** to supply 举. Names in the glyph collections are style labels, and individual glyphs cannot be traced to a specific original. This option is off by default. Any remaining gaps are marked in the preview and left blank on export.

![Examples from eleven historical scripts, from large seal script to clerical cursive](docs/scripts.png)

## Import your own calligraphy

Click **导入字帖** to try the built-in example, or download the [practice file for Fan Zengxiang's seven-character couplet](https://github.com/S4kuzy0/jizi/releases/latest/download/fan.jizi.json). You can also drop in an image or choose pages from a PDF. Enter a transcription, check the automatic character boundaries, and adjust the boxes around joined strokes before clicking **加入书架** (add to shelf).

**Before switching browsers, moving the HTML file, or clearing browser data, export a `.jizi.json` backup from 我的字帖.** The backup contains processed images, transcriptions, and character boxes. The source JSON exported with a composition records provenance only and cannot restore an imported work. Save the original photos and PDFs separately. [Proofreading, batch imports, and backups](docs/GUIDE.md#导入自己的字帖)

## Individual characters and vector files

Vector rendering (**矢量字** under **章法**) is on by default. A transparent SVG groups paths by column, with one path per character so you can scale each glyph independently. Tracing simplifies variations in ink density and fine brush tips. To check dry-brush streaks, turn off vector rendering and compare the original character and line.

For bulk use, download [16,308 glyphs from original works, about 50 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-works.zip) or [104,145 collection glyphs, about 335 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-styles.zip). Different forms of the same character count separately. Extract the archive, filter `字形索引.csv` by character, script, or calligrapher, and open the file listed under **相对路径** (relative path). The larger collection archive needs a ZIP64-compatible extractor. [Glyph archive guide](docs/GUIDE.md#矢量字和单字下载)

## Build from source

The [page source](src/) includes [character selection](src/compose.js), [layout calculations](src/layout.js), and the [import interface](src/importer.js). The [build script](build.cjs) uses the [source index](src/sources.cjs) to read the [glyph data](字库/) and combines images, scripts, and styles into one offline page. Scripts for processing source images, generating samples, and exporting archives live in [tools/](tools/).

Use Node.js 24. Run these commands from the repository root to create `集字.html` and test core features. The repository includes the processed images and indexes, so neither step requires npm dependencies.

```sh
node build.cjs
node --test test.cjs
```

For the original-works edition, run `node build.cjs --works` to create `集字-墨迹.html`. To run the page tests and generate examples, install the locked development dependencies and run the following commands.

```sh
npm ci
npm run test:all
node tools/sample.cjs
```

Use `node tools/svg-pack.cjs 字包` to generate SVG archives. The output directory must not already exist. [Local checks and rebuilding from source images](docs/GUIDE.md#本地构建和验证) · [Download checksums](https://github.com/S4kuzy0/jizi/releases/latest/download/SHA256SUMS.txt) · [Releases](https://github.com/S4kuzy0/jizi/releases)

## Image credits and license

Source images come from the National Palace Museum in Taipei and Wikimedia Commons. Characters are cropped, separated, stripped of their backgrounds, scaled proportionally, and rearranged. Vector versions also trace the ink outlines. When publishing, follow the [image credits](docs/图版署名.md) to include the actual work titles, sources, licenses, and modifications. Some platforms strip embedded metadata, so include visible credits as well.

Code and documentation by S4kuzy0 are licensed under [MITNC-1.0 (MIT + NO CLAUDE)](LICENSE). Source images, individual glyphs, collections, dictionaries, and PDF components retain their respective licenses. Rights to individual images in the 15 glyph collections have not been independently verified. See [third-party materials and licenses](THIRD_PARTY.md). The project license excludes user-imported content.
