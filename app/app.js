/* ============================================================
   Neon AI · Chat — app logic (ChatGPT-inspired)
   ============================================================ */

// ---------- State ----------
const STORAGE_KEY = 'neon-ai-server-url';
const HISTORY_KEY = 'neon-ai-history';
const AGENT_KEY = 'neon-ai-agent';
const MODEL_KEY = 'neon-ai-model';

let serverUrl = localStorage.getItem(STORAGE_KEY) || '';
let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
let selectedAgent = localStorage.getItem(AGENT_KEY) || 'assistant';
let selectedModel = localStorage.getItem(MODEL_KEY) || '';
let models = JSON.parse(localStorage.getItem('neon-ai-models') || 'null');
if (!Array.isArray(models) || models.length === 0) {
  models = [{ id: 'm0', name: selectedModel || 'Qwen2.5-7B-Instruct', url: serverUrl || '' }];
  localStorage.setItem('neon-ai-models', JSON.stringify(models));
}
if (!models.some((m) => m.id === selectedModel)) selectedModel = models[0].id;
let isStreaming = false;
let abortController = null;
let attachments = [];
let mediaItems = [];

// ---------- Agents ----------
const AGENTS = [
  { id: 'assistant', name: 'Assistente geral', icon: '✦', desc: 'Respostas claras e úteis',
    system: 'Você é um assistente útil, claro e objetivo. Responda em português do Brasil.' },
  { id: 'coder', name: 'Programador', icon: '⌘', desc: 'Código e técnica',
    system: 'Você é um engenheiro de software sênior. Forneça código correto, bem comentado e explicações técnicas em português.' },
  { id: 'translator', name: 'Tradutor', icon: '🌐', desc: 'Tradução natural',
    system: 'Você é um tradutor profissional. Traduza com naturalidade, preservando tom e contexto.' },
  { id: 'summarizer', name: 'Resumidor', icon: '¶', desc: 'Resumos concisos',
    system: 'Você resume textos em bullet points claros e concisos, em português.' },
  { id: 'creative', name: 'Criativo', icon: '✧', desc: 'Ideias e brainstorm',
    system: 'Você é um brainstormer criativo. Gere ideias originais e variadas em português.' },
  { id: 'tutor', name: 'Tutor', icon: '◎', desc: 'Explicações didáticas',
    system: 'Você é um tutor didático. Explique passo a passo, com exemplos simples, em português.' },
];

// ---------- Elements ----------
const $ = (sel) => document.querySelector(sel);
const chat = $('#chat');
const input = $('#input');
const form = $('#inputForm');
const sendBtn = $('#sendBtn');
const stopBtn = $('#stopBtn');
const serverUrlInput = $('#serverUrl');
const statusText = $('#statusText');
const modelBadge = null;
const attachmentsEl = $('#attachments');
const agentList = $('#agentList');
const historyList = $('#historyList');
const modelSelect = $('#modelSelect');
const modelSelect2 = $('#modelSelect2');
const sidebar = $('#sidebar');
const sidebarOverlay = $('#sidebarOverlay');
const hamburgerBtn = $('#hamburgerBtn');

// ---------- Helpers ----------
function setStatus(msg, cls = '') {
  statusText.textContent = msg;
  statusText.className = 'hint ' + cls;
}

function setStreamingUI(on) {
  isStreaming = on;
  sendBtn.disabled = on;
  stopBtn.classList.toggle('hidden', !on);
  input.disabled = on;
}

function openSidebar() {
  sidebar.classList.add('open');
  sidebarOverlay.classList.add('show');
}
function closeSidebar() {
  sidebar.classList.remove('open');
  sidebarOverlay.classList.remove('show');
}

// ---------- Status / Config ----------
function saveUrl() {
  const v = serverUrlInput.value.trim().replace(/\/+$/, '');
  if (!v) { setStatus('URL vazia.', 'err'); return; }
  serverUrl = v;
  localStorage.setItem(STORAGE_KEY, serverUrl);
  setStatus('Conectado: ' + serverUrl, 'ok');
  refreshModels();
}
serverUrlInput.value = serverUrl;
if (serverUrl) setStatus('Conectado: ' + serverUrl, 'ok');

