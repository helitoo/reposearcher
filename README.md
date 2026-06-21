# RepoSearcher CLI

> AI-powered technical interviewer that analyzes your source code and conducts realistic interviews based on your actual codebase.

> [!TIP]
>
> - Use [canirun.ai](https://www.canirun.ai/) to see which models might work well with your device.
> - Suggested model type priority in descending order is: _Code (Agent) Model / Reasoning Model --> Chat Model_.
> - You can view and edit all configurations within the `core/setup.json` and `core/sp.md` (system prompt) files instead of the following command lines.

## Features

- 🔍 **Deep Code Analysis** — Scans any repository (GitHub URL, local folder, or zip archive).
- 🤖 **AI Interviewer** — Asks questions directly referencing YOUR code, not generic questions.
- 🎯 **8 Question Categories** — Understanding, Architecture, Bug Hunting, Refactoring, Performance, Security, Scenario, System Design.
- 📈 **Adaptive Difficulty** — Auto-adjusts from Easy → Medium → Hard based on your answers.
- 💬 **Feedback & Rebuttal** — Detailed scoring + option to argue your case and improve your score.
- 📊 **Detailed Reports** — Full Markdown report with scores, strengths, weaknesses, and learning path.
- 🌍 **Multi-language** — Conduct interviews in any language (English, Vietnamese, etc.).
- 🔌 **7 AI Providers** — OpenAI, Claude, Gemini, Ollama, LM Studio, DeepSeek, OpenRouter.

---

## Installation

```bash
# Clone or download this repo
cd reposearcher

# Install dependencies
npm install

# Link globally (makes 'reposearcher' available system-wide)
npm link
```

---

## Quick Start

```bash
# 1. Configure your AI provider
git clone https://github.com/helitoo/reposearcher.git
git cd reposearcher

# 2. Test the connection
reposearcher test

# 3. Start an interview on any codebase!
reposearcher start /path/to/your/project

# Or from a GitHub repo
reposearcher start https://github.com/user/repo

# Or from a zip archive
reposearcher start ./my-project.zip
```

---

## Commands

### `reposearcher setup [options]`

Configure the app. All options are optional.

```bash
# Provider settings
reposearcher setup --provider openai --model gpt-4o --apiKey sk-...
reposearcher setup --provider claude --model claude-3-5-sonnet-20241022 --apiKey sk-ant-...
reposearcher setup --provider gemini --model gemini-1.5-pro --apiKey AIza...
reposearcher setup --provider ollama --model deepseek-r1 --baseUrl http://localhost:11434
reposearcher setup --provider lmstudio --model local-model --baseUrl http://localhost:1234/v1
reposearcher setup --provider deepseek --model deepseek-chat --apiKey sk-...
reposearcher setup --provider openrouter --model openai/gpt-4o-mini --apiKey sk-or-...

# Model parameters
reposearcher setup --temperature 0.7 --maxTokens 2048 --timeout 60

# Interview settings
reposearcher setup --lang Vietnamese      # Interview in Vietnamese
reposearcher setup --level senior         # Adjust for senior candidates
reposearcher setup --role "Backend Developer"
reposearcher setup --focus "security,performance,database"
reposearcher setup --itvtime 30           # 30-minute interview
reposearcher setup --no-feedback          # Disable feedback mode

# Show current config
reposearcher setup --show
```

### `reposearcher test`

Test connection to your configured AI model.

### `reposearcher sp [options]`

Manage the system prompt.

```bash
reposearcher sp --show                          # View current prompt
reposearcher sp --set "You are a strict HR..."  # Set custom prompt
reposearcher sp --from ./my-prompt.md           # Import from file
```

### `reposearcher start <path>`

Start an interview session.

```bash
# Local folder
reposearcher start ./my-project

# GitHub URL (auto-clones with depth=1)
reposearcher start https://github.com/user/repo

# Zip archive
reposearcher start ./project.zip

# Override settings for this session
reposearcher start ./project --lang Vietnamese --level mid --itvtime 45
```

**In-session commands:**

- `/skip` — Skip current question (0 points)
- `/next` — Move to next question (in feedback mode)
- `/end` — End interview and generate report
- `/help` — Show help
- `Ctrl+C` — Quit without report

---

## Scoring System

Each answer is scored on 5 criteria:

| Criterion       | Max Score | Description                                     |
| --------------- | --------- | ----------------------------------------------- |
| Accuracy        | 40        | Technical correctness about the actual codebase |
| Understanding   | 25        | Depth of business logic comprehension           |
| Reasoning       | 15        | Problem-solving logic                           |
| Communication   | 15        | Clarity and coherence                           |
| Professionalism | 5         | On-topic, professional response                 |

Grade (0–10) is derived from total score (0–100).

---

## Adaptive Difficulty

| Condition                               | Action              |
| --------------------------------------- | ------------------- |
| Score ≥ 7 three times in a row (Easy)   | Upgrade to Medium   |
| Score ≥ 7 three times in a row (Medium) | Upgrade to Hard     |
| Score ≤ 4 twice in a row (Hard)         | Downgrade to Medium |
| Score ≤ 4 twice in a row (Medium)       | Downgrade to Easy   |

---

## Output Report

When you run `/end`, a Markdown report is generated in your current directory:

`REPOSEARCHER_2024-01-15_14-30-00.md`

Contains:

1. **Executive Summary** — Candidate level, overall score, stats
2. **Category Performance** — Breakdown by question type
3. **Strengths & Weaknesses** — Data-driven analysis
4. **Recommended Learning Path** — Personalized study guide
5. **Detailed Q&A History** — Every question, answer, score, and feedback

---

## Supported Providers

| Provider   | Key Env Var          | Notes                               |
| ---------- | -------------------- | ----------------------------------- |
| OpenAI     | `OPENAI_API_KEY`     | GPT-4o, GPT-4o-mini, etc.           |
| Claude     | `ANTHROPIC_API_KEY`  | claude-3-5-sonnet, claude-3-5-haiku |
| Gemini     | `GOOGLE_API_KEY`     | gemini-1.5-pro, gemini-1.5-flash    |
| Ollama     | —                    | Local, no API key needed            |
| LM Studio  | —                    | Local, no API key needed            |
| DeepSeek   | `DEEPSEEK_API_KEY`   | deepseek-chat, deepseek-coder       |
| OpenRouter | `OPENROUTER_API_KEY` | Access to 200+ models               |

---

## Project Structure

```
reposearcher/
├── index.js              # CLI entry point
├── package.json
├── commands/             # CLI command handlers
│   ├── setup.js
│   ├── test.js
│   ├── sp.js
│   └── start.js
├── core/
│   ├── config.js         # setup.json + sp.md management
│   ├── model/
│   │   └── connector.js  # LangChain model factory
│   ├── analyze/
│   │   ├── collector.js  # Git clone / zip / local path
│   │   └── scanner.js    # File scanning + metadata + summaries
│   ├── interview/
│   │   ├── engine.js     # Question gen, scoring, adaptive difficulty
│   │   ├── reporter.js   # Markdown report generation
│   │   └── tui.js        # Terminal UI
│   └── temp/             # Cloned/extracted repos + metadata
└── README.md
```
