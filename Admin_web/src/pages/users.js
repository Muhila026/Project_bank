import { useState, useEffect, useRef } from "react";
import Head from "next/head";
import { Search, Filter, Trash2, Shield, Eye, Calendar, User, UserX, Database, Award, RefreshCw } from "lucide-react";
import VectorVisualizer from "@/components/VectorVisualizer";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export default function Users() {
  const [users, setUsers]               = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [searchTerm, setSearchTerm]     = useState("");
  const [selectedRole, setSelectedRole] = useState("All");
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState("");

  const fetchUsers = async () => {
    setLoading(true);
    setError("");
    try {
      const res  = await fetch(`${API}/users`);
      const data = await res.json();
      const sorted = [...(data.users || [])].sort(
        (a, b) => new Date(b.created_at) - new Date(a.created_at)
      );
      setUsers(sorted);
      setFilteredUsers(sorted);
      if (sorted.length > 0) setSelectedUser(sorted[0]);
    } catch (e) {
      setError("Could not connect to backend. Make sure backend/start.bat is running.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  // Filter + search
  useEffect(() => {
    let result = users;
    if (searchTerm.trim()) {
      result = result.filter(u =>
        u.user_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.role && u.role.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }
    if (selectedRole !== "All") {
      result = result.filter(u => u.role === selectedRole);
    }
    setFilteredUsers(result);
    if (result.length > 0 && (!selectedUser || !result.some(u => u.user_id === selectedUser?.user_id))) {
      setSelectedUser(result[0]);
    } else if (result.length === 0) {
      setSelectedUser(null);
    }
  }, [searchTerm, selectedRole, users]);

  const handleDeleteUser = async (userId, userName) => {
    if (!confirm(`Permanently delete user "${userName}" and their Dlib biometric score? This cannot be undone.`)) return;

    try {
      const res = await fetch(`${API}/users/${userId}`, { method: "DELETE" });
      if (res.ok) {
        const updated = users.filter(u => u.user_id !== userId);
        setUsers(updated);
        if (selectedUser?.user_id === userId) {
          setSelectedUser(updated.length > 0 ? updated[0] : null);
        }
      } else {
        alert("Delete failed. Try again.");
      }
    } catch {
      alert("Could not connect to backend.");
    }
  };

  return (
    <>
      <Head>
        <title>Manage Users | AI Face Recognition</title>
        <meta name="description" content="Manage and review face profiles enrolled in the MongoDB database system." />
      </Head>

      <div className="space-y-8 tech-grid pb-12">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
              Biometric User Registry
            </h2>
            <p className="text-slate-400 text-sm mt-1">
              Browse database records, evaluate facial coordinates, and manage system enrollment.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-mono bg-slate-950/60 border border-slate-800 px-3 py-1.5 rounded-xl text-slate-400">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>SCHEMA: users [MongoDB]</span>
            </div>
            <button
              onClick={fetchUsers}
              disabled={loading}
              className="p-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-all disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Error banner */}
        {error && (
          <div className="p-4 bg-red-950/20 border border-red-500/30 rounded-xl text-xs text-red-400">
            {error}
          </div>
        )}

        {/* Search & Filter */}
        <div className="glass-panel p-4 rounded-2xl border-slate-800/40 flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search enrolled subject or classification..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-violet-500/80 focus:ring-1 focus:ring-violet-500/50 font-medium transition-all"
            />
          </div>

          <div className="flex items-center gap-3 w-full md:w-auto shrink-0 justify-end">
            <Filter className="w-4 h-4 text-slate-400" />
            <span className="text-xs text-slate-400 font-medium">Filter:</span>
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="bg-slate-950/60 border border-slate-800 text-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-violet-500/80 font-medium cursor-pointer"
            >
              <option value="All">Show All Roles</option>
              <option value="Staff">Executive Staff</option>
              <option value="Admin">Administrator</option>
              <option value="Security">Security Personnel</option>
              <option value="Researcher">Researcher</option>
              <option value="Guest">Guest Engineer</option>
            </select>
          </div>
        </div>

        {/* Split Directory Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Users List */}
          <div className="lg:col-span-6 space-y-4">
            <div className="glass-panel rounded-2xl border-slate-800/40 overflow-hidden">
              <div className="p-4 border-b border-slate-800/40 flex justify-between items-center bg-slate-950/20">
                <span className="text-xs font-mono text-slate-400 uppercase tracking-wider font-semibold">
                  Identities Found ({filteredUsers.length})
                </span>
              </div>

              <div className="divide-y divide-slate-800/40 max-h-[600px] overflow-y-auto">
                {loading ? (
                  <div className="p-8 text-center text-slate-500 text-sm flex items-center justify-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Loading from MongoDB...
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <UserX className="w-12 h-12 text-slate-600 mx-auto" />
                    <div>
                      <h4 className="text-sm font-semibold text-slate-300">No identities match criteria</h4>
                      <p className="text-xs text-slate-500 mt-1">Try resetting the filters or enroll a new user.</p>
                    </div>
                  </div>
                ) : (
                  filteredUsers.map((user) => (
                    <div
                      key={user.user_id}
                      onClick={() => setSelectedUser(user)}
                      className={`p-4 flex items-center justify-between gap-4 cursor-pointer hover:bg-white/5 transition-all ${
                        selectedUser?.user_id === user.user_id
                          ? "bg-violet-950/20 border-l-2 border-violet-500"
                          : "border-l-2 border-transparent"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800/80 overflow-hidden flex-shrink-0 flex items-center justify-center font-bold text-slate-200">
                          {user.image_path && user.image_path.startsWith("data:image") ? (
                            <img src={user.image_path} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <span>{user.user_name.split(" ").map(n => n[0]).join("")}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-semibold text-slate-200 truncate">{user.user_name}</h4>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-slate-800/60 text-[10px] text-slate-300 font-medium">
                              {user.role || "User"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={(e) => { e.stopPropagation(); setSelectedUser(user); }}
                          className="p-2 hover:bg-white/5 border border-transparent hover:border-slate-800 text-slate-400 hover:text-cyan-400 rounded-lg transition-all"
                          title="Analyze biometric vectors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDeleteUser(user.user_id, user.user_name); }}
                          className="p-2 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 text-slate-500 hover:text-red-400 rounded-lg transition-all"
                          title="Delete enrollment"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Detail View */}
          <div className="lg:col-span-6">
            {selectedUser ? (
              <div className="space-y-6">
                <div className="glass-panel p-6 rounded-2xl border-slate-800/40 relative overflow-hidden bg-gradient-to-br from-slate-950/80 to-slate-950/20">
                  <div className="absolute top-0 right-0 p-4 opacity-5">
                    <Shield className="w-32 h-32" />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-6 relative z-10">
                    <div className="w-28 h-28 rounded-2xl overflow-hidden bg-slate-900 border-2 border-slate-800 shrink-0 shadow-xl flex items-center justify-center font-bold text-3xl">
                      {selectedUser.image_path && selectedUser.image_path.startsWith("data:image") ? (
                        <img src={selectedUser.image_path} alt={selectedUser.user_name} className="w-full h-full object-cover" />
                      ) : (
                        <span>{selectedUser.user_name.split(" ").map(n => n[0]).join("")}</span>
                      )}
                    </div>

                    <div className="space-y-3 flex-1">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-violet-600/10 border border-violet-500/20 text-[10px] font-mono font-bold text-violet-400 tracking-wide uppercase">
                          {selectedUser.role || "SUBJECT RECORD"}
                        </span>
                        <h3 className="text-xl font-extrabold text-white mt-1.5">{selectedUser.user_name}</h3>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-400">
                        <div className="flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          <span>Enrolled: {new Date(selectedUser.created_at).toLocaleString()}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <User className="w-3.5 h-3.5 text-slate-500" />
                          <span className="font-mono truncate">ID: {selectedUser.user_id}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {selectedUser.metadata && (
                    <div className="mt-5 p-3.5 bg-black/40 border border-slate-900 rounded-xl">
                      <span className="text-[10px] text-slate-500 font-mono block uppercase tracking-wider mb-1">
                        Administrative Note / Welcome Greeting
                      </span>
                      <p className="text-xs text-slate-300 italic font-medium leading-relaxed">
                        &ldquo;{selectedUser.metadata}&rdquo;
                      </p>
                    </div>
                  )}
                </div>

                {selectedUser.dlib_score && (
                  <VectorVisualizer vectorString={selectedUser.dlib_score} userName={selectedUser.user_name} />
                )}
              </div>
            ) : (
              <div className="glass-panel p-8 rounded-2xl border-slate-800/40 h-[400px] flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800/50 flex items-center justify-center text-slate-600">
                  <Award className="w-8 h-8" />
                </div>
                <div className="max-w-xs space-y-2">
                  <h4 className="text-sm font-semibold text-slate-300">Identity Details Standby</h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Select a registered subject from the directory index to analyze their profile and vector properties.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
