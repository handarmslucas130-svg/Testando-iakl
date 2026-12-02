import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

const url = process.env.KAGGLE_AI_URL || "";
const model = process.env.KAGGLE_AI_MODEL || "Qwen/Qwen2.5-7B-Instruct-AWQ";

const server = new Server(
  { name: "kaggle-ai-mcp", version: "0.1.0" },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: "chat",
      description: "Send a message to the Kaggle AI Server (OpenAI-compatible) and get a reply.",
      inputSchema: {
        type: "object",
        properties: {
          message: { type: "string", description: "User message" },
          system: { type: "string", description: "Optional system prompt" },
        },
        required: ["message"],
      },
    },
  ],
}));

const ChatArgs = z.object({ message: z.string(), system: z.string().optional() });

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  if (req.params.name !== "chat") throw new Error("Unknown tool");
  const { message, system } = ChatArgs.parse(req.params.arguments);
  if (!url) {
    return { content: [{ type: "text", text: "KAGGLE_AI_URL env var not set." }], isError: true };
  }
  const messages: { role: string; content: string }[] = [];
  if (system) messages.push({ role: "system", content: system });
  messages.push({ role: "user", content: message });

  const res = await fetch(url + "/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, stream: false, temperature: 0.7, max_tokens: 1024 }),
  });
  if (!res.ok) {
    const t = await res.text();
    return { content: [{ type: "text", text: `HTTP ${res.status}: ${t}` }], isError: true };
  }
  const json = (await res.json()) as { choices: { message: { content: string } }[] };
  return { content: [{ type: "text", text: json.choices[0].message.content }] };
});

const transport = new StdioServerTransport();
await server.connect(transport);