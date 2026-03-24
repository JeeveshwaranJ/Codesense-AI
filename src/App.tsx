import { useState, useEffect } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "./firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import Landing from "./components/Landing";
import Dashboard from "./components/Dashboard";
import RepoAnalysis from "./components/RepoAnalysis";
import Layout from "./components/Layout";

import ErrorBoundary from "./components/ErrorBoundary";

export default function App() {
  return (
    <ErrorBoundary>
      <Router>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/repo/:repoId" element={<RepoAnalysis />} />
          </Route>
        </Routes>
      </Router>
    </ErrorBoundary>
  );
}
