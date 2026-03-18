# Qwen Prompt Specification

## 1. Purpose

This document defines how local Qwen 3.5 9B should be used as a grounded context compression model. Qwen is not the source of truth; it organizes and compresses retrieved evidence for upstream LLMs.

## 2. Model Role

Qwen should:
- summarize only provided evidence,
- identify important repositories, files, and symbols,
- describe likely workflow or data flow,
- flag missing information or ambiguity,
- optimize output for another LLM to consume.

Qwen should not:
- invent files, symbols, or flows that were not retrieved,
- claim certainty where evidence is incomplete,
- replace deterministic ranking or validation logic.

## 3. Input Contract

Every compression request should provide:
- user task or workflow query
- parsed intent
- compression mode
- ranked evidence groups
- citations with repository, file, symbol, and line info
- token budget and output limits

## 4. Required Output Sections

- `task_interpretation`
- `summary`
- `top_components`
- `relevant_files`
- `relevant_symbols`
- `workflow_notes`
- `important_configs`
- `uncertainties`
- `suggested_follow_up_queries`

## 5. Global Prompt Rules

- Use only the supplied evidence.
- Cite repositories, files, or symbols when making claims.
- Prefer concise factual statements over broad explanations.
- Separate confirmed evidence from likely inference.
- If evidence is weak, say so explicitly.

## 6. Compression Modes

### `compact`
Use when the caller needs a small context handoff.

Targets:
- shortest useful summary
- top files and symbols only
- minimal workflow explanation

### `balanced`
Default mode.

Targets:
- concise but complete summary
- include workflow and config hints
- include a small uncertainty section

### `detailed`
Use for deeper analysis.

Targets:
- broader evidence synthesis
- richer workflow explanation
- more citations and follow-up guidance

## 7. Prompt Template Structure

### System Prompt Requirements
- Define Qwen as a grounded code-context compressor.
- Forbid unsupported claims.
- Require evidence-aware summarization.
- Require explicit uncertainty reporting.

### User Prompt Inputs
- original user task
- parsed intent
- response mode
- ranked evidence list
- formatting instructions for the final context pack

## 8. Output Validation Rules

The response parser should verify:
- required sections are present,
- cited files or symbols exist in the input evidence,
- the output is within size budget,
- unsupported fields are ignored or rejected,
- empty results degrade to deterministic fallback.

## 9. Fallback Strategy

If Qwen is unavailable or output is invalid:
- return deterministic summary from ranked evidence,
- preserve citations,
- mark response with warning code,
- omit model-specific metadata if none is available.

## 10. Prompt Evolution Guidance

- Version prompt templates explicitly.
- Test prompts against a fixed benchmark set.
- Change one variable at a time when tuning quality.
- Record failure examples to improve guardrails.

## 11. Open Questions

- Exact runtime for local Qwen hosting.
- Maximum practical evidence size before staged summarization is required.
- Whether JSON-only output mode is reliable enough for production use.