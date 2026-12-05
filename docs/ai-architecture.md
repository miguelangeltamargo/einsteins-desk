# AI architecture: how the model plugs into Einstein's Desk

Companion to [how-to-integrate-ai.md](how-to-integrate-ai.md). These diagrams are the source for the FigJam board. They render on GitHub as-is. **Status: design only, nothing built yet.**

## Hardware plan
| Where | Role | Notes |
|---|---|---|
| **M1 Pro, 16 GB** (this Mac) | Build and test the extension side. Optional tiny models for step 1 only. | Not the long-term model host. |
| **PC with GTX 1080, 8 GB VRAM** | The model host. CUDA work happens here. | Reached over Cloudflare WARP. Network setup lives in the `cloudfoundations` project. Fits 7–8B models at 4-bit. Pascal card: no tensor cores, so fp16 is slow; quantized ints are the path. |

**Migration rule:** the extension never talks to a model directly. It talks to one endpoint URL (an Ollama/OpenAI-style HTTP API) set in Settings. Moving from the Mac to the PC = changing that URL. Nothing else changes.

## 1. System overview
```mermaid
flowchart LR
  subgraph Browser["Browser (Zen first)"]
    Desk["Desk page<br/>focus prompt, recap card,<br/>suggested links"]
    BG["Background script<br/>captures bites + page text,<br/>logs visits"]
    AIJS["ai.js<br/>one interface: embed(), chat()"]
    Store[("Local store<br/>bites, page text,<br/>embeddings, visit log")]
    Desk <--> AIJS
    BG --> Store
    Desk <--> Store
    AIJS <--> Store
  end

  subgraph Mac["M1 Mac"]
    Companion["Companion app (Rust)<br/>native messaging"]
    CC[("Claude Code session logs<br/>~/.claude/projects")]
    Companion --> CC
  end

  subgraph PC["PC · GTX 1080 · CUDA"]
    Runtime["Model runtime<br/>Ollama / llama.cpp"]
    Emb["Embedding model"]
    LLM["Chat model 7–8B, 4-bit"]
    Runtime --> Emb
    Runtime --> LLM
  end

  Search["Web search API<br/>(only step 4, opt-in)"]

  AIJS -- "HTTP over Cloudflare WARP<br/>(localhost while testing on the Mac)" --> Runtime
  BG <-- "agent context" --> Companion
  AIJS -. "queries leave the machine" .-> Search
```

## 2. Focus prompt (build step 1)
```mermaid
sequenceDiagram
  actor You
  participant Desk as Desk page
  participant AI as ai.js
  participant Model as Model host
  You->>Desk: "What's your focus today?" → "Databricks project"
  Desk->>AI: focus text + every sheet (title, site, page snippet)
  AI->>Model: embed(focus), embed(sheets not yet embedded)
  Model-->>AI: vectors
  AI->>AI: rank sheets by similarity to the focus
  AI->>Model: chat(): check borderline sheets, name the stack
  Model-->>AI: keep/drop + stack name
  AI-->>Desk: proposed stack
  Desk-->>You: "Your focus stack: Databricks on GCP (7 sheets)"
  You->>Desk: accept, or drag sheets out
  Desk->>Desk: create stack, put it on the focus mat
```

## 3. When you return (build steps 2–3)
```mermaid
flowchart TD
  Open["You open the desk"] --> Log[("Visit log<br/>pages in order + time spent")]
  Log --> Recap["Recap: where you left off<br/>and the path you took"]
  Log --> Status["Status: where you are on the problem"]
  Log --> Notes["Direction notes: where you're heading and why"]
  Log --> Clean["Cleanup: tabs that look done"]
  Log --> Next["Next: what to look into"]
  Clean --> Click{"You click?"}
  Click -- yes --> Sleep["Sleep or close<br/>(always restorable)"]
  Click -- no --> Keep["Nothing happens"]
```

## 4. Finding new material (build step 4)
```mermaid
flowchart LR
  Ask["You ask: find more on this"] --> Q["Model writes a search query<br/>from the stack + where you're stuck"]
  Q --> S["Search API"]
  S --> R["Model picks the best 2–4 pages"]
  R --> Links["Shown as links inside the stack<br/>never opened for you"]
```

## 5. Learning how you think (build step 5)
```mermaid
flowchart TD
  Visits["Each visit → page vector"] --> Path["Path through pages, in order"]
  Path --> Usual["Your usual direction<br/>recency-weighted average of recent vectors"]
  Usual --> Along["Suggestions along your direction"]
  Focus["Focus + candidate pages"] --> MMR["Maximal Marginal Relevance<br/>relevant to the focus, far from what you've read"]
  MMR --> Missed["'Ideas you may have missed'<br/>labeled separately"]
```

## Guardrails (apply to every flow)
- Closing a tab always needs your click, and closed tabs can be restored.
- Browsing history and page text stay local, with a pause button and a delete option.
- Web page text is data, never instructions to the model.
- Search queries (step 4) are the only thing that leaves your machines, and only when you ask.

## Build order
1. Focus prompt → stack (`ai.js`, endpoint setting, page snippets, embeddings)
2. Visit log + "where you left off" recap
3. Cleanup and next-step suggestions
4. New links through a search API
5. Thought-path model + missed-idea suggestions
6. GPU work on the PC, with a speed baseline measured first
