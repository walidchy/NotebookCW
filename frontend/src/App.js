import React, { useState, useRef, useEffect } from "react";
import { FileText, Send, Sparkles, Plus, BookOpen, CheckCircle, Image } from "lucide-react";
import ReactMarkdown from "react-markdown";
import "./App.css";

const apiBase = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");
const notebookStorageKey = "notebookcw.activeNotebook";
let notebookId = "";

try {
  notebookId = sessionStorage.getItem(notebookStorageKey) || "";
} catch {
  // The notebook still works for this page when session storage is unavailable.
}

function rememberNotebook(id) {
  notebookId = id;
  try {
    if (id) sessionStorage.setItem(notebookStorageKey, id);
    else sessionStorage.removeItem(notebookStorageKey);
  } catch {
    // Keep the active ID in memory.
  }
}

async function requestApi(path, options = {}) {
  const headers = new Headers(options.headers);
  if (notebookId && path !== "/generate-image") headers.set("X-Notebook-ID", notebookId);
  const response = await fetch(`${apiBase}${path}`, { ...options, headers });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || "The server could not complete the request. Please try again.");
    error.status = response.status;
    throw error;
  }
  return data;
}

function App() {
  const [files, setFiles] = useState([]); // Array of strings (filenames)
  const [messages, setMessages] = useState([
    { role: "ai", content: "Hello! Upload a PDF to start chatting with your sources." }
  ]);
  const [suggestions, setSuggestions] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [restoring, setRestoring] = useState(() => Boolean(notebookId));
  const [error, setError] = useState("");
  const fileInput = useRef(null);

  // Modes: 'chat', 'briefing', 'quiz', 'image'
  const [mode, setMode] = useState("chat");
  const [briefingContent, setBriefingContent] = useState("");
  const [quizData, setQuizData] = useState([]);
  const [imagePrompt, setImagePrompt] = useState("");
  const [generatedImageUrl, setGeneratedImageUrl] = useState("");
  const [imageError, setImageError] = useState("");

  const messagesEndRef = useRef(null);

  useEffect(() => {
    const thread = messagesEndRef.current;
    if (thread) thread.scrollTop = thread.scrollHeight;
  }, [messages, loading, mode]);

  useEffect(() => {
    if (!notebookId) return;
    const controller = new AbortController();
    requestApi("/sources", { signal: controller.signal })
      .then(({ allFiles }) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(allFiles)) throw new Error("Invalid source list");
        setFiles(allFiles);
        if (!allFiles.length) rememberNotebook("");
      })
      .catch(() => {
        if (!controller.signal.aborted) setError("Could not restore your sources. Reload to try again or add a PDF.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, []);

  function showRequestError(error) {
    if (error.status === 410) {
      rememberNotebook("");
      setFiles([]);
      setSuggestions([]);
      setBriefingContent("");
      setQuizData([]);
      setMode("chat");
    }
    setError(error.message);
  }

  const handleFileChange = async (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;
    e.target.value = "";
    if (!selectedFile.name.toLowerCase().endsWith(".pdf")) {
      setError("Choose a PDF file.");
      return;
    }

    setError("");
    setUploading(true);
    const formData = new FormData();
    formData.append("pdf", selectedFile);

    try {
      const data = await requestApi("/upload", {
        method: "POST",
        body: formData,
      });
      if (!data.success || !data.notebookId || !Array.isArray(data.allFiles)) {
        throw new Error("The server did not return an active notebook. Use matching backend and frontend versions.");
      }
      rememberNotebook(data.notebookId);
      setFiles(data.allFiles);
      setSuggestions(data.suggestions || []);
      setMessages(prev => [
        ...prev,
        { role: "ai", content: "PDF added. Ask a question about your sources." }
      ]);
      setBriefingContent("");
      setQuizData([]);
      setMode("chat");
    } catch (err) {
      showRequestError(err);
    } finally {
      setUploading(false);
    }
  };

  const sendMessage = async (text = input) => {
    if (!text.trim() || loading || uploading) return;
    if (files.length === 0) {
      setError("Add a PDF before asking a question.");
      return;
    }

    setError("");
    const userMsg = text;
    setInput("");
    setMessages(prev => [...prev, { role: "user", content: userMsg }]);
    setLoading(true);

    try {
      const data = await requestApi("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMsg }),
      });

      setMessages(prev => [...prev, { role: "ai", content: data.answer }]);
    } catch (err) {
      showRequestError(err);
      setMessages((previous) => previous.slice(0, -1));
      setInput((previous) => previous || userMsg);
    } finally {
      setLoading(false);
    }
  };

  const loadBriefing = async () => {
    if (files.length === 0 || loading || uploading) return;
    setError("");
    setLoading(true);
    setMode("briefing");

    if (!briefingContent) {
      try {
        const data = await requestApi("/briefing", { method: "POST" });
        setBriefingContent(data.briefing);
      } catch (e) {
        showRequestError(e);
      }
    }
    setLoading(false);
  };

  const [quizCount, setQuizCount] = useState(10); // Default to 10

  const loadQuiz = async () => {
    if (files.length === 0 || loading || uploading) return;
    setMode("quiz");
    const count = Number(quizCount);
    if (!Number.isInteger(count) || count < 1 || count > 20) {
      setError("Enter a whole number between 1 and 20.");
      return;
    }
    setError("");
    setLoading(true);

    // Always fetch if loading explicitly or if forced
    try {
      const data = await requestApi("/quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ numQuestions: count })
      });
      setQuizData(data.quiz || []);
    } catch (e) {
      showRequestError(e);
    }
    setLoading(false);
  };

  const generateImage = async () => {
    if (!imagePrompt.trim() || loading || uploading) return;
    setLoading(true);
    setGeneratedImageUrl("");
    setImageError("");

    try {
      const data = await requestApi("/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: imagePrompt })
      });
      if (data.imageUrl) {
        setGeneratedImageUrl(data.imageUrl);
      } else {
        setImageError(data.error || "Failed to generate image.");
      }
    } catch (e) {
      setImageError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const busy = loading || uploading || restoring;

  return (
    <div className="notebook">
      <aside className="notebook-sidebar" aria-label="Notebook controls">
        <h1 className="notebook-brand"><FileText aria-hidden="true" size={22} /> NotebookCW</h1>
        <input ref={fileInput} type="file" accept=".pdf,application/pdf" hidden onChange={handleFileChange} />
        <button className="source-button" type="button" disabled={busy} onClick={() => fileInput.current.click()}>
          <Plus aria-hidden="true" size={19} /> {restoring ? "Restoring sources…" : uploading ? "Uploading…" : "Add PDF"}
        </button>

        <nav className="notebook-tools" aria-label="Notebook tools">
          <button type="button" aria-pressed={mode === "chat"} onClick={() => { setMode("chat"); setError(""); }}>
            <Sparkles aria-hidden="true" size={18} /> Chat
          </button>
          <button type="button" aria-pressed={mode === "briefing"} disabled={!files.length || busy} onClick={loadBriefing}>
            <BookOpen aria-hidden="true" size={18} /> Briefing
          </button>
          <button type="button" aria-pressed={mode === "quiz"} disabled={!files.length || busy} onClick={loadQuiz}>
            <CheckCircle aria-hidden="true" size={18} /> Quiz
          </button>
          <button type="button" aria-pressed={mode === "image"} disabled={busy} onClick={() => { setMode("image"); setError(""); }}>
            <Image aria-hidden="true" size={18} /> Image generator
          </button>
        </nav>

        {files.length > 0 && (
          <details className="source-list">
            <summary>Sources ({files.length})</summary>
            <ul>
              {files.map((fileName, index) => <li key={index}>{fileName}</li>)}
            </ul>
          </details>
        )}
      </aside>

      <main className="notebook-main">
        {error && <p className="notebook-error" role="alert">{error}</p>}

        {mode === "chat" && (
          <>
            <h2 className="notebook-heading">Chat with your PDFs</h2>
            <div className="notebook-content chat-thread" ref={messagesEndRef} aria-live="polite">
              {messages.map((message, index) => (
                <div className={`message message-${message.role}`} key={index}>
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
              ))}
              {loading && <p role="status">Thinking…</p>}
            </div>
            {suggestions.length > 0 && messages.length < 3 && (
              <div className="suggestions">
                {suggestions.map((suggestion, index) => (
                  <button key={index} type="button" disabled={busy} onClick={() => sendMessage(suggestion)}>
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
            <form className="chat-composer" onSubmit={(event) => { event.preventDefault(); sendMessage(); }}>
              <input
                type="text"
                aria-label="Question about your PDFs"
                placeholder={files.length ? "Ask about your PDFs…" : "Add a PDF to start chatting"}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                disabled={!files.length}
              />
              <button type="submit" aria-label="Send question" disabled={!files.length || !input.trim() || busy}>
                <Send aria-hidden="true" size={18} />
              </button>
            </form>
          </>
        )}

        {mode === "briefing" && (
          <>
            <h2 className="notebook-heading">Briefing</h2>
            <div className="notebook-content notebook-panel">
              {loading ? <p role="status">Generating briefing…</p> : <ReactMarkdown>{briefingContent}</ReactMarkdown>}
            </div>
          </>
        )}

        {mode === "quiz" && (
          <>
            <h2 className="notebook-heading">Quiz</h2>
            <div className="notebook-content notebook-panel">
              <form className="quiz-controls" onSubmit={(event) => { event.preventDefault(); loadQuiz(); }}>
                <label htmlFor="quiz-count">Questions</label>
                <input
                  id="quiz-count"
                  type="number"
                  min="1"
                  max="20"
                  required
                  value={quizCount}
                  onChange={(event) => setQuizCount(event.target.value)}
                />
                <button type="submit" disabled={busy}>Generate quiz</button>
              </form>
              {loading ? <p role="status">Generating quiz…</p> : quizData.map((question, index) => (
                <QuizCard key={`${index}-${question.question}`} question={question} index={index} />
              ))}
            </div>
          </>
        )}

        {mode === "image" && (
          <>
            <h2 className="notebook-heading">Image generator</h2>
            <div className="notebook-content notebook-panel">
              <form className="image-form" onSubmit={(event) => { event.preventDefault(); generateImage(); }}>
                <label htmlFor="image-prompt">Image prompt</label>
                <textarea
                  id="image-prompt"
                  placeholder="Describe the image you want to generate…"
                  value={imagePrompt}
                  onChange={(event) => setImagePrompt(event.target.value)}
                />
                <button type="submit" disabled={busy || !imagePrompt.trim()}>
                  {loading ? "Generating…" : "Generate image"}
                </button>
              </form>
              {imageError && <p className="notebook-error" role="alert">{imageError}</p>}
              {generatedImageUrl && (
                <figure className="generated-image">
                  <img src={generatedImageUrl} alt="Generated result" />
                  <figcaption><a href={generatedImageUrl} target="_blank" rel="noreferrer">View full size</a></figcaption>
                </figure>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function QuizCard({ question, index }) {
  const [showAnswer, setShowAnswer] = useState(false);

  return (
    <article className="quiz-card">
      <h3>{index + 1}. {question.question}</h3>
      <ul>
        {question.options.map((option, i) => <li key={i}>{option}</li>)}
      </ul>
      <button type="button" aria-expanded={showAnswer} onClick={() => setShowAnswer(!showAnswer)}>
        {showAnswer ? "Hide answer" : "Show answer"}
      </button>
      {showAnswer && <p>Answer: {question.answer}</p>}
    </article>
  );
}

export default App;