// ---------- Modals ----------
function openModal(name) {
  const el = document.getElementById('modal' + name.charAt(0).toUpperCase() + name.slice(1));
  if (el) el.classList.remove('hidden');
}
function closeModal(name) {
  const el = document.getElementById('modal' + name.charAt(0).toUpperCase() + name.slice(1));
  if (el) el.classList.add('hidden');
}
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { openModal(b.dataset.open); closeSidebar(); }));
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => closeModal(b.dataset.close)));
document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) m.classList.add('hidden'); }));

// ---------- Models ----------
function activeModel() { return models.find((m) => m.id === selectedModel) || models[0]; }

function populateSelects() {
  [modelSelect, modelSelect2].forEach((sel) => {
    if (!sel) return;
    sel.innerHTML = '';
    models.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id; opt.textContent = m.name;
      if (m.id === selectedModel) opt.selected = true;
      sel.appendChild(opt);
    });
    sel.value = selectedModel;
  });
}

async function refreshModels() {
  const m = activeModel();
  if (!m || !m.url) { setStatus('Modelo sem URL configurada.', 'err'); return; }
  serverUrl = m.url;
  localStorage.setItem(STORAGE_KEY, serverUrl);
  serverUrlInput.value = serverUrl;
  try {
    const res = await fetch(serverUrl + '/models');
    const json = await res.json();
    const ids = (json.data || []).map((x) => x.id);
    setStatus('Conectado: ' + serverUrl + (ids.length ? ' · ' + ids[0] : ''), 'ok');
  } catch (e) {
    setStatus('Falha ao conectar: ' + e.message, 'err');
  }
}

function syncModel(value) {
  selectedModel = value;
  localStorage.setItem(MODEL_KEY, selectedModel);
  populateSelects();
  const m = activeModel();
  if (m && m.url) serverUrl = m.url;
  localStorage.setItem(STORAGE_KEY, serverUrl);
  serverUrlInput.value = serverUrl;
}

// ---------- Models list (config) ----------
function renderModelsList() {
  const el = $('#modelsList');
  if (!el) return;
  el.innerHTML = '';
  models.forEach((m) => {
    const row = document.createElement('div');
    row.className = 'model-row';
    row.innerHTML = `<span class="model-row-name">${m.name}</span><span class="model-row-url">${m.url || 'sem URL'}</span><button title="Remover">✕</button>`;
    row.querySelector('button').addEventListener('click', () => {
      if (models.length <= 1) return;
      models = models.filter((x) => x.id !== m.id);
      if (selectedModel === m.id) selectedModel = models[0].id;
      localStorage.setItem('neon-ai-models', JSON.stringify(models));
      localStorage.setItem(MODEL_KEY, selectedModel);
      populateSelects();
      renderModelsList();
      syncModel(selectedModel);
    });
    el.appendChild(row);
  });
}

$('#addModelBtn').addEventListener('click', () => {
  const name = $('#newModelName').value.trim();
  const url = $('#newModelUrl').value.trim().replace(/\/+$/, '');
  if (!name) { setStatus('Informe o nome do modelo.', 'err'); return; }
  const id = 'm' + Date.now();
  models.push({ id, name, url });
  localStorage.setItem('neon-ai-models', JSON.stringify(models));
  $('#newModelName').value = '';
  $('#newModelUrl').value = '';
  renderModelsList();
  populateSelects();
});

if (modelSelect) modelSelect.addEventListener('change', (e) => syncModel(e.target.value));
if (modelSelect2) modelSelect2.addEventListener('change', (e) => syncModel(e.target.value));
$('#refreshModels').addEventListener('click', refreshModels);
$('#saveUrl').addEventListener('click', saveUrl);

