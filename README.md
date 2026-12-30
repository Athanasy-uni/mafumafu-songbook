# Mafumafu Songbook

An unofficial, offline catalogue of **281 tracks** by or featuring まふまふ (Mafumafu), including songs written for other artists. **120 tracks** include Japanese lyrics. The other **161** have catalogue entries only.

[Browse the lyrics](data/lyrics) · [View the source list](data/public.csv) · [Explore the catalogue](data/catalog.json) · [Terms of use](TERMS.txt)

**Lyrics by まふまふ (Mafumafu) and the co-writers credited on each track.**

[Official website](https://uni-mafumafu.jp/) · [YouTube](https://www.youtube.com/channel/UCOTR1tcOAhjgi6YukrPpZxg) · [piapro](https://piapro.jp/uni_mafumafu)

## Preview

![English search results for 花火 alongside the matching line in 夢花火](assets/preview.png)

Search for `花火`, expand the results under `夢花火` and select a line to jump to it in the reader.

## Features in [v0.1.0](src/VERSION)

- **Browse the catalogue.** Search by title, artist or writing credit. Filter by year, project or album, and open links to YouTube, Niconico and bilibili where available.
- **Find a song from a few words.** With **Split words** on, enter terms separated by spaces. All terms must appear in the same song, even if they occur on different lines. Turn it off to search for a single phrase.
- **Search across scripts and languages.** **Readings** accepts kana, romaji and mixed spellings such as `夢はなび` for `夢花火`. **Multilingual** recognises selected Chinese terms, artist aliases and original spellings of loanwords. You can combine both modes with Japanese text in one query.
- **Jump to a lyric.** Select a song title to read from the beginning, or expand the results for several songs and select a line to jump straight to it. The reader highlights the search terms on that line.
- **Adjust the reader.** Switch between Japanese, Simplified Chinese and English, choose a light or dark theme, resize the text and show or hide line numbers.
- **Manage your local collection.** Import TXT or LRC files or paste lyrics directly. To edit credits, lyrics or video links, open **Info → Data maintenance → Enable editing**. Saving creates a backup and updates the search index.
- **Export your work.** Save the current lyrics as TXT, export the catalogue as JSON or download the entire songbook as a ZIP file.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `/` or `Ctrl+K` / `⌘K` | Focus the search field |
| `F1`, `F2`, `F3` | Toggle Split words, Multilingual and Readings, respectively |
| `←` / `→` | Open the previous or next song |
| `J` | Switch `↑` and `↓` between scrolling and jumping to search results within a song |
| `+` / `−` / `0` | Increase, decrease or reset the text size |
| `Ctrl+S` / `⌘S` | Save the current lyrics as TXT |
| `I` | Open or close Info |

## Coverage

| Text type | Tracks | Source |
| --- | ---: | --- |
| Original lyrics | 82 | Dropbox (74), piapro (8) |
| Transcriptions checked against video descriptions | 38 | YouTube |

The [source list](data/public.csv) records the catalogue ID, title, source and SHA-256 checksum of each text. It links directly to the piapro posts and YouTube videos.

## Repository layout

| Path | Contents |
| --- | --- |
| [data/catalog.json](data/catalog.json) | Track metadata and available lyric texts |
| [data/lyrics/](data/lyrics) | Individual TXT files with their original track numbers and song titles |
| [data/search-index.json](data/search-index.json) | Search index for the catalogue and included lyrics |
| [src/web/](src/web) | Reader, search interface and editor |
| [src/launcher/](src/launcher) | Local server and launchers for macOS and Windows |
| [src/repair/](src/repair) | Windows index repair utility |
| [scripts/](scripts) | Data validation and local build scripts |

In the catalogue, `id` is the original track number and `no` is the display number. A track with `files: []` has no lyrics in this collection. The record still includes its available credits, release information, tags and video links.

## Check the data

Run this command from the repository root with Python 3.9+ and Node.js 22+. On Windows, you can use `py -3` in place of `python3`.

~~~sh
python3 scripts/check.py
~~~

The check runs offline. It verifies the source list, TXT checksums, catalogue entries and search index without building the application.

## Build locally

This repository contains source code and data only.

In addition to the tools above, a local build requires Go 1.27. For macOS, use a Mac with Xcode Command Line Tools installed. Choose the command for your target platform.

**macOS 13+ · Apple silicon and Intel**

~~~sh
python3 scripts/build.py macOS
~~~

**Windows 10 or 11 · x64**

~~~sh
python3 scripts/build.py Windows
~~~

Open `Songbook.app` or `Songbook.exe` inside the corresponding folder under `dist/`. Keep the launcher, `index.html` and `data/` together. The build script leaves existing output folders untouched. Move a previous build before creating a new one.

Local edits, backups and exports belong to your personal copy. Keep them out of version control.

## 日本語

まふまふが歌唱や制作に参加した **281 曲**を収録した非公式のオフライン歌詞集です。うち **120 曲**には歌詞があり、残り **161 曲**は楽曲情報のみです。

曲名や歌手名、制作クレジットから検索でき、年やアルバムで絞り込めます。複数の語をスペースで区切ると、すべての語を含む曲を探せます。かな・ローマ字・一部の中国語にも対応しています。検索結果の一行を選ぶと、歌詞の該当箇所に移動します。

表示言語や文字サイズ、配色を切り替えられます。TXT・LRC ファイルの読み込みや、手元の歌詞と楽曲情報の編集もできます。歌詞は TXT、楽曲データは JSON、歌詞集全体は ZIP で保存できます。

[収録曲と出典](data/public.csv) · [歌詞ファイル](data/lyrics) · [利用条件](TERMS.txt)

## 中文

这是一份非官方离线歌词集，收录まふまふ参与演唱或创作的 **281 首**作品。其中 **120 首**附有日文歌词，另 **161 首**仅收录曲目信息。

可按歌名、歌手和创作署名检索，也可按年份、企划和专辑筛选。开启分词检索后，用空格隔开多个词，就能找出同时含有这些词的歌曲。读音检索和多语检索支持混用日文原文、假名、罗马字和部分中文词。点击搜索结果中的歌词即可跳到原句。

界面支持日、中、英三语切换，可调整字号、切换昼夜模式和显示行号。支持导入 TXT 或 LRC 文件、编辑本地歌词和曲目信息，保存修改时自动备份并更新索引。可导出单曲歌词 TXT、曲库 JSON 或完整歌词集 ZIP。

[收录清单](data/public.csv) · [歌词文件](data/lyrics) · [使用条款](TERMS.txt)

## Terms and licences

The [terms of use](TERMS.txt) allow personal, noncommercial changes to the songbook and prohibit redistribution and commercial use. Lyrics belong to their respective rights holders. Please follow the terms listed by the authors at the original sources.

The Windows reading dictionary uses selected entries from [SudachiDict-core](https://github.com/WorksApplications/SudachiDict) 20260723 by Works Applications, filtered and converted to hiragana. See the [Apache 2.0 license](src/LICENSE-2.0.txt) for the dictionary and the [Go license](src/launcher/Go-LICENSE.txt) for Go.

[Original repository on GitHub](https://github.com/Athanasy-uni/mafumafu-songbook)
