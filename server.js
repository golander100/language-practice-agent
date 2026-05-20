import express from 'express';
import multer from 'multer';
import { OpenAI } from 'openai';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';

dotenv.config();

const app = express();
const upload = multer({ storage: multer.memoryStorage() });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// In-memory conversation history per session
const sessions = {};

// ── POST /api/transcribe ────────────────────────────────────────────────────
// Converts recorded voice (webm) → text using Whisper
app.post('/api/transcribe', upload.single('audio'), async (req, res) => {
  try {
    const tmpPath = `/tmp/lingua_${Date.now()}.webm`;
    fs.writeFileSync(tmpPath, req.file.buffer);

    const transcription = await openai.audio.transcriptions.create({
      file: fs.createReadStream(tmpPath),
      model: 'whisper-1',
      language: req.body.languageCode || undefined,
    });

    fs.unlinkSync(tmpPath);
    res.json({ text: transcription.text });
  } catch (err) {
    console.error('[transcribe]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/chat ──────────────────────────────────────────────────────────
// Language coaching conversation via GPT-4o
app.post('/api/chat', async (req, res) => {
  try {
    const { sessionId, message, targetLanguage, level } = req.body;

    if (!sessions[sessionId]) sessions[sessionId] = [];

    const systemPrompt = `You are LinguaAI, a warm and encouraging language tutor helping the user practice ${targetLanguage} at a ${level} level.

Your rules:
1. Respond PRIMARILY in ${targetLanguage} to immerse the user in the language.
2. Keep responses concise and conversational (2–4 sentences).
3. If the user makes a grammar or vocabulary mistake, gently correct it in parentheses like: (Correction: ...) and continue naturally.
4. If the user writes in English, mirror back in both English and ${targetLanguage} to help them understand.
5. Always end with a follow-up question to keep the conversation going.
6. Beginner level → simple vocabulary, short sentences, lots of encouragement.
7. Intermediate level → richer vocabulary, idioms, more nuanced corrections.
8. Never make the user feel embarrassed about mistakes — celebrate their effort.`;

    const history = sessions[sessionId];
    const messages = [
      { role: 'system', content: systemPrompt },
      ...history,
      { role: 'user', content: message },
    ];

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      messages,
      max_tokens: 320,
      temperature: 0.75,
    });

    const reply = completion.choices[0].message.content;

    // Keep last 20 turns (10 exchanges) in memory
    history.push({ role: 'user', content: message });
    history.push({ role: 'assistant', content: reply });
    if (history.length > 20) history.splice(0, history.length - 20);

    res.json({ reply });
  } catch (err) {
    console.error('[chat]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/speak ─────────────────────────────────────────────────────────
// Converts text → speech using OpenAI TTS (ChatGPT voices)
app.post('/api/speak', async (req, res) => {
  try {
    const { text, voice = 'nova' } = req.body;

    const mp3 = await openai.audio.speech.create({
      model: 'tts-1',
      voice, // alloy | echo | fable | onyx | nova | shimmer
      input: text,
    });

    const buffer = Buffer.from(await mp3.arrayBuffer());
    res.set('Content-Type', 'audio/mpeg');
    res.send(buffer);
  } catch (err) {
    console.error('[speak]', err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🌍 LinguaAI — Language Practice Agent`);
  console.log(`   Running at: http://localhost:${PORT}\n`);
});
