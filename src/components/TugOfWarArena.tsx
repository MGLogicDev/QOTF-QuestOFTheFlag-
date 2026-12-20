import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

export interface ArenaPuller {
  id: string;
  name: string;
  emoji: string;
}

export type ArenaMatchResult = 'team1' | 'team2' | 'tie' | null;

export interface TugOfWarArenaProps {
  ropePosition: number; // 5 to 95 (50 = center, <50 = Team 1 winning, >50 = Team 2 winning)
  team1Name: string;
  team2Name: string;
  team1Pullers: ArenaPuller[];
  team2Pullers: ArenaPuller[];
  lastImpulse?: {
    id: number;
    delta: number; // negative = Team 1 pull, positive = Team 2 pull
    side: 1 | 2 | 0;
  };
  matchResult?: ArenaMatchResult;
  compact?: boolean;
}

interface DustParticle {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  color: string;
}

interface BodyPhysics {
  y: number; // vertical offset above ground (0 = on ground, negative = airborne)
  vy: number;
  xOffset: number;
  vx: number;
  rotation: number; // degrees (0 = upright, ±88 = laying flat on ground)
  vRot: number;
  squashY: number; // 1 = normal, <1 = landing squash, >1 = jump stretch
  bounced: boolean;
  jumpCooldown: number;
}

interface PhysicsSnapshot {
  pos: number;
  vel: number;
  tension: number;
  sag: number;
  leftLean: number;
  rightLean: number;
  heavePhase: number;
  ropeScroll: number;
  leftBody: BodyPhysics;
  rightBody: BodyPhysics;
  particles: DustParticle[];
}

const VIEW_W = 880;
const VIEW_H = 230;
const GROUND_Y = 192;
const ROPE_REST_Y = 126;
const GRAVITY = 980; // Real gravity in px/s²

function quadY(y0: number, cy: number, y1: number, t: number): number {
  const inv = 1 - t;
  return inv * inv * y0 + 2 * inv * t * cy + t * t * y1;
}

function createInitialBody(): BodyPhysics {
  return {
    y: 0,
    vy: 0,
    xOffset: 0,
    vx: 0,
    rotation: 0,
    vRot: 0,
    squashY: 1,
    bounced: false,
    jumpCooldown: 0,
  };
}

interface DetailedCharacterProps {
  x: number;
  ropeY: number;
  side: 1 | 2;
  leanDeg: number;
  heaveOffset: number;
  emoji: string;
  body: BodyPhysics;
  mood: 'pulling' | 'straining' | 'winner' | 'loser';
  phase: number;
  palette: {
    jerseyMain: string;
    jerseyDark: string;
    stripe: string;
    shorts: string;
    skin: string;
    skinShadow: string;
    hair: string;
    shoe: string;
  };
}

/**
 * Detailed, illustrated multi-layered SVG character (not stick figures):
 * Includes shaded jersey, collar, shorts, knee pads, socks, sneakers,
 * sculpted limbs, wristbands, gloved hands gripping the rope, expressive face,
 * sweat/dizzy/celebration overlays, and full gravity-driven jump/fall transforms.
 */
