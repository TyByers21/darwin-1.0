import { useRef, useState, useCallback, useEffect } from "react";

// Plays audio through a real <audio> element and taps it with a Web Audio
// AnalyserNode so we get genuine amplitude data while it plays -- this is
// what lets the orb pulse in sync with actual speech instead of faking it.
//
// We poll the analyser on a requestAnimationFrame loop and expose a single
// 0-1 "level" value representing current loudness.

export function useAudioPlayer() {
  const audioRef = useRef(null);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const sourceNodeRef = useRef(null);
  const rafRef = useRef(null);
  const dataArrayRef = useRef(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [level, setLevel] = useState(0);
  const [playbackError, setPlaybackError] = useState(null);

  // Set up the audio element + Web Audio graph once.
  useEffect(() => {
    const audio = new Audio();
    audio.crossOrigin = "anonymous";
    audioRef.current = audio;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    const audioContext = new AudioContextClass();
    audioContextRef.current = audioContext;

    const sourceNode = audioContext.createMediaElementSource(audio);
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;

    sourceNode.connect(analyser);
    analyser.connect(audioContext.destination);

    sourceNodeRef.current = sourceNode;
    analyserRef.current = analyser;
    dataArrayRef.current = new Uint8Array(analyser.frequencyBinCount);

    const handlePlay = () => setIsPlaying(true);
    const handleEnded = () => {
      setIsPlaying(false);
      setLevel(0);
    };
    const handleError = () => {
      setPlaybackError("Audio playback failed.");
      setIsPlaying(false);
      setLevel(0);
    };

    audio.addEventListener("play", handlePlay);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("play", handlePlay);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      audio.pause();
      audioContext.close();
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Polling loop for amplitude, only runs while playing.
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }

    const analyser = analyserRef.current;
    const dataArray = dataArrayRef.current;

    const tick = () => {
      analyser.getByteFrequencyData(dataArray);
      const avg =
        dataArray.reduce((sum, v) => sum + v, 0) / dataArray.length;
      // Normalize roughly to 0-1. 128 is a reasonable loud-speech ceiling
      // for this fftSize; clamp so occasional peaks don't blow past 1.
      setLevel(Math.min(avg / 128, 1));
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying]);

  const playFromBlob = useCallback(async (blob) => {
    setPlaybackError(null);
    const audio = audioRef.current;
    const audioContext = audioContextRef.current;

    // Browsers suspend AudioContext until a user gesture resumes it.
    // The mic click earlier in the flow counts as that gesture, but we
    // resume defensively here too in case playback is ever triggered
    // without a preceding click.
    if (audioContext.state === "suspended") {
      await audioContext.resume();
    }

    const url = URL.createObjectURL(blob);
    audio.src = url;

    try {
      await audio.play();
    } catch (err) {
      console.error("Playback failed:", err);
      setPlaybackError(
        "Couldn't play audio. Your browser may be blocking autoplay -- try clicking the mic button first."
      );
    }
  }, []);

  const stop = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlaying(false);
    setLevel(0);
  }, []);

  return { playFromBlob, stop, isPlaying, level, playbackError };
}
