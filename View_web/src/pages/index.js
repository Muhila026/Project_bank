"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import Head from "next/head";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";
const RECOGNIZE_INTERVAL_MS = 600;   // poll backend every 600ms
const TOAST_DURATION_MS     = 4000;  // greeting toast display duration
const GREETED_COOLDOWN_MS   = 15000; // don't re-greet same person within 15s
const THRESHOLD             = 0.6;

// ── Small helper icons (inline SVG to avoid any import issues) ────────────
const Icon = {
  Eye:      () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>,
  Terminal: () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>,
  Cpu:      () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/><line x1="20" y1="9" x2="23" y2="9"/><line x1="20" y1="14" x2="23" y2="14"/><line x1="1" y1="9" x2="4" y2="9"/><line x1="1" y1="14" x2="4" y2="14"/></svg>,
  User:     () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>,
  Volume:   () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 010 7.07"/><path d="M19.07 4.93a10 10 0 010 14.14"/></svg>,
  Shield:   () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>,
  Zap:      () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
};

// ── Speech synthesis ──────────────────────────────────────────────
const speak = (text) => {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt       = new SpeechSynthesisUtterance(text);
  utt.rate        = 0.9;
  utt.pitch       = 1.05;
  utt.volume      = 1;
  utt.lang        = "en-US";
  // Try to pick a natural-sounding voice
  const voices    = window.speechSynthesis.getVoices();
  const preferred = voices.find(v => v.lang === "en-US" && v.name.includes("Google")) ||
                    voices.find(v => v.lang === "en-US") ||
                    voices[0];
  if (preferred) utt.voice = preferred;
  window.speechSynthesis.speak(utt);
};

