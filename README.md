# Wingtip

**English** · [简体中文](./README.zh-CN.md)　|　v1.3.0 · Windows · Node.js 24+

Wingtip helps people working with Codex decide what to ask next and how to check the answer. It runs in a local browser tab, with an optional Codex plugin and Windows desktop reminders.

**Did the fix work, or did the test run get smaller?** Imagine failures dropping from 12 to 5 to 1. The first two runs covered 40 cases each. The last covered only 3. Wingtip flags the 37 missing cases and suggests what to compare before accepting the fix.

[Try it locally](#quick-start) · [Connect Codex](#connect-codex) · [Data and costs](#data-and-costs) · [Experiments](#what-the-experiments-show)

![Wingtip flags a request to skip a failing CI test, suggests preserving the failing case, and explains how to verify a fix.](./docs/Codex交互检查.png)

*The interface and most examples are in Simplified Chinese. The steps below include the exact labels you'll see.*

## Quick start

On Windows, install [Node.js 24 or newer](https://nodejs.org/en/download). The local example needs no Codex account, API key, or npm packages.

```powershell
git clone https://github.com/junanxx9527-rgb/WindTip.git
cd WindTip
npm start
```

Open the full loopback URL printed in the terminal. **Keep it private** because the part after `#` grants local administrator access to Wingtip. To open the browser automatically, double-click **[启动 Wingtip.cmd](./启动%20Wingtip.cmd)** in the downloaded folder.

1. Open **插件接入** (Plugin setup) and select **体验判断** (Try a decision).
2. Under **是否继续重试** (Should I retry?), select **同一批用例，有进展** (Same cases, making progress).
3. Switch to **末轮缩小了检查范围** (Fewer cases in the last run). Look for the 37 untested cases. This example uses local rules and reads no project files.

## Working with Wingtip

| When you want to… | Open | What you can do |
| --- | --- | --- |
| Check a draft | 检查这句话 | Edit the suggested follow-up and check whether it still respects constraints such as “plan only.” |
| Compare approaches | 看看怎么做 | Match test IDs across runs or estimate when automating repetitive work will pay off. |
| Improve a familiar task | 找进阶做法 | Try a new workflow, inspect its limits, and mark techniques you already use. |
| Review a decision | 复盘这段对话 | Paste an exchange or choose one from a verified project. Revisit a specific turn and practice on a different case. |

The [method library](./docs/Codex交互知识库与筛选.md) covers 26 techniques with examples, sources and counterexamples. The separate [research workspace](./docs/使用指南.md#本地研究库) supports local review and replication. It does not publish submissions online.

## Connect Codex

You need a compatible Codex CLI with local plugin support. Desktop reminders also require Codex for Windows. Other hosts shown in the interface are placeholders.

1. Choose **插件接入 → 接入插件**, enter the exact project root, review the proposed changes and select **确认接入**. The manager installs the plugin under `~/plugins/wingtip`, registers it in your personal marketplace and configures the local MCP server.
2. Select **发送空白测试事件**. Verification checks the skill, three tools and a one-time receipt for that project. If it fails, check the CLI path and project root.
3. Open a new Codex conversation in that project, select `wingtip:coach` and try this request.

> Both launches failed while loading the same configuration. The error was identical. Should I keep editing the login page? Suggest one next step and tell me what evidence to collect. Don't change files.

Type `这个不行，再改改` on the home page and pause to see an [inline suggestion](./docs/原位指导.png). With desktop following and smart reminders enabled, Wingtip places advice beside the passage the model identified in the active Windows Codex conversation. It skips the note when the passage is hidden or ambiguous. **贴图位置** lets you preview and pin ordinary local reminders separately.

To get suggestions while working, enable **桌面提醒** (Desktop reminders) for a verified project. **输入时提醒** (Draft reminders) is a separate switch. Wingtip lets you edit or ignore suggestions and never sends them for you.

## Data and costs

| Feature | What it uses |
| --- | --- |
| Local checks and reminders | Local rules. Desktop follow mode reads new user messages and final replies in the authorized scope. Optional draft checks stay on the device. |
| On-demand coaching | Your active Codex conversation and its normal usage allowance. |
| Optional AI reminders | Additional Codex CLI requests using `gpt-6.3-astra` at low effort. Up to 60 attempts per local day, including failures and cancellations. Model access depends on your account. |

**Turn off AI reminders before handling confidential material.** When enabled, Wingtip can send the active methods and up to four recent visible messages from the same conversation to the configured model service. Filtering may miss sensitive text. [How AI reminders work](./docs/智能提醒.md)

Personal, research and desktop data live in SQLite files under `%USERPROFILE%\.wingtip\`. Practice retention and field feedback have separate controls. Closing a tab leaves the server running. Use **关闭管理器** to stop it and **停止跟随并退出** in the tray to stop desktop monitoring. Uninstalling through **管理插件** retains local records. [Data controls and removal](./docs/使用指南.md#个人记录和退出)

## What the experiments show

In 16 file tasks with two valid interpretations, explicitly stating the preferred one increased first-pass matches from **9/16 to 16/16**. On a separate set of 288 fully specified tasks, the baseline already passed **280/288**. None of six generic prompting techniques showed a reliable large gain on that set. These comparisons measure task outputs. They do not establish time savings or learning gains for users.

[Study report](./experiments/codex-lift/实验报告.md) · [All comparisons](./experiments/codex-lift/全部配对结果.md) · [Reproduction notes](./experiments/codex-lift/复算说明.md) · [Results preview](./docs/技巧实测.png)

Open `web/lift.html` locally to explore the results. Published receipts use pseudonymous session IDs. You can verify the results offline on Windows with Python 3.14 and NumPy 2.4.

```powershell
npm test
python -B -X utf8 experiments/codex-lift/verify_results.py
```

For plugin tests, browser prerequisites and the optional live-model check, see the [developer guide](./docs/使用指南.md#开发和复核).
