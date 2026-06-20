import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useVoice } from "./useVoice.js";
import { useAudioPlayer } from "./useAudioPlayer.js";
import DarwinOrb from "./DarwinOrb.jsx";

export default function App() {
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const messagesEndRef = useRef(null);

  // Initialize a session with the backend once on load.
  useEffect(() => {
    fetch("/api/session", { method: "POST" })
      .then((res) => res.json())
      .then((data) => setSessionId(data.sessionId))
      .catch(() => setErrorMsg("Could not reach D.A.R.W.I.N.'s server."));
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const {
    playFromBlob,
    stop: stopPlayback,
    isPlaying: isSpeaking,
    level: audioLevel,
    playbackError,
  } = useAudioPlayer();

  // Calls the backend to turn text into speech audio, then plays it.
  const speakReply = useCallback(
    async (text) => {
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text }),
        });

        if (!res.ok) {
          console.error("Speech generation failed:", await res.text());
          return; // fail silently for voice -- the text reply is still shown
        }

        const blob = await res.blob();
        await playFromBlob(blob);
      } catch (err) {
        console.error("Error generating speech:", err);
      }
    },
    [playFromBlob]
  );

  const sendMessage = useCallback(
    async (text) => {
      if (!text.trim() || !sessionId) return;

      setMessages((prev) => [...prev, { role: "user", content: text }]);
      setInputText("");
      setIsThinking(true);
      setErrorMsg(null);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessionId, message: text }),
        });

        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || "Unknown error");
        }

        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.reply },
        ]);
        setIsThinking(false);
        speakReply(data.reply);
      } catch (err) {
        console.error(err);
        setErrorMsg(
          "D.A.R.W.I.N. couldn't respond. Check that the server is running."
        );
        setIsThinking(false);
      }
    },
    [sessionId, speakReply]
  );

  const handleVoiceResult = useCallback(
    (transcript) => {
      sendMessage(transcript);
    },
    [sendMessage]
  );

  const { isListening, isSupported, startListening, stopListening } =
    useVoice({ onResult: handleVoiceResult });

  // Single source of truth for which visual state the orb should show.
  // Priority: speaking > thinking > listening > idle.
  const darwinState = useMemo(() => {
    if (isSpeaking) return "speaking";
    if (isThinking) return "thinking";
    if (isListening) return "listening";
    return "idle";
  }, [isSpeaking, isThinking, isListening]);

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(inputText);
  };

  const handleMicClick = () => {
    if (isSpeaking) stopPlayback();
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>D.A.R.W.I.N.</h1>
        <span className={`status-dot ${sessionId ? "online" : "offline"}`} />
        <span className="status-text">
          {sessionId ? "Online" : "Connecting..."}
        </span>
      </header>

      <DarwinOrb state={darwinState} level={audioLevel} />
      <p className="orb-state-label">{darwinState}</p>

      <main className="chat-window">
        {messages.length === 0 && (
          <p className="empty-state">Say something or type below to begin.</p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`message ${msg.role}`}>
            <span className="message-label">
              {msg.role === "user" ? "You" : "D.A.R.W.I.N."}
            </span>
            <p>{msg.content}</p>
          </div>
        ))}
        {isThinking && (
          <div className="message assistant thinking">
            <span className="message-label">D.A.R.W.I.N.</span>
            <p>...</p>
          </div>
        )}
        <div ref={messagesEndRef} />
      </main>

      {errorMsg && <div className="error-banner">{errorMsg}</div>}
      {playbackError && <div className="error-banner">{playbackError}</div>}

      <form className="input-row" onSubmit={handleSubmit}>
        <button
          type="button"
          className={`mic-button ${isListening ? "listening" : ""} ${
            isSpeaking ? "speaking" : ""
          }`}
          onClick={handleMicClick}
          disabled={!isSupported}
          title={
            isSupported
              ? "Click to talk"
              : "Voice input not supported in this browser"
          }
        >
          {isListening ? "Listening..." : isSpeaking ? "Speaking..." : "🎙"}
        </button>
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type a message to D.A.R.W.I.N..."
        />
        <button type="submit" disabled={!sessionId || isThinking}>
          Send
        </button>
      </form>

      {!isSupported && (
        <p className="browser-warning">
          Voice input isn't supported in this browser. Try Chrome or Edge for
          full functionality.
        </p>
      )}
    </div>
  );
}