// ---------- Suggested free models ----------
const SUGGESTED_MODELS = [
  'Qwen/Qwen2.5-7B-Instruct',
  'Qwen/Qwen2.5-3B-Instruct',
  'Qwen/Qwen2.5-1.5B-Instruct',
  'meta-llama/Llama-3.1-8B-Instruct',
  'meta-llama/Llama-3.2-3B-Instruct',
  'mistralai/Mistral-7B-Instruct-v0.3',
  'google/gemma-2-9b-it',
  'google/gemma-2-2b-it',
  'microsoft/Phi-3.5-mini-instruct',
  'deepseek-ai/DeepSeek-R1-Distill-Qwen-7B',
  'HuggingFaceH4/zephyr-7b-beta',
  'tiiuae/falcon-7b-instruct',
];

function renderSuggestedModels() {
  const el = $('#suggestedModels');
  if (!el) return;
  el.innerHTML = '';
  SUGGESTED_MODELS.forEach((name) => {
    const item = document.createElement('div');
    item.className = 'suggested-item';
    item.innerHTML = `<span class="plus">+</span> ${name}`;
    item.addEventListener('click', () => {
      if (models.some((m) => m.name === name)) return;
      const id = 'm' + Date.now() + Math.random().toString(36).slice(2, 6);
      models.push({ id, name, url: '' });
      localStorage.setItem('neon-ai-models', JSON.stringify(models));
      renderModelsList();
      populateSelects();
    });
    el.appendChild(item);
  });
}

// ---------- Agents ----------
function renderAgents() {
  agentList.innerHTML = '';
  AGENTS.forEach((a) => {
    const item = document.createElement('div');
    item.className = 'agent-item' + (a.id === selectedAgent ? ' active' : '');
    item.innerHTML = `${a.icon} ${a.name}`;
    item.title = a.desc;
    item.addEventListener('click', () => { selectAgent(a.id); closeSidebar(); });
    agentList.appendChild(item);
  });
}
function selectAgent(id) {
  selectedAgent = id;
  localStorage.setItem(AGENT_KEY, id);
  renderAgents();
}
function currentAgent() { return AGENTS.find((a) => a.id === selectedAgent) || AGENTS[0]; }
renderAgents();

// ---------- History list ----------
function renderHistoryList() {
  historyList.innerHTML = '';
  const users = history.filter((m) => m.role === 'user').slice(-20).reverse();
  users.forEach((m) => {
    const item = document.createElement('div');
    item.className = 'history-item';
    item.textContent = m.content.slice(0, 46) || 'Novo chat';
    historyList.appendChild(item);
  });
}

// ---------- Chat ----------
function addMsg(role, text = '') {
  const div = document.createElement('div');
  div.className = 'msg ' + role;
  if (role === 'user') {
    div.innerHTML = `<span class="msg-inner"></span>`;
    div.querySelector('.msg-inner').textContent = text;
  } else {
    div.textContent = text;
  }
  chat.appendChild(div);
  chat.scrollTop = chat.scrollHeight;
  return div;
}

function renderHistory() {
  chat.innerHTML = '';
  history.forEach((m) => { if (m.role !== 'system') addMsg(m.role, m.content); });
  renderHistoryList();
}
renderHistory();

function autoResize() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 200) + 'px';
}
input.addEventListener('input', autoResize);

// ---------- Attachments ----------
function renderAttachments() {
  attachmentsEl.innerHTML = '';
  attachments.forEach((a, i) => {
    const chip = document.createElement('div');
    chip.className = 'attachment-chip';
    chip.innerHTML = `${a.name} <button data-i="${i}" aria-label="Remover">✕</button>`;
    chip.querySelector('button').addEventListener('click', () => {
      attachments.splice(i, 1);
      renderAttachments();
    });
    attachmentsEl.appendChild(chip);
  });
}
function addAttachment(att) { attachments.push(att); renderAttachments(); }

// ---------- Media ----------
const uploadZone = $('#uploadZone');
const mediaInput = $('#mediaInput');
const fileInput = $('#fileInput');
const mediaGrid = $('#mediaGrid');

