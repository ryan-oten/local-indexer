# MCP JSON Schema Guide

## 1. Purpose

This document lists the machine-readable JSON schema files for the MCP tools and defines how they should be used during implementation.

## 2. Schema Conventions

- JSON Schema draft: 2020-12
- Each tool schema file uses the request object as the root schema.
- Each file also exposes a response schema at `#/$defs/Response`.
- Shared envelope fields are repeated in each response schema for simplicity during early implementation.

## 3. Schema Files

- `docs/mcp-schema-index-workspace.json`
- `docs/mcp-schema-list-repositories.json`
- `docs/mcp-schema-reindex-repository.json`
- `docs/mcp-schema-find-task-context.json`
- `docs/mcp-schema-get-symbol-context.json`
- `docs/mcp-schema-trace-workflow.json`
- `docs/mcp-schema-summarize-repository.json`

## 4. Validation Guidance

- Validate incoming tool requests against the root schema.
- Validate outgoing responses against `#/$defs/Response`.
- Keep runtime validators aligned with DTO definitions in `docs/domain-model-and-dto-spec.md`.
- If a schema change is made, update the matching tool handler tests.

## 5. Notes

- These schemas are intentionally strict on required fields and flexible on optional metadata.
- Shared warning and error shapes should remain stable across all tools.