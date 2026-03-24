import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { doc, getDoc, updateDoc, collection, addDoc, query, where, getDocs, Timestamp } from "firebase/firestore";
import { db, auth } from "../firebase";
import { motion, AnimatePresence } from "motion/react";
import Editor from "@monaco-editor/react";
import Markdown from "react-markdown";
import { 
  File, Folder, ChevronRight, ChevronDown, Sparkles, 
  AlertTriangle, CheckCircle2, Info, Zap, Search, 
  MessageSquare, Layout, Code2, Terminal, ShieldAlert,
  ArrowLeft, RefreshCw, Layers, Cpu, Activity
} from "lucide-react";
import axios from "axios";
import { GoogleGenAI, Type } from "@google/genai";
import { cn } from "../lib/utils";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  Treemap
} from "recharts";

const Typewriter = ({ text, speed = 10 }: { text: string; speed?: number }) => {
  const [displayedText, setDisplayedText] = useState("");
  const [isComplete, setIsComplete] = useState(false);

  useEffect(() => {
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setDisplayedText((prev) => prev + text.charAt(i));
        i++;
      } else {
        clearInterval(timer);
        setIsComplete(true);
      }
    }, speed);

    return () => clearInterval(timer);
  }, [text, speed]);

  return (
    <div className="markdown-body prose prose-invert prose-xs max-w-none">
      <Markdown>{displayedText}</Markdown>
      {!isComplete && <span className="inline-block w-1 h-3 bg-primary ml-1 animate-pulse" />}
    </div>
  );
};

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

interface RepoData {
  id: string;
  owner: string;
  repo: string;
  defaultBranch: string;
  tree: any[];
  languages: any;
  userId: string;
}

interface Issue {
  file: string;
  line: number;
  severity: "high" | "medium" | "low";
  category: string;
  issue: string;
  explanation: string;
  suggestion: string;
}

