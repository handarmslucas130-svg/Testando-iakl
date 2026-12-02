# 🧠 Kaggle AI Server

Servidor de IA **100% gratuito** rodando no Kaggle (GPU gratuita) + web app para fazer requisições. Tudo versionado no GitHub para facilitar a configuração.

## Arquitetura

```
┌─────────────────────┐        Cloudflare tunnel        ┌──────────────────────┐
│  Kaggle Notebook    │  ─────────────────────────────▶ │  Web App (Pages)     │
│  vLLM + Qwen2.5-7B  │   https://xxxx.trycloudflare   │  chat + sugestões    │
└─────────────────────┘                                └──────────────────────┘
```

## Estrutura

- `server/kaggle_serve.ipynb` — notebook para rodar no Kaggle.
- `app/` — web app (HTML/JS puro) hospedado no GitHub Pages.
- `.github/workflows/pages.yml` — deploy automático do app.
- `mcp-server/` — MCP server opcional (expõe o modelo como ferramenta).
- `skill/` — skill customizada para o projeto.

## Quick start

### 1. Servidor (Kaggle)

1. Crie conta no Kaggle e verifique o telefone (necessário para GPU + internet).
2. Kaggle → **Create → Notebook → File → Import Notebook** → suba `server/kaggle_serve.ipynb`.
3. No painel direito: **Accelerator = GPU T4 x1** (ou x2), **Internet = On**.
4. Edite a célula de config (modelo, etc.) se quiser.
5. **Run All**. Aguarde ~5-8 min.
6. Copie a URL impressa: `https://xxxx.trycloudflare.com/v1`.

### 2. Web app

Opção A — GitHub Pages (recomendado):
1. Faça fork deste repo.
2. Settings → Pages → Source: **GitHub Actions**.
3. Push na `main` dispara o deploy. Acesse `https://<user>.github.io/<repo>/`.

Opção B — local:
```bash
cd app && python -m http.server 8080
```

### 3. Conectar

1. Abra o web app.
2. Cole a URL do servidor no card "Conectar ao servidor".
3. Use os **cards de sugestões** ou digite sua mensagem.

## Modelo default

`Qwen/Qwen2.5-7B-Instruct-AWQ` (4-bit, ~5GB, roda em 1 T4 de 16GB).

Para trocar, edite `MODEL` no notebook. Sugestões:
- Leve: `Qwen/Qwen2.5-3B-Instruct`
- Código: `Qwen/Qwen2.5-Coder-7B-Instruct-AWQ`
- Visão: `Qwen/Qwen2.5-VL-7B-Instruct-AWQ`

## Limitações (Kaggle)

- Sessão dura ~9-12h; depois re-rode o notebook (URL muda).
- 30h de GPU/semana (conta gratuita).
- URL do tunnel muda a cada execução.

## Dicas

- Use o token/Gist opcional no notebook para publicar a URL automaticamente e descobrir no app.
- Histórico de chat fica no `localStorage` do navegador.

## Licença

MIT. Modelos seguem suas próprias licenças (Qwen: Apache 2.0).