# Mafumafu Songbook

[English](README.md)　·　[日本語](README.ja.md)　·　**简体中文**

[![v0.1.0](assets/version.svg)](src/VERSION) [![自定义许可](assets/license.svg)](TERMS.txt)

允许个人修改 · 禁止二次传播 · 禁止商用

这是一份非官方离线歌词集，收录まふまふ参与演唱或创作的 **281 首**作品。附有日文歌词的 **120 首**中，82 首采用まふまふ本人在 Dropbox（74 首）和 piapro（8 首）公开的原文，38 首对照 YouTube 投稿简介校订。另 **161 首**仅收录曲目信息。

[浏览歌词](data/lyrics) · [歌词来源](data/lyric-sources.csv) · [查看曲目数据](data/catalog.json) · [使用条款](TERMS.txt)

**歌词由まふまふ独立或与他人共同创作，详见各曲署名。**

[官方网站](https://uni-mafumafu.jp/) · [YouTube](https://www.youtube.com/channel/UCOTR1tcOAhjgi6YukrPpZxg) · [piapro](https://piapro.jp/uni_mafumafu)

## 界面预览

![中文版检索「花火」的结果及《夢花火》中对应的歌词原句](assets/preview-zh.png)

搜索「花火」，展开《夢花火》下方的歌词，点击任意一句即可跳到正文中的对应位置。

## 核心功能

- **查找歌曲**　按歌名、歌手或作词、作曲、编曲者检索，按年份、企划和专辑筛选。收录了投稿链接的曲目可直接跳转至 YouTube、Niconico 或哔哩哔哩。
- **用多个词找歌**　开启「分词检索」，用空格隔开多个词，就能找到同时包含这些词的歌曲，即使它们分散在不同行。关闭后按完整短语搜索。
- **混合检索**　「读音检索」支持假名、罗马字和「夢はなび」这样的汉字与假名混写。「多语检索」支持部分中文释义、歌手别名和外来词的原文拼写。两项可同时开启，与日文原文混合搜索。
- **定位原句**　点击歌名从头阅读，也可以同时展开多首歌的搜索结果，点击其中一句跳到原文。正文只高亮当前选中句里的搜索词。
- **调整阅读界面**　支持日语、简体中文和英语切换，可切换昼夜模式、调整字号、显示或隐藏行号。
- **管理本地数据**　可导入 TXT、LRC 文件或直接粘贴歌词。通过「信息 → 数据维护 → 开启编辑」修改署名、歌词和投稿链接。保存时自动备份修改前的数据并更新搜索索引。
- **导出**　可将当前歌词保存为 TXT，将曲库导出为 JSON，或将完整歌词集打包为 ZIP。

### 键盘快捷键

| 按键 | 操作 |
| --- | --- |
| `/` 或 `Ctrl+K` / `⌘K` | 跳到搜索框 |
| `F1`、`F2`、`F3` | 分别开关分词检索、多语检索、读音检索 |
| `←` / `→` | 上一首、下一首 |
| `J` | 让 `↑` 和 `↓` 在滚动正文与逐句跳转之间切换 |
| `+` / `−` / `0` | 放大字号、缩小字号、恢复默认字号 |
| `Ctrl+S` / `⌘S` | 将当前歌词保存为 TXT |
| `I` | 打开或关闭信息窗口 |

## 歌词来源

| 文本类型 | 曲数 | 来源 |
| --- | ---: | --- |
| 本人公开的原始歌词 | 82 | Dropbox（74 首）、piapro（8 首） |
| 对照投稿简介校订的歌词 | 38 | YouTube |

[来源清单](data/public.csv) 列出每份 TXT 的歌词编号（`lyric_no`）、网页曲目编号（`track_no`）和原始曲目 ID（`id`），并记录歌名、来源和 SHA-256 校验值。来自 piapro 和 YouTube 的条目附有对应的投稿链接。

## 仓库结构

| 路径 | 内容 |
| --- | --- |
| [data/lyric-sources.csv](data/lyric-sources.csv) | 歌词编号 001–120、曲名和来源链接。云盘来源仅标注 Dropbox。 |
| [data/catalog.json](data/catalog.json) | 曲目元数据及已收录的歌词 |
| [data/lyrics/](data/lyrics) | 120 份歌词 TXT，按曲目顺序跳过未收录歌词的作品，连续编号 001–120 |
| [data/search-index.json](data/search-index.json) | 曲目和歌词搜索索引 |
| [src/web/](src/web) | 歌词阅读、检索及编辑界面 |
| [src/launcher/](src/launcher) | 本地服务器及 macOS、Windows 启动器 |
| [src/repair/](src/repair) | Windows 索引修复工具 |
| [scripts/](scripts) | 数据校验及本地构建脚本 |

曲库中，`id` 是原始曲目 ID，`no` 是网页显示的曲目编号（001–281）。`files: []` 表示该曲未收录歌词，已有的署名、发行信息、标签和投稿链接仍然保留。

## 校验数据

准备 Python 3.9 及以上版本和 Node.js 22 及以上版本，在仓库根目录运行以下命令。Windows 用户也可以用 `py -3` 代替 `python3`。

~~~sh
python3 scripts/check.py
~~~

脚本会离线核对来源清单、TXT 校验值、曲目数据和搜索索引。此步骤无需编译应用。

## 本地构建

仓库仅提供源代码和数据。除上述工具外，构建还需要 Go 1.27。构建 macOS 版时，请使用已安装 Xcode Command Line Tools 的 Mac。

**macOS 13 及以上 · Apple 芯片和 Intel**

~~~sh
python3 scripts/build.py macOS
~~~

**Windows 10 或 11 · x64**

~~~sh
python3 scripts/build.py Windows
~~~

在 `dist/` 下对应的文件夹中打开 `Songbook.app` 或 `Songbook.exe`。请将启动器、`index.html` 和 `data/` 放在同一目录。构建脚本会保留已有的输出目录，再次构建前请先移走上一次的构建结果。

个人修改、备份和导出文件请保留在本地，避免提交到版本库。

## 使用条款与许可

[使用条款](TERMS.txt) 适用于歌词集制作者拥有权利的部分。允许个人出于非商业目的修改。原版和修改版均禁止二次传播和商用，包括单独分发其中一部分。歌词版权归各自权利人所有，这些条款不授予额外使用第三方作品的权利。

Windows 版读音词典从 Works Applications 的 [SudachiDict-core](https://github.com/WorksApplications/SudachiDict) 20260723 中选取部分词条，并将读音转换为平假名。详见词典的 [Apache 2.0 许可](src/LICENSE-2.0.txt) 和 [Go 许可](src/launcher/Go-LICENSE.txt)。

[GitHub 原仓库](https://github.com/Athanasy-uni/mafumafu-songbook)
