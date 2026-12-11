# session-find · 会话关键词搜索

> 在几百个 DSH 会话里，用一句话找到它。 / Find that one conversation among hundreds.

**非官方社区工具 / Unofficial community tool.** 与 DeepSeek 官方无关。 / Not affiliated with DeepSeek.

---

## 为什么做 / Why

DSH 把每个会话存成 `session.v4.jsonl.zstd`（**压缩**），散落在 `~/.dsh/sessions/\<cwd\>\<session-id>/` 下，**没有内置的全文检索**。
于是「我记得聊过某件事，但不知道在哪个会话」只能靠人肉翻，或者把所有会话全量导出。

DSH stores every session as a **zstd-compressed** JSONL under `~/.dsh/sessions/\<cwd\>\<session-id>/`, with **no built-in full-text search**.
So "I remember discussing it, but which session?" means scrolling for ten minutes — or exporting everything.

这个脚本只做一件事：**给关键词，返回「哪个会话 + 命中的那几行」。**
This tool does one thing: **give it keywords, get back "which session + the matching lines".**

## 要求 / Requirements

- Node.js **≥ 22.15**（需要 `zlib.zstdDecompressSync`） / Node.js **≥ 22.15** (needs `zlib.zstdDecompressSync`)
- 只读 / read-only — 不修改、不重命名、不删除任何会话文件 / never writes to session files

## 用法 / Usage

```bash
node session-find.mjs "关键词"
node session-find.mjs "抖音 登录"          # 空格 = AND / space means AND
node session-find.mjs "关键词" --role user  # 只搜我自己的话 / my messages only
node session-find.mjs "关键词" --limit 20 --ctx 80
node session-find.mjs "关键词" --root "D:/other/.dsh/sessions"
```

| 参数 | 默认 | 说明 |
|---|---|---|
| `--limit` | 8 | 最多显示几个会话 / max sessions shown |
| `--ctx` | 60 | 命中处前后各取多少字 / context chars |
| `--show` | 2 | 每个会话显示几段 / snippets per session |
| `--role` | all | `all` / `user` / `ai` |
| `--root` | `~/.dsh/sessions` | 会话目录 / sessions dir |

示例输出 / sample output:

```
查询: 移植   扫描 449 个会话文件 (0.73s)
命中: 11 个会话 / 23 处

── 387362c0  2026-11-29  4 处
   cwd: C:\Users\me\Documents\deepseek-harness\default-workspace
   [你] 我想要的是刚刚前面不是让你把文件移植到这个系统中吗 看看进度
   [AI] 进度报告 —— 移植**主体已经完成**，卡在最后一步…
```

## 它怎么工作 / How it works

```
关键词 → 扫 .zstd 文件 → 解压 → 逐行解析事件 → 只取 user/assistant 的 text 块
       → 关键词与每一段比对 → 按命中数排序 → 输出「会话 + 片段」
```

缓存 / Cache: 按 `mtime + size` 建索引，存在 `./.cache/session-index.json`。
首跑要解压全部会话（几百个约 8 秒），之后约 0.7 秒。删掉缓存会自动重建。
First run decompresses everything (~8s for 400+ files), later runs ~0.7s. Delete the cache file to rebuild.

## 已知缺陷 / Known limitations

1. **只支持关键词**，不支持语义搜索 / keyword only, no semantic search.
2. **首跑慢**（全量解压）/ slow first run.
3. **没有图形界面**，只有命令行 / CLI only.
4. **不能跳转**，只给会话 id / no deep-link into the app.
5. **不含 reasoning 内容** / reasoning blocks are not indexed.

## 路线图 / Roadmap

- [x] v1 关键词搜索 / keyword search
- [ ] v2 开工前自动搜一次历史 / auto-search before a new task
- [ ] 给「无题」会话显示真实首句 / show real first line for untitled sessions
- [ ] 批量归档 / 清理一类 / bulk archive

## 许可 / License

MIT — 见 [LICENSE](LICENSE)。
