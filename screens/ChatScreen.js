import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Animated,
  Easing, StatusBar, Platform, Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import ChatBubble from '../components/ChatBubble';
import TypingIndicator from '../components/TypingIndicator';
import ChatInput from '../components/ChatInput';
import CameraScreen from './CameraScreen';
import { API_KEY, CHAT_MODEL, IMAGE_MODEL } from '../config';

// ── API keys ─────────────────────────────────────────────────────────────────
const API_KEYS = API_KEY.split(',').filter(k => k.trim());
let _keyIndex = 0;
const getKey = () => {
  if (!API_KEYS.length) throw new Error('No API keys configured.');
  const k = API_KEYS[_keyIndex % API_KEYS.length].trim();
  _keyIndex++;
  return k;
};

// ── unique id — uses timestamp base to survive hot reloads ──────────────────
let _id = Date.now();
const uid = () => { _id += 1; return _id; };

// ── sleep ────────────────────────────────────────────────────────────────────
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── streaming fetch with 429 retry ──────────────────────────────────────────
async function* streamChat(messages, model) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getKey()}`,
          'HTTP-Referer': 'http://localhost:8081',
          'X-Title': 'Clinx AI',
        },
        body: JSON.stringify({ model, messages, stream: true, max_tokens: 1024 }),
      });

      if (res.status === 429) {
        if (attempt < 3) { await sleep(6000 * (attempt + 1)); continue; }
        throw new Error('Rate limit — please wait a moment and try again.');
      }
      if (!res.ok) {
        const e = await res.json().catch(() => ({}));
        console.error('API error response:', JSON.stringify(e));
        throw new Error(e?.error?.message || `API error ${res.status}`);
      }

      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6).trim();
          if (raw === '[DONE]') return;
          try {
            const chunk = JSON.parse(raw);
            const content = chunk.choices?.[0]?.delta?.content;
            if (content) yield content;
          } catch {}
        }
      }
      return;
    } catch (err) {
      if (attempt === 3) throw err;
      await sleep(6000 * (attempt + 1));
    }
  }
}

// ── component ────────────────────────────────────────────────────────────────
const ChatScreen = () => {
  const [messages, setMessages] = useState(() => [
    { id: uid(), text: "Hello! I'm Clinx AI, your AI Medical Assistant. How can I help you today?", isUser: false },
  ]);
  const [isTyping, setIsTyping]   = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const scrollRef  = useRef(null);
  const headerGlow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(headerGlow, { toValue: 1, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(headerGlow, { toValue: 0, duration: 2000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages, isTyping]);

  // ── add a streaming AI reply ───────────────────────────────────────────────
  const streamReply = async (msgs, model) => {
    const aiId = uid();
    setMessages((prev) => [...prev, { id: aiId, text: '', isUser: false }]);
    setIsTyping(false);
    let acc = '';
    try {
      for await (const chunk of streamChat(msgs, model)) {
        acc += chunk;
        setMessages((prev) => prev.map((m) => m.id === aiId ? { ...m, text: acc } : m));
      }
    } catch (err) {
      setMessages((prev) => prev.map((m) => m.id === aiId ? { ...m, text: err.message } : m));
    }
  };

  // ── text chat ──────────────────────────────────────────────────────────────
  const handleSendMessage = async (text) => {
    setMessages((prev) => [...prev, { id: uid(), text, isUser: true }]);
    setIsTyping(true);
    await streamReply([
      {
        role: 'system',
        content: `You are Clinx AI, a medicine-only assistant. You ONLY answer questions about medicines, drugs, tablets, capsules, dosages, side effects, drug interactions, contraindications, and pharmaceutical information.

If the user asks about ANYTHING other than medicine or drugs, respond with exactly: "I can only help with medicine-related questions. Please ask me about a medicine, drug, dosage, or side effects."

For medicine queries provide: generic name, brand names, dosage, uses, side effects, contraindications, and precautions. Always advise consulting a healthcare professional.`,
      },
      { role: 'user', content: text },
    ], CHAT_MODEL);
  };

  // ── camera / barcode ───────────────────────────────────────────────────────
  const handleScanComplete = async (data, type) => {
    setShowCamera(false);
    if (type === 'tablet-analysis' || type === 'tablet-error') {
      setMessages((prev) => [
        ...prev,
        { id: uid(), text: '📷 Captured tablet image for analysis', isUser: true },
        { id: uid(), text: data, isUser: false },
      ]);
    } else {
      setMessages((prev) => [...prev, { id: uid(), text: `📦 Scanned barcode: ${data}`, isUser: true }]);
      setIsTyping(true);
      await streamReply([
        { role: 'system', content: 'You are a medicine identification assistant. Given a barcode value, identify the medicine and provide: name, dosage, uses, side effects, precautions.' },
        { role: 'user', content: `Medicine barcode scanned: ${data}. Identify and provide full specifications.` },
      ], CHAT_MODEL);
    }
  };

  // ── image upload / paste / drag-drop ──────────────────────────────────────
  const handleImageAnalyze = async (base64, extraText) => {
    setMessages((prev) => [...prev, {
      id: uid(),
      text: extraText ? `📎 "${extraText}"` : '📎 Analyzing uploaded image...',
      isUser: true,
    }]);
    setIsTyping(true);
    const prompt = extraText ||
      `Identify this medicine and explain:
