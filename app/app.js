const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// ---------- State ----------
const STORAGE_KEY = 'neon-ai-server-url';
const HISTORY_KEY = 'neon-ai-history';
const AGENT_KEY = 'neon-ai-agent';
const MODEL_KEY = 'neon-ai-model';

let serverUrl = localStorage.getItem(STORAGE_KEY) || '';
let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
let selectedAgent = localStorage.getItem(AGENT_KEY) || 'assistant';
let selectedModel = localStorage.getItem(MODEL_KEY) || '';
let isStreaming = false;
let attachments = []; // {name, type, content (text) or url (media)}
let mediaItems = [];

// ---------- Agents ----------
const AGENTS = [
  { id: 'assistant', name: 'Assistente', icon: '🤖', desc: 'Assistente geral, respostas claras e úteis.', color: '#00e5ff',
    system: 'Você é um assistente útil, claro e objetivo. Responda em português do Brasil.' },
  { id: 'coder', name: 'Programador', icon: '💻', desc: 'Código limpo, explicações técnicas.', color: '#7cff6b',
    system: 'Você é um engenheiro de software sênior. Forneça código correto, bem comentado e explicações técnicas em português.' },
  { id: 'translator', name: 'Tradutor', icon: '🌐', desc: 'Tradução natural entre idiomas.', color: '#ff3df2',
    system: 'Você é um tradutor profissional. Traduza com naturalidade, preservando tom e contexto.' },
  { id: 'summarizer', name: 'Resumidor', icon: '📝', desc: 'Resumos concisos em bullet points.', color: '#ffd166',
    system: 'Você resume textos em bullet points claros e concisos, em português.' },
  { id: 'creative', name: 'Criativo', icon: '✨', desc: 'Ideias, nomes, brainstorming.', color: '#a78bfa',
    system: 'Você é um brainstormer criativo. Gere ideias originais e variadas em português.' },
  { id: 'tutor', name: 'Tutor', icon: '🎓', desc: 'Explicações didáticas passo a passo.', color: '#f472b6',
    system: 'Você é um tutor didático. Explique passo a passo, com exemplos simples, em português.' },
];

// ---------- Elements ----------
const chat = $('#chat');
const input = $('#input');
const form = $('#inputForm');
const sendBtn = $('#sendBtn');
const serverUrlInput = $('#serverUrl');
const statusText = $('#statusText');
const agentBadge = $('#agentBadge');
const modelBadge = $('#modelBadge');
const attachmentsEl = $('#attachments');
const agentGrid = $('#agentGrid');
const mediaGrid = $('#mediaGrid');
const modelSelect = $('#modelSelect');

// ---------- Tabs ----------
function switchTab(name) {
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
  $$('.panel').forEach((p) => p.classList.toggle('active', p.id === 'tab-' + name));
}
$$('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

// ---------- Status ----------
function setStatus(msg, cls = '') {
  statusText.textContent = msg;
  statusText.className = 'hint ' + cls;
}

function saveUrl() {
  const v = serverUrlInput.value.trim().replace(/\/+$/, '');
  if (!v) { setStatus('URL vazia.', 'err'); return; }
  serverUrl = v;
  localStorage.setItem(STORAGE_KEY, serverUrl);
  setStatus('Conectado: ' + serverUrl, 'ok');
  refreshModels();
}
serverUrlInput.value = serverUrl;
if (serverUrl) { setStatus('Conectado: ' + serverUrl, 'ok'); }

$('#saveUrl').addEventListener('click', saveUrl);

// ---------- Models ----------
async function refreshModels() {
  if (!serverUrl) return;
  try {
    const res = await fetch(serverUrl + '/models');
    const json = await res.json();
    const ids = (json.data || []).map((m) => m.id);
    modelSelect.innerHTML = '';
    if (ids.length === 0) ids.push(selectedModel || 'default');
    ids.forEach((id) => {
      const opt = document.createElement('option');
      opt.value = id; opt.textContent = id;
      if (id === selectedModel) opt.selected = true;
      modelSelect.appendChild(opt);
    });
    if (!selectedModel && ids.length) { selectedModel = ids[0]; }
    modelSelect.value = selectedModel;
    modelBadge.textContent = 'modelo: ' + (selectedModel || ids[0]);
  } catch (e) {
    setStatus('Falha ao listar modelos: ' + e.message, 'err');
  }
}
modelSelect.addEventListener('change', () => {
  selectedModel = modelSelect.value;
  localStorage.setItem(MODEL_KEY, selectedModel);
  modelBadge.textContent = 'modelo: ' + selectedModel;
});
$('#refreshModels').addEventListener('click', refreshModels);

// ---------- Agents ----------
function renderAgents() {
  agentGrid.innerHTML = '';
  AGENTS.forEach((a) => {
    const card = document.createElement('div');
    card.className = 'agent-card' + (a.id === selectedAgent ? ' active' : '');
    card.innerHTML = `<div class="agent-icon">${a.icon}</div><div class="agent-name">${a.name}</div><div class="agent-desc">${a.desc}</div>`;
    card.addEventListener('click', () => selectAgent(a.id));
    agentGrid.appendChild(card);
  });
  updateAgentBadge();
}
function selectAgent(id) {
  selectedAgent = id;
  localStorage.setItem(AGENT_KEY, id);
  renderAgents();
  switchTab('chat');
}
function currentAgent() {
  return AGENTS.find((a) => a.id === selectedAgent) || AGENTS[0];
}
function updateAgentBadge() {
  agentBadge.textContent = currentAgent().name;
}
renderAgents();

// ---------- Chat ----------
function addMsg(role, text = '') {
  const div = document.createElement('div');
  div.className = 'msg ' + role;
  div.textContent = text;
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

function renderHistory() {
  chat.innerHTML = '';
  history.forEach((m) => { if (m.role !== 'system') addMsg(m.role, m.content); });
}
renderHistory();

function autoResize() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 160) + 'px';
}
input.addEventListener('input', autoResize);

