import "@/styles/globals.css";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState, useEffect } from "react";
import { Sun, Moon, Database } from "lucide-react";

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const [theme, setTheme] = useState("dark"); // Default to dark on render

  useEffect(() => {
    // Load initial theme from localStorage or default to dark
    const stored = localStorage.getItem("theme");
    if (stored) {
      setTheme(stored);
      document.documentElement.classList.toggle("dark", stored === "dark");
    } else {
      setTheme("dark");
      document.documentElement.classList.add("dark");
    }
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    localStorage.setItem("theme", nextTheme);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
  };

  const isActive = (path) => {
    return router.pathname === path;
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-foreground transition-colors duration-300">
      {/* Navigation Sidebar */}
      <aside className="w-full md:w-64 shrink-0 glass-panel border-r border-border flex flex-col md:sticky md:top-0 md:h-screen">
        {/* Logo Brand Area */}
        <div className="p-6 border-b border-border flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-violet-600 to-cyan-400 flex items-center justify-center font-bold text-white shadow-lg shadow-violet-500/20">
            D
          </div>
          <div>
            <h1 className="font-bold text-md leading-none bg-gradient-to-r from-violet-500 to-cyan-500 bg-clip-text text-transparent">Dlib Admin</h1>
            <span className="text-[10px] text-cyan-500 dark:text-cyan-400 font-mono tracking-wider font-semibold uppercase">Security Suite</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 p-4 space-y-1">
          <Link 
            id="nav-dashboard" 
            href="/"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all border group ${
              isActive("/") 
                ? "bg-primary/10 border-primary/30 text-primary dark:text-white" 
                : "border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 hover:border-slate-200 dark:hover:border-white/5"
            }`}
          >
            <svg 
              className={`w-5 h-5 transition-colors ${
                isActive("/") ? "text-primary dark:text-violet-400" : "text-slate-400 group-hover:text-primary dark:group-hover:text-violet-400"
              }`} 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor" 
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" />
            </svg>
            <span className="font-medium text-sm">Dashboard</span>
          </Link>

          <Link 
            id="nav-enroll" 
            href="/enroll"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all border group ${
              isActive("/enroll") 
                ? "bg-primary/10 border-primary/30 text-primary dark:text-white" 
                : "border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 hover:border-slate-200 dark:hover:border-white/5"
            }`}
          >
            <svg 
              className={`w-5 h-5 transition-colors ${
                isActive("/enroll") ? "text-primary dark:text-violet-400" : "text-slate-400 group-hover:text-primary dark:group-hover:text-violet-400"
              }`} 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor" 
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
            <span className="font-medium text-sm">Enroll Subject</span>
          </Link>

          <Link 
            id="nav-users" 
            href="/users"
            className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all border group ${
              isActive("/users") 
                ? "bg-primary/10 border-primary/30 text-primary dark:text-white" 
                : "border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-white/5 hover:border-slate-200 dark:hover:border-white/5"
            }`}
          >
            <svg 
              className={`w-5 h-5 transition-colors ${
                isActive("/users") ? "text-primary dark:text-violet-400" : "text-slate-400 group-hover:text-primary dark:group-hover:text-violet-400"
              }`} 
              fill="none" 
              viewBox="0 0 24 24" 
              stroke="currentColor" 
              strokeWidth="2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <span className="font-medium text-sm">Manage Users</span>
          </Link>
        </nav>

        {/* System status at bottom of sidebar */}
        <div className="p-4 border-t border-border">
          <div className="glass-panel p-3 rounded-xl border border-border bg-slate-100/30 dark:bg-slate-950/40 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>Dlib Service:</span>
              <span className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                Active
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
              <span>MongoDB:</span>
              <span className="flex items-center gap-1.5 font-bold text-cyan-600 dark:text-cyan-400">
                <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse"></span>
                Connected
              </span>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-slate-200 dark:bg-slate-800 border border-border flex items-center justify-center text-xs font-semibold text-slate-700 dark:text-slate-300">
              AD
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">Administrator</p>
              <p className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">ID: 0825-SYS</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-screen">
        {/* Top Bar Header */}
        <header className="h-16 shrink-0 glass-panel border-b border-border flex items-center justify-between px-6 md:px-8">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-500 shadow-lg shadow-violet-500/50"></span>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tracking-wider">SECURE WORKSPACE v1.0.4</span>
          </div>
          
          <div className="flex items-center gap-4 text-xs font-mono text-slate-500 dark:text-slate-400">
            <span className="hidden sm:inline">UTC: 2026-05-22</span>
            <span className="hidden sm:inline">|</span>
            
            {/* Theme Toggle Button */}
            <button
              id="theme-switcher"
              onClick={toggleTheme}
              className="p-2 rounded-xl bg-slate-200/60 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 transition-all flex items-center justify-center"
              title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-500 animate-pulse-slow" />
              ) : (
                <Moon className="w-4 h-4 text-indigo-600" />
              )}
            </button>

            <span className="px-2.5 py-1 rounded bg-slate-200/50 dark:bg-slate-900 border border-slate-300 dark:border-slate-800 text-slate-700 dark:text-slate-300">
              MODE: LOCALHOST
            </span>
          </div>
        </header>

        {/* Page Contents */}
        <main className="flex-1 p-6 md:p-8 overflow-y-auto max-w-7xl w-full mx-auto">
          <Component {...pageProps} />
        </main>
      </div>
    </div>
  );
}