const DetailedPuller: React.FC<DetailedCharacterProps> = ({
  x,
  ropeY,
  side,
  leanDeg,
  heaveOffset,
  emoji,
  body,
  mood,
  phase,
  palette,
}) => {
  const dir = side === 1 ? 1 : -1;
  const isLoser = mood === 'loser';
  const isWinner = mood === 'winner';

  // Local anchor at character's ground contact center (x, GROUND_Y)
  const localRopeY = ropeY - GROUND_Y;
  const torsoTilt = isWinner || isLoser ? 0 : leanDeg;
  const tiltRad = (torsoTilt * Math.PI) / 180;

  const hipX = -dir * 4 + torsoTilt * 0.35;
  const hipY = -44;
  const shoulderX = hipX + Math.sin(tiltRad) * 38;
  const shoulderY = hipY - Math.cos(tiltRad) * 38;
  const headX = shoulderX + Math.sin(tiltRad) * 20;
  const headY = shoulderY - Math.cos(tiltRad) * 20;

  // Hand targets: gripping the rope during match, raised in V-victory when winner, limp when loser
  const frontHandX = isWinner
    ? shoulderX + dir * 24
    : isLoser
      ? shoulderX + dir * 22
      : 32 + heaveOffset * 5;
  const frontHandY = isWinner
    ? shoulderY - 30 - Math.sin(phase * 3) * 4
    : isLoser
      ? shoulderY - 8
      : localRopeY;

  const backHandX = isWinner
    ? shoulderX - dir * 22
    : isLoser
      ? shoulderX - dir * 18
      : 14 + heaveOffset * 4;
  const backHandY = isWinner
    ? shoulderY - 28 + Math.sin(phase * 3) * 4
    : isLoser
      ? shoulderY + 6
      : localRopeY;

  // Elbows
  const frontElbowX = (shoulderX + frontHandX) / 2 - dir * (isWinner ? -4 : 5);
  const frontElbowY = (shoulderY + frontHandY) / 2 + (isWinner ? 6 : 11);
  const backElbowX = (shoulderX + backHandX) / 2 - dir * (isWinner ? 4 : 7);
  const backElbowY = (shoulderY + backHandY) / 2 + (isWinner ? 6 : 12);

  // Feet & knees (braced wide when pulling, tucked slightly when jumping)
  const airborneTuck = isWinner && body.y < -8 ? 8 : 0;
  const frontFootX = isWinner ? dir * 13 : dir * 24;
  const backFootX = isWinner ? -dir * 13 : -dir * 20;
  const footY = -airborneTuck;

  const frontKneeX = (hipX + frontFootX) / 2 + dir * 7;
  const frontKneeY = -24 - airborneTuck * 0.5;
  const backKneeX = (hipX + backFootX) / 2 + dir * 2;
  const backKneeY = -21 - airborneTuck * 0.5;

  const squashX = 2 - body.squashY;
  const pivotY = isLoser ? GROUND_Y - 12 : GROUND_Y;
  const worldX = x + body.xOffset;
  const worldY = pivotY + body.y;

  return (
    <g>
      {/* Dynamic Ground Shadow (shrinks as character jumps higher under gravity) */}
      <ellipse
        cx={worldX}
        cy={GROUND_Y + 4}
        rx={isLoser ? 44 : Math.max(14, 28 + body.y * 0.14)}
        ry={isLoser ? 6 : Math.max(3, 5.5 + body.y * 0.025)}
        fill="rgba(0,0,0,0.34)"
      />

      {/* Character Rigid-Body Transform (Gravity Y, Knockback X, Fall Rotation, Squash & Stretch) */}
      <g
        transform={`translate(${worldX}, ${worldY}) rotate(${body.rotation}) scale(${squashX}, ${body.squashY})`}
      >
        {/* ===== BACK ARM (behind torso) ===== */}
        <path
          d={`M ${shoulderX - dir * 3} ${shoulderY + 2} Q ${backElbowX} ${backElbowY} ${backHandX} ${backHandY}`}
          stroke={palette.skinShadow}
          strokeWidth="9.5"
          strokeLinecap="round"
          fill="none"
        />
        {/* Back Jersey Sleeve */}
        <path
          d={`M ${shoulderX - dir * 3} ${shoulderY + 2} L ${(shoulderX + backElbowX) / 2} ${(shoulderY + backElbowY) / 2}`}
          stroke={palette.jerseyDark}
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* ===== BACK LEG (shorts, calf, sock, sneaker) ===== */}
        <path
          d={`M ${hipX - dir * 3} ${hipY + 2} Q ${backKneeX} ${backKneeY} ${backFootX} ${footY - 5}`}
          stroke={palette.skinShadow}
          strokeWidth="10.5"
          strokeLinecap="round"
          fill="none"
        />
        {/* Back Shorts Leg */}
        <path
          d={`M ${hipX - dir * 3} ${hipY + 2} L ${backKneeX} ${backKneeY}`}
          stroke={palette.shorts}
          strokeWidth="13.5"
          strokeLinecap="round"
        />
        {/* Back Sock */}
        <path
          d={`M ${(backKneeX + backFootX) / 2} ${(backKneeY + footY) / 2} L ${backFootX} ${footY - 4}`}
          stroke="#e2e8f0"
          strokeWidth="9.5"
          strokeLinecap="round"
        />
        {/* Back Sneaker */}
        <path
          d={`M ${backFootX - dir * 7} ${footY - 3} L ${backFootX + dir * 10} ${footY - 3} Q ${backFootX + dir * 13} ${footY - 8} ${backFootX + dir * 5} ${footY - 10} L ${backFootX - dir * 6} ${footY - 9} Z`}
          fill={palette.shoe}
          stroke="#0f172a"
          strokeWidth="1.5"
        />
        <line
          x1={backFootX - dir * 7}
          y1={footY - 2}
          x2={backFootX + dir * 11}
          y2={footY - 2}
          stroke="#f8fafc"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* ===== FRONT LEG (shorts, knee pad, calf, sock, sneaker) ===== */}
        <path
          d={`M ${hipX + dir * 3} ${hipY + 2} Q ${frontKneeX} ${frontKneeY} ${frontFootX} ${footY - 5}`}
          stroke={palette.skin}
          strokeWidth="11"
          strokeLinecap="round"
          fill="none"
        />
        {/* Front Shorts Leg */}
        <path
          d={`M ${hipX + dir * 3} ${hipY + 2} L ${frontKneeX} ${frontKneeY}`}
          stroke={palette.shorts}
          strokeWidth="14.5"
          strokeLinecap="round"
        />
        {/* Knee Pad */}
        <circle cx={frontKneeX} cy={frontKneeY} r="4.5" fill={palette.jerseyDark} />
        {/* Front Sock */}
        <path
          d={`M ${(frontKneeX + frontFootX) / 2} ${(frontKneeY + footY) / 2} L ${frontFootX} ${footY - 4}`}
          stroke="#f8fafc"
          strokeWidth="10"
          strokeLinecap="round"
        />
        {/* Front Sneaker */}
        <path
          d={`M ${frontFootX - dir * 7} ${footY - 3} L ${frontFootX + dir * 11} ${footY - 3} Q ${frontFootX + dir * 14} ${footY - 9} ${frontFootX + dir * 5} ${footY - 11} L ${frontFootX - dir * 6} ${footY - 9} Z`}
          fill={palette.shoe}
          stroke="#0f172a"
          strokeWidth="1.5"
        />
        <line
          x1={frontFootX - dir * 7}
          y1={footY - 2}
          x2={frontFootX + dir * 12}
          y2={footY - 2}
          stroke="#ffffff"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {/* ===== TORSO (Athletic Jersey + Collar + Stripe + Avatar Crest) ===== */}
        <g transform={`translate(${hipX}, ${hipY}) rotate(${torsoTilt})`}>
          {/* Shorts Waistband */}
          <rect
            x="-12"
            y="-4"
            width="24"
            height="10"
            rx="4"
            fill={palette.shorts}
            stroke="#0f172a"
            strokeWidth="1.4"
          />
          {/* Sculpted Jersey Torso */}
          <path
            d="M -13 -3 L -15 -34 Q -14 -42 0 -42 Q 14 -42 15 -34 L 13 -3 Z"
            fill={palette.jerseyMain}
            stroke="#0f172a"
            strokeWidth="1.6"
          />
          {/* Jersey Vertical Side Shading */}
          <path
            d={
              dir === 1
                ? 'M -13 -3 L -15 -34 Q -14 -41 -4 -41 L -4 -3 Z'
                : 'M 13 -3 L 15 -34 Q 14 -41 4 -41 L 4 -3 Z'
            }
            fill={palette.jerseyDark}
            opacity="0.5"
          />
          {/* Athletic Stripe */}
          <rect x="-13.5" y="-17" width="27" height="5" fill={palette.stripe} opacity="0.92" />
          {/* Collar */}
          <path
            d="M -7 -41 Q 0 -35 7 -41"
            fill="none"
            stroke="#f8fafc"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Player Avatar Crest on Chest */}
          <text
            x={dir * 2}
            y="-26"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="11"
            style={{ userSelect: 'none' }}
          >
            {emoji}
          </text>
        </g>

        {/* ===== DETAILED ILLUSTRATED HEAD (Hair, Headband, Face Expressions) ===== */}
        <g transform={`translate(${headX}, ${headY}) rotate(${torsoTilt * 0.45})`}>
          {/* Neck */}
          <rect x="-4.5" y="10" width="9" height="8" rx="3" fill={palette.skinShadow} />

          {/* Ear */}
          <circle cx={-dir * 13} cy="1" r="4" fill={palette.skinShadow} />

          {/* Head Shape */}
          <circle
            cx="0"
            cy="0"
            r="15.5"
            fill={palette.skin}
            stroke="#0f172a"
            strokeWidth="1.6"
          />

          {/* Hair Cap + Spiky Tufts */}
          <path
            d={`M ${-dir * 15} -2 Q ${-dir * 16} -17 0 -17 Q ${dir * 13} -17 ${dir * 14} -7 Q ${dir * 6} -11 ${-dir * 4} -8 Q ${-dir * 11} -5 ${-dir * 15} -2 Z`}
            fill={palette.hair}
          />
          {/* Sport Headband */}
          <path
            d="M -14.5 -6 Q 0 -9.5 14.5 -6 L 14 -2.5 Q 0 -5.5 -14 -2.5 Z"
            fill={palette.stripe}
          />
          {/* Headband Flowing Tails */}
          <path
            d={`M ${-dir * 14} -4 Q ${-dir * 23} ${-5 + Math.sin(phase * 3) * 3} ${-dir * 28} ${-1 + Math.cos(phase * 3) * 2}`}
            stroke={palette.stripe}
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Facial Expressions by Mood */}
          {isLoser ? (
            <>
              {/* Knocked-out X Eyes */}
              <g stroke="#0f172a" strokeWidth="2" strokeLinecap="round">
                <line x1={dir * 2} y1="-2" x2={dir * 6} y2="2" />
                <line x1={dir * 6} y1="-2" x2={dir * 2} y2="2" />
                <line x1={dir * 8} y1="-2" x2={dir * 12} y2="2" />
                <line x1={dir * 12} y1="-2" x2={dir * 8} y2="2" />
              </g>
              {/* Wobbly Open Mouth */}
              <ellipse cx={dir * 7} cy="7" rx="3.5" ry="2.6" fill="#7f1d1d" />
              {/* Dizzy Orbiting Stars */}
              <text
                x={Math.cos(phase * 2.5) * 14}
                y={-21 + Math.sin(phase * 2.5) * 4}
                fontSize="10"
                textAnchor="middle"
              >
                ⭐
              </text>
              <text
                x={Math.cos(phase * 2.5 + Math.PI) * 14}
                y={-21 + Math.sin(phase * 2.5 + Math.PI) * 4}
                fontSize="9"
                textAnchor="middle"
              >
                💫
              </text>
            </>
          ) : isWinner ? (
            <>
              {/* Happy Curved Eyes */}
              <path
                d={`M ${dir * 2} 0 Q ${dir * 4.5} -3.5 ${dir * 7} 0`}
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={`M ${dir * 8.5} 0 Q ${dir * 11} -3.5 ${dir * 13.5} 0`}
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinecap="round"
                fill="none"
              />
              {/* Big Victory Grin */}
              <path
                d={`M ${dir * 3} 5 Q ${dir * 8} 11 ${dir * 12} 5 Z`}
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="1.4"
              />
              {/* Rosy Cheek */}
              <circle cx={dir * 1} cy="4" r="2.4" fill="#fb7185" opacity="0.55" />
            </>
          ) : (
            <>
              {/* Determined / Straining Eyebrows & Eyes */}
              <circle cx={dir * 4.5} cy="0.5" r="2" fill="#0f172a" />
              <circle cx={dir * 10.5} cy="0.5" r="2" fill="#0f172a" />
              <line
                x1={dir * 2}
                y1="-3.5"
                x2={dir * 6.5}
                y2="-2"
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <line
                x1={dir * 13}
                y1="-3.5"
                x2={dir * 8.5}
                y2="-2"
                stroke="#0f172a"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Gritted Teeth Mouth */}
              <rect
                x={dir === 1 ? 4 : -11}
                y="5"
                width="7"
                height="3.6"
                rx="1.5"
                fill="#ffffff"
                stroke="#0f172a"
                strokeWidth="1.2"
              />
              {/* Sweat Drop when straining hard */}
              {mood === 'straining' && (
                <path
                  d={`M ${-dir * 8} -6 Q ${-dir * 11} -1 ${-dir * 8} 1 Q ${-dir * 5} -1 ${-dir * 8} -6 Z`}
                  fill="#38bdf8"
                />
              )}
            </>
          )}
        </g>

        {/* ===== FRONT ARM (Sleeve + Forearm + Wristband + Gloved Hand) ===== */}
        <path
          d={`M ${shoulderX + dir * 2} ${shoulderY + 2} Q ${frontElbowX} ${frontElbowY} ${frontHandX} ${frontHandY}`}
          stroke={palette.skin}
          strokeWidth="10"
          strokeLinecap="round"
          fill="none"
        />
        {/* Front Jersey Sleeve */}
        <path
          d={`M ${shoulderX + dir * 2} ${shoulderY + 2} L ${(shoulderX + frontElbowX) / 2} ${(shoulderY + frontElbowY) / 2}`}
          stroke={palette.jerseyMain}
          strokeWidth="12.5"
          strokeLinecap="round"
        />
        {/* Wristband */}
        <circle
          cx={frontHandX - dir * 5}
          cy={frontHandY}
          r="4.2"
          fill={palette.stripe}
        />

        {/* Gloved Hands */}
        <circle
          cx={backHandX}
          cy={backHandY}
          r="5"
          fill="#f8fafc"
          stroke="#0f172a"
          strokeWidth="1.6"
        />
        <circle
          cx={frontHandX}
          cy={frontHandY}
          r="5.4"
          fill="#ffffff"
          stroke="#0f172a"
          strokeWidth="1.6"
        />
      </g>
    </g>
  );
};