// ---------- Attachments ----------
function renderAttachments() {
  attachmentsEl.innerHTML = '';
  attachments.forEach((a, i) => {
    const chip = document.createElement('div');
    chip.className = 'attachment-chip';
    chip.innerHTML = `${a.name} <button data-i="${i}">✕</button>`;
    chip.querySelector('button').addEventListener('click', () => {
      attachments.splice(i, 1);
      renderAttachments();
    });
    attachmentsEl.appendChild(chip);
  });
}

function addAttachment(att) {
  attachments.push(att);
  renderAttachments();
}

// ---------- Media ----------
const uploadZone = $('#uploadZone');
const mediaInput = $('#mediaInput');
const fileInput = $('#fileInput');

function handleFiles(files) {
  Array.from(files).forEach((file) => {
    if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      mediaItems.push({ name: file.name, type: file.type, url, file });
      renderMedia();
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        mediaItems.push({ name: file.name, type: file.type || 'text', content: e.target.result, file });
        renderMedia();
      };
      reader.readAsText(file);
    }
  });
}

function renderMedia() {
  mediaGrid.innerHTML = '';
  mediaItems.forEach((m, i) => {
    const item = document.createElement('div');
    item.className = 'media-item';
    let preview = '';
    if (m.type.startsWith('image/')) {
      preview = `<img src="${m.url}" alt="${m.name}" />`;
    } else if (m.type.startsWith('video/')) {
      preview = `<video src="${m.url}" muted></video>`;
    } else {
      preview = `<div style="height:140px;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:12px;padding:10px;text-align:center;">📄 ${m.name}</div>`;
    }
    item.innerHTML = `${preview}<div class="media-info"><span class="media-name" title="${m.name}">${m.name}</span><button data-i="${i}">Anexar</button></div>`;
    item.querySelector('button').addEventListener('click', () => attachMedia(m));
    mediaGrid.appendChild(item);
  });
}

function attachMedia(m) {
  if (m.type.startsWith('image/') || m.type.startsWith('video/')) {
    addAttachment({ name: m.name, type: m.type, url: m.url });
  } else {
    addAttachment({ name: m.name, type: 'text', content: m.content });
  }
  switchTab('chat');
}

mediaInput.addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
fileInput.addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });

uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', (e) => { e.preventDefault(); uploadZone.classList.remove('dragover'); handleFiles(e.dataTransfer.files); });

$('#attachBtn').addEventListener('click', () => fileInput.click());

// ---------- Send ----------
async function send(message) {
  if (!serverUrl) { setStatus('Configure a URL do servidor primeiro.', 'err'); switchTab('config'); return; }
  if (isStreaming) return;
  isStreaming = true;
  sendBtn.disabled = true;

  // Build user content with attachments
  let userContent = message;
  const textAtts = attachments.filter((a) => a.type === 'text' || !a.type.startsWith('image'));
  if (textAtts.length) {
    const parts = textAtts.map((a) => `--- Arquivo: ${a.name} ---\n${a.content || ''}`).join('\n\n');
    userContent = message + '\n\n' + parts;
  }
  const mediaAtts = attachments.filter((a) => a.type.startsWith('image') || a.type.startsWith('video'));
  if (mediaAtts.length) {
    userContent += '\n\n[Anexos de mídia: ' + mediaAtts.map((a) => a.name).join(', ') + ']';
  }

  addMsg('user', message + (attachments.length ? `  📎 (${attachments.length})` : ''));
  history.push({ role: 'user', content: userContent });

  const assistantDiv = addMsg('assistant', '');
  assistantDiv.classList.add('streaming');

  const agent = currentAgent();
  const messages = [{ role: 'system', content: agent.system }].concat(
    history.map((m) => ({ role: m.role, content: m.content }))
  );

  let full = '';
  try {
    const res = await fetch(serverUrl + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: selectedModel || 'default',
        messages,
        stream: true,
        temperature: 0.7,
        max_tokens: 1024,
      }),
    });

    if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + (await res.text()));

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') continue;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content;
          if (delta) {
            full += delta;
            assistantDiv.textContent = full;
            chat.scrollTop = chat.scrollHeight;
          }
        } catch (_) {}
      }
    }
  } catch (err) {
    assistantDiv.textContent = '❌ Erro: ' + err.message;
  } finally {
    assistantDiv.classList.remove('streaming');
    if (full) {
      history.push({ role: 'assistant', content: full });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    }
    attachments = [];
    renderAttachments();
    isStreaming = false;
    sendBtn.disabled = false;
    input.value = '';
    autoResize();
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text && attachments.length === 0) return;
  send(text || '(anexo)');
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});

// ---------- Config extras ----------
$('#clearHistory').addEventListener('click', () => {
  history = [];
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  setStatus('Histórico limpo.', 'ok');
});

// ---------- Init ----------
serverUrlInput.value = serverUrl;
if (serverUrl) refreshModels();
autoResize();