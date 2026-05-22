"use client";

import { useState } from "react";
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { Grid, Activity, FileJson, Copy, Check } from "lucide-react";

export default function VectorVisualizer({ vectorString, userName }) {
  const [viewMode, setViewMode] = useState("grid"); // 'grid' or 'chart'
  const [copied, setCopied] = useState(false);

  // Parse the vector array
  let vector = [];
  try {
    vector = JSON.parse(vectorString);
    if (!Array.isArray(vector)) {
      vector = [];
    }
  } catch (e) {
    console.error("Failed to parse vector:", e);
    vector = Array.from({ length: 128 }, () => 0);
  }

  // Calculate statistics
  const minVal = vector.length > 0 ? Math.min(...vector).toFixed(4) : "0.0000";
  const maxVal = vector.length > 0 ? Math.max(...vector).toFixed(4) : "0.0000";
  const avgVal = vector.length > 0 ? (vector.reduce((a, b) => a + b, 0) / vector.length).toFixed(4) : "0.0000";

  // Format data for Recharts
  const chartData = vector.map((val, idx) => ({
    index: idx,
    value: parseFloat(val.toFixed(4)),
  }));

  const handleCopy = () => {
    navigator.clipboard.writeText(vectorString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Function to map vector float value (-1.0 to 1.0) to theme-adaptive color classes
  const getCellColor = (val) => {
    const normalized = Math.max(-1, Math.min(1, val * 2));
    if (normalized > 0) {
      if (normalized < 0.25) return "bg-violet-100 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 border-violet-200 dark:border-violet-900/30";
      if (normalized < 0.5) return "bg-violet-200 dark:bg-violet-900/50 text-violet-800 dark:text-violet-200 border-violet-300 dark:border-violet-800/40";
      if (normalized < 0.75) return "bg-violet-400/50 dark:bg-violet-700/60 text-violet-900 dark:text-violet-100 border-violet-300 dark:border-violet-600/50";
      return "bg-violet-600 dark:bg-violet-500/80 text-white border-violet-400";
    } else {
      const absVal = Math.abs(normalized);
      if (absVal < 0.25) return "bg-cyan-100 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-900/30";
      if (absVal < 0.5) return "bg-cyan-200 dark:bg-cyan-900/50 text-cyan-800 dark:text-cyan-200 border-cyan-300 dark:border-cyan-800/40";
      if (absVal < 0.75) return "bg-cyan-400/50 dark:bg-cyan-700/60 text-cyan-900 dark:text-cyan-100 border-cyan-300 dark:border-cyan-600/50";
      return "bg-cyan-600 dark:bg-cyan-500/80 text-white border-cyan-400";
    }
  };

  return (
    <div className="glass-panel p-6 rounded-2xl border-border space-y-6 bg-slate-100/30 dark:bg-slate-950/30">
      {/* Top Controls & Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono tracking-wider font-semibold uppercase">Dlib Face Descriptor Vector</span>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">Biometric Signature: {userName || "Subject"}</h3>
        </div>

        {/* View Switchers */}
        <div className="flex bg-slate-200/60 dark:bg-slate-900/80 border border-border p-1 rounded-xl w-fit">
          <button
            onClick={() => setViewMode("grid")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === "grid" 
                ? "bg-primary text-white shadow-md shadow-primary/20" 
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Grid className="w-3.5 h-3.5" />
            16x8 Matrix
          </button>
          <button
            onClick={() => setViewMode("chart")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              viewMode === "chart" 
                ? "bg-primary text-white shadow-md shadow-primary/20" 
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Signature Wave
          </button>
        </div>
      </div>

      {/* Vector Statistics Banner */}
      <div className="grid grid-cols-3 gap-4 bg-white/60 dark:bg-slate-950/60 border border-border p-4 rounded-xl font-mono text-xs shadow-sm">
        <div className="text-center space-y-1">
          <span className="text-slate-500 dark:text-slate-400 block uppercase tracking-wider text-[10px]">Min Coordinate</span>
          <span className="text-cyan-600 dark:text-cyan-400 font-bold text-sm sm:text-base">{minVal}</span>
        </div>
        <div className="text-center space-y-1 border-x border-border">
          <span className="text-slate-500 dark:text-slate-400 block uppercase tracking-wider text-[10px]">Average Value</span>
          <span className="text-slate-800 dark:text-slate-300 font-bold text-sm sm:text-base">{avgVal}</span>
        </div>
        <div className="text-center space-y-1">
          <span className="text-slate-500 dark:text-slate-400 block uppercase tracking-wider text-[10px]">Max Coordinate</span>
          <span className="text-violet-600 dark:text-violet-400 font-bold text-sm sm:text-base">{maxVal}</span>
        </div>
      </div>

      {/* Main visualization display */}
      <div className="min-h-[260px] flex items-center justify-center p-2 rounded-xl bg-white/20 dark:bg-slate-950/40 border border-border">
        {viewMode === "grid" ? (
          /* Grid Heatmap Visualization */
          <div className="w-full space-y-3">
            <div className="grid grid-cols-8 sm:grid-cols-16 gap-1 bg-black/5 dark:bg-black/20 p-3 rounded-lg border border-border max-h-[300px] overflow-y-auto">
              {vector.map((val, idx) => (
                <div
                  key={idx}
                  title={`Index: ${idx}\nValue: ${val.toFixed(6)}`}
                  className={`aspect-square w-full rounded flex items-center justify-center text-[9px] font-mono border hover:scale-110 cursor-help transition-all ${getCellColor(val)}`}
                >
                  <span className="opacity-0 hover:opacity-100 transition-opacity font-bold">
                    {idx}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-slate-500 dark:text-slate-400 px-1 font-mono">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-cyan-500 rounded-sm"></span>
                Negative Coordinates
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 bg-violet-500 rounded-sm"></span>
                Positive Coordinates
              </span>
            </div>
          </div>
        ) : (
          /* Signature Wave Chart */
          <div className="w-full h-64 pr-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="index" stroke="#64748b" fontSize={9} className="font-mono" />
                <YAxis stroke="#64748b" fontSize={9} className="font-mono" domain={[-0.8, 0.8]} />
                <Tooltip
                  contentStyle={{ backgroundColor: "var(--popover)", border: "1px solid var(--border)", borderRadius: "12px", color: "var(--foreground)" }}
                  labelStyle={{ color: "#64748b", fontFamily: "monospace", fontSize: "11px" }}
                  itemStyle={{ color: "#8b5cf6", fontSize: "12px", fontFamily: "monospace" }}
                  formatter={(value) => [`${value}`, "Dlib Score"]}
                  labelFormatter={(label) => `Index: ${label}`}
                />
                <Area type="monotone" dataKey="value" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorValue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Raw Vector View & Copy */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5 font-mono">
            <FileJson className="w-3.5 h-3.5 text-slate-400" />
            Serialized coordinates [length: 128]
          </span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1 text-[11px] hover:text-slate-800 dark:hover:text-white transition-colors bg-white dark:bg-slate-900 border border-border text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-lg"
          >
            {copied ? (
              <>
                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3 text-slate-400" />
                <span>Copy Array</span>
              </>
            )}
          </button>
        </div>
        <textarea
          readOnly
          value={vectorString}
          className="w-full h-16 font-mono text-[10px] p-3 bg-white/40 dark:bg-black/40 border border-border text-slate-600 dark:text-slate-400 rounded-xl focus:outline-none resize-none scrollbar-none"
        ></textarea>
      </div>
    </div>
  );
}
