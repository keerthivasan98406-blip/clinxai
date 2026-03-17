import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated, Linking, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

// SECURITY: API keys loaded from environment variables via expo-constants
const API_KEYS = (Constants.expoConfig?.extra?.apiKeys || '').split(',').filter(k => k.trim());
let _camKeyIdx = 0;
const getKey = () => {
  if (!API_KEYS.length) throw new Error('No API keys configured. Set OPENROUTER_API_KEYS in .env file.');
  const k = API_KEYS[_camKeyIdx % API_KEYS.length].trim();
  _camKeyIdx++;
  return k;
};
const IMG_MODEL  = 'google/gemini-2.5-pro-preview';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function analyzeImage(base64, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${getKey()}`,
          'HTTP-Referer': 'http://localhost:8081',
          'X-Title': 'Clinx AI',
        },
        body: JSON.stringify({
          model: IMG_MODEL,
          max_tokens: 1024,
          messages: [{
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64}` } },
              { type: 'text', text: 'You are a medicine identification expert. Analyze this image. Identify: 1) Medicine name (brand & generic), 2) Manufacturer, 3) Dosage & usage, 4) Side effects, 5) Precautions. Read any visible text or barcodes. If you cannot identify it, say so clearly.' },
            ],
          }],
        }),
      });
      if (res.status === 429 && i < retries - 1) { await sleep(4000 * (i + 1)); continue; }
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `API error ${res.status}`);
      return data.choices?.[0]?.message?.content || 'Could not analyze. Please try again.';
    } catch (err) {
      if (i === retries - 1) throw err;
      await sleep(4000 * (i + 1));
    }
  }
  throw new Error('Rate limit — please wait and try again.');
}