function handleFiles(files) {
  Array.from(files).forEach((file) => {
    if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
      const url = URL.createObjectURL(file);
      mediaItems.push({ name: file.name, type: file.type, url });
      renderMedia();
    } else {
      const reader = new FileReader();
      reader.onload = (e) => {
        mediaItems.push({ name: file.name, type: file.type || 'text', content: e.target.result });
        renderMedia();
      };
      reader.readAsText(file);
    }
  });
}

function renderMedia() {
  mediaGrid.innerHTML = '';
  mediaItems.forEach((m) => {
    const item = document.createElement('div');
    item.className = 'media-item';
    let preview = '';
    if (m.type.startsWith('image/')) preview = `<img src="${m.url}" alt="${m.name}" loading="lazy" />`;
    else if (m.type.startsWith('video/')) preview = `<video src="${m.url}" muted playsinline></video>`;
    else preview = `<div style="height:110px;display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:12px;padding:10px;text-align:center;">📄 ${m.name}</div>`;
    item.innerHTML = `${preview}<div class="media-info"><span class="media-name" title="${m.name}">${m.name}</span><button>Anexar</button></div>`;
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
  closeModal('media');
}

mediaInput.addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
fileInput.addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
uploadZone.addEventListener('dragover', (e) => { e.preventDefault(); uploadZone.classList.add('dragover'); });
uploadZone.addEventListener('dragleave', () => uploadZone.classList.remove('dragover'));
uploadZone.addEventListener('drop', (e) => { e.preventDefault(); uploadZone.classList.remove('dragover'); handleFiles(e.dataTransfer.files); });
$('#attachBtn').addEventListener('click', () => fileInput.click());

// ---------- Send / Stop ----------
async function send(message) {
  if (!serverUrl) { setStatus('Configure a URL do servidor primeiro.', 'err'); openModal('config'); return; }
  if (isStreaming) return;

  abortController = new AbortController();
  setStreamingUI(true);

  let userContent = message;
  const textAtts = attachments.filter((a) => a.type === 'text' || !(a.type || '').startsWith('image'));
  if (textAtts.length) {
    const parts = textAtts.map((a) => `--- Arquivo: ${a.name} ---\n${a.content || ''}`).join('\n\n');
    userContent = message + '\n\n' + parts;
  }
  const mediaAtts = attachments.filter((a) => (a.type || '').startsWith('image') || (a.type || '').startsWith('video'));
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
        model: (activeModel() && activeModel().name) || 'default',
        messages,
        stream: true,
        temperature: 0.7,
        max_tokens: 1024,
      }),
      signal: abortController.signal,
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
    if (err.name === 'AbortError') {
      assistantDiv.textContent = (full || '') + '\n\n⏹ Interrompido pelo usuário.';
    } else {
      assistantDiv.textContent = '❌ Erro: ' + err.message;
    }
  } finally {
    assistantDiv.classList.remove('streaming');
    if (full) {
      history.push({ role: 'assistant', content: full });
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
      renderHistoryList();
    }
    attachments = [];
    renderAttachments();
    abortController = null;
    setStreamingUI(false);
    input.value = '';
    autoResize();
    input.focus();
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

stopBtn.addEventListener('click', () => {
  if (abortController) abortController.abort();
});

// ---------- Config extras ----------
$('#clearHistory').addEventListener('click', () => {
  history = [];
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  renderHistoryList();
  setStatus('Histórico limpo.', 'ok');
});

$('#newChatBtn').addEventListener('click', () => {
  history = [];
  localStorage.removeItem(HISTORY_KEY);
  renderHistory();
  renderHistoryList();
  input.focus();
  closeSidebar();
});

// sidebar mobile
hamburgerBtn.addEventListener('click', openSidebar);
sidebarOverlay.addEventListener('click', closeSidebar);

// ---------- Init ----------
populateSelects();
renderModelsList();
renderSuggestedModels();
const am = activeModel();
if (am && am.url) serverUrl = am.url;
serverUrlInput.value = serverUrl;
if (serverUrl) refreshModels();
autoResize();