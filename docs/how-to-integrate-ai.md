# How to Integrate AI

## Goal
AI moves my progress forward. It does two things:
1. Helps the knowledge and foundation actually get into my head.
2. Shows me where to go next.

AI can't learn for me. Its job is to make learning happen faster and make sure it happens: organize the workflow, clean it up, push it forward.

**Test for every feature:** does it move the work or my understanding forward? If not, cut it.

## 1. Focus prompt
The entry point: **"What is your focus today?"**

Example: "The Databricks project."

- AI gathers the tabs and sheets related to that focus, including context from what my agent was working on.
- It groups them into one stack: "This is your stack to focus on."

## 2. When I return
- **Recap:** where I left off and the path I took ("You were reading about Google network architecture, then went to X, then Y").
- **Status:** where I am on the problem.
- **Direction notes:** very short notes on where I'm heading and why.
- **Cleanup:** suggests which tabs to close or shut down.
- **Next:** suggests what to look into.

## 3. Finding new material
- On request, finds 2-4 new websites or sheets relevant to the current problem.
- Shows them as links inside the stack. **It never opens them for me.**

Example: "You're stuck on shared vs. split workload architecture for Databricks on Google Cloud, because of VPC and network configuration issues. Here are a few pages on that design decision."

## 4. Learning how I think
- Track the path I take through websites.
- Build a picture of my thought process from it.
- Assist me in the direction I already think.
- **Also surface ideas I probably missed** because they are outside my usual way of thinking. Label these separately from normal suggestions.
- This needs real math behind it. This is the part I most want to explore.

## 5. Technical direction
- Don't build a whole AI. Connect an existing model to the project.
- Run it locally on my machine.
- I want to work on the GPU layer behind the model and make it efficient locally.

---

## Proposed approach (Claude's suggestions, not yet decided)

### GPU: CUDA vs. Mac
CUDA needs an NVIDIA GPU. A Mac can't run it.
- **Local:** use Metal through MLX or llama.cpp (assumes Apple silicon, to be confirmed).
- **CUDA specifically:** rent a cloud NVIDIA GPU, or use a separate NVIDIA machine.

### Connecting the model
- Run an open model with Ollama and call its local API.
- Put it behind one small interface so the model or runtime can be swapped (MLX, llama.cpp, hosted API).
- A local model can't search the web by itself. Section 3 needs a search API, and queries to it leave the machine.

### Math for section 4
- Turn each page into an embedding (a vector of its meaning).
- Store visits in order, with time spent.
- **My usual direction:** recency-weighted average of recent page vectors.
- **Missed ideas:** candidates relevant to the focus but far from what I've already read (Maximal Marginal Relevance is a simple start).

### Guardrails
- Closing a tab always needs my click, and closed tabs can be restored.
- Browsing history stays local, with a pause button and delete option.
- Web page text is treated as data, never as instructions to the model.

### Build order
1. Focus prompt that groups existing tabs and sheets into a stack.
2. Visit logging and "where you left off" recap.
3. Close and next-step suggestions.
4. New links through a search API.
5. Thought-path model and missed-idea suggestions.
6. GPU performance work, with a speed baseline measured first.

## Open questions
- How does the app get tab and sheet data today?
- How does it read what my agent was working on?
- Which Mac chip and how much memory?
- How do I know a feature helped me learn, not just organize?

## First task for Claude Code
Read this file and the existing codebase. Do not write code yet. Report how tabs, sheets and agent context are currently stored, then propose a plan for build step 1.
