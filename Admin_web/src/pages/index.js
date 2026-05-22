import { useState, useEffect } from "react";
import Link from "next/link";
import Head from "next/head";
import { UserCheck, ShieldAlert, Cpu, Eye, UserPlus, FileText, Terminal, ArrowRight, Activity } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export default function Home() {
  const [usersCount, setUsersCount] = useState(0);
  const [recentUsers, setRecentUsers] = useState([]);
  const [consoleLogs, setConsoleLogs] = useState([]);
  const [dbStatus, setDbStatus] = useState("connecting");
  const [dlibStatus, setDlibStatus] = useState("connecting");

  // Fetch health check + users from backend
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Health check
        const healthRes = await fetch(`${API}/health`);
        if (healthRes.ok) {
          const health = await healthRes.json();
          setDbStatus(health.db_connected ? "online" : "offline");
          setDlibStatus(health.models_loaded ? "active" : health.dlib_available ? "models_missing" : "unavailable");
        }
      } catch {
        setDbStatus("offline");
        setDlibStatus("unavailable");
      }

      try {
        // Users count and recent
        const usersRes = await fetch(`${API}/users`);
        if (usersRes.ok) {
          const data = await usersRes.json();
          setUsersCount(data.count || 0);
          const sorted = [...(data.users || [])].sort(
            (a, b) => new Date(b.created_at) - new Date(a.created_at)
          );
          setRecentUsers(sorted.slice(0, 3));
        }
      } catch {
        // backend offline — keep zeros
      }
    };

    fetchData();

    // Poll health every 15s
    const pollInterval = setInterval(fetchData, 15000);
    return () => clearInterval(pollInterval);
  }, []);

  // SSE live log stream
  useEffect(() => {
    let es;
    const connectSSE = () => {
      try {
        es = new EventSource(`${API}/stream/logs`);
        es.onmessage = (e) => {
          setConsoleLogs((prev) => {
            const next = [...prev, { id: Date.now() + Math.random(), text: e.data }];
            return next.slice(-30); // keep last 30 lines
          });
        };
        es.onerror = () => {
          // SSE disconnected — retry after 5s
          es.close();
          setTimeout(connectSSE, 5000);
        };
      } catch {
        // If SSE unavailable, show static boot logs
        setConsoleLogs([
          { id: 1, text: "Initializing Dlib Face Recognition Engine..." },
          { id: 2, text: "Loading pre-trained shape_predictor_68_face_landmarks.dat..." },
          { id: 3, text: "✓ Landmark predictor loaded [68 keypoints mapped]" },
          { id: 4, text: "✓ Biometric feature extractor online (128-dim model)" },
          { id: 5, text: "Connecting to MongoDB: dlib_face_db..." },
          { id: 6, text: "Backend offline — start backend/start.bat to connect." },
        ]);
      }
    };
    connectSSE();
    return () => { if (es) es.close(); };
  }, []);

  const getDbLabel = () => {
    if (dbStatus === "online") return { text: "Online", color: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-500" };
    if (dbStatus === "offline") return { text: "Offline", color: "text-red-500", dot: "bg-red-500" };
    return { text: "Connecting...", color: "text-amber-500", dot: "bg-amber-500" };
  };

  const getDlibLabel = () => {
    if (dlibStatus === "active") return { text: "Active", color: "text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-500" };
    if (dlibStatus === "models_missing") return { text: "Models Missing", color: "text-amber-500", dot: "bg-amber-500" };
    if (dlibStatus === "unavailable") return { text: "Offline", color: "text-red-500", dot: "bg-red-500" };
    return { text: "Loading...", color: "text-amber-500", dot: "bg-amber-400 animate-pulse" };
  };

  const dbLabel   = getDbLabel();
  const dlibLabel = getDlibLabel();

  return (
    <>
      <Head>
        <title>Dashboard | AI Face Recognition Security Suite</title>
        <meta name="description" content="Real-time biometric analytics, enrollment gateway, and MongoDB database management." />
      </Head>

      <div className="space-y-8 tech-grid pb-12">
        {/* Header */}
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-slate-900 via-slate-800 to-slate-600 dark:from-white dark:via-slate-200 dark:to-slate-400 bg-clip-text text-transparent">
              System Control Center
            </h2>
            <p className="text-slate-600 dark:text-slate-400 text-sm mt-1">
              Real-time biometric analytics, enrollment gateway, and MongoDB database management.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/enroll" className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white rounded-xl text-sm font-medium shadow-md shadow-violet-500/10 hover:shadow-violet-500/25 transition-all">
              <UserPlus className="w-4 h-4" />
              Enroll User
            </Link>
          </div>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="glass-panel p-6 rounded-2xl flex items-center justify-between border-border relative overflow-hidden group">
            <div className="absolute right-0 bottom-0 translate-x-2 translate-y-2 opacity-5 group-hover:scale-110 transition-transform duration-300">
              <UserCheck className="w-24 h-24" />
            </div>
            <div className="space-y-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Registered Persons</span>
              <div className="text-4xl font-extrabold text-slate-900 dark:text-white">{usersCount}</div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                Synchronized on MongoDB
              </div>
            </div>
            <div className="p-3 bg-violet-500/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 rounded-xl">
              <UserCheck className="w-6 h-6" />
            </div>
          </div>

          <div className="glass-panel p-6 rounded-2xl flex items-center justify-between border-border relative overflow-hidden group">
            <div className="absolute right-0 bottom-0 translate-x-2 translate-y-2 opacity-5 group-hover:scale-110 transition-transform duration-300">
              <Cpu className="w-24 h-24" />
            </div>
            <div className="space-y-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Dlib Extraction Precision</span>
              <div className="text-4xl font-extrabold text-slate-900 dark:text-white">99.38%</div>
              <div className="text-[11px] text-violet-600 dark:text-violet-400 font-mono">ResNet-34 Feature Descriptor</div>
            </div>
            <div className="p-3 bg-cyan-500/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 rounded-xl">
              <Cpu className="w-6 h-6" />
            </div>
          </div>

          <div className="glass-panel p-6 rounded-2xl flex items-center justify-between border-border relative overflow-hidden group">
            <div className="absolute right-0 bottom-0 translate-x-2 translate-y-2 opacity-5 group-hover:scale-110 transition-transform duration-300">
              <ShieldAlert className="w-24 h-24" />
            </div>
            <div className="space-y-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Recognition Threshold</span>
              <div className="text-4xl font-extrabold text-slate-900 dark:text-white">0.60</div>
              <div className="text-[11px] text-amber-600 dark:text-amber-400 font-mono">Optimal Euclidean Distance</div>
            </div>
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400 rounded-xl">
              <ShieldAlert className="w-6 h-6" />
            </div>
          </div>

          <div className="glass-panel p-6 rounded-2xl flex items-center justify-between border-border relative overflow-hidden group">
            <div className="absolute right-0 bottom-0 translate-x-2 translate-y-2 opacity-5 group-hover:scale-110 transition-transform duration-300">
              <Eye className="w-24 h-24" />
            </div>
            <div className="space-y-2">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">Operational Mode</span>
              <div className="text-4xl font-extrabold text-slate-900 dark:text-white">1 Active</div>
              <div className="text-[11px] text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-500 animate-pulse"></span>
                View Panel Monitoring
              </div>
            </div>
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-xl">
              <Eye className="w-6 h-6" />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* Quick Actions */}
            <div className="glass-panel p-6 rounded-2xl border-border">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-violet-600 dark:text-violet-400" />
                Administrative Operations
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Link href="/enroll" className="glass-panel glass-panel-hover p-4 rounded-xl border-border block text-left group">
                  <div className="p-2 bg-violet-600/10 border border-violet-500/20 text-violet-600 dark:text-violet-400 rounded-lg w-fit mb-3">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 group-hover:text-slate-900 group-hover:dark:text-white transition-colors">Enroll Candidate</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Open camera capture interface and extract biometric Dlib vectors.</p>
                  <div className="text-xs font-semibold text-violet-600 dark:text-violet-400 mt-3 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    Launch form <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>

                <Link href="/users" className="glass-panel glass-panel-hover p-4 rounded-xl border-border block text-left group">
                  <div className="p-2 bg-cyan-600/10 border border-cyan-500/20 text-cyan-600 dark:text-cyan-400 rounded-lg w-fit mb-3">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200 group-hover:text-slate-900 group-hover:dark:text-white transition-colors">Database Directory</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Inspect, search, and delete registered identity profiles & 128d coordinates.</p>
                  <div className="text-xs font-semibold text-cyan-600 dark:text-cyan-400 mt-3 flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                    View table <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </Link>

                <div className="glass-panel p-4 rounded-xl border-border text-left relative overflow-hidden group">
                  <div className="absolute -right-6 -bottom-6 opacity-5">
                    <Terminal className="w-20 h-20" />
                  </div>
                  <div className="p-2 bg-emerald-600/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-lg w-fit mb-3">
                    <Eye className="w-5 h-5" />
                  </div>
                  <h4 className="font-semibold text-sm text-slate-800 dark:text-slate-200">View Panel</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">Launch the monitoring dashboard on port 3001.</p>
                  <div className="text-xs text-slate-500 mt-3 flex items-center gap-1 font-mono">
                    http://localhost:3001
                  </div>
                </div>
              </div>
            </div>

            {/* Live SSE Terminal */}
            <div className="glass-panel p-6 rounded-2xl border-border bg-slate-950/90 dark:bg-slate-950/70 relative">
              <div className="flex items-center justify-between mb-4 border-b border-slate-800/60 pb-3">
                <h3 className="text-sm font-bold text-slate-200 dark:text-slate-300 flex items-center gap-2 font-mono">
                  <Terminal className="w-4 h-4 text-cyan-400" />
                  SYSTEM OPERATIONS TERMINAL (CLI) — LIVE
                </h3>
                <div className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${dbLabel.dot} animate-pulse`}></span>
                  <span className="text-[10px] text-slate-400 font-mono">{dbStatus.toUpperCase()}</span>
                </div>
              </div>
              <div
                id="cli-terminal"
                className="font-mono text-xs space-y-1.5 h-64 overflow-y-auto bg-black/50 p-4 rounded-xl border border-slate-800/80"
              >
                {consoleLogs.length === 0 ? (
                  <div className="text-slate-600 text-[11px]">Connecting to log stream...</div>
                ) : (
                  consoleLogs.map((log) => (
                    <div
                      key={log.id}
                      className={`leading-relaxed border-l-2 pl-3 ${
                        log.text.includes("✓") || log.text.includes("MATCH CONFIRMED")
                          ? "text-emerald-400 border-emerald-500/50"
                          : log.text.includes("offline") || log.text.includes("error") || log.text.includes("FAILED")
                            ? "text-red-400 border-red-500/50"
                            : log.text.includes("Initializing") || log.text.includes("Loading")
                              ? "text-amber-300 border-amber-500/40"
                              : "text-cyan-300 border-cyan-500/30"
                      }`}
                    >
                      <span className="text-slate-600 mr-2 select-none">&gt;&gt;</span>
                      {log.text}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            <div className="glass-panel p-6 rounded-2xl border-border">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-md font-semibold text-slate-900 dark:text-white">Recent Enrollments</h3>
                <Link href="/users" className="text-xs text-violet-600 dark:text-violet-400 hover:text-violet-500 dark:hover:text-violet-300 transition-colors">
                  View all
                </Link>
              </div>
              <div className="space-y-4">
                {recentUsers.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-sm">
                    No users enrolled yet.
                  </div>
                ) : (
                  recentUsers.map((user) => (
                    <div key={user.user_id} className="flex items-center gap-3 p-3 bg-white/40 dark:bg-white/5 rounded-xl border border-border hover:border-primary/30 transition-colors">
                      <div className="w-10 h-10 rounded-lg bg-gradient-to-tr from-indigo-900 to-violet-850 dark:from-indigo-900 dark:to-violet-800 flex items-center justify-center font-bold text-slate-200 border border-slate-700 text-sm overflow-hidden flex-shrink-0">
                        {user.image_path && user.image_path.startsWith("data:image") ? (
                          <img src={user.image_path} alt="" className="w-full h-full object-cover" />
                        ) : (
                          user.user_name.split(" ").map(n => n[0]).join("")
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{user.user_name}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.role || "User"}</p>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono whitespace-nowrap">
                        {new Date(user.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass-panel p-6 rounded-2xl border-border bg-gradient-to-br from-violet-50/50 to-cyan-50/30 dark:from-violet-950/20 dark:to-cyan-950/10">
              <h3 className="text-md font-semibold text-slate-900 dark:text-white mb-2">Technical Overview</h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-4">
                Dlib extracts coordinates from 68 distinct facial landmark keypoints and projects them into a 128-dimensional vector space. Euclidean distance determines match confidence.
              </p>
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Library:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">Dlib C++ v19.24</span>
                </div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Algorithm:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">ResNet (34 Layers)</span>
                </div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Database:</span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-semibold">MongoDB</span>
                </div>
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-slate-500 dark:text-slate-400">Biometric Vector:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-semibold">128 Float Metrics</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