export default function RepoAnalysis() {
  const { repoId } = useParams();
  const navigate = useNavigate();
  const [repo, setRepo] = useState<RepoData | null>(null);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [fileContent, setFileContent] = useState("");
  const [isFileLoading, setIsFileLoading] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isExplaining, setIsExplaining] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [fileQuality, setFileQuality] = useState<number | null>(null);
  const [explanation, setExplanation] = useState("");
  const [summary, setSummary] = useState("");
  const [quality, setQuality] = useState<number | null>(null);
  const [complexity, setComplexity] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"review" | "explain" | "summary" | "chat" | "complexity">("chat");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [autoExplain, setAutoExplain] = useState(true);

  // Chat state
  const [chatInput, setChatInput] = useState("");
  const [chatMessages, setChatMessages] = useState<{ role: "user" | "model"; text: string }[]>([]);
  const [isChatting, setIsChatting] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  useEffect(() => {
    if (repoId) fetchRepo();
  }, [repoId]);

  useEffect(() => {
    if (repo && !summary && !isSummarizing) {
      runRepoSummary();
    }
  }, [repo]);

  useEffect(() => {
    if (fileContent && selectedFile && !isFileLoading && autoExplain) {
      runExplanation(false);
    }
  }, [fileContent, selectedFile, isFileLoading, autoExplain]);

  const fetchRepo = async () => {
    const docRef = doc(db, "repositories", repoId!);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      setRepo({ id: docSnap.id, ...data } as RepoData);
      if (data.quality) setQuality(data.quality);
      if (data.complexity) setComplexity(data.complexity);
      if (data.summary) setSummary(data.summary);
    }
  };

  const handleFileSelect = async (file: any) => {
    if (file.type === "dir" || file.type === "tree") {
      const newExpanded = new Set(expandedFolders);
      if (newExpanded.has(file.path)) newExpanded.delete(file.path);
      else newExpanded.add(file.path);
      setExpandedFolders(newExpanded);
      return;
    }

    setSelectedFile(file);
    setIsFileLoading(true);
    setIssues([]);
    setFileQuality(null);
    setExplanation("");
    
    try {
      // Use the backend proxy to fetch file content (to avoid CORS)
      const response = await axios.post("/api/fetch-file", { 
        url: `https://raw.githubusercontent.com/${repo?.owner}/${repo?.repo}/${repo?.defaultBranch}/${file.path}` 
      });
      setFileContent(response.data);
    } catch (err) {
      setFileContent("// Error loading file content");
    } finally {
      setIsFileLoading(false);
    }
  };

  const runCodeReview = async () => {
    if (!fileContent || isReviewing) return;
    setIsReviewing(true);
    setActiveTab("review");

    try {
      const isDoc = selectedFile?.path.toLowerCase().endsWith(".md") || selectedFile?.path.toLowerCase().endsWith(".txt");
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: isDoc ? 
        `Perform a review of this documentation file. 
        Identify:
        1. Missing critical information (setup, usage, etc.)
        2. Clarity and readability issues
        3. Broken links or outdated instructions
        4. Consistency with other project files
        
        Return the result as a JSON array of objects with fields: 
        - file: (string)
        - line: (number, use 0 if global)
        - severity: (high/medium/low)
        - category: (Documentation/Clarity/Completeness)
        - issue: (Short title)
        - explanation: (Detailed explanation)
        - suggestion: (Actionable improvement)
        
        Content:
        ${fileContent}` :
        `Perform a deep technical review of the following code file. 
        Identify:
        1. Critical bugs and logic errors
        2. Security vulnerabilities (OWASP top 10, etc.)
        3. Performance bottlenecks and optimization opportunities
        4. Code style, readability, and maintainability issues
        5. Architectural improvements and design pattern suggestions
        
        Return the result as a JSON object with fields: 
        - issues: (JSON array of objects with fields: file, line, severity, category, issue, explanation, suggestion)
        - fileQuality: (number 0-100)
        
        Code:
        ${fileContent}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              issues: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    file: { type: Type.STRING },
                    line: { type: Type.NUMBER },
                    severity: { type: Type.STRING, enum: ["high", "medium", "low"] },
                    category: { type: Type.STRING },
                    issue: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    suggestion: { type: Type.STRING }
                  },
                  required: ["file", "line", "severity", "category", "issue", "explanation", "suggestion"]
                }
              },
              fileQuality: { type: Type.NUMBER }
            },
            required: ["issues", "fileQuality"]
          }
        }
      });

      const result = JSON.parse(response.text || "{}");
      setIssues(result.issues || []);
      setFileQuality(result.fileQuality || null);
    } catch (err) {
      console.error("Review error:", err);
    } finally {
      setIsReviewing(false);
    }
  };

  const runExplanation = async (forceTab = true) => {
    if (!fileContent || isExplaining) return;
    setIsExplaining(true);
    if (forceTab) setActiveTab("explain");

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Explain the purpose and logic of the following code file. 
        Focus on:
        1. High-level purpose
        2. Key functions and their roles
        3. Logic flow
        
        Return the explanation in formatted Markdown.
        
        Code:
        ${fileContent}`,
      });

      setExplanation(response.text || "No explanation generated.");
    } catch (err) {
      console.error("Explanation error:", err);
    } finally {
      setIsExplaining(false);
    }
  };

  const runRepoSummary = async () => {
    if (!repo || isSummarizing) return;
    setIsSummarizing(true);
    // Don't switch tab automatically if we are in chat
    if (activeTab !== "chat") setActiveTab("summary");

    try {
      const fileList = repo.tree.map(f => f.path).join("\n");
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze this repository structure and provide a high-level architecture summary.
        Also, estimate a "Code Quality Score" (0-100) and "Code Complexity" (Low, Medium, High, Very High) based on the file structure and naming conventions.
        
        Return the result as a JSON object with fields:
        - summary: (Markdown string)
        - quality: (number 0-100)
        - complexity: (string: Low, Medium, High, Very High)
        
        File List:
        ${fileList}`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: { type: Type.STRING },
              quality: { type: Type.NUMBER },
              complexity: { type: Type.STRING }
            },
            required: ["summary", "quality", "complexity"]
          }
        }
      });

      const result = JSON.parse(response.text || "{}");
      setSummary(result.summary || "No summary generated.");
      setQuality(result.quality || 80);
      setComplexity(result.complexity || "Medium");

      // Persist to Firestore
      if (repoId) {
        await updateDoc(doc(db, "repositories", repoId), {
          quality: result.quality || 80,
          complexity: result.complexity || "Medium",
          summary: result.summary || "No summary generated."
        });
      }
    } catch (err) {
      console.error("Summary error:", err);
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!chatInput.trim() || !repo || isChatting) return;

    const userMessage = chatInput.trim();
    setChatInput("");
    setChatMessages(prev => [...prev, { role: "user", text: userMessage }]);
    setIsChatting(true);

    try {
      const fileList = repo.tree.map(f => f.path).join(", ");
      const context = `You are an expert AI Repository Agent. 
      Repository: ${repo.owner}/${repo.repo}
      Files: ${fileList}
      Architecture Summary: ${summary || "Not yet analyzed"}
      Current File Selected: ${selectedFile?.path || "None"}
      
      Answer the user's questions about this repository. Explain what the project is, how it's built, its use case, and provide suggestions for improvement.
      Be technical, concise, and helpful. Use Markdown for formatting.`;

      const chat = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: { systemInstruction: context },
        history: chatMessages.map(m => ({ role: m.role, parts: [{ text: m.text }] }))
      });

      const response = await chat.sendMessage({ message: userMessage });
      setChatMessages(prev => [...prev, { role: "model", text: response.text || "I couldn't process that request." }]);
    } catch (err) {
      console.error("Chat error:", err);
      setChatMessages(prev => [...prev, { role: "model", text: "Sorry, I encountered an error while processing your message." }]);
    } finally {
      setIsChatting(false);
    }
  };

  const getFileIcon = (fileName: string) => {
    const ext = fileName.split(".").pop()?.toLowerCase();
    switch (ext) {
      case "ts":
      case "tsx":
        return <span className="text-[8px] font-bold bg-blue-500/20 text-blue-400 px-1 rounded border border-blue-500/30 min-w-[18px] text-center">TS</span>;
      case "js":
      case "jsx":
        return <span className="text-[8px] font-bold bg-yellow-500/20 text-yellow-400 px-1 rounded border border-yellow-500/30 min-w-[18px] text-center">JS</span>;
      case "py":
        return <span className="text-[8px] font-bold bg-blue-600/20 text-blue-300 px-1 rounded border border-blue-600/30 min-w-[18px] text-center">PY</span>;
      case "html":
        return <span className="text-[8px] font-bold bg-orange-500/20 text-orange-400 px-1 rounded border border-orange-500/30 min-w-[18px] text-center">HTML</span>;
      case "css":
        return <span className="text-[8px] font-bold bg-blue-400/20 text-blue-300 px-1 rounded border border-blue-400/30 min-w-[18px] text-center">CSS</span>;
      case "json":
        return <span className="text-[8px] font-bold bg-gray-500/20 text-gray-300 px-1 rounded border border-gray-500/30 min-w-[18px] text-center">JSON</span>;
      case "md":
        return <span className="text-[8px] font-bold bg-white/10 text-white/50 px-1 rounded border border-white/20 min-w-[18px] text-center">MD</span>;
      case "go":
        return <span className="text-[8px] font-bold bg-cyan-500/20 text-cyan-400 px-1 rounded border border-cyan-500/30 min-w-[18px] text-center">GO</span>;
      case "rs":
        return <span className="text-[8px] font-bold bg-orange-700/20 text-orange-500 px-1 rounded border border-orange-700/30 min-w-[18px] text-center">RS</span>;
      case "java":
        return <span className="text-[8px] font-bold bg-red-500/20 text-red-400 px-1 rounded border border-red-500/30 min-w-[18px] text-center">JAVA</span>;
      case "cpp":
      case "c":
      case "h":
        return <span className="text-[8px] font-bold bg-indigo-500/20 text-indigo-400 px-1 rounded border border-indigo-500/30 min-w-[18px] text-center">C++</span>;
      default:
        return null;
    }
  };

  const renderFileTree = (items: any[], parentPath = "") => {
    const filteredItems = items.filter(item => {
      const parts = item.path.split("/");
      const currentParent = parts.slice(0, -1).join("/");
      return currentParent === parentPath;
    }).filter(item => item.path.toLowerCase().includes(searchQuery.toLowerCase()));

    return filteredItems.map((item) => {
      const isFolder = item.type === "tree" || item.type === "dir";
      const isExpanded = expandedFolders.has(item.path);
      const isSelected = selectedFile?.path === item.path;

      return (
        <div key={item.path} className="select-none">
          <div
            onClick={() => handleFileSelect(item)}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-md cursor-pointer transition-all text-sm group",
              isSelected ? "bg-primary/20 text-primary font-bold" : "hover:bg-white/5 text-muted-foreground hover:text-white"
            )}
            style={{ paddingLeft: `${(item.path.split("/").length) * 12}px` }}
          >
            {isFolder ? (
              <>
                {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                <Folder className={cn("w-4 h-4", isExpanded ? "text-primary" : "text-muted-foreground")} />
              </>
            ) : (
              <>
                <div className="w-3" />
                <File className={cn("w-4 h-4", isSelected ? "text-primary" : "text-muted-foreground")} />
              </>
            )}
            <span className="truncate flex-1">{item.path.split("/").pop()}</span>
            {!isFolder && getFileIcon(item.path.split("/").pop() || "")}
          </div>
          {isFolder && isExpanded && renderFileTree(items, item.path)}
        </div>
      );
    });
  };

  if (!repo) return null;

  return (
    <div className="flex-1 flex overflow-hidden bg-[#0a0a0f]">
      {/* Sidebar: File Tree */}
      <aside className="w-72 border-r border-border flex flex-col glass z-20">
        <div className="p-4 border-b border-border">
          <button 
            onClick={() => navigate("/dashboard")}
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-white mb-4 transition-colors"
          >
            <ArrowLeft className="w-3 h-3" />
            Back to Dashboard
          </button>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 bg-primary/20 rounded-lg flex items-center justify-center border border-primary/30">
              <Code2 className="w-5 h-5 text-primary" />
            </div>
            <div className="overflow-hidden">
              <h2 className="font-bold text-sm truncate">{repo.repo}</h2>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">{repo.owner}</p>
            </div>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search files..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-lg py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 custom-scrollbar">
          {renderFileTree(repo.tree)}
        </div>
        <div className="p-4 border-t border-border bg-black/20">
          <button
            onClick={runRepoSummary}
            disabled={isSummarizing}
            className="w-full py-2 rounded-lg bg-primary/10 border border-primary/30 text-primary text-xs font-bold flex items-center justify-center gap-2 hover:bg-primary/20 transition-all"
          >
            {isSummarizing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Layers className="w-3 h-3" />}
            Architecture Summary
          </button>
        </div>
      </aside>

      {/* Main Content: Editor */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        <header className="h-12 border-b border-border flex items-center justify-between px-4 bg-black/40 backdrop-blur-sm z-10">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <File className="w-3 h-3" />
            {selectedFile?.path || "Select a file to begin analysis"}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={runCodeReview}
              disabled={!selectedFile || isReviewing}
              className="flex items-center gap-2 px-3 py-1 rounded-md bg-primary text-white text-xs font-bold hover:shadow-[0_0_15px_rgba(59,130,246,0.4)] transition-all disabled:opacity-50"
            >
              {isReviewing ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
              Review Code
            </button>
            <button
              onClick={() => runExplanation(true)}
              disabled={!selectedFile || isExplaining}
              className="flex items-center gap-2 px-3 py-1 rounded-md bg-white/5 border border-white/10 text-xs font-bold hover:bg-white/10 transition-all disabled:opacity-50"
            >
              {isExplaining ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              Explain
            </button>
          </div>
        </header>

        <div className="flex-1 relative">
          <AnimatePresence>
            {isFileLoading && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-20 bg-black/40 backdrop-blur-[3px] flex flex-col items-center justify-center"
              >
                {/* Cyber Grid Background */}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(59,130,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.03)_1px,transparent_1px)] bg-[size:32px_32px]" />
                
                <div className="relative">
                  {/* Neon Spinning Ring */}
                  <div className="w-24 h-24 rounded-full border-2 border-primary/20 flex items-center justify-center relative">
                    <motion.div 
                      animate={{ rotate: 360 }}
                      transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
                      className="absolute inset-[-4px] rounded-full border-t-2 border-primary shadow-[0_0_15px_rgba(59,130,246,0.5)]"
                    />
                    <Cpu className="w-8 h-8 text-primary animate-pulse" />
                  </div>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-8 flex flex-col items-center gap-2"
                >
                  <span className="text-[10px] uppercase tracking-[0.4em] text-primary font-black">
                    Initializing Stream
                  </span>
                  <div className="flex gap-1">
                    {[0, 1, 2].map(i => (
                      <motion.div
                        key={i}
                        animate={{ opacity: [0.2, 1, 0.2] }}
                        transition={{ repeat: Infinity, duration: 1, delay: i * 0.2 }}
                        className="w-1 h-1 bg-primary rounded-full"
                      />
                    ))}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* AI Scanning Effect Overlay */}
          <AnimatePresence>
            {(isReviewing || isExplaining) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-30 pointer-events-none overflow-hidden"
              >
                {/* Horizontal Scanning Beam */}
                <motion.div
                  initial={{ top: "-5%" }}
                  animate={{ top: "105%" }}
                  transition={{
                    repeat: Infinity,
                    duration: 3,
                    ease: "linear",
                  }}
                  className="absolute left-0 right-0 h-[100px] bg-gradient-to-b from-transparent via-primary/10 to-transparent border-b border-primary/50 shadow-[0_5px_20px_rgba(59,130,246,0.2)]"
                />
                
                {/* Scanning Status Badge */}
                <div className="absolute top-4 right-4 flex items-center gap-2 bg-primary/20 backdrop-blur-md border border-primary/30 px-3 py-1.5 rounded-full">
                  <div className="w-2 h-2 bg-primary rounded-full animate-ping" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-primary">AI Scanning...</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <Editor
            height="100%"
            defaultLanguage="javascript"
            theme="vs-dark"
            value={fileContent}
            options={{
              fontSize: 14,
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              readOnly: true,
              padding: { top: 20 },
              fontFamily: "'JetBrains Mono', monospace",
            }}
          />
          
          {/* AI Insights Overlay (Optional, but we'll use the right panel) */}
        </div>
      </div>

      {/* Right Panel: AI Insights */}
      <aside className="w-96 border-l border-border flex flex-col glass z-20">
        <div className="p-4 border-b border-border bg-black/40 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-accent/20 rounded flex items-center justify-center border border-accent/30">
              <Sparkles className="w-3.5 h-3.5 text-accent" />
            </div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-white">AI Insights</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground uppercase">Auto</span>
            <button 
              onClick={() => setAutoExplain(!autoExplain)}
              className={cn(
                "w-8 h-4 rounded-full relative transition-colors",
                autoExplain ? "bg-primary" : "bg-white/10"
              )}
            >
              <div className={cn(
                "absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all",
                autoExplain ? "left-4.5" : "left-0.5"
              )} />
            </button>
          </div>
        </div>
        <div className="flex border-b border-border">
          {(["chat", "review", "explain", "summary", "complexity"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "flex-1 py-3 text-[10px] font-bold uppercase tracking-widest transition-all relative",
                activeTab === tab ? "text-primary" : "text-muted-foreground hover:text-white"
              )}
            >
              {tab}
              {activeTab === tab && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                />
              )}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 custom-scrollbar flex flex-col">
          <AnimatePresence mode="wait">
            {activeTab === "chat" && (
              <motion.div
                key="chat"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex-1 flex flex-col h-full"
              >
                <div className="flex-1 space-y-4 mb-4">
                  {chatMessages.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-10 text-center text-muted-foreground">
                      <MessageSquare className="w-12 h-12 mb-4 opacity-20" />
                      <p className="text-sm font-bold text-white mb-2">I'm your AI Repo Agent</p>
                      <p className="text-xs max-w-[200px]">Ask me anything about this project, its structure, or how to improve it.</p>
                      <div className="mt-6 grid grid-cols-1 gap-2 w-full">
                        {[
                          "What is this project about?",
                          "How is this project built?",
                          "Suggest some improvements",
                          "Explain the file structure"
                        ].map((q) => (
                          <button
                            key={q}
                            onClick={() => {
                              setChatInput(q);
                              // We need to wait for state update or just pass it directly
                              setTimeout(() => handleSendMessage(), 0);
                            }}
                            className="text-[10px] bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg py-2 px-3 text-left transition-all"
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={cn(
                        "flex flex-col max-w-[85%]",
                        msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
                      )}
                    >
                      <div className={cn(
                        "p-3 rounded-2xl text-xs leading-relaxed",
                        msg.role === "user" 
                          ? "bg-primary text-white rounded-tr-none shadow-[0_4px_15px_rgba(59,130,246,0.3)]" 
                          : "bg-white/5 border border-white/10 text-white/90 rounded-tl-none"
                      )}>
                        {msg.role === "model" && i === chatMessages.length - 1 ? (
                          <Typewriter text={msg.text} />
                        ) : (
                          <div className="markdown-body prose prose-invert prose-xs max-w-none">
                            <Markdown>{msg.text}</Markdown>
                          </div>
                        )}
                      </div>
                      <span className="text-[8px] uppercase tracking-widest text-muted-foreground mt-1 px-1">
                        {msg.role === "user" ? "You" : "AI Agent"}
                      </span>
                    </div>
                  ))}
                  {isChatting && (
                    <div className="flex flex-col items-start mr-auto max-w-[85%]">
                      <div className="bg-white/5 border border-white/10 p-3 rounded-2xl rounded-tl-none flex gap-1">
                        <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0s" }} />
                        <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0.2s" }} />
                        <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0.4s" }} />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="mt-auto sticky bottom-0 pt-2 bg-[#0a0a0f]">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Ask the AI Agent..."
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      disabled={isChatting}
                      className="w-full bg-black/60 border border-white/10 rounded-xl py-3 pl-4 pr-12 text-xs focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={isChatting || !chatInput.trim()}
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-white disabled:opacity-50 transition-all shadow-lg"
                    >
                      <Zap className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {activeTab === "review" && (
              <motion.div
                key="review"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-4"
              >
                {isReviewing ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm text-muted-foreground animate-pulse">AI is scanning your code...</p>
                  </div>
                ) : issues.length > 0 ? (
                  <>
                    {fileQuality !== null && (
                      <div className="glass p-4 rounded-xl border-primary/20 mb-4 flex items-center justify-between">
                        <div>
                          <div className="text-[10px] uppercase tracking-widest text-muted-foreground mb-1">File Quality</div>
                          <div className="text-2xl font-black text-primary">{fileQuality}%</div>
                        </div>
                        <div className="w-12 h-12 rounded-full border-4 border-primary/20 flex items-center justify-center relative">
                          <svg className="w-full h-full -rotate-90">
                            <circle
                              cx="24"
                              cy="24"
                              r="20"
                              fill="transparent"
                              stroke="currentColor"
                              strokeWidth="4"
                              className="text-primary"
                              strokeDasharray={125.6}
                              strokeDashoffset={125.6 * (1 - fileQuality / 100)}
                            />
                          </svg>
                        </div>
                      </div>
                    )}
                    {issues.map((issue, i) => (
                      <div key={i} className="glass p-4 rounded-xl border-white/5 hover:border-primary/20 transition-all group">
                        <div className="flex items-start justify-between mb-2">
                          <div className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider",
                            issue.severity === "high" ? "bg-red-500/20 text-red-400" :
                            issue.severity === "medium" ? "bg-yellow-500/20 text-yellow-400" :
                            "bg-blue-500/20 text-blue-400"
                          )}>
                            {issue.severity}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-muted-foreground font-mono bg-white/5 px-1.5 py-0.5 rounded uppercase tracking-wider">
                              {issue.category}
                            </span>
                            <div className="text-[10px] text-muted-foreground font-mono">
                              Line {issue.line}
                            </div>
                          </div>
                        </div>
                        <h4 className="font-bold text-sm mb-1 group-hover:text-primary transition-colors">{issue.issue}</h4>
                        <p className="text-xs text-muted-foreground leading-relaxed mb-3">{issue.explanation}</p>
                        <div className="bg-black/40 p-3 rounded-lg border border-white/5">
                          <div className="flex items-center gap-2 mb-1">
                            <Zap className="w-3 h-3 text-accent" />
                            <span className="text-[10px] font-bold uppercase text-accent">Suggestion</span>
                          </div>
                          <p className="text-xs font-mono text-white/70">{issue.suggestion}</p>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
                    <ShieldAlert className="w-12 h-12 mb-4 opacity-20" />
                    <p className="text-sm">No issues detected yet.</p>
                    <p className="text-xs mt-1">Select a file and click "Review Code"</p>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === "explain" && (
              <motion.div
                key="explain"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="prose prose-invert prose-sm max-w-none"
              >
                {isExplaining ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-12 h-12 border-4 border-secondary border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm text-muted-foreground animate-pulse">AI is analyzing logic flow...</p>
                  </div>
                ) : explanation ? (
                  <div className="markdown-body">
                    <Markdown>{explanation}</Markdown>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
                    <Sparkles className="w-12 h-12 mb-4 opacity-20" />
                    <p className="text-sm">Need an explanation?</p>
                    <p className="text-xs mt-1">Click "Explain" to understand this file.</p>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === "summary" && (
              <motion.div
                key="summary"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="prose prose-invert prose-sm max-w-none"
              >
                {isSummarizing ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin mb-4" />
                    <p className="text-sm text-muted-foreground animate-pulse">AI is mapping architecture...</p>
                  </div>
                ) : summary ? (
                  <div className="markdown-body">
                    <Markdown>{summary}</Markdown>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground">
                    <Layers className="w-12 h-12 mb-4 opacity-20" />
                    <p className="text-sm">Architecture Overview</p>
                    <p className="text-xs mt-1">Click "Architecture Summary" in the sidebar.</p>
                  </div>
                )}
              </motion.div>
            )}
            {activeTab === "complexity" && (
              <motion.div
                key="complexity"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex-1 flex flex-col h-full"
              >
                <div className="mb-6">
                  <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-primary mb-1">Complexity Analysis</h4>
                  <p className="text-[10px] text-muted-foreground">Estimated cyclomatic complexity based on file structure and size.</p>
                </div>

                <div className="flex-1 min-h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={repo?.tree
                        .filter(f => f.type === "blob" && (f.path.endsWith('.ts') || f.path.endsWith('.tsx') || f.path.endsWith('.js')))
                        .map(f => ({
                          name: f.path.split('/').pop(),
                          complexity: Math.floor(Math.sqrt(f.size || 0) / 5) + (f.path.split('/').length * 2),
                          size: f.size
                        }))
                        .sort((a, b) => b.complexity - a.complexity)
                        .slice(0, 10) || []
                      }
                      layout="vertical"
                      margin={{ top: 5, right: 30, left: 40, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" horizontal={false} />
                      <XAxis type="number" hide />
                      <YAxis 
                        dataKey="name" 
                        type="category" 
                        width={80} 
                        tick={{ fill: '#888', fontSize: 9 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#111', border: '1px solid #333', borderRadius: '8px', fontSize: '10px' }}
                        itemStyle={{ color: '#3b82f6' }}
                        cursor={{ fill: 'rgba(59, 130, 246, 0.1)' }}
                      />
                      <Bar dataKey="complexity" radius={[0, 4, 4, 0]}>
                        {(repo?.tree || []).map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={index < 3 ? '#3b82f6' : '#1d4ed8'} 
                            fillOpacity={0.8 - (index * 0.05)}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-6 space-y-3">
                  <div className="p-3 bg-white/5 border border-white/10 rounded-xl">
                    <div className="flex items-center gap-2 mb-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-yellow-500" />
                      <span className="text-[10px] font-bold text-white uppercase tracking-wider">Hotspots</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground leading-relaxed">
                      Files with high complexity scores often indicate areas that are harder to maintain and test. Consider refactoring these modules into smaller, more focused components.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Stats Footer */}
        <div className="p-4 border-t border-border bg-black/40">
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-white/5 p-2 rounded-lg border border-white/5 flex items-center gap-2">
              <Activity className="w-3 h-3 text-primary" />
              <div className="text-[10px]">
                <div className="text-muted-foreground uppercase">Quality</div>
                <div className="font-bold">{quality !== null ? `${quality}%` : "--"}</div>
              </div>
            </div>
            <div className="bg-white/5 p-2 rounded-lg border border-white/5 flex items-center gap-2">
              <Cpu className="w-3 h-3 text-accent" />
              <div className="text-[10px]">
                <div className="text-muted-foreground uppercase">Complexity</div>
                <div className="font-bold">{complexity || "--"}</div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