1. Medicine name
2. What is it used for (purpose)
Keep it brief and concise.`;
    await streamReply([
      { role: 'user', content: [
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } },
        { type: 'text', text: prompt },
      ]},
    ], CHAT_MODEL);
  };

  return (
    <View style={s.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0A0F1C" />

      {/* Background */}
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient colors={['#0A0F1C', '#0D1526', '#0A0F1C']} style={{ flex: 1 }}>
          <Animated.View style={[s.glow1, { opacity: Animated.multiply(headerGlow, 0.3) }]} />
          <Animated.View style={[s.glow2, { opacity: Animated.multiply(headerGlow, 0.2) }]} />
        </LinearGradient>
      </View>

      {/* Header */}
      <View style={s.header}>
        <View style={s.headerInner}>
          <View style={s.logoRow}>
            <LinearGradient colors={['#6366F1', '#8B5CF6']} style={s.logoCircle}>
              <Text style={{ fontSize: 22 }}>🧬</Text>
            </LinearGradient>
            <View style={{ marginLeft: 12 }}>
              <Text style={s.appName}>Clinx AI</Text>
              <Text style={s.subtitle}>AI Medical Assistant</Text>
            </View>
          </View>
          <View style={s.badge}>
            <View style={s.dot} />
            <Text style={s.badgeText}>Online</Text>
          </View>
        </View>
        <View style={s.headerBorder} />
      </View>

      {/* Chat */}
      <View style={s.chatBox}>
        <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={s.chatContent} showsVerticalScrollIndicator={false}>
          {messages.map((m) => (
            <ChatBubble key={m.id} message={m.text} isUser={m.isUser} />
          ))}
          {isTyping && <TypingIndicator />}
          <View style={{ height: 16 }} />
        </ScrollView>
      </View>

      {/* Input */}
      <View style={s.inputBar}>
        <ChatInput
          onSendMessage={handleSendMessage}
          onScanPress={() => setShowCamera(true)}
          onImageAnalyze={handleImageAnalyze}
        />
      </View>

      {/* Camera modal */}
      <Modal visible={showCamera} animationType="slide" statusBarTranslucent>
        <CameraScreen onClose={() => setShowCamera(false)} onScanComplete={handleScanComplete} />
      </Modal>
    </View>
  );
};

const s = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#0A0F1C', alignItems: 'center' },
  glow1:       { position: 'absolute', top: -100, right: -100, width: 300, height: 300, borderRadius: 150, backgroundColor: '#1E90FF' },
  glow2:       { position: 'absolute', bottom: 100, left: -50, width: 200, height: 200, borderRadius: 100, backgroundColor: '#00D4FF' },
  header:      { zIndex: 10, paddingTop: Platform.OS === 'ios' ? 50 : 30, backgroundColor: 'rgba(10,15,28,0.95)', width: '100%' },
  headerInner: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, maxWidth: 600, alignSelf: 'center', width: '100%' },
  logoRow:     { flexDirection: 'row', alignItems: 'center' },
  logoCircle:  { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  appName:     { fontSize: 22, fontWeight: 'bold', color: '#fff', letterSpacing: 0.5 },
  subtitle:    { fontSize: 12, color: 'rgba(0,212,255,0.8)', marginTop: 2 },
  badge:       { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(0,212,255,0.1)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(0,212,255,0.2)' },
  dot:         { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00FF88', marginRight: 6 },
  badgeText:   { color: '#00FF88', fontSize: 11, fontWeight: '600' },
  headerBorder:{ height: 1, backgroundColor: 'rgba(30,144,255,0.2)', maxWidth: 600, alignSelf: 'center', width: '100%' },
  chatBox:     { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center', zIndex: 1, paddingHorizontal: 8 },
  chatContent: { paddingTop: 12, paddingBottom: 12, paddingHorizontal: 8, flexGrow: 1 },
  inputBar:    { zIndex: 10, backgroundColor: 'rgba(10,15,28,0.95)', borderTopWidth: 1, borderTopColor: 'rgba(30,144,255,0.1)', maxWidth: 600, alignSelf: 'center', width: '100%' },
});

export default ChatScreen;
