# Jizi · Chinese Calligraphy Composer

[简体中文](README.md) · **English**

Arrange a line of text in vertical columns using characters from historical calligraphy. Click a character to see it in its original line. Choose a work, swap glyphs, adjust spacing, and export the composition in your browser. Download one HTML file to work offline without an account.

**[Download the full edition](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html)** · [Original works only](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) · [Sample compositions with character sources](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-samples.zip) · [User guide](docs/GUIDE.md)

![The opening four lines of Wang Wei's Autumn Evening in the Mountains, arranged right to left in the running script of Mi Fu's Shusu Scroll](docs/preview.png)

Fifteen characters in this piece come from Mi Fu's *Shusu Scroll* (蜀素帖). The other five, 空、雨、晚、明、间, come from Zhao Mengfu's running script. [Zoom in on the SVG](docs/wangwei.svg) · [Check the sources of all 20 characters](docs/wangwei.json) · [View image credits](docs/图版署名.md)

## Choose an edition

| What you want to do | Download | Included |
| --- | --- | --- |
| Practice from original works and trace each character to its source | [Original works only, about 96 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-works.html) | 104 works and 1,080 sample texts |
| Choose from more forms and optionally fill gaps with a glyph collection | [Full edition, about 205 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi.html) | The same works, plus 15 glyph collections and 1,304 sample texts in total |

Both editions let you import your own calligraphy and export vector artwork. The built-in works come from 58 source images. You can select individual letters and inscriptions from the same album separately. [Browse by script and calligrapher](docs/GUIDE.md#104-件原帖) · [Verification notes for the manuscripts](docs/图版核验.md)

## Try Wang Wei's *Autumn Evening in the Mountains*

Open the downloaded HTML file in a recent version of Chrome or Edge. Paste these two lines into **题字** (text).

```text
空山新雨后，天气晚来秋。
明月松间照，清泉石上流。
```

1. Keep **米芾优先** (prefer Mi Fu) and **同书体补字** (fill gaps from the same script) enabled. Punctuation starts a new column. Read from right to left. Open **书体** (script) to see how many characters are missing in each script. **已齐** means your current selection covers the entire text.
2. Click a character on the page to see its original line, choose a different form, or adjust its size and position. Toggle **随帖调距** to see how the source work's spacing affects the gaps between characters and columns.
3. Use **导出作品** to save the composition as an SVG or a PNG with a paper or transparent background. Keep the JSON listing each character's source. To save a single glyph, select it and click **单字 SVG**.

## Compare three arrangements

Try the first ten characters of the poem. Open **三稿对照** to compare three arrangements in the same script. Each preview reports the main work, the number of characters from it, any gaps and how many adjacent pairs share a line in the original. Choose **采用此稿** to keep editing.

![Three treatments of the same ten characters](docs/three.png)

| Approach | What changes in this example |
| --- | --- |
| 米芾优先 · Prefer Mi Fu | Seven characters come from Mi Fu’s *Shusu Tie*. This is the default. |
| 同帖优先 · Prefer one work | Seven come from Zhao Mengfu’s own poems, two from his other works and 新 from Mi Fu. |
| 行气优先 · Preserve the flow | A letter by Zhao Mengfu supplies five characters, including 雨后 in their original relative positions. |

Select a character to [compare up to five alternatives with its neighbors](docs/nearby.png). The neighbors appear in lighter ink. The suggestions use the visible shapes, spacing, stroke weight and dry-brush texture. A static image cannot verify the original pressure or speed. Lock characters you want to keep and choose **再排一稿** to try other forms. You can undo or redo these edits.

## Set the paper and save your work

Choose one of four spacing and alignment presets under **编排**. Open **幅式款印** for [paper size, color, mounting and seals](docs/fan.png). You can add a small vertical inscription, a leading seal, a name seal and a leisure seal. If a character is unavailable, Jizi marks the affected inscription or seal and leaves it out.

![Free layout, hanging strip, couplet, fan, square sheet and handscroll](docs/formats.png)

**作品夹** keeps a local draft and up to 24 named versions. Compare the current composition with up to two saved versions. **藏字** holds favorite forms. **缺字册** lists gaps by script and lets you import a missing character from a scan.

[Download the examples](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-samples.zip) and open a `.jizi-work.json` file from **作品夹 → 打开本地稿件**. Editable files store your text and choices. They use the library available when reopened, so save an SVG for an exact copy. Back up your own manuscripts separately before moving the HTML file, clearing browser data or changing browsers.

## Keep the writing consistent

With automatic selection and **米芾优先** enabled, Jizi first compares how many characters it can draw from Mi Fu's works. The *Shusu Scroll* wins a tie. Turn the option off to prioritize coverage of the whole text. A manual choice of calligrapher, script, or primary work takes precedence.

| Source selection | How Jizi handles a missing character |
| --- | --- |
| 只用本帖 · This work only | Leaves a gap so you can practice from a single work |
| 同书家同书体 · Same calligrapher and script | Searches the calligrapher's other works in the same script |
| 同书体补字 · Same script (default) | Searches the primary work, the same album, and other works by the same calligrapher, then checks other calligraphers using that script |

Each composition uses a single script. Jizi searches 行楷, 行书, 行草, 草书, and 章草 separately. It keeps adjacent characters from the same line close to their original positions. Characters from different lines retain their proportions, with spacing adjusted to the visual center and outline of the ink.

All 20 characters in Li Bai’s *Quiet Night Thoughts* (静夜思) can now be sourced from running script. The character 举 comes from [Zhao Mengfu’s album of the two Red Cliff rhapsodies](https://digitalarchive.npm.gov.tw/Collection/Detail/425?dep=P). The existing semi-regular scroll is indexed separately. Names in the glyph collections are style labels, and individual glyphs cannot be traced to a specific original. This option is off by default. Any remaining gaps are marked in the preview and left blank on export.

![Examples from eleven historical scripts, from large seal script to clerical cursive](docs/scripts.png)

## Import your own calligraphy

Click **导入字帖** to try the built-in example, or download the [practice file for Fan Zengxiang's seven-character couplet](https://github.com/S4kuzy0/jizi/releases/latest/download/fan.jizi.json). You can also drop in an image or choose pages from a PDF. Enter a transcription, check the automatic character boundaries, and adjust the boxes around joined strokes before clicking **加入书架** (add to shelf).

**Before switching browsers, moving the HTML file, or clearing browser data, export a `.jizi.json` backup from 我的字帖.** The backup contains processed images, transcriptions, and character boxes. The source JSON exported with a composition records provenance only and cannot restore an imported work. Save the original photos and PDFs separately. [Proofreading, batch imports, and backups](docs/GUIDE.md#导入自己的字帖)

## Individual characters and vector files

Vector rendering (**矢量字** under **章法**) is on by default. A transparent SVG groups paths by column, with one path per character so you can scale each glyph independently. Tracing simplifies variations in ink density and fine brush tips. To check dry-brush streaks, turn off vector rendering and compare the original character and line.

SVG and PNG exports always use vector outlines, including when you are viewing a scan. With a paper format or custom paper color, choose **纸本 SVG** to include the paper and mounting.

For bulk use, download [17,243 glyphs from original works, about 52 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-works.zip) or [104,145 collection glyphs, about 335 MiB](https://github.com/S4kuzy0/jizi/releases/latest/download/jizi-svg-styles.zip). Different forms of the same character count separately. Extract the archive, filter `字形索引.csv` by character, script, or calligrapher, and open the file listed under **相对路径** (relative path). The larger collection archive needs a ZIP64-compatible extractor. [Glyph archive guide](docs/GUIDE.md#矢量字和单字下载)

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
