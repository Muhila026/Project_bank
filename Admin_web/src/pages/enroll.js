import { useState, useRef, useEffect } from "react";
import Head from "next/head";
import { Camera, RefreshCw, Save, ScanFace, CheckCircle2, User, Award, Shield, AlertCircle, Wifi, WifiOff } from "lucide-react";
import VectorVisualizer from "@/components/VectorVisualizer";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export default function Enroll() {
  // Form state
  const [fullName, setFullName]     = useState("");
  const [role, setRole]             = useState("Staff");
  const [metadata, setMetadata]     = useState("");

  // Camera state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage]   = useState(null);
  const [isScanning, setIsScanning]         = useState(false);
  const [scanStep, setScanStep]             = useState(0);
  const [dlibScore, setDlibScore]           = useState(null);
  const [cameraError, setCameraError]       = useState("");

  // Save state
  const [isSaving, setIsSaving]     = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError]   = useState("");
  const [faceDetected, setFaceDetected] = useState(false);

  const videoRef  = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    setCameraError("");
    setCapturedImage(null);
    setDlibScore(null);
    setScanStep(0);
    setSaveSuccess(false);
    setSaveError("");
    setFaceDetected(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: "user" },
        audio: false,
      });
      videoRef.current.srcObject = stream;
      streamRef.current = stream;
      setIsCameraActive(true);
    } catch (err) {
      setCameraError("Camera access denied or device not found. Please verify permissions.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const captureSnapshot = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    const ctx    = canvas.getContext("2d");

    canvas.width  = video.videoWidth  || 640;
    canvas.height = video.videoHeight || 480;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    setCapturedImage(dataUrl);
    stopCamera();

    // Draw landmark overlay animation then submit to backend
    simulateLandmarkOverlay(canvas, ctx, dataUrl);
  };

  const simulateLandmarkOverlay = (canvas, ctx, rawDataUrl) => {
    setIsScanning(true);
    setScanStep(1);

    setTimeout(() => {
      setScanStep(2);

      // Draw decorative landmark overlay
      const w = canvas.width, h = canvas.height;
      const cx = w / 2, cy = h / 2.2;
      const sc = w * 0.18;

      const pts = [];
      for (let i = 0; i < 17; i++) {
        const a = Math.PI + (i * Math.PI) / 16;
        pts.push({ x: cx + Math.cos(a) * sc * 1.1, y: cy + Math.sin(a) * sc * 1.3 });
      }
      const leC = { x: cx - sc * 0.45, y: cy - sc * 0.15 };
      const reC = { x: cx + sc * 0.45, y: cy - sc * 0.15 };
      const mC  = { x: cx, y: cy + sc * 0.6 };

      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        pts.push({ x: leC.x + Math.cos(a) * sc * 0.12, y: leC.y + Math.sin(a) * sc * 0.08 });
        pts.push({ x: reC.x + Math.cos(a) * sc * 0.12, y: reC.y + Math.sin(a) * sc * 0.08 });
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        pts.push({ x: mC.x + Math.cos(a) * sc * 0.28, y: mC.y + Math.sin(a) * sc * 0.14 });
      }

      ctx.fillStyle   = "#06b6d4";
      ctx.strokeStyle = "rgba(6,182,212,0.5)";
      ctx.lineWidth   = 1.5;

      pts.forEach((p, idx) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, 2 * Math.PI);
        ctx.fill();
        if (idx > 0 && idx < 17) {
          ctx.beginPath();
          ctx.moveTo(pts[idx - 1].x, pts[idx - 1].y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
        }
      });

      const overlayDataUrl = canvas.toDataURL("image/jpeg", 0.9);
      setCapturedImage(overlayDataUrl);

      // Now call the backend
      submitToBackend(rawDataUrl);
    }, 1500);
  };

  const submitToBackend = async (imageDataUrl) => {
    setScanStep(2);
    try {
      const res = await fetch(`${API}/enroll`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_name:    fullName,
          role,
          metadata,
          image_base64: imageDataUrl,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setDlibScore(data.dlib_score);
        setFaceDetected(data.face_detected);
        setScanStep(3);
        setSaveSuccess(true);
      } else {
        setSaveError(data.detail || "Enrollment failed.");
        setScanStep(0);
      }
    } catch (err) {
      // Backend offline — use simulation
      const seed = fullName ? fullName.charCodeAt(0) + fullName.length : 42;
      const simVec = Array.from({ length: 128 }, (_, i) =>
        Math.sin(i * seed * 0.02) * 0.35 + Math.cos(i * 0.15) * 0.18 + (Math.random() - 0.5) * 0.08
      );
      setDlibScore(JSON.stringify(simVec));
      setFaceDetected(false);
      setScanStep(3);
      setSaveError("Backend offline — score simulated. Start backend/start.bat.");
    } finally {
      setIsScanning(false);
    }
  };

  const handleReset = () => {
    setFullName("");
    setRole("Staff");
    setMetadata("");
    setCapturedImage(null);
    setDlibScore(null);
    setScanStep(0);
    setSaveSuccess(false);
    setSaveError("");
    setFaceDetected(false);
  };

  return (
    <>
      <Head>
        <title>User Enrollment | AI Face Recognition</title>
        <meta name="description" content="Register new user profiles, capture high-definition face images, and extract Dlib Scores." />
      </Head>

      <div className="space-y-8 tech-grid pb-12">
        <div>
          <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
            User Biometric Enrollment
          </h2>
          <p className="text-slate-400 text-sm mt-1">
            Register standard user profiles, capture high-definition face baselines, and initialize 128d Dlib metric coordinates.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Side */}
          <div className="lg:col-span-7 space-y-6">

            {/* Save status banners */}
            {saveSuccess && (
              <div className="p-4 bg-emerald-950/30 border border-emerald-500/40 rounded-xl flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-emerald-300">
                    {faceDetected ? "✓ Face detected & enrolled to MongoDB" : "✓ User enrolled (no face detected — simulated score used)"}
                  </p>
                  <p className="text-xs text-emerald-500 mt-0.5">Profile for <strong>{fullName}</strong> saved successfully.</p>
                </div>
                <button onClick={handleReset} className="ml-auto text-xs text-emerald-400 hover:text-emerald-300 underline">Enroll another</button>
              </div>
            )}

            {saveError && (
              <div className="p-4 bg-amber-950/30 border border-amber-500/40 rounded-xl flex items-center gap-3">
                <WifiOff className="w-5 h-5 text-amber-400 flex-shrink-0" />
                <p className="text-xs text-amber-300">{saveError}</p>
              </div>
            )}

            {/* Profile Form */}
            <div className="glass-panel p-6 rounded-2xl border-slate-800/40 space-y-5">
              <h3 className="text-md font-semibold text-white flex items-center gap-2 border-b border-slate-800/50 pb-3">
                <User className="w-5 h-5 text-violet-400" />
                1. Profile Parameters
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 uppercase tracking-wider font-mono">Full Name *</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Sarah Connor"
                    disabled={saveSuccess}
                    className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500/80 focus:ring-1 focus:ring-violet-500/50 font-medium transition-all disabled:opacity-50"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-slate-400 uppercase tracking-wider font-mono">Role Classification</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    disabled={saveSuccess}
                    className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500/80 focus:ring-1 focus:ring-violet-500/50 font-medium transition-all appearance-none cursor-pointer disabled:opacity-50"
                  >
                    <option value="Staff">Executive Staff</option>
                    <option value="Admin">Administrator</option>
                    <option value="Security">Security Personnel</option>
                    <option value="Researcher">Researcher</option>
                    <option value="Guest">Guest Engineer</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-slate-400 uppercase tracking-wider font-mono">Profile Metadata & Welcoming Note</label>
                <textarea
                  value={metadata}
                  onChange={(e) => setMetadata(e.target.value)}
                  placeholder="e.g. Authorized to sector G-12. Welcoming: Greetings, Chief Connor."
                  rows={2}
                  disabled={saveSuccess}
                  className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-violet-500/80 focus:ring-1 focus:ring-violet-500/50 font-medium transition-all resize-none disabled:opacity-50"
                />
              </div>
            </div>

            {/* Camera Section */}
            <div className="glass-panel p-6 rounded-2xl border-slate-800/40 space-y-4">
              <h3 className="text-md font-semibold text-white flex items-center gap-2 border-b border-slate-800/50 pb-3">
                <Camera className="w-5 h-5 text-cyan-400" />
                2. High-Definition Biometric Capture
              </h3>

              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black/60 border border-slate-800/80 flex items-center justify-center">
                {isCameraActive && (
                  <>
                    <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover scale-x-[-1]" />
                    <div className="absolute inset-0 border-[2px] border-dashed border-cyan-500/30 pointer-events-none flex items-center justify-center">
                      <div className="w-48 h-48 rounded-full border border-cyan-400/40 relative flex items-center justify-center">
                        <div className="w-4 h-4 border-t-2 border-l-2 border-cyan-400 absolute top-0 left-0"></div>
                        <div className="w-4 h-4 border-t-2 border-r-2 border-cyan-400 absolute top-0 right-0"></div>
                        <div className="w-4 h-4 border-b-2 border-l-2 border-cyan-400 absolute bottom-0 left-0"></div>
                        <div className="w-4 h-4 border-b-2 border-r-2 border-cyan-400 absolute bottom-0 right-0"></div>
                      </div>
                    </div>
                  </>
                )}

                {capturedImage && (
                  <img src={capturedImage} alt="Captured biometric frame" className="w-full h-full object-cover" />
                )}

                {isScanning && scanStep === 1 && (
                  <div className="absolute left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-scan shadow-[0_0_15px_rgba(6,182,212,0.8)] pointer-events-none"></div>
                )}

                {!isCameraActive && !capturedImage && (
                  <div className="text-center p-6 space-y-4 max-w-sm">
                    <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center mx-auto text-slate-500">
                      <ScanFace className="w-8 h-8" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-slate-300">Camera Core Dormant</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        Start the optical stream to register the subject&apos;s face parameters.
                      </p>
                    </div>
                    <button
                      onClick={startCamera}
                      disabled={!fullName.trim()}
                      className="px-5 py-2.5 bg-slate-900 border border-slate-800 hover:border-slate-700 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-800/80 rounded-xl text-xs font-semibold text-slate-200 transition-colors flex items-center gap-2 mx-auto"
                    >
                      <Camera className="w-4 h-4 text-cyan-400" />
                      Initialize Stream
                    </button>
                    {!fullName.trim() && (
                      <p className="text-[10px] text-amber-500 font-mono">* Enter subject&apos;s full name to activate camera.</p>
                    )}
                  </div>
                )}

                {isScanning && (
                  <div className="absolute bottom-4 left-4 bg-slate-950/90 border border-cyan-500/30 px-3.5 py-1.5 rounded-xl font-mono text-[10px] text-cyan-400 flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    {scanStep === 1 ? "EXTRACTING LANDMARKS..." : "UPLOADING TO BACKEND & COMPUTING 128D SCORE..."}
                  </div>
                )}

                {saveSuccess && capturedImage && (
                  <div className="absolute top-3 right-3 bg-emerald-950/90 border border-emerald-500/40 px-3 py-1.5 rounded-xl font-mono text-[10px] text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    ENROLLED
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="p-3 bg-red-950/20 border border-red-500/30 rounded-xl text-xs text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{cameraError}</span>
                </div>
              )}

              {isCameraActive && (
                <div className="flex gap-3 justify-end">
                  <button onClick={stopCamera} className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs font-medium text-slate-400 transition-colors">
                    Cancel
                  </button>
                  <button
                    onClick={captureSnapshot}
                    className="px-5 py-2 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold shadow-md shadow-cyan-600/10 transition-colors flex items-center gap-2"
                  >
                    <Camera className="w-4 h-4" />
                    Capture & Enroll via Backend
                  </button>
                </div>
              )}

              {capturedImage && !isScanning && !saveSuccess && (
                <div className="flex gap-3 justify-end">
                  <button onClick={startCamera} className="px-4 py-2 border border-slate-800 hover:bg-white/5 rounded-xl text-xs font-medium text-slate-300 transition-colors flex items-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" />
                    Recapture Profile
                  </button>
                </div>
              )}

              {saveSuccess && (
                <div className="flex gap-3 justify-end">
                  <button onClick={handleReset} className="px-5 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-xs font-semibold transition-colors flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Enroll Another Subject
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Side: Vector Visualizer */}
          <div className="lg:col-span-5 space-y-6">
            {dlibScore ? (
              <VectorVisualizer vectorString={dlibScore} userName={fullName || "Enrolled Subject"} />
            ) : (
              <div className="glass-panel p-8 rounded-2xl border-slate-800/40 h-full flex flex-col items-center justify-center text-center space-y-4 min-h-[350px]">
                <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800/50 flex items-center justify-center text-slate-600">
                  <Award className="w-8 h-8" />
                </div>
                <div className="max-w-xs space-y-2">
                  <h4 className="text-sm font-semibold text-slate-300">Biometric Matrix Inactive</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Capture a subject snapshot to execute the shape landmarks mapping and synthesize the 128d Dlib Score coordinate descriptor.
                  </p>
                </div>
                <div className="text-[10px] font-mono text-slate-600 border border-slate-900 px-3 py-1.5 rounded-lg bg-black/20 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Dlib Descriptor Engine Standby
                </div>
              </div>
            )}
          </div>
        </div>

        <canvas ref={canvasRef} className="hidden" />
      </div>
    </>
  );
}
