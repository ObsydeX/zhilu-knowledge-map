"""Validate a knowledge map and render a self-contained HTML page and UTF-8 notes."""
import argparse
import hashlib
import html
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

ASSETS = Path(__file__).resolve().parents[1] / "assets"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def string(value):
    return isinstance(value, str) and bool(value.strip())


def fields(obj, keys, where):
    require(isinstance(obj, dict), where + " 应为对象")
    for key in keys.split():
        require(string(obj.get(key)), f"{where}.{key} 缺少非空文本")


def items(obj, key, minimum=1):
    v = obj.get(key)
    require(isinstance(v, list) and len(v) >= minimum, f"{key} 至少需要 {minimum} 项")
    return v


def ids(records, keys, section):
    result = {}
    for i, entry in enumerate(records):
        fields(entry, "id " + keys, f"{section}[{i}]")
        key = entry["id"]
        require(re.fullmatch(r"[a-zA-Z0-9_-]+", key) and key not in result,
                f"{section} 标识重复或字符有误 {key!r}")
        result[key] = entry
    return result


def validate(d):
    fields(d, "title scope input layout", "地图")
    require(d["layout"] in ("flow", "network"), "layout 应为 flow 或 network")
    d.setdefault("sources", [])
    refs = ids(items(d, "sources", 0), "title note", "sources")
    for s in refs.values():
        if "url" in s:
            fields(s, "url date", s["id"])
            u = urlsplit(s["url"])
            require(u.scheme in ("https", "http") and u.hostname and not u.username
                    and not re.search(r'[\s\\<>"\x00-\x1f]', s["url"]), "来源仅支持有效的 http(s) 地址")
    nodes = ids(items(d, "nodes", 2), "name group meaning blind", "nodes")
    require(len({n["name"] for n in nodes.values()}) == len(nodes), "节点短名需要唯一")
    for key, n in nodes.items():
        for k in ("status", "practice"):
            if k in n:
                fields(n, k, key)
        if "icon" in n:
            require(n["icon"] in ["box", "store", "horn", "card", "truck", "pin", "help", "chart", "book", "tool", "layers", "target", "check", "idea", "link", "code"], key+" 图标未知")
        q = n.get("quiz")
        fields(q, "q answer why", key+".quiz")
        opts = items(q, "choices", 2)
        require(all(map(string, opts)) and len(set(opts)) == len(opts) and q["answer"] in opts,
                key+" 选项须互异，answer 要与某个选项原文相同")
    pairs = set()
    seen = {next(iter(nodes))}
    for i, e in enumerate(items(d, "links")):
        fields(e, "from to label why", f"links[{i}]")
        a, b = e["from"], e["to"]
        require(a in nodes and b in nodes and a != b and (a, b) not in pairs,
                f"关系端点不存在、自连或重复 {a} → {b}")
        pairs.add((a, b))
    for _ in nodes:
        for a, b in pairs:
            if a in seen or b in seen:
                seen.update([a, b])
    require(len(seen) == len(nodes), "存在脱离主图的节点 "+", ".join(sorted(set(nodes)-seen)))
    if d["layout"] == "flow":
        for a, b in zip(nodes, list(nodes)[1:]):
            require((a,b) in pairs, f"流程缺少 {a} → {b}，若无自然顺序请用 network")
    for x in [*nodes.values(), *d["links"]]:
        x.setdefault("refs", [])
        for rid in items(x, "refs", 0):
            require(string(rid) and rid in refs, f"未知来源 {rid}")
    names = set()
    for i, g in enumerate(items(d, "goals")):
        fields(g, "name start lead finish", f"goals[{i}]")
        require(g["start"] in nodes and g["name"] not in names, "目标入口无效或名称重复")
        names.add(g["name"])
        if "flag" in g:
            fields(g, "flag", g["name"])
        require(isinstance(g.get("practice", False), bool), "目标 practice 使用布尔值")
        for j, step in enumerate(items(g, "steps")):
            fields(step, "when title node task check", f"{g['name']}.steps[{j}]")
            require(step["node"] in nodes, "行动对应的节点不存在 "+step["node"])
            require(isinstance(step.get("done", False), bool), "done 使用布尔值")
    for m in d.get("models", []):
        fields(m, "node file title", "models")
        require(m["node"] in nodes and re.fullmatch(r"[a-zA-Z0-9_-]+\.html",m["file"]),
                "模型链接限同目录内的英文短文件名.html 和有效节点")
    if "memo" in d:
        require(isinstance(d["memo"], str), "memo 必须为文本")


def md(x):
    return re.sub(r'([\\\x60*_\[\]~|!])', r'\\\1', html.escape(x.strip(), quote=False)).replace("\n", " ")


