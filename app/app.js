const $ = (sel) => document.querySelector(sel);
const chat = $('#chat');
const input = $('#input');
const form = $('#inputForm');
const sendBtn = $('#sendBtn');
const serverUrlInput = $('#serverUrl');
const statusText = $('#statusText');
const setupCard = $('#setupCard');

const STORAGE_KEY = 'kaggle-ai-server-url';
const HISTORY_KEY = 'kaggle-ai-history';

let serverUrl = localStorage.getItem(STORAGE_KEY) || '';
let history = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
let isStreaming = false;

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
}
serverUrlInput.value = serverUrl;
if (serverUrl) setStatus('Conectado: ' + serverUrl, 'ok');

$('#saveUrl').addEventListener('click', saveUrl);

// Cards de sugestão
document.querySelectorAll('.suggestion').forEach((btn) => {
  btn.addEventListener('click', () => {
    input.value = btn.dataset.prompt;
    input.focus();
    autoResize();
  });
});

// Config toggle
$('#settingsBtn').addEventListener('click', () => {
  setupCard.style.display = setupCard.style.display === 'none' ? '' : 'none';
});

function autoResize() {
  input.style.height = 'auto';
  input.style.height = Math.min(input.scrollHeight, 160) + 'px';
}
input.addEventListener('input', autoResize);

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
  history.forEach((m) => addMsg(m.role, m.content));
}
renderHistory();

async function send(message) {
  if (!serverUrl) { setStatus('Configure a URL do servidor primeiro.', 'err'); setupCard.style.display = ''; return; }
  if (isStreaming) return;
  isStreaming = true;
  sendBtn.disabled = true;

  addMsg('user', message);
  history.push({ role: 'user', content: message });
  const assistantDiv = addMsg('assistant', '');
  assistantDiv.classList.add('streaming');

  let full = '';
  try {
    const res = await fetch(serverUrl + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'Qwen/Qwen2.5-7B-Instruct-AWQ',
        messages: history.map((m) => ({ role: m.role, content: m.content })),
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
    isStreaming = false;
    sendBtn.disabled = false;
    input.value = '';
    autoResize();
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  send(text);
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    form.requestSubmit();
  }
});