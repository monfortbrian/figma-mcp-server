# Figma Design Tokens MCP Server

A lightweight **MCP (Model Context Protocol) server** that exposes design tokens from Figma as a single source of truth for design, code, and AI workflows.

Built for **design engineers, product teams, and fast-growing startups** that need consistency, not demos.

---

## Overview

- Reads `design-tokens.json` exported from Figma
- Exposes tokens via MCP resources and tools
- Generates CSS variables, Tailwind config, and shadcn/ui themes
- Enforces design decisions in code

---

## Token Source

Tokens are exported from my Figma design system:

👉 https://www.figma.com/community/file/1599790277190309669/comprehensive-design-system

You can replace `design-tokens.json` with your own export.

---

## Structure

server/
index.js # MCP server
tokens/
design-tokens.json

---

## Setup

```bash
npm install
```

export FIGMA_TOKENS_PATH=/path/to/design-tokens.json

## Run

node server/index.js

Runs on stdio for MCP-compatible clients.

# Available Tools

- get_design_tokens

- get_color_palette

- generate_css_variables

- generate_tailwind_config

- generate_shadcn_theme

# Status

🚧 Work in progress
Actively used and refined in production contexts.

# License

MIT
