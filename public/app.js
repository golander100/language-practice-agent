/* ── State ───────────────────────────────────────────────── */
const state = {
  language:      null,
  level:         null,
  sessionId:     crypto.randomUUID(),
  mediaRecorder: null,
  isRecording:   false,
  audioChunks:   [],
  isSpeaking:    false,
};

const GREETINGS = {
  Spanish:          '¡Hola! Soy LinguaAI, tu tutor de español. 😊 Let\'s start! ¿Cómo te llamas? (What\'s your name?)',
  French:           'Bonjour! Je suis LinguaAI, votre tuteur de français. 😊 Commençons! Comment vous appelez-vous? (What\'s your name?)',
  German:           'Hallo! Ich bin LinguaAI, dein Deutschlehrer. 😊 Los geht\'s! Wie heißen Sie? (What\'s your name?)',
  Japanese:         'こんにちは！私はLinguaAI、あなたの日本語の先生です。😊 始めましょう！お名前は何ですか？(What\'s your name?)',
  Italian:          'Ciao! Sono LinguaAI, il tuo tutor di italiano. 😊 Iniziamo! Come si chiama? (What\'s your name?)',
  Portuguese:       'Olá! Sou LinguaAI, seu tutor de português. 😊 Vamos começar! Como você se chama? (What\'s your name?)',
  'Mandarin Chinese':'你好！我是LinguaAI，你的中文老师。😊 让我们开始吧！你叫什么名字？(What\'s your name?)',
  Arabic:           'مرحبا! أنا LinguaAI، معلمك للغة العربية. 😊 هيا نبدأ! ما اسمك؟ (What\'s your name?)',
};

const LANG_CODES = {
  Spanish: 'es', French: 'fr', German: 'de', Japanese: 'ja',
  Italian: 'it', Portuguese: 'pt', 'Mandarin Chinese': 'zh', Arabic: 'ar',
};

/* ── Setup Screen ────────────────────────────────────────── */
document.querySelectorAll('.lang-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.language = btn.dataset.lang;
    updateStartBtn();
  });
});

document.querySelectorAll('.level-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.level-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.level = btn.dataset.level;
    updateStartBtn();
  });
});

function updateStartBtn() {
  document.getElementById('start-btn').disabled = !(state.language && state.level);
}

document.getElementById('start-btn').addEventListener('click', startSession);

function startSession() {
  // Switch screens
  document.getElementById('setup-screen').classList.remove('active');
  const chatScreen = document.getElementById('chat-screen');
  chatScreen.style.display = 'flex';
  chatScreen.classList.add('active');

  // Update header badges
  document.getElementById('header-lang').textContent  = state.language;
  document.getElementById('header-level').textContent = state.level;

  // Welcome message
  const greeting = GREETINGS[state.language] ||
    `Hello! I'm LinguaAI, your ${state.language} tutor. 😊 What's your name?`;
  document.getElementById('welcome-msg').textContent = greeting;

  speak(greeting);
}

/* ── Back / Clear ────────────────────────────────────────── */
document.getElementById('back-btn').addEventListener('click', () => {
  document.getElementById('chat-screen').classList.remove('active');
  document.getElementById('setup-screen').classList.add('active');
  state.sessionId = crypto.randomUUID();
});

document.getElementById('clear-btn').addEventListener('click', () => {
  state.sessionId = crypto.randomUUID();
  const msgs = document.getElementById('chat-messages');
  // Remove all rows except the first (welcome)
  [...msgs.children].slice(1).forEach(el => el.remove());
  setStatus('Conversation cleared. Ready!');
});

/* ── Chat ────────────────────────────────────────────────── */
document.getElementById('send-btn').addEventListener('click', sendTyped);
document.getElementById('text-input').addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendTyped(); }
});

function sendTyped() {
  const input = document.getElementById('text-input');
  const text  = input.value.trim();
  if (!text) return;
  input.value = '';
  chat(text);
}

async function chat(userText) {
  appendBubble('user', userText);
  setStatus('LinguaAI is thinking…');

  const typingRow = appendTyping();

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId:      state.sessionId,
        message:        userText,
        targetLanguage: state.language,
        level:          state.level,
      }),
    });

    const { reply, error } = await res.json();
    typingRow.remove();

    if (error) throw new Error(error);

    appendBubble('ai', reply);
    setStatus('Speaking…');
    await speak(reply);
    setStatus('Ready — type a message or press 🎤 to speak');
  } catch (err) {
    typingRow.remove();
    appendBubble('ai', `⚠️ Something went wrong: ${err.message}. Please check your API key.`);
    setStatus('Error. Please try again.');
  }
}

