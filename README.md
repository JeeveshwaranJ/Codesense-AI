⭐ Star this repo if you find it useful
# CodeSense AI — Intelligent Code Reviewer

CodeSense AI is an AI-powered repository analysis platform that reviews GitHub projects, detects bugs, explains code logic, and suggests improvements automatically.

The system allows developers to **upload a GitHub repository and interact with it using an AI agent**, making it easier to understand large codebases, detect problems, and improve code quality.

Instead of manually reviewing thousands of lines of code, developers can **chat with their repository and receive intelligent insights instantly.**

---

# Features

## AI Repository Agent

Developers can ask questions about the repository such as:

* What technologies are used in this project?
* Explain the authentication system
* Which files are most complex?
* How can the performance be improved?

The AI analyzes the repository structure and code files to generate accurate responses.

---

## GitHub Repository Scanner

The system scans repositories and builds a structured representation of the project.

Capabilities include:

* Cloning GitHub repositories
* Detecting programming languages
* Extracting file structure
* Identifying key project components

---

## AI Code Review

CodeSense AI automatically reviews code and detects issues such as:

* Logical bugs
* Security vulnerabilities
* Inefficient algorithms
* Unused variables
* Bad coding practices

Each issue includes:

* severity level
* explanation
* improvement suggestion

---

## Code Explanation

Developers can select any file and request an explanation.

The AI provides:

* purpose of the file
* logic breakdown
* explanation of important functions
* architecture insights

This is especially useful when exploring unfamiliar repositories.

---

## Improvement Suggestions

The AI suggests improvements including:

* refactoring opportunities
* better design patterns
* performance optimizations
* architectural improvements

---

## Code Complexity Analysis

The system calculates code complexity metrics such as:

* Cyclomatic Complexity
* Maintainability Score
* File Complexity Ranking

A visual chart shows which files are the most complex.

---

## Repository Architecture Summary

CodeSense AI automatically generates a high-level architecture overview including:

* project type
* programming languages
* frameworks and libraries
* system structure

---

# Example Use Cases

* Understanding large open source repositories
* Reviewing pull requests
* Learning unfamiliar codebases
* Detecting performance problems
* Improving software architecture

---

# Tech Stack

Backend

* Python
* FastAPI
* GitPython
* AST (Abstract Syntax Tree) parsing
* Redis (caching)

Frontend

* Next.js
* TailwindCSS
* Monaco Code Editor
* Framer Motion

AI Layer

* Google Gemini API

Database

* PostgreSQL

---

# System Architecture

User
↓
Frontend Dashboard
↓
FastAPI Backend
↓
Repository Parser
↓
Code Analyzers
↓
AI Review Engine

---

# Project Structure

codesense-ai

backend
├── api
├── agents
├── analyzers
├── services
├── models

frontend
├── pages
├── components
├── hooks

docker
├── docker-compose.yml

README.md

---

# Installation

Clone the repository

git clone https://github.com/yourusername/codesense-ai

cd codesense-ai

---

Install backend dependencies

pip install -r requirements.txt

---

Run the backend server

uvicorn main:app --reload

---

Install frontend dependencies

cd frontend

npm install

---

Run frontend

npm run dev

---

# Environment Variables

Create a `.env` file.

Example:

GEMINI_API_KEY=your_api_key_here

GITHUB_TOKEN=your_github_token

REDIS_URL=redis://localhost:6379

DATABASE_URL=postgresql://user:password@localhost:5432/codesense

---

# API Endpoints

POST /analyze-repo
Scan GitHub repository

POST /review-code
Analyze file and detect issues

POST /explain-code
Explain file logic

POST /repo-summary
Generate architecture overview

POST /repo-agent
Ask questions about repository

---

# Future Improvements

* AI Pull Request reviewer
* Dependency vulnerability detection
* Automated unit test generation
* Code graph visualization
* Multi-repository analysis

---

# Why This Project Exists

Understanding large codebases is difficult and time-consuming.

CodeSense AI uses large language models and static code analysis to make repository exploration and code reviews significantly faster.

The goal is to provide developers with an intelligent assistant that helps them understand, analyze, and improve code.

---

# License

MIT License