export default function ViewPanel() {
  // Camera
  const videoRef     = useRef(null);
  const canvasRef    = useRef(null);
  const overlayRef   = useRef(null);
  const streamRef    = useRef(null);
  const intervalRef  = useRef(null);

  // State
  const [camActive,     setCamActive]     = useState(false);
  const [camError,      setCamError]      = useState("");
  const [fps,           setFps]           = useState(0);
  const [facesCount,    setFacesCount]    = useState(0);
  const [frameCount,    setFrameCount]    = useState(0);
  const [lastMatch,     setLastMatch]     = useState(null);       // {name, dist, time}
  const [toasts,        setToasts]        = useState([]);          // [{id, name, exiting}]
  const [bboxes,        setBboxes]        = useState([]);          // [{x,y,w,h,label,matched}]
  const [cliLogs,       setCliLogs]       = useState([]);
  const [dlibScore,     setDlibScore]     = useState("—");
  const [backendOnline, setBackendOnline] = useState(false);
  const [videoSize,     setVideoSize]     = useState({ w: 640, h: 480 });
  const [isSpeechReady, setIsSpeechReady] = useState(false);

  // Track greeted users to avoid spamming
  const greetedMap = useRef({});   // { user_name: timestamp }

  // FPS tracking
  const fpsRef      = useRef({ count: 0, lastTime: Date.now() });

  // ── Push CLI log ─────────────────────────────────────────────────
  const pushLog = useCallback((text, type = "info") => {
    const ts = new Date().toISOString().substring(11, 23);
    setCliLogs(prev => {
      const next = [...prev, { id: Date.now() + Math.random(), ts, text, type }];
      return next.slice(-80);   // keep last 80 lines
    });
  }, []);

  // ── Init speech voices (Chrome lazy-loads them) ──────────────────
  useEffect(() => {
    if (typeof window === "undefined") return;
    const load = () => setIsSpeechReady(true);
    window.speechSynthesis.onvoiceschanged = load;
    if (window.speechSynthesis.getVoices().length > 0) load();
  }, []);

  // ── SSE log stream ───────────────────────────────────────────────
  useEffect(() => {
    let es;
    const connect = () => {
      try {
        es = new EventSource(`${API}/stream/logs`);
        es.onopen    = () => setBackendOnline(true);
        es.onmessage = (e) => pushLog(e.data, "stream");
        es.onerror   = () => {
          setBackendOnline(false);
          es.close();
          setTimeout(connect, 5000);
        };
      } catch {
        pushLog("Backend offline — start backend/start.bat", "error");
      }
    };
    connect();
    return () => { if (es) es.close(); };
  }, [pushLog]);

  // ── FPS counter ─────────────────────────────────────────────────
  useEffect(() => {
    const timer = setInterval(() => {
      const now     = Date.now();
      const elapsed = (now - fpsRef.current.lastTime) / 1000;
      setFps(Math.round(fpsRef.current.count / elapsed));
      fpsRef.current.count    = 0;
      fpsRef.current.lastTime = now;
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // ── Start camera ─────────────────────────────────────────────────
  const startCamera = async () => {
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current          = stream;
        videoRef.current.onloadedmetadata = () => {
          const { videoWidth: w, videoHeight: h } = videoRef.current;
          setVideoSize({ w, h });
          pushLog(`Camera initialised — ${w}×${h} @ stream ready`, "success");
        };
      }
      setCamActive(true);
      pushLog("Camera stream started — initialising recognition loop...", "system");
    } catch (err) {
      setCamError("Camera access denied or not found. Check permissions.");
      pushLog(`Camera error: ${err.message}`, "error");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setCamActive(false);
    setBboxes([]);
    pushLog("Camera stream stopped.", "system");
  };

  // ── Capture frame → send to backend ────────────────────────────
  const captureAndRecognize = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (video.readyState < 2) return;

    const ctx = canvas.getContext("2d");
    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    ctx.drawImage(video, 0, 0);

    fpsRef.current.count++;
    setFrameCount(c => c + 1);

    const b64 = canvas.toDataURL("image/jpeg", 0.75);

    try {
      const res  = await fetch(`${API}/recognize`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ image_base64: b64 }),
      });
      if (!res.ok) return;
      const data = await res.json();

      setBackendOnline(true);
      setFacesCount(data.faces_detected || 0);

      // Update dlib score display (first 8 floats)
      if (data.dlib_score && data.dlib_score !== "[]") {
        try {
          const vec = JSON.parse(data.dlib_score);
          setDlibScore(vec.slice(0, 8).map(v => v.toFixed(4)).join(", ") + "...");
        } catch { /**/ }
      } else {
        setDlibScore("—");
      }

      // Update bounding boxes
      if (data.bounding_boxes) {
        setBboxes(data.bounding_boxes);
        drawOverlay(data.bounding_boxes, data);
      }

      // Handle recognition match
      if (data.recognized && data.user_name) {
        const now     = Date.now();
        const lastGreeted = greetedMap.current[data.user_name] || 0;
        if (now - lastGreeted > GREETED_COOLDOWN_MS) {
          greetedMap.current[data.user_name] = now;
          const greetMsg = `Welcome, ${data.user_name}`;
          setLastMatch({ name: data.user_name, dist: data.distance, time: new Date().toLocaleTimeString() });
          showToast(data.user_name);
          speak(greetMsg);
          pushLog(`MATCH CONFIRMED — "${data.user_name}" (dist: ${data.distance?.toFixed(4)}) → TTS: "${greetMsg}"`, "success");
        }
      }

      if (data.faces_detected > 0) {
        pushLog(
          `Frame #${frameCount} — ${data.faces_detected} face(s) detected — ${data.recognized ? `MATCHED: ${data.user_name}` : "NO MATCH (dist:" + data.distance?.toFixed(4) + ")"}`,
          data.recognized ? "success" : "info"
        );
      }

    } catch {
      setBackendOnline(false);
    }
  }, [frameCount, pushLog]);

  // ── Draw bounding boxes on overlay canvas ────────────────────────
  const drawOverlay = (boxes, data) => {
    const canvas = overlayRef.current;
    if (!canvas) return;
    const ctx    = canvas.getContext("2d");
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    boxes.forEach(box => {
      const matched = box.matched;
      const color   = matched ? "#10b981" : "#ef4444";
      const shadow  = matched ? "rgba(16,185,129,0.6)" : "rgba(239,68,68,0.5)";

      // Bounding box
      ctx.shadowColor = shadow;
      ctx.shadowBlur  = 16;
      ctx.strokeStyle = color;
      ctx.lineWidth   = 2.5;
      ctx.beginPath();
      ctx.rect(box.x, box.y, box.w, box.h);
      ctx.stroke();
      ctx.shadowBlur  = 0;

      // Corner accents
      const cs = 14;
      ctx.lineWidth = 3;
      [[box.x, box.y, cs, cs], [box.x + box.w - cs, box.y, -cs, cs],
       [box.x, box.y + box.h - cs, cs, -cs], [box.x + box.w - cs, box.y + box.h - cs, -cs, -cs]
      ].forEach(([x, y, dx, dy]) => {
        ctx.beginPath();
        ctx.moveTo(x, y + dy);
        ctx.lineTo(x, y);
        ctx.lineTo(x + dx, y);
        ctx.stroke();
      });

      // Label background
      const label    = box.label || "Unknown";
      const distText = box.distance != null ? ` [${box.distance.toFixed(3)}]` : "";
      const fullLabel = label + distText;

      ctx.font         = "bold 13px 'JetBrains Mono', monospace";
      const tw         = ctx.measureText(fullLabel).width + 16;
      const lh         = 22;
      const lx         = box.x;
      const ly         = box.y > lh + 4 ? box.y - lh - 4 : box.y + box.h + 4;

      ctx.fillStyle    = matched ? "rgba(5,46,22,0.92)" : "rgba(69,10,10,0.92)";
      ctx.beginPath();
      ctx.roundRect(lx, ly, tw, lh, 6);
      ctx.fill();

      ctx.strokeStyle  = color;
      ctx.lineWidth    = 1;
      ctx.stroke();

      ctx.fillStyle    = matched ? "#6ee7b7" : "#fca5a5";
      ctx.fillText(fullLabel, lx + 8, ly + 15);
    });
  };

  // ── Toast management ─────────────────────────────────────────────
  const showToast = (name) => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, name, exiting: false }]);
    setTimeout(() => {
      setToasts(prev => prev.map(t => t.id === id ? { ...t, exiting: true } : t));
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 600);
    }, TOAST_DURATION_MS);
  };

  // ── Start/stop recognition loop when camera toggled ──────────────
  useEffect(() => {
    if (camActive) {
      intervalRef.current = setInterval(captureAndRecognize, RECOGNIZE_INTERVAL_MS);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [camActive, captureAndRecognize]);

  // ── Sync overlay canvas size with video ──────────────────────────
  useEffect(() => {
    if (overlayRef.current) {
      overlayRef.current.width  = videoSize.w;
      overlayRef.current.height = videoSize.h;
    }
  }, [videoSize]);

  // ── Auto-scroll CLI terminal ─────────────────────────────────────
  const termRef = useRef(null);
  useEffect(() => {
    if (termRef.current) {
      termRef.current.scrollTop = termRef.current.scrollHeight;
    }
  }, [cliLogs]);

  // ── Log type → style ────────────────────────────────────────────
  const logStyle = (type) => {
    switch (type) {
      case "success": return "text-emerald-400 border-l-2 border-emerald-500/60 pl-3";
      case "error":   return "text-red-400 border-l-2 border-red-500/60 pl-3";
      case "system":  return "text-amber-300 border-l-2 border-amber-500/40 pl-3";
      case "stream":  return "text-cyan-300/80 border-l-2 border-cyan-800 pl-3";
      default:        return "text-slate-400 border-l-2 border-slate-700 pl-3";
    }
  };

  return (
    <>
      <Head>
        <title>View Panel | AI Face Recognition & Greeting System</title>
        <meta name="description" content="Real-time face recognition monitoring, live camera feed, CLI terminal, and automated audio greetings." />
      </Head>

      {/* ── Full screen layout ───────────────────────────────────────── */}
      <div className="flex flex-col h-screen overflow-hidden tech-grid">

        {/* ── Header bar ──────────────────────────────────────────────── */}
        <header className="flex-shrink-0 glass border-b border-[rgba(6,182,212,0.15)] rounded-none px-6 py-3 flex items-center justify-between z-20">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center p-1.5 shadow-lg shadow-cyan-500/20">
              <Icon.Eye />
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-tight">Dlib View Panel</h1>
              <p className="text-[10px] text-cyan-400 font-mono tracking-widest uppercase">Real-Time Monitoring</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Stats */}
            <div className="hidden md:flex items-center gap-6">
              <div className="text-center">
                <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">FPS</div>
                <div className="font-mono font-bold text-cyan-400 text-sm">{camActive ? fps : "—"}</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Faces</div>
                <div className="font-mono font-bold text-violet-400 text-sm">{facesCount}</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">Frames</div>
                <div className="font-mono font-bold text-slate-300 text-sm">{frameCount}</div>
              </div>
            </div>

            {/* Backend status */}
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[11px] font-mono border ${
              backendOnline
                ? "border-emerald-500/30 bg-emerald-950/30 text-emerald-400"
                : "border-red-500/30 bg-red-950/30 text-red-400"
            }`}>
              <span className={`w-2 h-2 rounded-full pulse-dot ${backendOnline ? "bg-emerald-400 text-emerald-400" : "bg-red-400 text-red-400"}`}></span>
              {backendOnline ? "Backend ONLINE" : "Backend OFFLINE"}
            </div>

            {/* Admin link */}
            <a
              href="http://localhost:3000"
              target="_blank"
              rel="noreferrer"
              className="text-[11px] font-mono text-slate-500 hover:text-cyan-400 transition-colors hidden sm:block"
            >
              Admin Panel →
            </a>
          </div>
        </header>

        {/* ── Main content: camera + sidebar ──────────────────────────── */}
        <div className="flex flex-1 min-h-0 gap-0">

          {/* ── Camera section (left / main) ──────────────────────────── */}
          <div className="flex flex-col flex-1 min-w-0 p-4 gap-4">

            {/* Camera viewport */}
            <div className="relative flex-1 min-h-0 rounded-2xl overflow-hidden glass glow-cyan">

              {/* Corner brackets */}
              <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-cyan-400/60 z-10 rounded-tl-sm pointer-events-none"></div>
              <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-cyan-400/60 z-10 rounded-tr-sm pointer-events-none"></div>
              <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-cyan-400/60 z-10 rounded-bl-sm pointer-events-none"></div>
              <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-cyan-400/60 z-10 rounded-br-sm pointer-events-none"></div>

              {/* Scan line when active */}
              {camActive && <div className="scan-line z-10"></div>}

              {/* Video feed */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] ${!camActive ? "hidden" : ""}`}
              />

              {/* Bounding box overlay canvas (mirrors the video scale-x flip) */}
              <canvas
                ref={overlayRef}
                className={`absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none z-10 ${!camActive ? "hidden" : ""}`}
                style={{ mixBlendMode: "normal" }}
              />

              {/* Hidden capture canvas */}
              <canvas ref={canvasRef} className="hidden" />

              {/* Inactive state */}
              {!camActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-8">
                  {/* Animated ring */}
                  <div className="relative w-32 h-32">
                    <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20 animate-ping"></div>
                    <div className="absolute inset-2 rounded-full border-2 border-cyan-500/40"></div>
                    <div className="absolute inset-6 rounded-full border border-cyan-400/30 flex items-center justify-center">
                      <div className="w-10 h-10 text-cyan-500/60">
                        <Icon.Eye />
                      </div>
                    </div>
                  </div>

                  <div className="text-center space-y-2 max-w-sm">
                    <h2 className="text-xl font-bold text-white">Monitoring System Standby</h2>
                    <p className="text-sm text-slate-400 leading-relaxed">
                      Start the camera stream to begin real-time face detection and biometric recognition.
                    </p>
                  </div>

                  {camError && (
                    <div className="px-4 py-2 bg-red-950/40 border border-red-500/30 rounded-xl text-xs text-red-300 max-w-sm text-center">
                      {camError}
                    </div>
                  )}

                  <button
                    id="btn-start-camera"
                    onClick={startCamera}
                    className="px-8 py-3 bg-gradient-to-r from-cyan-600 to-violet-600 hover:from-cyan-500 hover:to-violet-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 text-sm flex items-center gap-2"
                  >
                    <div className="w-4 h-4"><Icon.Eye /></div>
                    Start Live Monitoring
                  </button>
                </div>
              )}

              {/* Camera active controls overlay */}
              {camActive && (
                <div className="absolute bottom-4 left-4 z-20 flex items-center gap-3">
                  <button
                    id="btn-stop-camera"
                    onClick={stopCamera}
                    className="px-4 py-1.5 bg-red-950/80 border border-red-500/40 hover:border-red-400 text-red-300 text-xs font-mono rounded-lg transition-all hover:bg-red-900/80"
                  >
                    Stop Stream
                  </button>
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-emerald-400 bg-emerald-950/70 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    LIVE
                  </div>
                </div>
              )}

              {/* Face count badge */}
              {camActive && (
                <div className="absolute top-4 right-4 z-20 flex flex-col gap-2">
                  <div className="text-[11px] font-mono text-violet-300 bg-violet-950/80 border border-violet-500/30 px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                    <div className="w-3 h-3"><Icon.User /></div>
                    {facesCount} face{facesCount !== 1 ? "s" : ""} detected
                  </div>
                </div>
              )}
            </div>

            {/* ── CLI Terminal ───────────────────────────────────────────── */}
            <div className="flex-shrink-0 h-48 glass rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-2 border-b border-[rgba(6,182,212,0.1)] bg-black/30">
                <div className="flex items-center gap-2">
                  <div className="w-3.5 h-3.5 text-cyan-400"><Icon.Terminal /></div>
                  <span className="text-[11px] font-mono font-bold text-slate-300 uppercase tracking-widest">
                    SYSTEM OPERATIONS TERMINAL (CLI)
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-[10px] font-mono text-slate-600">{cliLogs.length} events</span>
                  <div className={`flex items-center gap-1.5 text-[10px] font-mono ${backendOnline ? "text-emerald-400" : "text-red-400"}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${backendOnline ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`}></span>
                    {backendOnline ? "ONLINE" : "OFFLINE"}
                  </div>
                </div>
              </div>

              <div ref={termRef} className="cli-terminal h-[calc(100%-40px)] overflow-y-auto">
                {cliLogs.length === 0 ? (
                  <div className="text-slate-600 text-[11px]">Initializing terminal... connecting to backend stream.</div>
                ) : (
                  cliLogs.map(log => (
                    <div key={log.id} className={`${logStyle(log.type)} mb-0.5`}>
                      <span className="text-slate-700 mr-2 select-none text-[10px]">&gt;&gt;</span>
                      {log.text}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* ── Right Sidebar ──────────────────────────────────────────── */}
          <div className="w-72 flex-shrink-0 flex flex-col p-4 pl-0 gap-4">

            {/* System status */}
            <div className="glass p-4 space-y-4">
              <h3 className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <div className="w-3.5 h-3.5 text-cyan-400"><Icon.Cpu /></div>
                System Status
              </h3>

              <div className="space-y-3">
                {[
                  { label: "Dlib Pipeline",  val: backendOnline ? "Active" : "Offline",  color: backendOnline ? "text-emerald-400" : "text-red-400",  dot: backendOnline ? "bg-emerald-400" : "bg-red-400" },
                  { label: "MongoDB",        val: backendOnline ? "Connected" : "Offline", color: backendOnline ? "text-emerald-400" : "text-red-400", dot: backendOnline ? "bg-emerald-400" : "bg-red-400" },
                  { label: "Camera Stream",  val: camActive ? "Live" : "Stopped",         color: camActive ? "text-cyan-400" : "text-slate-500",       dot: camActive ? "bg-cyan-400" : "bg-slate-600" },
                  { label: "Audio TTS",      val: isSpeechReady ? "Ready" : "Loading...", color: isSpeechReady ? "text-violet-400" : "text-amber-400", dot: isSpeechReady ? "bg-violet-400" : "bg-amber-400" },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-500">{item.label}:</span>
                    <span className={`flex items-center gap-1.5 font-bold ${item.color}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${item.dot} animate-pulse`}></span>
                      {item.val}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recognition threshold */}
            <div className="glass p-4 space-y-3">
              <h3 className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <div className="w-3.5 h-3.5 text-violet-400"><Icon.Shield /></div>
                Recognition Config
              </h3>
              <div className="space-y-2 text-[11px] font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500">Metric:</span>
                  <span className="text-slate-300">Euclidean</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Threshold:</span>
                  <span className="text-cyan-400 font-bold">0.6000</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Vector Dim:</span>
                  <span className="text-violet-400">128-float</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Model:</span>
                  <span className="text-slate-300">ResNet-34</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Poll Rate:</span>
                  <span className="text-slate-300">{RECOGNIZE_INTERVAL_MS}ms</span>
                </div>
              </div>
            </div>

            {/* Live dlib score preview */}
            <div className="glass p-4 space-y-2">
              <h3 className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <div className="w-3.5 h-3.5 text-cyan-400"><Icon.Zap /></div>
                Live Dlib Score
              </h3>
              <div className="bg-black/40 rounded-lg p-3 border border-[rgba(6,182,212,0.1)]">
                <span className="text-[10px] font-mono text-cyan-300/70 leading-relaxed break-all">
                  [{dlibScore}]
                </span>
              </div>
              <p className="text-[9px] text-slate-600 font-mono">First 8 of 128 dimensions</p>
            </div>

            {/* Last match */}
            <div className="glass p-4 space-y-3 flex-1">
              <h3 className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <div className="w-3.5 h-3.5 text-emerald-400"><Icon.User /></div>
                Last Recognition
              </h3>
              {lastMatch ? (
                <div className="space-y-2">
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-emerald-900/60 to-cyan-900/60 border border-emerald-500/30 flex items-center justify-center mx-auto">
                    <span className="text-xl font-bold text-emerald-300">
                      {lastMatch.name.split(" ").map(n => n[0]).join("").slice(0, 2)}
                    </span>
                  </div>
                  <div className="text-center space-y-1">
                    <p className="text-sm font-bold text-white">{lastMatch.name}</p>
                    <p className="text-[10px] font-mono text-emerald-400">dist: {lastMatch.dist?.toFixed(4)}</p>
                    <p className="text-[10px] font-mono text-slate-500">{lastMatch.time}</p>
                  </div>
                  <div className="text-center text-[10px] font-mono text-violet-300 bg-violet-950/30 border border-violet-500/20 rounded-lg px-2 py-1.5 flex items-center justify-center gap-1.5">
                    <div className="w-3 h-3"><Icon.Volume /></div>
                    &ldquo;Welcome, {lastMatch.name.split(" ")[0]}&rdquo;
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-6 text-slate-600 space-y-2">
                  <div className="w-8 h-8 opacity-30"><Icon.User /></div>
                  <p className="text-[11px] font-mono text-center">No recognition yet.<br />Start camera to begin.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Welcome Toast notifications ──────────────────────────────── */}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-3 pointer-events-none">
        {toasts.map(toast => (
          <div
            key={toast.id}
            className={`${toast.exiting ? "toast-exit" : "toast-enter"} pointer-events-auto`}
          >
            <div className="glass glow-emerald px-8 py-5 rounded-2xl border border-emerald-500/50 flex items-center gap-4 min-w-[340px] shadow-2xl">
              {/* Animated pulse ring */}
              <div className="relative w-12 h-12 flex-shrink-0">
                <div className="absolute inset-0 rounded-full border-2 border-emerald-400/40 animate-ping"></div>
                <div className="absolute inset-1 rounded-full border border-emerald-400/60"></div>
                <div className="absolute inset-3 rounded-full bg-emerald-500/20 flex items-center justify-center">
                  <div className="w-4 h-4 text-emerald-400"><Icon.User /></div>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-mono text-emerald-400 uppercase tracking-widest mb-0.5">Identity Confirmed</p>
                <p className="text-xl font-bold text-white">Welcome, {toast.name.split(" ")[0]}!</p>
                <p className="text-xs text-slate-400 font-mono mt-0.5">Audio greeting triggered</p>
              </div>
              <div className="ml-auto">
                <div className="w-6 h-6 text-emerald-400/60"><Icon.Volume /></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