def notes(d):
    """Keep the core text identical in the document and its browser export."""
    nmap = {n["id"]:md(n["name"]) for n in d["nodes"]}
    idx = {s["id"]:i for i, s in enumerate(d["sources"],1)}

    def refs(x):
        return " ".join(f'〔{idx[r]}〕' for r in x["refs"])

    t = ["# "+md(d["title"])+" · 知路", "> "+md(d["input"]), md(d["scope"]),
         "## 01 全局地图"]
    for g in d["goals"]:
        t.append(f'**{md(g["name"])}** · 从「{nmap[g["start"]]}」开始。{md(g["lead"])}')
    if d["layout"] == "flow":
        t.append(" → ".join(nmap.values()))
    for group in dict.fromkeys(n["group"] for n in d["nodes"]):
        t.append("**"+md(group)+"**　"+" / ".join(nmap[n["id"]] for n in d["nodes"] if n["group"] == group))
    t.append("## 02 知识清单")
    for n in d["nodes"]:
        t.append("### "+nmap[n["id"]]+(" · "+md(n["status"]) if n.get("status") else ""))
        t += [md(n["meaning"])+refs(n), "**容易忽略**　"+md(n["blind"])]
        if n.get("practice"):
            t.append("**练习**　"+md(n["practice"]))
        for m in d.get("models", []):
            if m["node"] == n["id"]:
                t.append(f'[{md(m["title"])}]({m["file"]})')
    t.append("## 03 关联机制")
    for e in d["links"]:
        t.append(f'**{nmap[e["from"]]} → {nmap[e["to"]]}** · {md(e["label"])}  \n'+md(e["why"])+refs(e))
    before = "\n\n".join(t)
    t = ["## 自测"]
    key = []
    for i, n in enumerate(d["nodes"],1):
        q = n["quiz"]
        t.append(f'**{i}. {md(q["q"])}**\n'+"\n".join("- "+md(c) for c in q["choices"]))
        key.append(f'{i}. **{md(q["answer"])}**　{md(q["why"])}')
    t += ["### 参考答案", "\n".join(key), "## 资料与边界", md(d["scope"])]
    for i,s in enumerate(d["sources"],1):
        title = md(s["title"])
        if "url" in s:
            title = f'[{title}](<{s["url"]}>) · {md(s["date"])}'
        t.append(f'〔{i}〕{title}　'+md(s["note"]))
    if not d["sources"]:
        t.append("本图未附外部来源。")
    return before, "\n\n".join(t)


def checklist(d):
    names = {n["id"]:md(n["name"]) for n in d["nodes"]}
    pieces = ["## 04 行动路径"]
    for g in d["goals"]:
        pieces += ["### "+md(g["name"]), "**完成标准**　"+md(g["finish"])]
        rows = []
        for s in g["steps"]:
            box = "x" if s.get("done") else " "
            rows.append(f'- [{box}] **{md(s["when"])} · {md(s["title"])}**　{md(s["task"])}  \n'
                        f'  验收　{md(s["check"])}　回看「{names[s["node"]]}」')
        pieces.append("\n".join(rows))
    return "\n\n".join(pieces)


def render(d, out):
    validate(d)
    for m in d.get("models", []):
        require((out.parent/m["file"]).is_file() and m["file"].lower() != (out.name+".html").lower(),
                "缺少独立模型文件 "+m["file"])
    before, after = notes(d)
    tasks = checklist(d)
    memo = d.get("memo", "").strip()
    body = "\n\n".join([before,tasks,after,"## 我的笔记",
                        "\n".join("> "+md(s) for s in memo.splitlines()) or "> "])+"\n"
    digest = hashlib.sha256(json.dumps(d,ensure_ascii=False,sort_keys=True).encode()).hexdigest()[:20]
    payload = dict(data=d, before=before, after=after, tasks=tasks, key=digest)
    packed = json.dumps(payload, ensure_ascii=False, separators=(",",":")).replace("<",r"\u003c").replace(">",r"\u003e").replace("&",r"\u0026")
    read = lambda file: (ASSETS/file).read_text(encoding="utf-8")
    tokens = {"TITLE":html.escape(d["title"]), "CSS":read("style.css"), "JS":read("ui.js"), "DATA":packed}
    page = re.sub(r"@@(TITLE|CSS|JS|DATA)@@",lambda m:tokens[m[1]],read("map.html"))
    return page, body


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path)
    parser.add_argument("prefix", type=Path, help="output path without .html or .md")
    parser.add_argument("--force", action="store_true", help="replace existing output pair")
    args = parser.parse_args()
    try:
        src, out = args.input, args.prefix
        require(out.suffix.lower() not in {".html",".md"},"请提供不带扩展名的输出路径前缀")
        data = json.loads(src.read_text(encoding="utf-8-sig"))
        pages = render(data,out)
        paths = [Path(str(out)+ext) for ext in (".html",".md")]
        for p in paths:
            require(p.resolve()!=src.resolve() and not p.is_symlink(), "拒绝覆写输入或符号链接")
            require(args.force or not p.exists(), f"文件已存在 {p}，请换一个前缀")
        out.parent.mkdir(parents=True,exist_ok=True)
        for p, contents in zip(paths,pages):
            with p.open("w" if args.force else "x",encoding="utf-8",newline="\n") as file:
                file.write(contents)
            print(p.resolve())
    except (ValueError, OSError, TypeError, KeyError, AttributeError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
