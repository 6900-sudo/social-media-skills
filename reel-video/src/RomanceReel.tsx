// RomanceReel — a cinematic motion-graphics "teaser" treatment for a narrative
// script, built from shot beats (not literal photorealistic footage: Remotion
// is a compositor, it cannot render actors). Moody rain/lamp lighting, Ken-Burns
// camera push, kinetic shot-by-shot typography, timed to caller-supplied beats.
// Self-contained (no footage, no likeness) so it renders headlessly.
import React from 'react';
import {
  AbsoluteFill, Audio, Series, staticFile,
  useCurrentFrame, useVideoConfig, interpolate, spring, random,
} from 'remotion';
import { FontLoader } from './font';
import { FitText } from './components/FitText';

export interface RomanceShot {
  text: string;        // the kinetic text line for this beat, e.g. "A THUD AT THE DOOR."
  mood?: 'cool' | 'warm' | 'flash'; // lighting treatment for this beat
}

export interface RomanceReelProps {
  eyebrow?: string;
  shots: RomanceShot[];
  durationsS: number[]; // seconds per shot, same length as shots, sums to the VO/track length
  accentWarm?: string;
  accentCool?: string;
  voSrc?: string;
  voDurS?: number;
}

const FONT = '"Inter", "Helvetica Neue", system-ui, serif';
const MONO = 'Consolas, "SF Mono", monospace';

// Deterministic per-streak values so the rain field doesn't re-randomize every frame.
const RAIN_COUNT = 46;
const rainSeeds = Array.from({ length: RAIN_COUNT }, (_, i) => ({
  x: random(`rain-x-${i}`) * 1080,
  len: 60 + random(`rain-len-${i}`) * 120,
  speed: 14 + random(`rain-speed-${i}`) * 10,
  phase: random(`rain-phase-${i}`) * 1920,
  opacity: 0.12 + random(`rain-op-${i}`) * 0.22,
}));

const Rain: React.FC<{ intensity: number }> = ({ intensity }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ overflow: 'hidden', pointerEvents: 'none' }}>
      {rainSeeds.map((s, i) => {
        const y = ((s.phase + frame * s.speed) % (1920 + s.len)) - s.len;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: s.x,
              top: y,
              width: 2,
              height: s.len,
              background: `linear-gradient(to bottom, transparent, rgba(190,210,255,${s.opacity * intensity}))`,
              transform: 'rotate(8deg)',
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

const LampGlow: React.FC<{ warmth: number; accentWarm: string }> = ({ warmth, accentWarm }) => {
  const frame = useCurrentFrame();
  const flicker = 0.92 + Math.sin(frame / 7) * 0.04 + Math.sin(frame / 23) * 0.02;
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div
        style={{
          position: 'absolute', top: '18%', left: '50%', width: 820, height: 820, marginLeft: -410,
          borderRadius: '50%',
          background: `radial-gradient(circle, ${accentWarm}${Math.round(warmth * flicker * 80).toString(16).padStart(2, '0')} 0%, ${accentWarm}00 60%)`,
          filter: 'blur(50px)',
        }}
      />
    </AbsoluteFill>
  );
};

const Vignette: React.FC = () => (
  <AbsoluteFill
    style={{
      pointerEvents: 'none',
      background: 'radial-gradient(120% 85% at 50% 45%, transparent 38%, rgba(0,0,0,0.6) 100%)',
    }}
  />
);

const ShotScene: React.FC<{
  shot: RomanceShot; idx: number; total: number; accentWarm: string; accentCool: string;
}> = ({ shot, idx, total, accentWarm, accentCool }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const textIn = spring({ frame, fps, config: { damping: 16, stiffness: 120 } });
  // Ken-Burns: slow push-in across this shot's own duration.
  const zoom = interpolate(frame, [0, durationInFrames], [1, 1.08], { extrapolateRight: 'clamp' });
  const isFlash = shot.mood === 'flash';
  const flashOpacity = isFlash ? interpolate(frame, [0, 4, 14], [0, 0.55, 0], { extrapolateRight: 'clamp' }) : 0;
  const bg = shot.mood === 'cool' ? '#070B14' : shot.mood === 'flash' ? '#0B121E' : '#120B08';
  const accent = shot.mood === 'cool' || shot.mood === 'flash' ? accentCool : accentWarm;

  return (
    <AbsoluteFill style={{ backgroundColor: bg, transform: `scale(${zoom})` }}>
      <LampGlow warmth={shot.mood === 'warm' ? 1 : shot.mood === 'flash' ? 0.3 : 0.5} accentWarm={accentWarm} />
      <Rain intensity={shot.mood === 'flash' ? 1.6 : 0.9} />
      <Vignette />
      {isFlash && (
        <AbsoluteFill style={{ backgroundColor: `rgba(210,225,255,${flashOpacity})`, pointerEvents: 'none' }} />
      )}
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'flex-end', padding: '0 70px 160px' }}>
        <div style={{ opacity: textIn, transform: `translateY(${interpolate(textIn, [0, 1], [26, 0])}px)` }}>
          <div
            style={{
              fontFamily: MONO, fontSize: 24, letterSpacing: 5, color: accent,
              textAlign: 'center', marginBottom: 20, opacity: 0.85,
            }}
          >
            {`SCENE ${idx + 1} / ${total}`}
          </div>
          <FitText
            text={shot.text}
            width={920}
            maxFontSize={82}
            minFontSize={44}
            maxLines={3}
            fontFamily={FONT}
            fontWeight={800}
            letterSpacing="-0.01em"
            style={{
              margin: '0 auto', textAlign: 'center', color: '#fff',
              textShadow: `0 0 40px ${accent}77`,
            }}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const RomanceReel: React.FC<RomanceReelProps> = ({
  eyebrow, shots = [], durationsS = [], accentWarm = '#F3A34D', accentCool = '#6E9FD6', voSrc,
}) => {
  const { fps } = useVideoConfig();
  const frames = durationsS.map((s) => Math.max(1, Math.round(s * fps)));

  return (
    <AbsoluteFill style={{ backgroundColor: '#05030A', fontFamily: FONT }}>
      <FontLoader />
      {voSrc ? <Audio src={staticFile(voSrc)} /> : null}
      {eyebrow ? (
        <AbsoluteFill style={{ alignItems: 'center', paddingTop: 90, pointerEvents: 'none' }}>
          <div style={{ fontFamily: MONO, fontSize: 22, letterSpacing: 6, color: '#ffffffaa' }}>{eyebrow}</div>
        </AbsoluteFill>
      ) : null}
      <Series>
        {shots.map((shot, i) => (
          <Series.Sequence key={i} durationInFrames={frames[i] ?? fps}>
            <ShotScene shot={shot} idx={i} total={shots.length} accentWarm={accentWarm} accentCool={accentCool} />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};