const TEAM1_PALETTE = {
  jerseyMain: '#0284c7',
  jerseyDark: '#0369a1',
  stripe: '#38bdf8',
  shorts: '#0f172a',
  skin: '#fed7aa',
  skinShadow: '#fdba74',
  hair: '#1e293b',
  shoe: '#0ea5e9',
};

const TEAM2_PALETTE = {
  jerseyMain: '#e11d48',
  jerseyDark: '#9f1239',
  stripe: '#fda4af',
  shorts: '#1e1b4b',
  skin: '#f5cba7',
  skinShadow: '#e5a97c',
  hair: '#3b1d0f',
  shoe: '#f43f5e',
};

export const TugOfWarArena: React.FC<TugOfWarArenaProps> = ({
  ropePosition,
  team1Name,
  team2Name,
  team1Pullers,
  team2Pullers,
  lastImpulse,
  matchResult = null,
  compact = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const targetPosRef = useRef(ropePosition);
  const lastImpulseIdRef = useRef(lastImpulse?.id ?? 0);
  const matchResultRef = useRef<ArenaMatchResult>(matchResult);
  const prevMatchResultRef = useRef<ArenaMatchResult>(null);
  const particleIdRef = useRef(1);

  const physRef = useRef<PhysicsSnapshot>({
    pos: ropePosition,
    vel: 0,
    tension: 0.35,
    sag: 8,
    leftLean: -18,
    rightLean: 18,
    heavePhase: 0,
    ropeScroll: 0,
    leftBody: createInitialBody(),
    rightBody: createInitialBody(),
    particles: [],
  });

  const [frame, setFrame] = useState<PhysicsSnapshot>(physRef.current);

  // React to matchResult transitions (launch loser into gravity fall, trigger winner jumps!)
  useEffect(() => {
    matchResultRef.current = matchResult;
    const prev = prevMatchResultRef.current;
    prevMatchResultRef.current = matchResult;

    const p = physRef.current;

    if (matchResult === null) {
      p.leftBody = createInitialBody();
      p.rightBody = createInitialBody();
      return;
    }

    if (matchResult !== prev && (matchResult === 'team1' || matchResult === 'team2')) {
      const loserBody = matchResult === 'team1' ? p.rightBody : p.leftBody;
      const winnerBody = matchResult === 'team1' ? p.leftBody : p.rightBody;
      const fallDir = matchResult === 'team1' ? -1 : 1; // Loser tumbles toward center/flat on ground

      // Launch loser with initial velocity + angular momentum; gravity pulls them down to lay flat
      loserBody.y = -4;
      loserBody.vy = -210;
      loserBody.vx = fallDir * 85;
      loserBody.vRot = fallDir * 290;
      loserBody.bounced = false;
      loserBody.squashY = 1;

      // Launch winner into first celebratory gravity jump
      winnerBody.y = -2;
      winnerBody.vy = -340;
      winnerBody.rotation = 0;
      winnerBody.vRot = 0;
      winnerBody.squashY = 1.12;
      winnerBody.jumpCooldown = 0;
    }
  }, [matchResult]);

  // React to rope position / impulse updates during active gameplay
  useEffect(() => {
    const prevTarget = targetPosRef.current;
    targetPosRef.current = ropePosition;

    const impulseChanged =
      lastImpulse && lastImpulse.id !== lastImpulseIdRef.current;

    if (impulseChanged && lastImpulse) {
      lastImpulseIdRef.current = lastImpulse.id;
    }

    const delta =
      impulseChanged && lastImpulse
        ? lastImpulse.delta
        : ropePosition - prevTarget;

    if (Math.abs(delta) > 0.1 && !matchResultRef.current) {
      const p = physRef.current;
      p.vel += delta * 2.4;
      p.tension = 1;

      if (!prefersReducedMotion) {
        const flagX = 140 + (p.pos / 100) * (VIEW_W - 280);
        const pullLeft = delta < 0;
        const burstColor = pullLeft ? '#38bdf8' : '#fb7185';
        const dustBaseX = pullLeft ? flagX - 175 : flagX + 175;

        for (let i = 0; i < 7; i++) {
          p.particles.push({
            id: particleIdRef.current++,
            x: dustBaseX + (Math.random() - 0.5) * 65,
            y: GROUND_Y - 2,
            vx: (pullLeft ? 1 : -1) * (1.2 + Math.random() * 2.5),
            vy: -(1 + Math.random() * 2.4),
            r: 3 + Math.random() * 4.5,
            life: 1,
            color: 'rgba(226, 232, 240, 0.72)',
          });
        }

        for (let i = 0; i < 8; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.6 + Math.random() * 3.2;
          p.particles.push({
            id: particleIdRef.current++,
            x: flagX,
            y: ROPE_REST_Y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.8,
            r: 2 + Math.random() * 2.5,
            life: 1,
            color: burstColor,
          });
        }
      }
    }
  }, [ropePosition, lastImpulse, prefersReducedMotion]);

  // Real-time 60fps physics loop (Spring-Damper Rope + Gravity Rigid-Body Characters)
  useEffect(() => {
    if (prefersReducedMotion) {
      const leftBody = createInitialBody();
      const rightBody = createInitialBody();
      if (matchResult === 'team1') {
        rightBody.rotation = -88;
        rightBody.y = 4;
      } else if (matchResult === 'team2') {
        leftBody.rotation = 88;
        leftBody.y = 4;
      }
      setFrame({
        pos: ropePosition,
        vel: 0,
        tension: 0.4,
        sag: matchResult ? 46 : 6,
        leftLean: -18,
        rightLean: 18,
        heavePhase: 0,
        ropeScroll: (ropePosition - 50) * 6,
        leftBody,
        rightBody,
        particles: [],
      });
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const stepWinnerJump = (body: BodyPhysics, dt: number, worldX: number, p: PhysicsSnapshot) => {
      if (body.y < 0 || body.vy < 0) {
        body.vy += GRAVITY * dt;
        body.y += body.vy * dt;
        // Stretch vertically while rising/falling
        body.squashY += (1.08 - body.squashY) * Math.min(1, dt * 10);

        if (body.y >= 0) {
          body.y = 0;
          body.vy = 0;
          body.squashY = 0.82; // Compress on landing!
          body.jumpCooldown = 0.14;

          // Celebratory sparkle burst on landing
          for (let i = 0; i < 4; i++) {
            p.particles.push({
              id: particleIdRef.current++,
              x: worldX + (Math.random() - 0.5) * 40,
              y: GROUND_Y - 12,
              vx: (Math.random() - 0.5) * 2.8,
              vy: -(1.4 + Math.random() * 2.2),
              r: 2.5 + Math.random() * 2.2,
              life: 1,
              color: '#fde047',
            });
          }
        }
      } else {
        body.squashY += (1 - body.squashY) * Math.min(1, dt * 14);
        body.jumpCooldown -= dt;
        if (body.jumpCooldown <= 0) {
          body.vy = -335; // Launch next celebratory jump!
          body.squashY = 1.14;
        }
      }
    };

    const stepLoserFall = (
      body: BodyPhysics,
      dt: number,
      targetAngle: number,
      worldX: number,
      p: PhysicsSnapshot,
    ) => {
      // Gravity pulls the knocked-over loser down to the ground
      if (body.y < 4 || body.vy < 0) {
        body.vy += GRAVITY * dt;
        body.y += body.vy * dt;
        body.xOffset += body.vx * dt;
        body.vx *= Math.pow(0.25, dt);

        if (body.y >= 4) {
          body.y = 4;
          if (!body.bounced && Math.abs(body.vy) > 90) {
            body.vy = -body.vy * 0.28; // Ground bounce restitution
            body.bounced = true;
            // Impact dust cloud on ground hit!
            for (let i = 0; i < 9; i++) {
              p.particles.push({
                id: particleIdRef.current++,
                x: worldX + body.xOffset + (Math.random() - 0.5) * 55,
                y: GROUND_Y,
                vx: (Math.random() - 0.5) * 3.8,
                vy: -(0.8 + Math.random() * 2.4),
                r: 3.5 + Math.random() * 4.5,
                life: 1,
                color: 'rgba(226, 232, 240, 0.8)',
              });
            }
          } else {
            body.vy = 0;
            body.vx = 0;
          }
        }
      }

      // Rotate until laying flat on the ground (±88 deg)
      if (Math.abs(targetAngle - body.rotation) > 0.5) {
        body.rotation += body.vRot * dt;
        if (
          (targetAngle > 0 && body.rotation >= targetAngle) ||
          (targetAngle < 0 && body.rotation <= targetAngle)
        ) {
          body.rotation = targetAngle;
          body.vRot = 0;
        }
      }
    };

    const step = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      const p = physRef.current;
      const target = targetPosRef.current;
      const result = matchResultRef.current;

      // Rope Spring-Damper Physics
      const stiffness = 34;
      const damping = 7.2;
      const force = stiffness * (target - p.pos) - damping * p.vel;
      p.vel += force * dt;
      p.pos += p.vel * dt;
      p.pos = Math.max(4, Math.min(96, p.pos));
      p.ropeScroll = (p.pos - 50) * 6.5;

      const speedNorm = Math.min(1, Math.abs(p.vel) / 28);
      p.tension = result
        ? Math.max(0, p.tension - dt * 2.5)
        : Math.max(0.28, p.tension * Math.pow(0.22, dt), speedNorm);

      p.heavePhase += dt * (2.6 + p.tension * 5.2);
      const idleStrain = Math.sin(p.heavePhase) * (2.5 + p.tension * 4);

      // When match is over, rope drops under gravity onto the ground!
      const targetSag = result
        ? GROUND_Y - ROPE_REST_Y - 4
        : (1 - p.tension) * 14 + Math.sin(p.heavePhase * 2.2) * (p.tension * 1.8);
      p.sag += (targetSag - p.sag) * Math.min(1, dt * (result ? 6.5 : 12));

      // Lean angles during pulling
      const pullShift = Math.max(-18, Math.min(18, -p.vel * 0.75));
      const targetLeftLean =
        -18 - Math.max(0, pullShift) + Math.min(0, pullShift) * 0.5 - idleStrain * 0.6;
      const targetRightLean =
        18 - Math.min(0, pullShift) + Math.max(0, pullShift) * 0.5 + idleStrain * 0.6;
      p.leftLean += (targetLeftLean - p.leftLean) * Math.min(1, dt * 10);
      p.rightLean += (targetRightLean - p.rightLean) * Math.min(1, dt * 10);

      // Gravity Rigid-Body updates when match finishes
      const flagX = 140 + (p.pos / 100) * (VIEW_W - 280);
      if (result === 'team1') {
        stepWinnerJump(p.leftBody, dt, Math.max(60, flagX - 125), p);
        stepLoserFall(p.rightBody, dt, -88, Math.min(VIEW_W - 60, flagX + 125), p);
      } else if (result === 'team2') {
        stepWinnerJump(p.rightBody, dt, Math.min(VIEW_W - 60, flagX + 125), p);
        stepLoserFall(p.leftBody, dt, 88, Math.max(60, flagX - 125), p);
      }

      // Particles under gravity
      for (let i = p.particles.length - 1; i >= 0; i--) {
        const pt = p.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.14; // particle gravity
        pt.vx *= 0.96;
        pt.life -= dt * 1.8;
        if (pt.life <= 0) p.particles.splice(i, 1);
      }

      setFrame({
        pos: p.pos,
        vel: p.vel,
        tension: p.tension,
        sag: p.sag,
        leftLean: p.leftLean,
        rightLean: p.rightLean,
        heavePhase: p.heavePhase,
        ropeScroll: p.ropeScroll,
        leftBody: { ...p.leftBody },
        rightBody: { ...p.rightBody },
        particles: [...p.particles],
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion, ropePosition, matchResult]);

  const playableMinX = 140;
  const playableMaxX = VIEW_W - 140;
  const flagX = playableMinX + (frame.pos / 100) * (playableMaxX - playableMinX);

  const leftList =
    team1Pullers.length > 0
      ? team1Pullers.slice(0, 3)
      : [{ id: 'p1', name: team1Name, emoji: '💪' }];
  const rightList =
    team2Pullers.length > 0
      ? team2Pullers.slice(0, 3)
      : [{ id: 'p2', name: team2Name, emoji: '💪' }];

  const ropeStartX = Math.max(30, flagX - 245);
  const ropeEndX = Math.min(VIEW_W - 30, flagX + 245);
  const ropeEndY = matchResult ? GROUND_Y - 2 : ROPE_REST_Y;
  const ropeCtrlY = matchResult ? GROUND_Y - 2 : ROPE_REST_Y + frame.sag;
  const flagT = (flagX - ropeStartX) / Math.max(1, ropeEndX - ropeStartX);
  const flagY = quadY(ropeEndY, ropeCtrlY, ropeEndY, flagT);

  const flagTilt = matchResult
    ? matchResult === 'team1'
      ? -70
      : matchResult === 'team2'
        ? 70
        : 0
    : Math.max(-28, Math.min(28, -frame.vel * 1.1));
  const heaveLeft = Math.sin(frame.heavePhase);
  const heaveRight = Math.sin(frame.heavePhase + Math.PI * 0.65);

  const winLeftX = playableMinX + 0.1 * (playableMaxX - playableMinX);
  const winRightX = playableMinX + 0.9 * (playableMaxX - playableMinX);

  const leftMood: 'pulling' | 'straining' | 'winner' | 'loser' =
    matchResult === 'team1'
      ? 'winner'
      : matchResult === 'team2'
        ? 'loser'
        : frame.tension > 0.6
          ? 'straining'
          : 'pulling';

  const rightMood: 'pulling' | 'straining' | 'winner' | 'loser' =
    matchResult === 'team2'
      ? 'winner'
      : matchResult === 'team1'
        ? 'loser'
        : frame.tension > 0.6
          ? 'straining'
          : 'pulling';

  return (
    <div className="w-full flex flex-col gap-2 select-none">
      {/* Team Labels */}
      <div className="flex items-center justify-between gap-3 px-1 text-xs sm:text-sm font-subheading">
        <span className="inline-flex items-center gap-2 font-semibold text-sky-300 truncate max-w-[40%]">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shrink-0" />
          <span className="truncate">{team1Name}</span>
        </span>
        <span className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">
          {matchResult === 'team1'
            ? `${team1Name} Victory!`
            : matchResult === 'team2'
              ? `${team2Name} Victory!`
              : frame.pos < 48
                ? `${team1Name} pulling`
                : frame.pos > 52
                  ? `${team2Name} pulling`
                  : 'Balanced'}
        </span>
        <span className="inline-flex items-center gap-2 font-semibold text-rose-300 truncate max-w-[40%]">
          <span className="truncate">{team2Name}</span>
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0" />
        </span>
      </div>

      {/* Physics SVG Stage */}
      <div
        className={`relative w-full rounded-2xl bg-black/25 border border-[var(--border-subtle)] overflow-hidden ${
          compact ? 'h-36 sm:h-44' : 'h-48 sm:h-56'
        }`}
      >
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full block"
          role="img"
          aria-label={`Tug of war arena: flag at ${Math.round(frame.pos)}%`}
        >
          <defs>
            <linearGradient id="leftZoneGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(56, 189, 248, 0.28)" />
              <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
            </linearGradient>
            <linearGradient id="rightZoneGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(251, 113, 133, 0)" />
              <stop offset="100%" stopColor="rgba(251, 113, 133, 0.28)" />
            </linearGradient>
            <linearGradient id="ropeGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#b45309" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
          </defs>

          {/* Left & Right Territory Zones */}
          <rect x="0" y="0" width={winLeftX} height={VIEW_H} fill="url(#leftZoneGrad)" />
          <rect
            x={winRightX}
            y="0"
            width={VIEW_W - winRightX}
            height={VIEW_H}
            fill="url(#rightZoneGrad)"
          />

          {/* Ground Floor Turf Strip */}
          <rect
            x="0"
            y={GROUND_Y + 2}
            width={VIEW_W}
            height={VIEW_H - GROUND_Y}
            fill="rgba(0, 0, 0, 0.22)"
          />
          <line
            x1="16"
            y1={GROUND_Y + 2}
            x2={VIEW_W - 16}
            y2={GROUND_Y + 2}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="2"
            strokeLinecap="round"
          />

          {/* Win Threshold & Center Lines */}
          <line
            x1={winLeftX}
            y1={GROUND_Y - 10}
            x2={winLeftX}
            y2={GROUND_Y + 14}
            stroke="#38bdf8"
            strokeWidth="3"
            strokeDasharray="4 3"
          />
          <line
            x1={VIEW_W / 2}
            y1={GROUND_Y - 8}
            x2={VIEW_W / 2}
            y2={GROUND_Y + 14}
            stroke="rgba(255,255,255,0.4)"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <line
            x1={winRightX}
            y1={GROUND_Y - 10}
            x2={winRightX}
            y2={GROUND_Y + 14}
            stroke="#fb7185"
            strokeWidth="3"
            strokeDasharray="4 3"
          />

          {/* Dynamic Catenary Rope (drops to ground when match ends!) */}
          <path
            d={`M ${ropeStartX} ${ropeEndY} Q ${(ropeStartX + ropeEndX) / 2} ${ropeCtrlY} ${ropeEndX} ${ropeEndY}`}
            stroke="url(#ropeGrad)"
            strokeWidth="8.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={`M ${ropeStartX} ${ropeEndY} Q ${(ropeStartX + ropeEndX) / 2} ${ropeCtrlY} ${ropeEndX} ${ropeEndY}`}
            stroke="rgba(120, 53, 15, 0.58)"
            strokeWidth="6.5"
            strokeDasharray="7 7"
            strokeDashoffset={-frame.ropeScroll}
            strokeLinecap="round"
            fill="none"
          />

          {/* Left Team Detailed Characters */}
          {leftList.map((puller, idx) => {
            const charX = Math.max(58, flagX - 115 - idx * 66);
            const t = Math.max(
              0,
              Math.min(1, (charX + 20 - ropeStartX) / Math.max(1, ropeEndX - ropeStartX)),
            );
            const localRopeY = quadY(ropeEndY, ropeCtrlY, ropeEndY, t);
            return (
              <DetailedPuller
                key={puller.id}
                x={charX}
                ropeY={localRopeY}
                side={1}
                leanDeg={frame.leftLean - idx * 2}
                heaveOffset={heaveLeft}
                emoji={puller.emoji}
                body={frame.leftBody}
                mood={leftMood}
                phase={frame.heavePhase + idx}
                palette={TEAM1_PALETTE}
              />
            );
          })}

          {/* Right Team Detailed Characters */}
          {rightList.map((puller, idx) => {
            const charX = Math.min(VIEW_W - 58, flagX + 115 + idx * 66);
            const t = Math.max(
              0,
              Math.min(1, (charX - 20 - ropeStartX) / Math.max(1, ropeEndX - ropeStartX)),
            );
            const localRopeY = quadY(ropeEndY, ropeCtrlY, ropeEndY, t);
            return (
              <DetailedPuller
                key={puller.id}
                x={charX}
                ropeY={localRopeY}
                side={2}
                leanDeg={frame.rightLean + idx * 2}
                heaveOffset={heaveRight}
                emoji={puller.emoji}
                body={frame.rightBody}
                mood={rightMood}
                phase={frame.heavePhase + idx}
                palette={TEAM2_PALETTE}
              />
            );
          })}

          {/* Center Flag Tied to Rope */}
          <g transform={`translate(${flagX}, ${flagY}) rotate(${flagTilt})`}>
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-36"
              stroke="#f8fafc"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M 1 -36 L 28 -26 L 1 -16 Z"
              fill="#ef4444"
              stroke="#fef2f2"
              strokeWidth="1.2"
            />
            <circle cx="0" cy="0" r="6" fill="#fef08a" stroke="#78350f" strokeWidth="2" />
          </g>

          {/* Physics Dust, Impact & Celebration Sparkle Particles */}
          {frame.particles.map((pt) => (
            <circle
              key={pt.id}
              cx={pt.x}
              cy={pt.y}
              r={Math.max(0.5, pt.r * pt.life)}
              fill={pt.color}
              opacity={Math.max(0, pt.life)}
            />
          ))}
        </svg>
      </div>
    </div>
  );
};
