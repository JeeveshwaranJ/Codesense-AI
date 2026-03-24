import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import axios from "axios";
import cors from "cors";

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(cors());

  // GitHub API Helper
  const getRepoContents = async (owner: string, repo: string, path: string = "") => {
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
    const response = await axios.get(url);
    return response.data;
  };

  const buildFileTree = async (owner: string, repo: string, currentPath: string = ""): Promise<any> => {
    const contents = await getRepoContents(owner, repo, currentPath);
    const tree: any[] = [];

    for (const item of contents) {
      if (item.type === "dir") {
        // Limit depth for demo purposes or use a more efficient way
        // For now, we'll just return the top level and let the frontend fetch more if needed
        // Or we can recursively fetch (be careful with rate limits)
        tree.push({
          name: item.name,
          path: item.path,
          type: "dir",
          // children: await buildFileTree(owner, repo, item.path) // Recursive
        });
      } else {
        tree.push({
          name: item.name,
          path: item.path,
          type: "file",
          download_url: item.download_url
        });
      }
    }
    return tree;
  };

  // API Routes
  app.post("/api/analyze-repo", async (req, res) => {
    try {
      const { repoUrl } = req.body;
      if (!repoUrl) return res.status(400).json({ error: "Repo URL is required" });

      // Parse GitHub URL: https://github.com/owner/repo
      const match = repoUrl.match(/github\.com\/([^/]+)\/([^/]+)/);
      if (!match) return res.status(400).json({ error: "Invalid GitHub URL" });

      const owner = match[1];
      const repo = match[2].replace(/\.git$/, "");

      // Get recursive tree using GitHub Trees API (more efficient)
      const repoInfo = await axios.get(`https://api.github.com/repos/${owner}/${repo}`);
      const defaultBranch = repoInfo.data.default_branch;
      
      const treeResponse = await axios.get(`https://api.github.com/repos/${owner}/${repo}/git/trees/${defaultBranch}?recursive=1`);
      
      res.json({
        owner,
        repo,
        defaultBranch,
        tree: treeResponse.data.tree,
        languages_url: repoInfo.data.languages_url
      });
    } catch (error: any) {
      console.error("Error analyzing repo:", error.message);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/fetch-file", async (req, res) => {
    try {
      const { url } = req.body;
      if (!url) return res.status(400).json({ error: "URL is required" });
      const response = await axios.get(url);
      res.send(response.data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
