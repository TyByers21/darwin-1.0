import { useState, useRef, useCallback, useEffect } from "react";

// Wraps the browser's Web Speech API:
// - SpeechRecognition for speech-to-text (listening)
// - SpeechSynthesis for text-to-speech (speaking)
//
// NOTE: SpeechRecognition is only reliably supported in Chrome/Edge today.
// Firefox and Safari support is partial or absent. We detect support and
// surface that to the UI rather than failing silently.

// Maps the browser's raw error codes to messages a person can actually act on.
// See: https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognitionErrorEvent/error
function describeError(code) {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access was blocked. Click the camera/lock icon in your browser's address bar and allow microphone access for this site, then try again.";
    case "no-speech":
      return "No speech detected. Check that the correct microphone is selected in your OS sound settings, then try again.";
    case "audio-capture":
      return "No microphone was found. Check that one is connected and selected as the default input device.";
    case "network":
      return "A network error interrupted speech recognition. Try again.";
    case "aborted":
      return null; // user-initiated stop, not a real error
    default:
      return `Speech recognition error: ${code}`;
  }
}

export function useVoice({ onResult }) {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isSupported, setIsSupported] = useState(true);
  const [voiceError, setVoiceError] = useState(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      onResult(transcript);
    };

    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
    };
  }, [onResult]);

  const startListening = useCallback(() => {
    if (!recognitionRef.current || isListening) return;
    setIsListening(true);
    recognitionRef.current.start();
  }, [isListening]);

  const stopListening = useCallback(() => {
    if (!recognitionRef.current) return;
    recognitionRef.current.stop();
    setIsListening(false);
  }, []);

  const speak = useCallback((text) => {
    if (!window.speechSynthesis) return;

    // Cancel anything currently being spoken before starting new speech.
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }, []);

  const stopSpeaking = useCallback(() => {
    window.speechSynthesis?.cancel();
    setIsSpeaking(false);
  }, []);

  return {
    isListening,
    isSpeaking,
    isSupported,
    startListening,
    stopListening,
    speak,
    stopSpeaking,
  };
}
