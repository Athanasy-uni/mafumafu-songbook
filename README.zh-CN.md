# Mafumafu Songbook

[English](README.md)　·　[日本語](README.ja.md)　·　**简体中文**

[![v0.1.0](assets/version.svg)](src/VERSION) [![代码采用 MIT 许可证](assets/license.svg)](LICENSE) [![歌词与数据使用条款](assets/data-terms.svg)](TERMS.txt)

**无论适用何种使用条件，使用歌词全文或片段时均须标明原作者。**

这份非官方离线歌词集整理了 **281 首作品**的元数据。这些作品均由まふまふ独立作词或与他人共同作词，包括为其他歌手创作的歌曲。元数据包含已知的演唱、作词、作曲和编曲署名，以及发行信息和投稿链接。

其中 **120 首**附日文歌词全文，另 **161 首**仅收录元数据。120 首歌词中，82 首采用まふまふ本人在 Dropbox（74 首）和 piapro（8 首）公开的原文，38 首对照 YouTube 投稿简介校订。

[浏览歌词](data/lyrics) · [歌词来源](data/lyric-sources.csv) · [查看曲目数据](data/catalog.json) · [使用条款](TERMS.txt)

**歌词由まふまふ独立或与他人共同创作，详见各曲署名。**

[官方网站](https://uni-mafumafu.jp/) · [YouTube](https://www.youtube.com/channel/UCOTR1tcOAhjgi6YukrPpZxg) · [piapro](https://piapro.jp/uni_mafumafu)

## 界面预览

![中文版检索「花火」的结果及《夢花火》中对应的歌词原句](assets/preview-zh.png)

搜索「花火」，展开《夢花火》下方的歌词，点击任意一句即可跳到正文中的对应位置。

## 核心功能

- **查找歌曲**　按歌名、歌手或作词、作曲、编曲者检索，按年份、企划和专辑筛选。收录了投稿链接的曲目可直接跳转至 YouTube、Niconico 或哔哩哔哩。
- **用多个词找歌**　开启「分词检索」，用空格隔开多个词，就能找到同时包含这些词的歌曲，即使它们分散在不同行。关闭后按完整短语搜索。
- **混合检索**　「读音检索」支持假名、罗马字和「夢はなび」这样的汉字与假名混写。「多语检索」支持部分中英文常用词句、歌手别名和外来词原文。例如，用 `I miss you` 可以搜到「会いたい」。两项可同时开启，与日文原文混合搜索。
- **原形检索**　开启后可查找活用形式和不同写法。例如，搜「泣く」也能找到「泣いた」「泣いて」。同时开启读音检索，还能输入 `naku`。原形检索默认关闭。
- **定位原句**　点击歌名从头阅读，也可以同时展开多首歌的搜索结果，点击其中一句跳到原文。正文会高亮所有命中的词，并在选中行的匹配词下加下划线。
- **调整阅读界面**　支持日语、简体中文和英语。昼夜模式可跟随系统或手动切换，悬停提示可在「信息」中开关。刷新后保留阅读位置、字号和段首行号设置。
- **管理本地数据**　可导入 TXT、LRC 文件或直接粘贴歌词。通过「信息 → 数据维护 → 开启编辑」修改署名、歌词和投稿链接。保存时自动备份修改前的数据并更新搜索索引。
- **导出**　可将当前歌词保存为 TXT，将曲库导出为 JSON，或将完整歌词集打包为 ZIP。

### 键盘快捷键

| 按键 | 操作 |
| --- | --- |
| `/` 或 `Ctrl+K` / `⌘K` | 跳到搜索框 |
| `F1`、`F2`、`F3` | 分别开关分词检索、多语检索、读音检索 |
| `F4` | 开关原形检索 |
| `T` / `Shift+T` | 分别回到歌词或搜索列表顶部，保留当前歌曲 |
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

请勿将个人添加或修改的曲目数据、歌词、备份及数据导出文件提交到版本库。

## 使用条款与许可

**代码**　本项目的原创程序代码采用 [MIT 许可证](LICENSE)，允许修改、再分发和商业使用。复制软件或其实质性部分时，须保留版权声明和许可声明。

**歌词**　使用全文或片段均须按原始署名列出所有作词者，包括共同作词者和说唱词作者。即使只使用一首歌，署名也不能代替授权。请遵循权利人的使用条件并取得所需许可。

**备份与分享**　允许导出个人备份。无论免费或收费，均不得再分发整套歌词数据集，包括转换格式、拆分文件或随应用一并分发。如需分享，请提供官方链接。

[官网 · OFF VOCAL](https://uni-mafumafu.jp/off-vocal/) · [piapro](https://piapro.jp/uni_mafumafu) · [YouTube](https://www.youtube.com/channel/UCOTR1tcOAhjgi6YukrPpZxg)

**数据与素材**　根据[歌词与数据使用条款](TERMS.txt)，曲库、检索数据和视觉素材中由项目作者享有权利的部分，仅允许为个人非商业目的复制和修改。许可范围不包括再分发或商业使用其中的全部或部分内容，嵌入应用的副本也适用此限制。第三方内容适用各自的许可。

**禁止用于 AI 训练**　无论是否出于商业目的，均不得将本项目收录的歌词、曲库、检索数据或视觉素材的全部或部分用于训练或微调 AI 模型。禁止使用上述内容的摘录或加工副本制作或提供 AI 训练数据集。本条限制不适用于采用 MIT 许可证的程序代码。

在 GitHub 站内查看和派生（Fork）公开仓库适用 [GitHub 服务条款](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#d-user-generated-content)。Fork 本身不授予在其他渠道再分发整套歌词数据集的权利。

Windows 版读音词典从 Works Applications 的 [SudachiDict-core](https://github.com/WorksApplications/SudachiDict) 20260723 中选取部分词条，并将读音转换为平假名。详见词典的 [Apache 2.0 许可](src/LICENSE-2.0.txt) 和 [Go 许可](src/launcher/Go-LICENSE.txt)。

[GitHub 原仓库](https://github.com/Athanasy-uni/mafumafu-songbook)
