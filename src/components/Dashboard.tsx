import React, { useState, useEffect, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { collection, query, where, getDocs, addDoc, Timestamp, orderBy } from "firebase/firestore";
import { db, auth } from "../firebase";
import { motion } from "motion/react";
import { Search, Github, Plus, Clock, ExternalLink, Trash2, AlertCircle, CheckCircle2, ShieldAlert, Zap } from "lucide-react";
import axios from "axios";

export default function Dashboard() {
  const [repoUrl, setRepoUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [repos, setRepos] = useState<any[]>([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    fetchRepos();
  }, []);

  const fetchRepos = async () => {
    const q = query(
      collection(db, "repositories"),
      orderBy("createdAt", "desc")
    );
    const querySnapshot = await getDocs(q);
    const fetchedRepos = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    setRepos(fetchedRepos);
  };

  const handleAnalyze = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!repoUrl) return;
    setLoading(true);
    setError("");

    try {
      const response = await axios.post("/api/analyze-repo", { repoUrl });
      const repoData = response.data;

      // Save to Firestore
      const docRef = await addDoc(collection(db, "repositories"), {
        owner: repoData.owner,
        repo: repoData.repo,
        defaultBranch: repoData.defaultBranch,
        tree: repoData.tree,
        languages: {}, // Will be updated later
        createdAt: Timestamp.now()
      });

      navigate(`/repo/${docRef.id}`);
    } catch (err: any) {
      console.error("Analysis error:", err);
      setError(err.response?.data?.error || "Failed to analyze repository. Make sure it's public.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto w-full">
      <header className="mb-12 flex items-center justify-between">
        <div>
          <h1 className="text-4xl font-black tracking-tight mb-2">
            REPOSITORIES
          </h1>
          <p className="text-muted-foreground">
            Analyze your GitHub repositories for bugs and performance issues.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/")}
            className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-all text-sm font-bold"
          >
            Home
          </button>
        </div>
      </header>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass p-8 rounded-3xl border-primary/20 mb-12 relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <Github className="w-32 h-32" />
        </div>
        
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <Plus className="w-6 h-6 text-primary" />
          Analyze New Repository
        </h2>
        
        <form onSubmit={handleAnalyze} className="relative">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <input
                type="text"
                placeholder="https://github.com/owner/repo"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl py-4 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all text-lg"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="bg-primary hover:bg-primary/90 text-white font-bold px-8 py-4 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-[0_0_20px_rgba(59,130,246,0.3)]"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Zap className="w-5 h-5" />
                  Analyze
                </>
              )}
            </button>
          </div>
          {error && (
            <div className="mt-4 flex items-center gap-2 text-red-400 text-sm bg-red-400/10 p-3 rounded-lg border border-red-400/20">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}
        </form>
      </motion.div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {repos.map((repo, i) => (
          <motion.div
            key={repo.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            onClick={() => navigate(`/repo/${repo.id}`)}
            className="glass p-6 rounded-2xl border-white/5 hover:border-primary/40 transition-all cursor-pointer group relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Github className="w-16 h-16" />
            </div>
            
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-white/5 rounded-lg flex items-center justify-center border border-white/10">
                <Github className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg group-hover:text-primary transition-colors truncate max-w-[150px]">
                  {repo.repo}
                </h3>
                <p className="text-xs text-muted-foreground">{repo.owner}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Quality</div>
                <div className="font-bold text-xl text-primary">{repo.quality ? `${repo.quality}%` : "--"}</div>
              </div>
              <div className="bg-white/5 p-3 rounded-xl border border-white/5">
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">Complexity</div>
                <div className="font-bold text-sm truncate">{repo.complexity || "--"}</div>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {repo.createdAt?.toDate ? new Date(repo.createdAt.toDate()).toLocaleDateString() : "Recently"}
              </div>
              <div className="flex items-center gap-1 text-primary font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                View Analysis
                <ExternalLink className="w-3 h-3" />
              </div>
            </div>
          </motion.div>
        ))}
        
        {repos.length === 0 && !loading && (
          <div className="col-span-full py-20 text-center glass rounded-3xl border-dashed border-white/10">
            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
              <Github className="w-8 h-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-bold mb-2">No repositories yet</h3>
            <p className="text-muted-foreground">Enter a GitHub URL above to start your first analysis.</p>
          </div>
        )}
      </div>
    </div>
  );
}
