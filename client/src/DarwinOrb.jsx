import { useMemo } from "react";

// The orb's visual states:
// - idle: slow, gentle breathing pulse
// - listening: tighter, brighter, faster pulse
// - thinking: swirling inner particles, irregular motion
// - speaking: scale/glow driven directly by real audio amplitude (level 0-1)
//
// We use plain SVG + CSS animations rather than WebGL/Three.js -- see chat
// notes on why: this gets us a convincing layered-glow "energy orb" look
// without the complexity of a 3D rendering pipeline, and it's easy to
// keep tuning together since it's just SVG attributes and CSS.

export default function DarwinOrb({ state, level = 0 }) {
  // For the "speaking" state we map live amplitude (0-1) to a scale and
  // glow intensity. We floor it a bit so the orb doesn't go fully flat
  // during quiet syllables -- it should look alive, not jumpy.
  const speakingScale = useMemo(() => {
    const floor = 0.92;
    const ceiling = 1.22;
    return floor + level * (ceiling - floor);
  }, [level]);

  const speakingGlow = useMemo(() => {
    const floor = 14;
    const ceiling = 50;
    return floor + level * (ceiling - floor);
  }, [level]);

  const orbClass = `darwin-orb darwin-orb--${state}`;

  return (
    <div className="darwin-orb-wrapper">
      <svg
        className={orbClass}
        viewBox="0 0 300 300"
        style={
          state === "speaking"
            ? {
                "--speak-scale": speakingScale,
                "--speak-glow": `${speakingGlow}px`,
              }
            : undefined
        }
      >
        <defs>
          <radialGradient id="orbCore" cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#bfeeff" />
            <stop offset="35%" stopColor="#4fd1ff" />
            <stop offset="75%" stopColor="#1788c9" />
            <stop offset="100%" stopColor="#0a3a52" />
          </radialGradient>
          <radialGradient id="orbHalo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4fd1ff" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#4fd1ff" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* outer halo, blurred glow ring */}
        <circle
          className="orb-halo"
          cx="150"
          cy="150"
          r="130"
          fill="url(#orbHalo)"
        />

        {/* main body */}
        <circle
          className="orb-core"
          cx="150"
          cy="150"
          r="80"
          fill="url(#orbCore)"
        />

        {/* inner swirl lines, animate faster during "thinking" */}
        <g className="orb-swirl" stroke="#eafcff" strokeWidth="1.4" fill="none" opacity="0.55">
          <path d="M 95 150 A 55 55 0 1 1 205 150" />
          <path d="M 110 120 A 45 45 0 1 0 190 180" />
          <path d="M 120 185 A 38 38 0 1 1 180 115" />
        </g>

        {/* thin outer ring, brightens when listening */}
        <circle
          className="orb-ring"
          cx="150"
          cy="150"
          r="105"
          fill="none"
          stroke="#4fd1ff"
          strokeWidth="1.5"
          opacity="0.4"
        />
      </svg>
    </div>
  );
}
