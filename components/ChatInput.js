import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Platform,
  Image,
  Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

const showComingSoon = () => {
  if (Platform.OS === 'web') {
    window.alert('🚀 Coming Soon!\nThis feature will be available in the next update.');
  } else {
    Alert.alert('Coming Soon', 'This feature will be available in the next update.', [{ text: 'OK' }]);
  }
};

const ChatInput = ({ onSendMessage, onScanPress, onImageAnalyze }) => {
  const [message, setMessage] = useState('');
  const [pendingImage, setPendingImage] = useState(null); // { base64, preview }
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);
  const sendButtonScale = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.5, duration: 1500, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  // ── Web-only: paste listener ──────────────────────────────────────────────
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          readImageFile(file);
          break;
        }
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, []);

  const readImageFile = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const base64 = dataUrl.split(',')[1];
      setPendingImage({ base64, preview: dataUrl, name: file.name || 'image' });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file && file.type.startsWith('image/')) readImageFile(file);
    e.target.value = '';
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file && file.type.startsWith('image/')) readImageFile(file);
  };

  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  const handleSend = () => {
    if (pendingImage) {
      onImageAnalyze(pendingImage.base64, message.trim());
      setPendingImage(null);
      setMessage('');
      return;
    }
    if (message.trim()) {
      Animated.sequence([
        Animated.timing(sendButtonScale, { toValue: 0.8, duration: 100, useNativeDriver: true }),
        Animated.timing(sendButtonScale, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start();
      onSendMessage(message);
      setMessage('');
    }
  };

  const canSend = !!pendingImage || !!message.trim();

  return (
    <View style={styles.container}>
      {/* Hidden file input for web */}
      {Platform.OS === 'web' && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      )}

      {/* Drag & Drop zone — only shown on web */}
      {Platform.OS === 'web' && (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            zIndex: isDragging ? 999 : -1,
            background: isDragging ? 'rgba(99,102,241,0.15)' : 'transparent',
            border: isDragging ? '3px dashed #6366F1' : 'none',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            pointerEvents: isDragging ? 'all' : 'none',
            transition: 'all 0.2s',
          }}
        >
          {isDragging && (
            <div style={{ color: '#fff', fontSize: 22, fontWeight: 600, textAlign: 'center' }}>
              📷 Drop image to analyze
            </div>
          )}
        </div>
      )}

      {/* Pending image preview */}
      {pendingImage && (
        <View style={styles.previewRow}>
          <Image source={{ uri: pendingImage.preview }} style={styles.previewThumb} />
          <Text style={styles.previewName} numberOfLines={1}>{pendingImage.name}</Text>
          <TouchableOpacity onPress={() => setPendingImage(null)} style={styles.removeBtn}>
            <Ionicons name="close-circle" size={20} color="rgba(255,100,100,0.9)" />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.inputWrapper}>
        {/* Camera button */}
        <TouchableOpacity style={styles.iconButton} onPress={showComingSoon}>
          <LinearGradient colors={['rgba(99,102,241,0.3)', 'rgba(139,92,246,0.1)']} style={styles.iconGradient}>
            <Ionicons name="camera" size={20} color="#6366F1" />
          </LinearGradient>
        </TouchableOpacity>

        {/* File upload button (web only) */}
        {Platform.OS === 'web' && (
          <TouchableOpacity style={styles.iconButton} onPress={() => fileInputRef.current?.click()}>
            <LinearGradient colors={['rgba(0,212,255,0.2)', 'rgba(99,102,241,0.1)']} style={styles.iconGradient}>
              <Ionicons name="image-outline" size={20} color="#00D4FF" />
            </LinearGradient>
          </TouchableOpacity>
        )}

        <View style={styles.inputContainer}>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder={pendingImage ? 'Add a question about this image (optional)...' : 'Ask about medicines, side effects, dosage...'}
            placeholderTextColor="rgba(232,244,253,0.5)"
            value={message}
            onChangeText={setMessage}
            multiline={false}
            maxLength={500}
            onSubmitEditing={handleSend}
            returnKeyType="send"
          />
          <View style={styles.inputBorder} />
        </View>

        <Animated.View style={{ transform: [{ scale: sendButtonScale }] }}>
          <TouchableOpacity style={styles.sendButton} onPress={handleSend} disabled={!canSend}>
            <LinearGradient
              colors={canSend ? ['#6366F1', '#8B5CF6'] : ['#3a4a5e', '#2a3a4e']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.sendButtonGradient}
            >
              <Animated.View style={[styles.sendGlow, { opacity: canSend ? glowAnim : 0 }]} />
              <Text style={styles.sendIcon}>➤</Text>
            </LinearGradient>
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Web hint */}
      {Platform.OS === 'web' && !pendingImage && (
        <Text style={styles.hint}>📎 Upload image · Drag & drop · Ctrl+V paste</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 30 : 10,
  },
  previewRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(99,102,241,0.15)',
    borderRadius: 12, padding: 8, marginBottom: 8,
    borderWidth: 1, borderColor: 'rgba(99,102,241,0.3)',
  },
  previewThumb: { width: 44, height: 44, borderRadius: 8, marginRight: 10 },
  previewName: { flex: 1, color: '#E8F4FD', fontSize: 13 },
  removeBtn: { padding: 4 },
  inputWrapper: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  iconButton: { borderRadius: 14, overflow: 'hidden' },
  iconGradient: {
    width: 46, height: 46, justifyContent: 'center', alignItems: 'center',
    borderRadius: 14, borderWidth: 1, borderColor: 'rgba(30,144,255,0.3)',
  },
  inputContainer: { flex: 1, borderRadius: 24, overflow: 'hidden', position: 'relative' },
  input: {
    backgroundColor: 'rgba(20,30,50,0.8)',
    borderRadius: 24, borderWidth: 1, borderColor: 'rgba(30,144,255,0.2)',
    color: '#E8F4FD', fontSize: 15,
    paddingVertical: 14, paddingHorizontal: 18,
    maxHeight: 100, minHeight: 48,
  },
  inputBorder: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: 2,
    backgroundColor: 'rgba(30,144,255,0.1)',
    borderBottomLeftRadius: 24, borderBottomRightRadius: 24,
  },
  sendButton: { borderRadius: 24, overflow: 'hidden' },
  sendButtonGradient: {
    width: 48, height: 48, justifyContent: 'center', alignItems: 'center',
    borderRadius: 24, position: 'relative',
  },
  sendGlow: {
    position: 'absolute', top: -5, left: -5, right: -5, bottom: -5,
    borderRadius: 30, backgroundColor: 'transparent',
    borderWidth: 2, borderColor: 'rgba(0,212,255,0.5)',
  },
  sendIcon: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  hint: {
    color: 'rgba(255,255,255,0.3)', fontSize: 11,
    textAlign: 'center', marginTop: 6,
  },
});

export default ChatInput;
