import { useNavigate } from "react-router-dom";
import { User, signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { motion } from "motion/react";
import { Code2, Sparkles, Shield, Zap, ArrowRight, Github, Terminal } from "lucide-react";
import { cn } from "../lib/utils";

export default function Landing() {
  const navigate = useNavigate();

  const handleGetStarted = () => {
    navigate("/dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground overflow-hidden selection:bg-primary/30">
      {/* Background elements */}
      <div className="fixed inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/20 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-secondary/20 blur-[120px] rounded-full" />
        <div className="absolute top-[20%] right-[10%] w-[30%] h-[30%] bg-accent/10 blur-[100px] rounded-full" />
        
        {/* Grid pattern */}
        <div className="absolute inset-0 opacity-[0.03] bg-[linear-gradient(to_right,#808080_1px,transparent_1px),linear-gradient(to_bottom,#808080_1px,transparent_1px)] bg-[size:40px_40px]" />
      </div>

      <nav className="relative z-10 h-20 flex items-center justify-between px-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center shadow-[0_0_20px_rgba(59,130,246,0.4)]">
            <Code2 className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-2xl tracking-tighter">
            CodeSense <span className="text-primary">AI</span>
          </span>
        </div>
        
        <div className="flex items-center gap-4">
          <button
            onClick={handleGetStarted}
            className="px-6 py-2 rounded-full bg-primary text-white hover:bg-primary/90 transition-all text-sm font-bold shadow-[0_0_15px_rgba(59,130,246,0.3)]"
          >
            Try Now
          </button>
        </div>
      </nav>

      <main className="relative z-10 max-w-7xl mx-auto px-8 pt-20 pb-32">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-widest mb-6">
              <Sparkles className="w-3 h-3" />
              Powered by Gemini 3.1 Pro
            </div>
            
            <h1 className="text-6xl lg:text-8xl font-black leading-[0.9] tracking-tighter mb-8">
              YOUR AI <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-secondary to-accent">CODE REVIEWER</span>
            </h1>
            
            <p className="text-xl text-muted-foreground leading-relaxed max-w-lg mb-10">
              Paste a GitHub repository URL and let AI detect bugs, explain complex logic, and improve your architecture instantly.
            </p>
            
            <div className="flex flex-wrap gap-4">
              <button
                onClick={handleGetStarted}
                className="px-8 py-4 rounded-xl bg-primary text-white font-bold text-lg flex items-center gap-3 hover:shadow-[0_0_30px_rgba(59,130,246,0.5)] transition-all group"
              >
                Get Started Free
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9, rotateY: 20 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            transition={{ duration: 1, delay: 0.2 }}
            className="relative perspective-1000"
          >
            <div className="glass rounded-2xl p-4 border-primary/20 shadow-[0_0_50px_rgba(59,130,246,0.15)] relative overflow-hidden">
              <div className="flex items-center justify-between mb-4 px-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-red-500/50" />
                  <div className="w-3 h-3 rounded-full bg-yellow-500/50" />
                  <div className="w-3 h-3 rounded-full bg-green-500/50" />
                </div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                  codesense-ai-scanner.sh
                </div>
              </div>
              
              <div className="font-mono text-sm space-y-2 text-white/80">
                <div className="flex gap-3">
                  <span className="text-primary opacity-50">01</span>
                  <span><span className="text-secondary">const</span> analyzeRepo = <span className="text-accent">async</span> (url) =&gt; &#123;</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-primary opacity-50">02</span>
                  <span className="pl-4"><span className="text-secondary">const</span> results = <span className="text-accent">await</span> AI.scan(url);</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-primary opacity-50">03</span>
                  <span className="pl-4"><span className="text-secondary">if</span> (results.bugs.length &gt; <span className="text-accent">0</span>) &#123;</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-primary opacity-50">04</span>
                  <span className="pl-8 text-red-400">console.log("Critical vulnerability detected!");</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-primary opacity-50">05</span>
                  <span className="pl-4">&#125;</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-primary opacity-50">06</span>
                  <span>&#125;;</span>
                </div>
              </div>
              
              {/* Floating AI Insight */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -right-8 top-1/2 glass p-4 rounded-xl border-accent/30 shadow-[0_0_30px_rgba(0,255,204,0.2)] max-w-[200px]"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-2 h-2 rounded-full bg-accent animate-pulse" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-accent">AI Insight</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Detected hardcoded API key in <span className="text-accent">auth.py:42</span>. Recommendation: Use environment variables.
                </p>
              </motion.div>
            </div>
          </motion.div>
        </div>

        <div className="mt-32 grid md:grid-cols-3 gap-8">
          {[
            {
              icon: <Zap className="w-6 h-6 text-primary" />,
              title: "Instant Analysis",
              desc: "Get a full repository review in seconds, not hours."
            },
            {
              icon: <Shield className="w-6 h-6 text-secondary" />,
              title: "Security First",
              desc: "Detect vulnerabilities and bad practices before they hit production."
            },
            {
              icon: <Terminal className="w-6 h-6 text-accent" />,
              title: "Deep Context",
              desc: "AI understands your entire architecture, not just individual files."
            }
          ].map((feature, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + i * 0.1 }}
              className="glass p-8 rounded-2xl border-white/5 hover:border-primary/30 transition-all group"
            >
              <div className="mb-4 group-hover:scale-110 transition-transform">{feature.icon}</div>
              <h3 className="text-xl font-bold mb-2">{feature.title}</h3>
              <p className="text-muted-foreground leading-relaxed">{feature.desc}</p>
            </motion.div>
          ))}
        </div>
      </main>
    </div>
  );
}