/* ── DOM helpers ─────────────────────────────────────────── */
function appendBubble(role, text) {
  const msgs = document.getElementById('chat-messages');

  const row    = document.createElement('div');
  row.className = `message-row${role === 'user' ? ' user-row' : ''}`;

  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = role === 'ai' ? '🤖' : '👤';

  const bubble = document.createElement('div');
  bubble.className = `bubble ${role === 'ai' ? 'ai-bubble' : 'user-bubble'}`;
  bubble.textContent = text;

  if (role === 'ai') { row.appendChild(avatar); row.appendChild(bubble); }
  else               { row.appendChild(bubble); row.appendChild(avatar); }

  msgs.appendChild(row);
  msgs.scrollTop = msgs.scrollHeight;
}

function appendTyping() {
  const msgs = document.getElementById('chat-messages');
  const row  = document.createElement('div');
  row.className = 'message-row';

  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = '🤖';

  const ind = document.createElement('div');
  ind.className = 'typing-indicator';
  ind.innerHTML = '<span></span><span></span><span></span>';

  row.appendChild(avatar);
  row.appendChild(ind);
  msgs.appendChild(row);
  msgs.scrollTop = msgs.scrollHeight;
  return row;
}

function setStatus(msg) {
  document.getElementById('status-bar').textContent = msg;
}

/* ── Text-to-Speech (OpenAI TTS / ChatGPT voices) ────────── */
async function speak(text) {
  try {
    const res = await fetch('/api/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, voice: 'nova' }),
    });
    if (!res.ok) return;

    const blob  = await res.blob();
    const url   = URL.createObjectURL(blob);
    const audio = new Audio(url);

    await new Promise(resolve => {
      audio.onended = resolve;
      audio.onerror = resolve;
      audio.play().catch(resolve);
    });

    URL.revokeObjectURL(url);
  } catch (err) {
    console.warn('TTS unavailable:', err.message);
  }
}

/* ── Speech-to-Text (Whisper via mic) ────────────────────── */
const micBtn = document.getElementById('mic-btn');

micBtn.addEventListener('click', () => {
  state.isRecording ? stopRecording() : startRecording();
});

async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    state.audioChunks  = [];
    state.mediaRecorder = new MediaRecorder(stream);

    state.mediaRecorder.ondataavailable = e => {
      if (e.data.size > 0) state.audioChunks.push(e.data);
    };

    state.mediaRecorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      const blob = new Blob(state.audioChunks, { type: 'audio/webm' });
      await transcribeAudio(blob);
    };

    state.mediaRecorder.start();
    state.isRecording = true;
    micBtn.classList.add('recording');
    micBtn.textContent = '⏹';
    setStatus('🔴 Recording… click ⏹ to stop (max 30 s)');

    // Auto-stop after 30 s
    setTimeout(() => { if (state.isRecording) stopRecording(); }, 30_000);
  } catch {
    setStatus('❌ Microphone access denied — please allow mic permissions.');
  }
}

function stopRecording() {
  if (!state.isRecording) return;
  state.mediaRecorder.stop();
  state.isRecording = false;
  micBtn.classList.remove('recording');
  micBtn.textContent = '🎤';
  setStatus('Processing audio…');
}

async function transcribeAudio(blob) {
  const preview = document.getElementById('transcript-preview');
  preview.textContent = '🎙 Transcribing…';
  preview.classList.remove('hidden');

  try {
    const formData = new FormData();
    formData.append('audio', blob, 'recording.webm');
    formData.append('languageCode', LANG_CODES[state.language] ?? '');

    const res  = await fetch('/api/transcribe', { method: 'POST', body: formData });
    const data = await res.json();

    if (data.text?.trim()) {
      preview.textContent = `"${data.text}"`;
      await chat(data.text);
    } else {
      preview.textContent = '⚠️ No speech detected — please try again.';
      setStatus('Ready');
    }
  } catch {
    preview.textContent = '❌ Transcription failed.';
    setStatus('Error. Please try again.');
  }

  setTimeout(() => preview.classList.add('hidden'), 3500);
}
