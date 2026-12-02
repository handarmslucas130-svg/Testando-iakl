# Design — Kaggle AI Server (Abordagem 1)

## Intent
Rodar um LLM open-source (Qwen2.5-7B-Instruct AWQ) em uma GPU gratuita do Kaggle e expô-lo como API OpenAI-compatible via tunnel Cloudflare, com um web app (HTML/JS puro) para fazer requisições, hospedado no GitHub Pages. 100% gratuito.

## Goals
- Notebook Kaggle clonável do GitHub que sobe o servidor em ~1 comando.
- Web app com chat, histórico local e cards de sugestões de prompts.
- Descoberta de URL do servidor (colar manualmente + opcional via Gist).
- Documentação clara para configuração.

## Non-goals
- Sem backend próprio, sem autenticação de usuários, sem banco de dados.
- Sem deploy de modelo próprio (usa modelo do HuggingFace).

## Constraints
- Kaggle: GPU T4 x1/x2, ~9-12h de sessão, internet ligada.
- GitHub Pages: estático, sem server-side.
- 100% gratuito.

## Approach
Abordagem 1 (Notebook + Web App). vLLM + AWQ 4-bit para caber em 1 T4 (16GB). Tunnel Cloudflare quick tunnel. Web app em HTML/JS puro.

## Decisions
- Modelo default: Qwen/Qwen2.5-7B-Instruct-AWQ (4-bit, ~5GB, roda em 1 T4).
- Servidor: vLLM com `--enable-auto-tool-choice` opcional.
- Web app: vanilla JS, sem build, localStorage para histórico e URL do servidor.
- Cards de sugestões: 6 prompts prontos (código, resumo, tradução, etc.).
- Descoberta de URL: manual (colar) + opcional Gist.

## Skills usadas
- brainstorming (design)
- skill-creator (skill customizada kaggle-ai-server)
- mcp-builder (MCP server opcional)
- git-commit (commits)

## What's left to builder
- Escolher ícones/estilo visual do app (manter simples).
- Testar notebook no Kaggle (requer conta).