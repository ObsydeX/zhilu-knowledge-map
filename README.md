# 知路 · 个人知识地图

一个中文 Codex Skill。给它一个主题、几个刚听过的词，或一份想读懂的材料，它会把这些线索放回整体，解释关键关系，再给出一条可以动手验证的学习路径。

> $knowledge-map 我只听过亚马逊和独立站。想先看懂跨境电商，再模拟一笔订单。

![跨境电商地图，左侧是可选的订单流程，右侧解释销售渠道与获客的关系，下方是行动清单](examples/commerce.png)

## 先体验

无需安装即可查看示例。下载整个仓库并解压，用浏览器打开 `examples` 中的 HTML 文件。也可以直接在 GitHub 阅读 Markdown 版本。

| 示例 | 尝试一个操作 | 文件 |
| --- | --- | --- |
| 跨境电商 · 流程地图 | 从“了解全貌”切换到“模拟首单”，对比起点和练习 | [网页文件](examples/commerce.html) · [学习笔记](examples/commerce.md) · [源数据](examples/commerce.json) |
| 小型读剧会 · 关系地图 | 点选“招演员”，用“换一条”追查剧本、分工和场地之间的联系 | [网页文件](examples/reading.html) · [学习笔记](examples/reading.md) · [源数据](examples/reading.json) |

<details>
<summary>查看读剧会的关系地图</summary>

![按人员与空间、文本与目标、排练与复盘分组的读剧会地图](examples/reading.png)

</details>

## 安装到 Codex

下载并解压仓库，将 [skills/knowledge-map](skills/knowledge-map) 整个文件夹放入个人技能目录，保留内部结构。默认目录在 Windows 为 `%USERPROFILE%\.codex\skills`，在 macOS 和 Linux 为 `~/.codex/skills`。如果配置过 `CODEX_HOME`，使用其下的 `skills` 目录。已有同名版本时先比较内容，以免覆盖个人修改。

生成文件需要 Python 3.9 或更高版本，渲染脚本只用标准库。打开生成的网页只需要浏览器。

## 在对话中调用

打开新的 Codex 对话，试试下面任意一句。

- `$knowledge-map 供应链。我想知道从采购到交付，哪几个环节最容易被忽略。`
- `$knowledge-map 用独立站做例子，帮我理清全栈开发的主要模块和依赖关系。`
- `$knowledge-map 根据这份笔记继续学，保留完成的任务，给上次答错的知识点换一道题。`

每次完整制图都会得到一份交互网页和一份可编辑笔记。地图按过程或模块组织，点开节点可以查看解释、盲区和关联。行动清单带验收条件。自测答错时，可以回到相应节点复习。

浏览器在本地保存勾选、答题和随笔。浏览器设置或文件位置变化可能影响读取。换设备或续学前，点击页面顶部的 **导出笔记**，再将导出的 Markdown 带回对话。导出文件会包含个人笔记，分享前请检查内容。

## 用示例数据重新生成

在仓库根目录运行以下命令，可以核对本地渲染效果。

```shell
python -X utf8 skills/knowledge-map/scripts/render_map.py examples/commerce.json build/commerce
```

如果 Python 命令为 `python3`，请替换命令开头的 `python`。生成的文件是 `build/commerce.html` 和 `build/commerce.md`。再次运行时请换一个输出名称以保留原文件。

Codex 负责理解需求、梳理知识与核实资料，脚本负责校验结构并生成页面。自定义主题可参考 [数据格式](skills/knowledge-map/references/format.md) 和 [Skill 说明](skills/knowledge-map/SKILL.md)。

## 设计参考

知路参考了 [knowledge-map-visualizer](https://github.com/lorrainelam/knowledge-map-visualizer) 的主题定位、[cici-design-skills](https://github.com/cici9801/cici-design-skills/tree/master/knowledge-map) 的四层结构、[LearnMap](https://github.com/scilwb/learnmap) 的错题回看、[knowledge-map](https://github.com/317576075-cloud/knowledge-map) 的资料核验思路和 [study-diagram](https://github.com/smartrick125/study-diagram) 的前置知识梳理方法。