// ── Web camera ───────────────────────────────────────────────────────────────
const WebCamera = ({ onClose, onScanComplete }) => {
  const videoRef  = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady]           = useState(false);
  const [error, setError]           = useState(null);
  const [isAnalyzing, setAnalyzing] = useState(false);
  const [preview, setPreview]       = useState(null);

  useEffect(() => { startCam(); return () => stopCam(); }, []);

  const startCam = async () => {
    setError(null); setPreview(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        videoRef.current.onloadedmetadata = () => setReady(true);
      }
    } catch {
      setError('Camera access denied. Please allow camera permission in your browser.');
    }
  };

  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const capture = async () => {
    if (!videoRef.current || !canvasRef.current || isAnalyzing) return;
    setAnalyzing(true);
    try {
      const v = videoRef.current, c = canvasRef.current;
      c.width = v.videoWidth || 640; c.height = v.videoHeight || 480;
      c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL('image/jpeg', 0.85);
      setPreview(dataUrl);
      stopCam();
      const result = await analyzeImage(dataUrl.split(',')[1]);
      onScanComplete(result, 'tablet-analysis');
    } catch (err) {
      onScanComplete('Error: ' + err.message, 'tablet-error');
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <View style={s.container}>
      <LinearGradient colors={['#0A0F1C', '#0D1526', '#0A0F1C']} style={StyleSheet.absoluteFill} />
      <View style={s.header}>
        <TouchableOpacity style={s.hBtn} onPress={() => { stopCam(); onClose(); }}>
          <Ionicons name="close" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={s.hTitle}>Scan Medicine / Tablet</Text>
        <View style={s.hBtn} />
      </View>

      {error ? (
        <View style={s.center}>
          <Ionicons name="camera-off-outline" size={64} color="#6366F1" />
          <Text style={s.permTitle}>Camera Error</Text>
          <Text style={s.permText}>{error}</Text>
          <TouchableOpacity onPress={startCam}>
            <LinearGradient colors={['#6366F1', '#8B5CF6']} style={s.btnGrad}>
              <Text style={s.btnText}>Try Again</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={s.webWrap}>
          <View style={s.videoBox}>
            {preview
              ? <img src={preview} alt="captured" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 16 }} />
              : <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 16, display: 'block' }} />
            }
            <canvas ref={canvasRef} style={{ display: 'none' }} />
            <View style={s.frameOverlay} pointerEvents="none">
              <View style={[s.corner, s.tl]} /><View style={[s.corner, s.tr]} />
              <View style={[s.corner, s.bl]} /><View style={[s.corner, s.br]} />
            </View>
          </View>

          <Text style={s.hint}>
            {isAnalyzing ? '🔍 Identifying medicine...' : 'Point camera at tablet, pill, or medicine packet'}
          </Text>

          {!preview && (
            <TouchableOpacity
              onPress={capture}
              disabled={!ready || isAnalyzing}
              style={[s.capBtn, (!ready || isAnalyzing) && { opacity: 0.5 }]}
            >
              <LinearGradient colors={isAnalyzing ? ['#4a4a6a','#3a3a5a'] : ['#00D4FF','#6366F1']} style={s.capGrad}>
                <Ionicons name="camera" size={26} color="#fff" />
                <Text style={s.capText}>{isAnalyzing ? 'Analyzing...' : 'Capture & Identify'}</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}
          {preview && isAnalyzing && (
            <View style={s.analyzingBox}>
              <Text style={s.analyzingText}>🔍 Identifying medicine...</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
};

// ── Native camera ────────────────────────────────────────────────────────────
let CameraView, useCameraPermissions;
try {
  const ec = require('expo-camera');
  CameraView = ec.CameraView;
  useCameraPermissions = ec.useCameraPermissions;
} catch {}

const NativeCamera = ({ onClose, onScanComplete }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned]     = useState(false);
  const [isAnalyzing, setAnalyzing] = useState(false);
  const [mode, setMode]           = useState('barcode');
  const scanLine = useRef(new Animated.Value(0)).current;
  const camRef   = useRef(null);

  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(scanLine, { toValue: 1, duration: 2000, useNativeDriver: true }),
      Animated.timing(scanLine, { toValue: 0, duration: 2000, useNativeDriver: true }),
    ]));
    a.start(); return () => a.stop();
  }, []);

  const onBarcode = ({ type, data }) => {
    if (!scanned && mode === 'barcode') { setScanned(true); onScanComplete(data, type); }
  };

  const captureTablet = async () => {
    if (!camRef.current || isAnalyzing) return;
    setAnalyzing(true);
    try {
      const photo = await camRef.current.takePictureAsync({ base64: true, quality: 0.8 });
      const result = await analyzeImage(photo.base64);
      onScanComplete(result, 'tablet-analysis');
    } catch (err) {
      onScanComplete('Error: ' + err.message, 'tablet-error');
    } finally { setAnalyzing(false); }
  };

  if (!permission) return (
    <View style={s.container}>
      <LinearGradient colors={['#0A0F1C','#0D1526','#0A0F1C']} style={s.bg}>
        <View style={s.center}><Text style={{ color: '#fff' }}>Loading camera...</Text></View>
      </LinearGradient>
    </View>
  );

  if (!permission.granted) return (
    <View style={s.container}>
      <LinearGradient colors={['#0A0F1C','#0D1526','#0A0F1C']} style={s.bg}>
        <View style={s.center}>
          <Ionicons name="camera-outline" size={64} color="#6366F1" />
          <Text style={s.permTitle}>Camera Access Required</Text>
          <Text style={s.permText}>We need camera permission to scan medicine packets.</Text>
          <TouchableOpacity onPress={requestPermission}>
            <LinearGradient colors={['#6366F1','#8B5CF6']} style={s.btnGrad}>
              <Text style={s.btnText}>Grant Permission</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity style={{ padding: 10 }} onPress={() => Linking.openSettings()}>
            <Text style={{ color: '#6366F1', fontSize: 14 }}>Open Settings</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
      <TouchableOpacity style={s.closeBtn} onPress={onClose}>
        <Ionicons name="close" size={28} color="#fff" />
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={s.container}>
      <CameraView ref={camRef} style={{ flex: 1 }} facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr','ean13','ean8','upc_a','upc_e','code128','code39'] }}
        onBarcodeScanned={mode === 'barcode' && !scanned ? onBarcode : undefined}
      >
        <LinearGradient colors={['transparent','rgba(10,15,28,0.8)','transparent']} style={{ flex: 1 }}>
          <View style={s.header}>
            <TouchableOpacity style={s.hBtn} onPress={onClose}><Ionicons name="close" size={24} color="#fff" /></TouchableOpacity>
            <Text style={s.hTitle}>{mode === 'barcode' ? 'Scan Medicine' : 'Capture Tablet'}</Text>
            <TouchableOpacity style={s.hBtn} onPress={() => { setMode(mode === 'barcode' ? 'tablet' : 'barcode'); setScanned(false); }}>
              <Ionicons name={mode === 'barcode' ? 'camera' : 'barcode'} size={24} color="#fff" />
            </TouchableOpacity>
          </View>

          <View style={s.scanArea}>
            {mode === 'barcode' ? (
              <View style={s.scanFrame}>
                <View style={[s.corner,s.tl]}/><View style={[s.corner,s.tr]}/>
                <View style={[s.corner,s.bl]}/><View style={[s.corner,s.br]}/>
                <Animated.View style={[s.scanLine, { transform: [{ translateY: scanLine.interpolate({ inputRange:[0,1], outputRange:[0,200] }) }] }]} />
              </View>
            ) : (
              <View style={s.tabletFrame}>
                <View style={[s.corner,s.tl]}/><View style={[s.corner,s.tr]}/>
                <View style={[s.corner,s.bl]}/><View style={[s.corner,s.br]}/>
                <Ionicons name="medical" size={48} color="rgba(99,102,241,0.5)" />
              </View>
            )}
            <Text style={s.hint}>{mode === 'barcode' ? 'Position barcode in frame' : 'Show tablet clearly in frame'}</Text>
          </View>

          <View style={s.footer}>
            {scanned && mode === 'barcode' && (
              <TouchableOpacity onPress={() => setScanned(false)}>
                <LinearGradient colors={['#6366F1','#8B5CF6']} style={s.btnGrad}><Text style={s.btnText}>Scan Again</Text></LinearGradient>
              </TouchableOpacity>
            )}
            {mode === 'tablet' && (
              <TouchableOpacity onPress={captureTablet} disabled={isAnalyzing}>
                <LinearGradient colors={isAnalyzing ? ['#6366F1','#8B5CF6'] : ['#00D4FF','#6366F1']} style={s.capGrad}>
                  <Ionicons name="camera" size={28} color="#fff" />
                  <Text style={s.capText}>{isAnalyzing ? 'Analyzing...' : 'Capture & Identify'}</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </CameraView>
    </View>
  );
};

// ── export ───────────────────────────────────────────────────────────────────
const CameraScreen = (props) =>
  Platform.OS === 'web' ? <WebCamera {...props} /> : <NativeCamera {...props} />;

export default CameraScreen;

const s = StyleSheet.create({
  container:    { flex: 1, backgroundColor: '#0A0F1C' },
  bg:           { flex: 1 },
  center:       { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  header:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 50, paddingBottom: 20 },
  hBtn:         { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  hTitle:       { color: '#fff', fontSize: 20, fontWeight: '600' },
  permTitle:    { color: '#fff', fontSize: 22, fontWeight: 'bold', marginBottom: 12, textAlign: 'center', marginTop: 20 },
  permText:     { color: 'rgba(255,255,255,0.7)', fontSize: 14, textAlign: 'center', marginBottom: 24, lineHeight: 22 },
  btnGrad:      { paddingVertical: 14, paddingHorizontal: 32, borderRadius: 25 },
  btnText:      { color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  closeBtn:     { position: 'absolute', top: 50, right: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
  scanArea:     { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  scanFrame:    { width: 280, height: 200, position: 'relative' },
  tabletFrame:  { width: 200, height: 200, backgroundColor: 'rgba(99,102,241,0.1)', borderRadius: 100, justifyContent: 'center', alignItems: 'center', borderWidth: 2, borderColor: 'rgba(99,102,241,0.3)', borderStyle: 'dashed', position: 'relative' },
  corner:       { position: 'absolute', width: 30, height: 30, borderColor: '#6366F1' },
  tl:           { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3 },
  tr:           { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3 },
  bl:           { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3 },
  br:           { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3 },
  scanLine:     { position: 'absolute', left: 10, right: 10, height: 2, backgroundColor: '#6366F1' },
  hint:         { color: 'rgba(255,255,255,0.8)', fontSize: 14, textAlign: 'center', marginTop: 24, paddingHorizontal: 20 },
  footer:       { paddingHorizontal: 20, paddingBottom: 50, alignItems: 'center' },
  capBtn:       { marginTop: 20 },
  capGrad:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, paddingHorizontal: 24, borderRadius: 30, gap: 10 },
  capText:      { color: '#fff', fontSize: 16, fontWeight: '600' },
  // web
  webWrap:      { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingBottom: 40 },
  videoBox:     { width: '100%', maxWidth: 560, height: 360, borderRadius: 16, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(99,102,241,0.4)', position: 'relative', backgroundColor: '#000' },
  frameOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  analyzingBox: { marginTop: 20, paddingVertical: 12, paddingHorizontal: 24, backgroundColor: 'rgba(99,102,241,0.2)', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(99,102,241,0.4)' },
  analyzingText:{ color: '#fff', fontSize: 15, fontWeight: '600' },
});
