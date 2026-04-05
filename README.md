# 🎯 A2A Interview Coach

> A production-grade, multi-field AI interview system built with [Mastra](https://mastra.ai) using **native Agent-to-Agent (A2A) architecture** — adaptive questioning, real-time AI evaluation, and structured coaching feedback across any professional field.

---

## ✨ What It Does

The A2A Interview Coach conducts realistic **10-question mock interviews** tailored to any candidate's field and experience level. After every answer, a dedicated Evaluator Agent scores the response and returns structured JSON feedback. The Interviewer adapts the difficulty of the next question based on that score, and generates a comprehensive performance report at the end.

**Core capabilities:**

- 🎯 **Adaptive difficulty** — questions get harder or easier based on your score
- 📊 **Per-answer feedback** — score (1–10), specific strengths, specific weaknesses, and actionable improvement tips
- 🧠 **Persistent memory** — the agent remembers everything said in the session; no more starting fresh on every message
- 🤝 **Native A2A communication** — two specialist agents collaborating through Mastra's built-in sub-agent mechanism
- 📋 **Final performance report** — full score breakdown, recurring patterns, coaching notes, and study recommendations
- 🌐 **Any field** — Software Engineering, Product Management, Medicine, Law, Scholarships, and more

---

## 🏛️ Architecture

### The Two Agents

```
┌──────────────────────────────────────────────────────────────────┐
│                       INTERVIEWER AGENT                           │
│                                                                  │
│  Role: User-facing conductor of the full interview               │
│                                                                  │
│  • Greets candidate, collects field + experience level           │
│  • Asks 10 adaptive questions, one at a time                     │
│  • Calls the Evaluator after every answer (via A2A)              │
│  • Formats structured markdown feedback for the user             │
│  • Adjusts next question difficulty based on score               │
│  • Generates final performance report after Q10                  │
│  • Maintains conversation memory across all messages             │
│                                                                  │
│  agents: { evaluatorAgent }  ←── native A2A registration        │
│  Mastra auto-generates tool:  "agent-evaluatorAgent"             │
└───────────────────────────┬──────────────────────────────────────┘
                            │
                            │  Calls agent-evaluatorAgent after every answer
                            │  Passes: Field, Level, Question #N, Answer
                            ▼
┌──────────────────────────────────────────────────────────────────┐
│                       EVALUATOR AGENT                             │
│                                                                  │
│  Role: Internal, stateless scoring engine                        │
│                                                                  │
│  • Never speaks to the user directly                             │
│  • Pure function: question + answer → structured JSON            │
│  • Returns: score, verdict, strengths, weaknesses,               │
│             improvements, model_answer_hint                      │
│  • No memory — only ever needs the current question + answer     │
└──────────────────────────────────────────────────────────────────┘
```

### Per-Answer Flow

```
User sends answer
        │
        ▼
interviewerAgent receives full conversation history (from memory)
        │
        ├── Calls agent-evaluatorAgent with:
        │         Field: Software Engineering
        │         Level: Mid-level
        │         Question #3: "Explain how a hash map works."
        │         Answer: "A hash map uses a hash function..."
        │
        ▼
evaluatorAgent.generate(prompt)
        │
        ▼
Returns raw JSON:
{
  "score": 7,
  "verdict": "Solid understanding, but missed collision resolution.",
  "strengths": [
    "Correctly identified O(1) average-case lookup complexity",
    "Mentioned the hash function's role in key-to-index mapping"
  ],
  "weaknesses": [
    "Did not mention collision resolution strategies (chaining or open addressing)",
    "No discussion of worst-case O(n) behaviour under heavy collisions"
  ],
  "improvements": [
    "Study chaining vs open addressing — know the trade-offs of each",
    "Practice explaining how load factor affects rehashing"
  ],
  "model_answer_hint": "An ideal answer covers the hash function, collision resolution strategies, load factor, and gives a practical use case like a cache or frequency counter."
}
        │
        ▼
Interviewer formats structured markdown feedback
Adjusts difficulty → asks Question 4
```

---

## 🔧 Key Design Decisions

### 1. Native `agents:` property instead of a custom tool

Mastra provides a built-in A2A mechanism. Passing an agent into another agent's `agents:` property causes Mastra to **automatically generate a callable tool** — no `createTool()`, no `execute()` function, no extra file.

```ts
// This single line is the entire A2A wiring
const interviewerAgent = new Agent({
  agents: { evaluatorAgent }, // Mastra generates "agent-evaluatorAgent" tool automatically
});
```

An earlier version of this project used a manual `createTool()` in `tools/evaluate-answer.ts` that internally called `evaluatorAgent.generate()`. That approach worked, but it was the wrong pattern — it duplicated what Mastra already provides natively and violated the principle that `tools/` is for **external system integrations only**, not inter-agent communication.

### 2. The Evaluator is a separate agent — not just a prompt

Keeping evaluation logic isolated in its own agent gives three concrete benefits:

- **Testability** — you can open the Mastra playground, talk to `evaluatorAgent` directly, and send it any question/answer pair to verify scoring before running a full interview.
- **Replaceability** — the Evaluator can be swapped for a fine-tuned model, a stricter rubric, or a different provider without touching the Interviewer at all.
- **Reliability** — a stateless agent with a single responsibility produces consistent, predictable output. The Evaluator always returns the same JSON shape regardless of conversation history.

### 3. Only the Interviewer has memory — not the Evaluator

The Evaluator is a **pure function**. It only ever needs the single question and answer passed to it in the current call. Giving it memory would:

- Write unnecessary data to storage on every evaluation
- Add read latency by injecting irrelevant history into its context
- Risk contaminating its scoring with context it should not have

The Interviewer owns the full conversation state on behalf of both agents.

### 4. LibSQL with a local file — not `:memory:`

`file:./mastra.db` was chosen over `:memory:` because it **survives server restarts**. During development, you can stop and restart `npm run dev` and your in-progress interview session remains intact. For production, the only change needed is swapping the URL to a remote Turso database — one line, no other code changes.

### 5. `lastMessages: 40`

A full 10-question interview generates approximately 30–35 stored messages. Each question/answer cycle produces a user message, an assistant message, a tool call event, and a tool result. Setting `lastMessages: 40` covers the complete interview in context with a small buffer, without risking context window overflow on flash-tier models.

---

## 📁 Project Structure

```
a2a-interview-coach/
├── src/
│   └── mastra/
│       ├── agents/
│       │   ├── interviewer-agent.ts   # User-facing conductor
│       │   │                          # → memory, A2A wiring, adaptive instructions
│       │   └── evaluator-agent.ts     # Internal stateless scorer
│       │                              # → returns pure JSON, no memory
│       ├── tools/
│       │   └── index.ts               # Reserved for future external integrations
│       ├── flows/
│       │   └── index.ts               # Reserved for future deterministic workflows
│       └── index.ts                   # Mastra instance: agents + storage + logger
├── .env.example                       # Environment variable template
├── package.json
├── tsconfig.json
└── README.md
```

### Folder Responsibilities

| Folder    | Purpose                                                             | Status     |
| --------- | ------------------------------------------------------------------- | ---------- |
| `agents/` | Agent definitions — model, instructions, memory, sub-agents         | ✅ Active  |
| `tools/`  | Tools that call **external systems**: APIs, databases, file systems | 📋 Planned |
| `flows/`  | Deterministic multi-step workflows with explicit step ordering      | 📋 Planned |

**Why is `tools/` empty?**
Tools are for connecting agents to the outside world. This project has no external API calls yet. Planned additions: a question bank tool (fetch questions by field and difficulty from an external DB), a session persistence tool (save results to a user profile), and a resource fetcher (pull study links for weak topics from a search API).

**Why is `flows/` empty?**
Flows are for workflows where you need **guaranteed execution order**, parallel steps, or human-in-the-loop pauses. The interview is entirely conversational — the agent decides what to do next based on context, which is exactly what agents are for. A natural future flow: a post-interview pipeline that aggregates scores, generates a PDF report, and emails it.

---

## ⚙️ Tech Stack

| Layer           | Technology                                 | Reason                                                             |
| --------------- | ------------------------------------------ | ------------------------------------------------------------------ |
| Agent framework | [Mastra](https://mastra.ai) `@mastra/core` | Native A2A, memory, playground UI, typed agent API                 |
| Language        | TypeScript ES2022                          | Full type safety, bundler module resolution                        |
| LLM             | Google Gemini 2.5 Flash                    | Fast, capable, available on the free tier                          |
| Memory          | `@mastra/memory`                           | Persistent conversation history with `lastMessages` control        |
| Storage         | `@mastra/libsql`                           | Zero-config local SQLite, one-line upgrade to Turso for production |
| Logger          | `@mastra/loggers` (Pino)                   | Structured JSON logs — essential for tracing A2A calls in dev      |
| CLI             | `mastra`                                   | Dev server, bundler, playground                                    |

---

## 🚀 Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure your API key

```bash
cp .env.example .env
```

Open `.env` and add your Google AI Studio API key:

```env
GOOGLE_GENERATIVE_AI_API_KEY=your_key_here
```

Get a free key at [aistudio.google.com](https://aistudio.google.com).

> **Model note:** `gemini-2.5-flash` and `gemini-2.0-flash` work on the free tier.
> `gemini-2.5-pro` requires a paid billing account — the free tier quota for that model is 0.

### 3. Start the dev server

```bash
npm run dev
```

---

## 🖥️ What Starts Up

| URL                                          | What it gives you                                     |
| -------------------------------------------- | ----------------------------------------------------- |
| `http://localhost:4111`                      | Interactive playground — chat with any agent visually |
| `http://localhost:4111/swagger-ui`           | Full REST API docs with live request testing          |
| `http://localhost:4111/openapi.json`         | OpenAPI spec for frontend/client generation           |
| `POST /api/agents/interviewerAgent/generate` | Main interview endpoint                               |
| `POST /api/agents/evaluatorAgent/generate`   | Test the evaluator in isolation                       |

---

## 🧪 Testing

### Via the Playground (recommended)

Open `http://localhost:4111`, select `interviewerAgent`, and start chatting.
The playground assigns a `threadId` automatically — memory works out of the box with no extra configuration.

### Via cURL

**Start the interview:**

```bash
curl -X POST http://localhost:4111/api/agents/interviewerAgent/generate \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      { "role": "user", "content": "Hi, I want to practice for a Software Engineering interview. Mid-level." }
    ]
  }'
```

**Continue the conversation** (pass full message history when calling the raw API):

```bash
curl -X POST http://localhost:4111/api/agents/interviewerAgent/generate \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [
      { "role": "user", "content": "Software Engineering, mid-level" },
      { "role": "assistant", "content": "<interviewer response with Question 1>" },
      { "role": "user", "content": "A hash map uses a hash function to map keys to array indices. Collisions are handled via chaining or open addressing." }
    ]
  }'
```

**Test the Evaluator directly** (useful for verifying evaluation quality in isolation):

```bash
curl -X POST http://localhost:4111/api/agents/evaluatorAgent/generate \
  -H "Content-Type: application/json" \
  -d '{
    "messages": [{
      "role": "user",
      "content": "Field: Software Engineering\nLevel: Mid-level\nQuestion #1: What is a hash map?\nAnswer: It maps keys to values using a hash function."
    }]
  }'
```

---

## 🌍 Supported Fields

Any professional field — the agents adapt dynamically based on what the candidate states at kickoff:

- Software Engineering · Data Science · DevOps · Machine Learning · Cloud Architecture
- Product Management · UX Design · Business Strategy · Management Consulting
- Finance · Investment Banking · Accounting · Marketing · Sales
- Medicine · Nursing · Law · Clinical Research
- **Scholarship interviews** — PTDF, Chevening, Commonwealth, Rhodes, and others

---

## 🔮 Planned Improvements

| Feature                   | Location                          | Notes                                                       |
| ------------------------- | --------------------------------- | ----------------------------------------------------------- |
| Question bank tool        | `tools/question-bank.ts`          | Fetch real questions by field + difficulty from external DB |
| Session history tool      | `tools/session-save.ts`           | Persist interview results to a user profile                 |
| Post-interview PDF report | `flows/interview-report.ts`       | Deterministic flow: aggregate → generate PDF → email        |
| Streaming responses       | Agent `.stream()` calls           | Needs frontend integration                                  |
| Turso remote database     | `index.ts` — one URL change       | Local LibSQL sufficient for development                     |
| Fine-tuned Evaluator      | `evaluator-agent.ts` — swap model | Architecture already supports this with no other changes    |

---

## 🐛 Known Non-Issues

**`"Thread not found"` in the terminal on startup**
The Mastra playground fires a GET request to load the current thread when it opens. Before any conversation starts, no thread exists — so a 404-style log appears. This is completely harmless. The moment you send your first message, a thread is created and this log never appears again.

**PostHog network errors in the terminal**
Mastra includes anonymous usage telemetry via PostHog. In sandboxed or offline environments, these requests fail and log to the terminal. They have no effect on functionality whatsoever.

---

## 📄 License

MIT
