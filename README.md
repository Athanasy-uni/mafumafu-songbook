# Mafumafu Songbook

**English**　·　[日本語](README.ja.md)　·　[简体中文](README.zh-CN.md)

[![v0.1.0](assets/version.svg)](src/VERSION) [![Code under MIT](assets/license.svg)](LICENSE) [![Lyrics and data terms](assets/data-terms.svg)](TERMS.txt)

**Always credit the original lyricists when using lyrics, including excerpts.**

This unofficial offline songbook includes metadata for **281 songs** with lyrics written or co-written by まふまふ (Mafumafu), including songs for other artists. Each entry lists available vocal, songwriting and arrangement credits, release details and video links.

**120 songs** include full Japanese lyrics. The remaining **161 songs** have metadata only. Of the 120 lyric texts, 82 come from Mafumafu’s original posts on Dropbox (74) and piapro (8). The other 38 were checked against YouTube video descriptions.

[Browse the lyrics](data/lyrics) · [Lyric sources](data/lyric-sources.csv) · [Explore the catalogue](data/catalog.json) · [Terms of use](TERMS.txt)

**Lyrics by まふまふ (Mafumafu) and the co-writers credited on each track.**

[Official website](https://uni-mafumafu.jp/) · [YouTube](https://www.youtube.com/channel/UCOTR1tcOAhjgi6YukrPpZxg) · [piapro](https://piapro.jp/uni_mafumafu)

## Preview

![English search results for 花火 alongside the matching line in 夢花火](assets/preview.png)

Search for `花火`, expand the results under `夢花火` and select a line to jump to it in the reader.

## Features

- **Browse the catalogue.** Search by title, artist or writing credit. Filter by year, project or album, and open links to YouTube, Niconico and bilibili where available.
- **Find a song from a few words.** With **Split words** on, enter terms separated by spaces. All terms must appear in the same song, even if they occur on different lines. Turn it off to search for a single phrase.
- **Search across scripts and languages.** **Readings** accepts kana, romaji and mixed spellings such as `夢はなび` for `夢花火`. **Multilingual** recognises common Chinese and English words and phrases such as `I miss you` for `会いたい`, artist aliases and original spellings of loanwords. You can combine both modes with Japanese text in one query.
- **Search by base form.** Turn on **Base form** to find inflections and spelling variants. For example, `泣く` also finds `泣いた` and `泣いて`. With **Readings** on, you can also type `naku`. Base form is off by default.
- **Jump to a lyric.** Select a song title to read from the beginning, or expand the results for several songs and select a line to jump straight to it. The reader highlights matches throughout the lyrics and underlines the selected match.
- **Adjust the reader.** Switch between Japanese, Simplified Chinese and English. Follow your system’s appearance or choose a light or dark theme. Turn tooltips on or off in Info. Reloading the tab keeps your reading position, text size and stanza numbers.
- **Manage your local collection.** Import TXT or LRC files or paste lyrics directly. To edit credits, lyrics or video links, open **Info → Data maintenance → Enable editing**. Saving creates a backup and updates the search index.
- **Export your work.** Save the current lyrics as TXT, export the catalogue as JSON or download the entire songbook as a ZIP file.

### Keyboard shortcuts

| Key | Action |
| --- | --- |
| `/` or `Ctrl+K` / `⌘K` | Focus the search field |
| `F1`, `F2`, `F3` | Toggle Split words, Multilingual and Readings, respectively |
| `F4` | Toggle base form search |
| `T` / `Shift+T` | Scroll to the top of the lyrics or the results without changing songs |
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

The [source list](data/public.csv) maps each TXT number (`lyric_no`) to its song number in the reader (`track_no`) and catalogue ID (`id`). Each entry includes the title, source and SHA-256 checksum, with direct links to piapro posts and YouTube videos where available.

## Repository layout

| Path | Contents |
| --- | --- |
| [data/lyric-sources.csv](data/lyric-sources.csv) | Songs 001–120 and their source links. Dropbox entries show the platform name only. |
| [data/catalog.json](data/catalog.json) | Track metadata and available lyric texts |
| [data/lyrics/](data/lyrics) | 120 TXT files numbered 001–120 in catalogue order, skipping tracks without lyrics |
| [data/search-index.json](data/search-index.json) | Search index for the catalogue and included lyrics |
| [src/web/](src/web) | Reader, search interface and editor |
| [src/launcher/](src/launcher) | Local server and launchers for macOS and Windows |
| [src/repair/](src/repair) | Windows index repair utility |
| [scripts/](scripts) | Data validation and local build scripts |

In the catalogue, `id` is the original track ID and `no` is the song number shown in the reader (001–281). A track with `files: []` has no lyrics in this collection. The record still includes its available credits, release information, tags and video links.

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

Keep your personal catalogue entries, lyric files, backups and data exports out of version control.

## Terms and licences

**Code.** The [MIT License](LICENSE) covers the original program code. You may modify, redistribute and use the code commercially. Include the copyright and permission notices in all copies or substantial portions of the software.

**Lyrics.** Credit all original lyricists whenever you use any lyric text, including excerpts. Preserve credited names, including co-writers and rap lyricists. This project cannot authorise reuse of individual songs. Follow each rights holder’s terms and obtain any required permission.

**Backups and sharing.** You may export a personal backup. Do not redistribute the complete lyrics dataset, even for free, in another format, split across files or bundled with an app. Share official links instead.

[Official website · OFF VOCAL](https://uni-mafumafu.jp/off-vocal/) · [piapro](https://piapro.jp/uni_mafumafu) · [YouTube](https://www.youtube.com/channel/UCOTR1tcOAhjgi6YukrPpZxg)

**Data and assets.** The [lyrics and data terms](TERMS.txt) apply to the project author’s contributions to the catalogue, search data and visual assets, including embedded copies. Personal, noncommercial copying and modification are permitted. Redistribution and commercial use of these materials, in whole or in part, are outside this permission. Third-party materials retain their own licences.

**No AI training.** Do not use any part of the lyrics, catalogue, search data or visual assets supplied with this project to train or fine-tune AI models, whether for commercial or noncommercial purposes. This includes preparing or supplying training datasets from excerpts or processed copies of these materials. This restriction does not apply to the program code licensed under MIT.

Viewing and forking the repository on GitHub are governed by the [GitHub Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#d-user-generated-content). A fork grants no additional permission to republish the lyrics dataset elsewhere.

The Windows reading dictionary uses selected entries from [SudachiDict-core](https://github.com/WorksApplications/SudachiDict) 20260723 by Works Applications, filtered and converted to hiragana. See the [Apache 2.0 license](src/LICENSE-2.0.txt) for the dictionary and the [Go license](src/launcher/Go-LICENSE.txt) for Go.

[Original repository on GitHub](https://github.com/Athanasy-uni/mafumafu-songbook)
