---
name: kaggle-ai-server
description: Operate the free Kaggle AI Server project (vLLM + Qwen2.5 on Kaggle GPU, OpenAI-compatible API via Cloudflare tunnel, web app on GitHub Pages). Use whenever the user mentions Kaggle AI server, kaggle_serve.ipynb, trycloudflare URL, vLLM on Kaggle, or wants to change model, fix tunnel, debug GPU/session, or deploy the web app. Make sure to use this skill even if the user just says "meu servidor kaggle" or "a url do kaggle".
---

# Kaggle AI Server — Skill

## Visão geral

Projeto 100% gratuito: notebook Kaggle serve um LLM (default Qwen2.5-7B-Instruct GGUF Q4_K_M) via llama-server pré-compilado (dataset Kaggle) + tunnel Cloudflare, exposto como API OpenAI-compatible. Web app (HTML/JS puro) no GitHub Pages faz requisições e tem cards de sugestões de prompts.

## Arquivos-chave

- `server/kaggle_serve.ipynb` — notebook (usa dataset `alexandreev/llama-server-cuda-build-kaggle`).
- `app/index.html`, `app/style.css`, `app/app.js` — web app.
- `.github/workflows/pages.yml` — deploy Pages.
- `mcp-server/` — MCP server opcional.

## Tarefas comuns

### Trocar modelo
Edite a variável `MODEL` na célula 2 do notebook. Modelos compatíveis com 1 T4 (16GB): até ~7B em 4-bit (AWQ/GPTQ) ou 3B em fp16. Para 2 T4: até ~35B em 4-bit.

### URL do servidor muda a cada execução
Normal. Copie a nova URL e cole no app (ou use Gist token para publicação automática).

### Sessão Kaggle morreu
Re-rode o notebook. URL muda.

### Debug: vLLM não fica pronto
- Verifique internet ligada e GPU selecionada.
- Reduza `MAX_MODEL_LEN` (ex.: 2048) se OOM.
- Reduza `GPU_MEMORY_UTILIZATION` para 0.85.
- Confira logs da célula 3.

### Debug: tunnel não abre
- cloudflared pode demorar; aguarde mais.
- Tente re-rodar a célula 3.

### Deploy do web app
Push na `main` com mudanças em `app/` dispara o workflow. Ou `workflow_dispatch` manual.

### Adicionar novo card de sugestão
Edite `app/index.html` → seção `.cards`, adicione `<button class="card suggestion" data-prompt="...">`.

## Convenções
- Sem backend, sem auth de usuários.
- Histórico no localStorage.
- Modelo default sempre AWQ 4-bit para caber em 1 T4.