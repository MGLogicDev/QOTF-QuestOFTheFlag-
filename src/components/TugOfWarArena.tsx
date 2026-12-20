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
  squashY: number;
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
  ropeDropY: number; // 0 = held at ROPE_REST_Y, >0 = falling to ground under gravity
  ropeDropVy: number;
  leftBody: BodyPhysics;
  rightBody: BodyPhysics;
  particles: DustParticle[];
}

const VIEW_W = 900;
const VIEW_H = 240;
const GROUND_Y = 200;
const ROPE_REST_Y = 132;
const GRAVITY = 980; // px/s²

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

/**
 * Helper to draw a chunky, cel-shaded cartoon limb segment (closed tapered capsule with outline)
 * instead of a thin stick-figure line.
 */
function buildLimbPath(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  const p1x = x1 + nx * r1;
  const p1y = y1 + ny * r1;
  const p2x = x2 + nx * r2;
  const p2y = y2 + ny * r2;
  const p3x = x2 - nx * r2;
  const p3y = y2 - ny * r2;
  const p4x = x1 - nx * r1;
  const p4y = y1 - ny * r1;

  return `M ${p1x} ${p1y} L ${p2x} ${p2y} A ${r2} ${r2} 0 0 1 ${p3x} ${p3y} L ${p4x} ${p4y} A ${r1} ${r1} 0 0 1 ${p1x} ${p1y} Z`;
}

interface CharacterPalette {
  jerseyMain: string;
  jerseyLight: string;
  jerseyDark: string;
  stripe: string;
  shorts: string;
  shortsDark: string;
  skin: string;
  skinShadow: string;
  hair: string;
  hairHighlight: string;
  shoe: string;
  glove: string;
}

const TEAM1_PALETTE: CharacterPalette = {
  jerseyMain: '#0ea5e9',
  jerseyLight: '#38bdf8',
  jerseyDark: '#0369a1',
  stripe: '#fde047',
  shorts: '#1e293b',
  shortsDark: '#0f172a',
  skin: '#ffd7b5',
  skinShadow: '#f4b384',
  hair: '#1e293b',
  hairHighlight: '#475569',
  shoe: '#0284c7',
  glove: '#ffffff',
};

const TEAM2_PALETTE: CharacterPalette = {
  jerseyMain: '#f43f5e',
  jerseyLight: '#fb7185',
  jerseyDark: '#be123c',
  stripe: '#fef08a',
  shorts: '#312e81',
  shortsDark: '#1e1b4b',
  skin: '#f6c89f',
  skinShadow: '#dfa272',
  hair: '#451a03',
  hairHighlight: '#78350f',
  shoe: '#e11d48',
  glove: '#ffffff',
};

interface CartoonCharacterProps {
  x: number;
  ropeY: number;
  side: 1 | 2;
  leanDeg: number;
  heaveOffset: number;
  emoji: string;
  body: BodyPhysics;
  mood: 'pulling' | 'straining' | 'winner' | 'loser';
  phase: number;
  palette: CharacterPalette;
  layer: 'body' | 'frontHands';
}

/**
 * Detailed Cartoon Character (full closed cel-shaded shapes, zero stick-figure lines).
 * Rendered in two passes (`body` behind rope, `frontHands` over rope) so BOTH players'
 * gloved hands are 100% visible wrapping cleanly around the rope!
 */
const CartoonPuller: React.FC<CartoonCharacterProps> = ({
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
  layer,
}) => {
  const dir = side === 1 ? 1 : -1; // +1 faces right (Team 1), -1 faces left (Team 2)
  const isLoser = mood === 'loser';
  const isWinner = mood === 'winner';

  const localRopeY = ropeY - GROUND_Y;
  const torsoTilt = isWinner || isLoser ? 0 : leanDeg;
  const tiltRad = (torsoTilt * Math.PI) / 180;

  // Dynamic crouching heave when pulling hard
  const crouchY = !isWinner && !isLoser ? Math.abs(heaveOffset) * 3.2 : 0;
  const hipX = -dir * 6 + torsoTilt * 0.35;
  const hipY = -44 + crouchY;

  const shoulderX = hipX + Math.sin(tiltRad) * 38;
  const shoulderY = hipY - Math.cos(tiltRad) * 38;

  const headX = shoulderX + Math.sin(tiltRad) * 23;
  const headY = shoulderY - Math.cos(tiltRad) * 23;

  // FIXED: Multiply by `dir` so BOTH Player 1 (+1) and Player 2 (-1) reach FORWARD onto the rope!
  const frontHandX = isWinner
    ? shoulderX + dir * 26
    : isLoser
      ? shoulderX + dir * 24
      : dir * (34 + heaveOffset * 5.5);
  const frontHandY = isWinner
    ? shoulderY - 34 - Math.sin(phase * 3.5) * 5
    : isLoser
      ? shoulderY - 6
      : localRopeY;

  const backHandX = isWinner
    ? shoulderX - dir * 24
    : isLoser
      ? shoulderX - dir * 20
      : dir * (16 + heaveOffset * 4.5);
  const backHandY = isWinner
    ? shoulderY - 32 + Math.sin(phase * 3.5) * 5
    : isLoser
      ? shoulderY + 8
      : localRopeY;

  // Natural bent elbows
  const frontElbowX = (shoulderX + frontHandX) / 2 - dir * (isWinner ? -4 : 5);
  const frontElbowY = (shoulderY + frontHandY) / 2 + (isWinner ? 7 : 12);
  const backElbowX = (shoulderX + backHandX) / 2 - dir * (isWinner ? 4 : 7);
  const backElbowY = (shoulderY + backHandY) / 2 + (isWinner ? 7 : 13);

  // Braced legs / tucked jump legs
  const airborneTuck = isWinner && body.y < -8 ? 9 : 0;
  const frontFootX = isWinner ? dir * 14 : dir * 25;
  const backFootX = isWinner ? -dir * 14 : -dir * 22;
  const footY = -airborneTuck;

  const frontKneeX = (hipX + frontFootX) / 2 + dir * 8;
  const frontKneeY = -23 + crouchY * 0.6 - airborneTuck * 0.5;
  const backKneeX = (hipX + backFootX) / 2 + dir * 3;
  const backKneeY = -21 + crouchY * 0.6 - airborneTuck * 0.5;

  const squashX = 2 - body.squashY;
  const pivotY = isLoser ? GROUND_Y - 12 : GROUND_Y;
  const worldX = x + body.xOffset;
  const worldY = pivotY + body.y;

  const outline = '#0f172a';

  // Pass 2: Front Arm & Gloved Hands rendered OVER the rope so both hands are clearly visible gripping it!
  if (layer === 'frontHands') {
    return (
      <g
        transform={`translate(${worldX}, ${worldY}) rotate(${body.rotation}) scale(${squashX}, ${body.squashY})`}
      >
        {/* Back Gloved Hand Fingers wrapped over rope */}
        <g transform={`translate(${backHandX}, ${backHandY})`}>
          <ellipse
            cx="0"
            cy="0"
            rx="6.2"
            ry="5.5"
            fill={palette.glove}
            stroke={outline}
            strokeWidth="2"
          />
          <line
            x1={-dir * 2}
            y1="-3.5"
            x2={-dir * 2}
            y2="3.5"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
          <line
            x1={dir * 1.5}
            y1="-3.5"
            x2={dir * 1.5}
            y2="3.5"
            stroke="#94a3b8"
            strokeWidth="1.2"
          />
        </g>

        {/* Sculpted Front Upper Arm + Jersey Sleeve */}
        <path
          d={buildLimbPath(
            shoulderX + dir * 2,
            shoulderY + 3,
            frontElbowX,
            frontElbowY,
            7.2,
            5.6,
          )}
          fill={palette.skin}
          stroke={outline}
          strokeWidth="2"
        />
        <path
          d={buildLimbPath(
            shoulderX + dir * 2,
            shoulderY + 3,
            (shoulderX + frontElbowX) / 2 + dir * 1,
            (shoulderY + frontElbowY) / 2 + 1,
            8.4,
            7.4,
          )}
          fill={palette.jerseyMain}
          stroke={outline}
          strokeWidth="2"
        />

        {/* Sculpted Front Forearm */}
        <path
          d={buildLimbPath(frontElbowX, frontElbowY, frontHandX, frontHandY, 5.5, 4.6)}
          fill={palette.skin}
          stroke={outline}
          strokeWidth="2"
        />

        {/* Sport Wristband */}
        <circle
          cx={frontHandX - (frontHandX - frontElbowX) * 0.22}
          cy={frontHandY - (frontHandY - frontElbowY) * 0.22}
          r="5"
          fill={palette.stripe}
          stroke={outline}
          strokeWidth="1.8"
        />

        {/* Detailed Cartoon Front Gloved Hand gripping the rope */}
        <g transform={`translate(${frontHandX}, ${frontHandY})`}>
          {/* Thumb */}
          <ellipse
            cx={-dir * 4}
            cy="-3.5"
            rx="3.2"
            ry="2.5"
            fill={palette.glove}
            stroke={outline}
            strokeWidth="1.8"
          />
          {/* Palm & Curled Fingers */}
          <ellipse
            cx="0"
            cy="0"
            rx="6.8"
            ry="5.8"
            fill={palette.glove}
            stroke={outline}
            strokeWidth="2"
          />
          <line
            x1={-dir * 2.2}
            y1="-3.5"
            x2={-dir * 2.2}
            y2="3.8"
            stroke="#94a3b8"
            strokeWidth="1.3"
          />
          <line
            x1={dir * 1.4}
            y1="-3.5"
            x2={dir * 1.4}
            y2="3.8"
            stroke="#94a3b8"
            strokeWidth="1.3"
          />
        </g>
      </g>
    );
  }

  // Pass 1: Ground Shadow, Back Arm, Legs, Chunky Cartoon Torso, Detailed Cartoon Head
  return (
    <g>
      {/* Dynamic Ground Shadow */}
      <ellipse
        cx={worldX}
        cy={GROUND_Y + 4}
        rx={isLoser ? 46 : Math.max(16, 30 + body.y * 0.14)}
        ry={isLoser ? 6.5 : Math.max(3, 6 + body.y * 0.025)}
        fill="rgba(0,0,0,0.36)"
      />

      <g
        transform={`translate(${worldX}, ${worldY}) rotate(${body.rotation}) scale(${squashX}, ${body.squashY})`}
      >
        {/* ===== BACK ARM (behind torso & rope) ===== */}
        <path
          d={buildLimbPath(
            shoulderX - dir * 3,
            shoulderY + 3,
            backElbowX,
            backElbowY,
            6.5,
            5.2,
          )}
          fill={palette.skinShadow}
          stroke={outline}
          strokeWidth="2"
        />
        <path
          d={buildLimbPath(
            shoulderX - dir * 3,
            shoulderY + 3,
            (shoulderX + backElbowX) / 2,
            (shoulderY + backElbowY) / 2,
            7.8,
            6.8,
          )}
          fill={palette.jerseyDark}
          stroke={outline}
          strokeWidth="2"
        />
        <path
          d={buildLimbPath(backElbowX, backElbowY, backHandX, backHandY, 5.2, 4.4)}
          fill={palette.skinShadow}
          stroke={outline}
          strokeWidth="2"
        />

        {/* ===== BACK LEG (Sculpted Thigh, Shorts, Calf, Sock, Chunky Sneaker) ===== */}
        <path
          d={buildLimbPath(backKneeX, backKneeY, backFootX, footY - 6, 5.8, 4.6)}
          fill={palette.skinShadow}
          stroke={outline}
          strokeWidth="2"
        />
        {/* Back Sock */}
        <path
          d={buildLimbPath(
            (backKneeX + backFootX) / 2,
            (backKneeY + footY - 6) / 2,
            backFootX,
            footY - 6,
            5.4,
            4.8,
          )}
          fill="#e2e8f0"
          stroke={outline}
          strokeWidth="1.8"
        />
        {/* Back Shorts Leg */}
        <path
          d={buildLimbPath(hipX - dir * 3, hipY + 3, backKneeX, backKneeY, 8.2, 7.2)}
          fill={palette.shortsDark}
          stroke={outline}
          strokeWidth="2"
        />
        {/* Back Chunky Cartoon Sneaker */}
        <path
          d={`M ${backFootX - dir * 8} ${footY - 2} L ${backFootX + dir * 13} ${footY - 2} Q ${backFootX + dir * 15} ${footY - 10} ${backFootX + dir * 6} ${footY - 12} L ${backFootX - dir * 7} ${footY - 10} Z`}
          fill={palette.shoe}
          stroke={outline}
          strokeWidth="2"
        />
        <line
          x1={backFootX - dir * 8}
          y1={footY - 1.5}
          x2={backFootX + dir * 13}
          y2={footY - 1.5}
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* ===== FRONT LEG (Sculpted Thigh, Shorts, Knee Pad, Calf, Striped Sock, Sneaker) ===== */}
        <path
          d={buildLimbPath(frontKneeX, frontKneeY, frontFootX, footY - 6, 6.2, 4.8)}
          fill={palette.skin}
          stroke={outline}
          strokeWidth="2"
        />
        {/* Front Sock */}
        <path
          d={buildLimbPath(
            (frontKneeX + frontFootX) / 2,
            (frontKneeY + footY - 6) / 2,
            frontFootX,
            footY - 6,
            5.8,
            5,
          )}
          fill="#ffffff"
          stroke={outline}
          strokeWidth="1.8"
        />
        {/* Front Shorts Leg */}
        <path
          d={buildLimbPath(hipX + dir * 3, hipY + 3, frontKneeX, frontKneeY, 8.8, 7.6)}
          fill={palette.shorts}
          stroke={outline}
          strokeWidth="2"
        />
        {/* Knee Pad */}
        <ellipse
          cx={frontKneeX + dir * 2}
          cy={frontKneeY}
          rx="4.8"
          ry="4.2"
          fill={palette.jerseyDark}
          stroke={outline}
          strokeWidth="1.6"
        />
        {/* Front Chunky Cartoon Sneaker */}
        <path
          d={`M ${frontFootX - dir * 8} ${footY - 2} L ${frontFootX + dir * 14} ${footY - 2} Q ${frontFootX + dir * 16} ${footY - 11} ${frontFootX + dir * 6} ${footY - 13} L ${frontFootX - dir * 7} ${footY - 10} Z`}
          fill={palette.shoe}
          stroke={outline}
          strokeWidth="2"
        />
        {/* Sneaker Midsole + Toe Highlight */}
        <line
          x1={frontFootX - dir * 8}
          y1={footY - 1.5}
          x2={frontFootX + dir * 14}
          y2={footY - 1.5}
          stroke="#ffffff"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <line
          x1={frontFootX + dir * 3}
          y1={footY - 9}
          x2={frontFootX + dir * 7}
          y2={footY - 7}
          stroke="#ffffff"
          strokeWidth="1.8"
          strokeLinecap="round"
        />

        {/* ===== CHUNKY CARTOON TORSO (Athletic Jersey + Cel Shading + Chest Crest) ===== */}
        <g transform={`translate(${hipX}, ${hipY}) rotate(${torsoTilt})`}>
          {/* Shorts Waist */}
          <rect
            x="-14"
            y="-4"
            width="28"
            height="12"
            rx="5"
            fill={palette.shorts}
            stroke={outline}
            strokeWidth="2"
          />
          {/* Rounded Muscular Cartoon Jersey */}
          <path
            d="M -14 -2 C -18 -14 -19 -32 -15 -40 C -11 -45 11 -45 15 -40 C 19 -32 18 -14 14 -2 Z"
            fill={palette.jerseyMain}
            stroke={outline}
            strokeWidth="2.2"
          />
          {/* Cel-Shaded Back Shadow */}
          <path
            d={
              dir === 1
                ? 'M -14 -2 C -18 -14 -19 -32 -15 -40 C -12 -43 -5 -44 -5 -44 L -5 -2 Z'
                : 'M 14 -2 C 18 -14 19 -32 15 -40 C 12 -43 5 -44 5 -44 L 5 -2 Z'
            }
            fill={palette.jerseyDark}
            opacity="0.48"
          />
          {/* Glossy Chest Highlight */}
          <ellipse
            cx={dir * 6}
            cy="-32"
            rx="4.5"
            ry="8"
            fill={palette.jerseyLight}
            opacity="0.45"
          />
          {/* Bold Athletic Stripe */}
          <rect
            x="-15.5"
            y="-17"
            width="31"
            height="5.5"
            rx="2"
            fill={palette.stripe}
            stroke={outline}
            strokeWidth="1.2"
          />
          {/* V-Neck Collar */}
          <path
            d="M -7 -43 L 0 -36 L 7 -43"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Player Avatar Badge on Jersey */}
          <text
            x={dir * 2}
            y="-27"
            textAnchor="middle"
            dominantBaseline="central"
            fontSize="12"
            style={{ userSelect: 'none' }}
          >
            {emoji}
          </text>
        </g>

        {/* ===== EXPRESSIVE OVERSIZED CARTOON HEAD ===== */}
        <g transform={`translate(${headX}, ${headY}) rotate(${torsoTilt * 0.4})`}>
          {/* Neck */}
          <rect
            x="-5"
            y="11"
            width="10"
            height="9"
            rx="4"
            fill={palette.skinShadow}
            stroke={outline}
            strokeWidth="1.8"
          />
          {/* Ear */}
          <circle
            cx={-dir * 16}
            cy="2"
            r="4.8"
            fill={palette.skin}
            stroke={outline}
            strokeWidth="1.8"
          />
          {/* Cartoon Head */}
          <ellipse
            cx="0"
            cy="0"
            rx="17.5"
            ry="16.5"
            fill={palette.skin}
            stroke={outline}
            strokeWidth="2.2"
          />
          {/* Subtle Cheek Shadow */}
          <path
            d={`M ${-dir * 16} 4 Q ${-dir * 8} 15 ${dir * 6} 14 Q ${-dir * 10} 18 ${-dir * 16} 4 Z`}
            fill={palette.skinShadow}
            opacity="0.55"
          />
          {/* Stylish Swept Cartoon Hair */}
          <path
            d={`M ${-dir * 17} -2 C ${-dir * 19} -17 ${-dir * 6} -22 ${dir * 6} -20 C ${dir * 16} -19 ${dir * 19} -10 ${dir * 16} -5 C ${dir * 10} -12 ${dir * 1} -10 ${-dir * 7} -8 C ${-dir * 12} -7 ${-dir * 15} -4 ${-dir * 17} -2 Z`}
            fill={palette.hair}
            stroke={outline}
            strokeWidth="2"
          />
          {/* Hair Shine */}
          <path
            d={`M ${-dir * 6} -15 Q ${dir * 2} -17 ${dir * 8} -13`}
            stroke={palette.hairHighlight}
            strokeWidth="2.5"
            strokeLinecap="round"
            fill="none"
          />
          {/* Sport Headband */}
          <path
            d="M -16.8 -6.5 Q 0 -10.5 16.8 -6.5 L 16.2 -2.2 Q 0 -6 -16.2 -2.2 Z"
            fill={palette.stripe}
            stroke={outline}
            strokeWidth="1.6"
          />
          {/* Fluttering Headband Tails */}
          <path
            d={`M ${-dir * 16} -4 Q ${-dir * 26} ${-7 + Math.sin(phase * 3.2) * 3.5} ${-dir * 32} ${-2 + Math.cos(phase * 3.2) * 2.5}`}
            stroke={palette.stripe}
            strokeWidth="3.8"
            strokeLinecap="round"
            fill="none"
          />

          {/* Cartoon Facial Expressions */}
          {isLoser ? (
            <>
              {/* Knocked-out Cartoon X Eyes */}
              <g stroke={outline} strokeWidth="2.3" strokeLinecap="round">
                <line x1={dir * 2} y1="-2" x2={dir * 6.5} y2="2.5" />
                <line x1={dir * 6.5} y1="-2" x2={dir * 2} y2="2.5" />
                <line x1={dir * 9.5} y1="-2" x2={dir * 14} y2="2.5" />
                <line x1={dir * 14} y1="-2" x2={dir * 9.5} y2="2.5" />
              </g>
              {/* Dazed Open Mouth + Tongue */}
              <ellipse
                cx={dir * 8}
                cy="8"
                rx="4.2"
                ry="3.2"
                fill="#7f1d1d"
                stroke={outline}
                strokeWidth="1.5"
              />
              <ellipse cx={dir * 8.5} cy="9.5" rx="2.4" ry="1.4" fill="#fb7185" />
              {/* Orbiting Dizzy Stars */}
              <text
                x={Math.cos(phase * 2.8) * 16}
                y={-23 + Math.sin(phase * 2.8) * 4}
                fontSize="11"
                textAnchor="middle"
              >
                ⭐
              </text>
              <text
                x={Math.cos(phase * 2.8 + Math.PI) * 16}
                y={-23 + Math.sin(phase * 2.8 + Math.PI) * 4}
                fontSize="10"
                textAnchor="middle"
              >
                💫
              </text>
            </>
          ) : isWinner ? (
            <>
              {/* Joyful Curved Cartoon Eyes */}
              <path
                d={`M ${dir * 2} 0 Q ${dir * 5} -4.5 ${dir * 8} 0`}
                stroke={outline}
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={`M ${dir * 10} 0 Q ${dir * 13} -4.5 ${dir * 16} 0`}
                stroke={outline}
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              />
              {/* Big Cheering Mouth */}
              <path
                d={`M ${dir * 3} 5 Q ${dir * 9} 13 ${dir * 14.5} 5 Z`}
                fill="#ffffff"
                stroke={outline}
                strokeWidth="1.8"
              />
              {/* Rosy Cheeks */}
              <circle cx={dir * 0.5} cy="5" r="2.8" fill="#fb7185" opacity="0.6" />
            </>
          ) : (
            <>
              {/* Big Expressive Cartoon Eyes with White Sclera & Pupils */}
              <ellipse
                cx={dir * 5}
                cy="0.5"
                rx="3.2"
                ry="3.6"
                fill="#ffffff"
                stroke={outline}
                strokeWidth="1.5"
              />
              <circle cx={dir * 5.8} cy="0.8" r="1.7" fill={outline} />
              <ellipse
                cx={dir * 12}
                cy="0.5"
                rx="3.2"
                ry="3.6"
                fill="#ffffff"
                stroke={outline}
                strokeWidth="1.5"
              />
              <circle cx={dir * 12.8} cy="0.8" r="1.7" fill={outline} />

              {/* Determined Furrowed Eyebrows */}
              <line
                x1={dir * 1.5}
                y1="-4.5"
                x2={dir * 7.5}
                y2="-2.5"
                stroke={outline}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
              <line
                x1={dir * 15.5}
                y1="-4.5"
                x2={dir * 9.5}
                y2="-2.5"
                stroke={outline}
                strokeWidth="2.4"
                strokeLinecap="round"
              />

              {/* Gritted Cartoon Teeth */}
              <rect
                x={dir === 1 ? 4 : -13}
                y="6"
                width="9"
                height="4.6"
                rx="2"
                fill="#ffffff"
                stroke={outline}
                strokeWidth="1.5"
              />
              <line
                x1={dir === 1 ? 8.5 : -8.5}
                y1="6"
                x2={dir === 1 ? 8.5 : -8.5}
                y2="10.6"
                stroke={outline}
                strokeWidth="1.2"
              />

              {/* Flying Sweat Drop when Straining */}
              {mood === 'straining' && (
                <path
                  d={`M ${-dir * 9} -7 Q ${-dir * 12.5} -1 ${-dir * 9} 1.5 Q ${-dir * 5.5} -1 ${-dir * 9} -7 Z`}
                  fill="#38bdf8"
                  stroke={outline}
                  strokeWidth="1"
                />
              )}
            </>
          )}
        </g>
      </g>
    </g>
  );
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
    tension: 0.4,
    sag: 7,
    leftLean: -18,
    rightLean: 18,
    heavePhase: 0,
    ropeScroll: 0,
    ropeDropY: 0,
    ropeDropVy: 0,
    leftBody: createInitialBody(),
    rightBody: createInitialBody(),
    particles: [],
  });

  const [frame, setFrame] = useState<PhysicsSnapshot>(physRef.current);

  // Trigger gravity knockdown (loser or BOTH on draw!) and celebration jumps (winner)
  useEffect(() => {
    matchResultRef.current = matchResult;
    const prev = prevMatchResultRef.current;
    prevMatchResultRef.current = matchResult;

    const p = physRef.current;

    if (matchResult === null) {
      p.leftBody = createInitialBody();
      p.rightBody = createInitialBody();
      p.ropeDropY = 0;
      p.ropeDropVy = 0;
      return;
    }

    if (matchResult !== prev) {
      p.ropeDropVy = 40; // Rope begins falling under gravity immediately

      if (matchResult === 'tie') {
        // DRAW: BOTH Player 1 / Team 1 AND Player 2 / Team 2 fall to the ground!
        p.leftBody.y = -4;
        p.leftBody.vy = -195;
        p.leftBody.vx = -65;
        p.leftBody.vRot = -280;
        p.leftBody.bounced = false;
        p.leftBody.squashY = 1;

        p.rightBody.y = -4;
        p.rightBody.vy = -195;
        p.rightBody.vx = 65;
        p.rightBody.vRot = 280;
        p.rightBody.bounced = false;
        p.rightBody.squashY = 1;
      } else if (matchResult === 'team1' || matchResult === 'team2') {
        const loserBody = matchResult === 'team1' ? p.rightBody : p.leftBody;
        const winnerBody = matchResult === 'team1' ? p.leftBody : p.rightBody;
        const fallDir = matchResult === 'team1' ? -1 : 1;

        loserBody.y = -4;
        loserBody.vy = -215;
        loserBody.vx = fallDir * 85;
        loserBody.vRot = fallDir * 295;
        loserBody.bounced = false;
        loserBody.squashY = 1;

        winnerBody.y = -2;
        winnerBody.vy = -345;
        winnerBody.rotation = 0;
        winnerBody.vRot = 0;
        winnerBody.squashY = 1.14;
        winnerBody.jumpCooldown = 0;
      }
    }
  }, [matchResult]);

  // Apply real momentum impulse on tug pulls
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
        const flagX = 145 + (p.pos / 100) * (VIEW_W - 290);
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
            r: 3.5 + Math.random() * 4.5,
            life: 1,
            color: 'rgba(226, 232, 240, 0.78)',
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
            r: 2.2 + Math.random() * 2.6,
            life: 1,
            color: burstColor,
          });
        }
      }
    }
  }, [ropePosition, lastImpulse, prefersReducedMotion]);

  // 60fps Spring-Damper Rope + Gravity Rigid-Body Physics Loop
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
      } else if (matchResult === 'tie') {
        leftBody.rotation = -88;
        leftBody.y = 4;
        rightBody.rotation = 88;
        rightBody.y = 4;
      }
      setFrame({
        pos: ropePosition,
        vel: 0,
        tension: 0.4,
        sag: 6,
        leftLean: -18,
        rightLean: 18,
        heavePhase: 0,
        ropeScroll: (ropePosition - 50) * 6,
        ropeDropY: matchResult ? GROUND_Y - ROPE_REST_Y - 3 : 0,
        ropeDropVy: 0,
        leftBody,
        rightBody,
        particles: [],
      });
      return;
    }

    let rafId = 0;
    let lastTs = performance.now();

    const stepWinnerJump = (
      body: BodyPhysics,
      dt: number,
      worldX: number,
      p: PhysicsSnapshot,
    ) => {
      if (body.y < 0 || body.vy < 0) {
        body.vy += GRAVITY * dt;
        body.y += body.vy * dt;
        body.squashY += (1.08 - body.squashY) * Math.min(1, dt * 10);

        if (body.y >= 0) {
          body.y = 0;
          body.vy = 0;
          body.squashY = 0.8;
          body.jumpCooldown = 0.14;

          for (let i = 0; i < 5; i++) {
            p.particles.push({
              id: particleIdRef.current++,
              x: worldX + (Math.random() - 0.5) * 44,
              y: GROUND_Y - 10,
              vx: (Math.random() - 0.5) * 3,
              vy: -(1.5 + Math.random() * 2.4),
              r: 2.6 + Math.random() * 2.4,
              life: 1,
              color: '#fde047',
            });
          }
        }
      } else {
        body.squashY += (1 - body.squashY) * Math.min(1, dt * 14);
        body.jumpCooldown -= dt;
        if (body.jumpCooldown <= 0) {
          body.vy = -345;
          body.squashY = 1.15;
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
      if (body.y < 4 || body.vy < 0) {
        body.vy += GRAVITY * dt;
        body.y += body.vy * dt;
        body.xOffset += body.vx * dt;
        body.vx *= Math.pow(0.25, dt);

        if (body.y >= 4) {
          body.y = 4;
          if (!body.bounced && Math.abs(body.vy) > 90) {
            body.vy = -body.vy * 0.28;
            body.bounced = true;
            for (let i = 0; i < 9; i++) {
              p.particles.push({
                id: particleIdRef.current++,
                x: worldX + body.xOffset + (Math.random() - 0.5) * 56,
                y: GROUND_Y,
                vx: (Math.random() - 0.5) * 3.8,
                vy: -(0.9 + Math.random() * 2.4),
                r: 3.5 + Math.random() * 4.5,
                life: 1,
                color: 'rgba(226, 232, 240, 0.82)',
              });
            }
          } else {
            body.vy = 0;
            body.vx = 0;
          }
        }
      }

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

      // Rope horizontal spring-damper physics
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
        : Math.max(0.3, p.tension * Math.pow(0.22, dt), speedNorm);

      p.heavePhase += dt * (2.8 + p.tension * 5.2);
      const idleStrain = Math.sin(p.heavePhase) * (2.6 + p.tension * 4);

      // Rope vertical gravity drop when match ends
      const maxRopeDrop = GROUND_Y - ROPE_REST_Y - 3;
      if (result) {
        if (p.ropeDropY < maxRopeDrop) {
          p.ropeDropVy += GRAVITY * 0.85 * dt;
          p.ropeDropY = Math.min(maxRopeDrop, p.ropeDropY + p.ropeDropVy * dt);
        }
        p.sag += (0 - p.sag) * Math.min(1, dt * 8);
      } else {
        p.ropeDropY = 0;
        p.ropeDropVy = 0;
        const targetSag =
          (1 - p.tension) * 13 + Math.sin(p.heavePhase * 2.2) * (p.tension * 1.8);
        p.sag += (targetSag - p.sag) * Math.min(1, dt * 12);
      }

      // Lean angles during pulling
      const pullShift = Math.max(-18, Math.min(18, -p.vel * 0.75));
      const targetLeftLean =
        -18 - Math.max(0, pullShift) + Math.min(0, pullShift) * 0.5 - idleStrain * 0.6;
      const targetRightLean =
        18 - Math.min(0, pullShift) + Math.max(0, pullShift) * 0.5 + idleStrain * 0.6;
      p.leftLean += (targetLeftLean - p.leftLean) * Math.min(1, dt * 10);
      p.rightLean += (targetRightLean - p.rightLean) * Math.min(1, dt * 10);

      // Gravity Rigid-Body updates when match finishes (Win OR Draw!)
      const flagX = 145 + (p.pos / 100) * (VIEW_W - 290);
      if (result === 'team1') {
        stepWinnerJump(p.leftBody, dt, Math.max(64, flagX - 125), p);
        stepLoserFall(p.rightBody, dt, -88, Math.min(VIEW_W - 64, flagX + 125), p);
      } else if (result === 'team2') {
        stepWinnerJump(p.rightBody, dt, Math.min(VIEW_W - 64, flagX + 125), p);
        stepLoserFall(p.leftBody, dt, 88, Math.max(64, flagX - 125), p);
      } else if (result === 'tie') {
        // DRAW: Both fall backward/flat onto the ground!
        stepLoserFall(p.leftBody, dt, -88, Math.max(64, flagX - 125), p);
        stepLoserFall(p.rightBody, dt, 88, Math.min(VIEW_W - 64, flagX + 125), p);
      }

      // Update particles under gravity
      for (let i = p.particles.length - 1; i >= 0; i--) {
        const pt = p.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += 0.14;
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
        ropeDropY: p.ropeDropY,
        ropeDropVy: p.ropeDropVy,
        leftBody: { ...p.leftBody },
        rightBody: { ...p.rightBody },
        particles: [...p.particles],
      });

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion, ropePosition, matchResult]);

  const playableMinX = 145;
  const playableMaxX = VIEW_W - 145;
  const flagX = playableMinX + (frame.pos / 100) * (playableMaxX - playableMinX);

  const leftList =
    team1Pullers.length > 0
      ? team1Pullers.slice(0, 3)
      : [{ id: 'p1', name: team1Name, emoji: '💪' }];
  const rightList =
    team2Pullers.length > 0
      ? team2Pullers.slice(0, 3)
      : [{ id: 'p2', name: team2Name, emoji: '💪' }];

  const ropeStartX = Math.max(28, flagX - 255);
  const ropeEndX = Math.min(VIEW_W - 28, flagX + 255);
  const ropeEndY = ROPE_REST_Y + frame.ropeDropY;
  const ropeCtrlY = ropeEndY + frame.sag;
  const flagT = (flagX - ropeStartX) / Math.max(1, ropeEndX - ropeStartX);
  const flagY = quadY(ropeEndY, ropeCtrlY, ropeEndY, flagT);

  const flagTilt = matchResult
    ? matchResult === 'team1'
      ? -72
      : matchResult === 'team2'
        ? 72
        : 80
    : Math.max(-28, Math.min(28, -frame.vel * 1.1));
  const heaveLeft = Math.sin(frame.heavePhase);
  const heaveRight = Math.sin(frame.heavePhase + Math.PI * 0.65);

  const winLeftX = playableMinX + 0.1 * (playableMaxX - playableMinX);
  const winRightX = playableMinX + 0.9 * (playableMaxX - playableMinX);

  const leftMood: 'pulling' | 'straining' | 'winner' | 'loser' =
    matchResult === 'team1'
      ? 'winner'
      : matchResult === 'team2' || matchResult === 'tie'
        ? 'loser'
        : frame.tension > 0.6
          ? 'straining'
          : 'pulling';

  const rightMood: 'pulling' | 'straining' | 'winner' | 'loser' =
    matchResult === 'team2'
      ? 'winner'
      : matchResult === 'team1' || matchResult === 'tie'
        ? 'loser'
        : frame.tension > 0.6
          ? 'straining'
          : 'pulling';

  const ropePath = `M ${ropeStartX} ${ropeEndY} Q ${(ropeStartX + ropeEndX) / 2} ${ropeCtrlY} ${ropeEndX} ${ropeEndY}`;

  return (
    <div className="w-full flex flex-col gap-2 select-none">
      {/* Team Labels */}
      <div className="flex items-center justify-between gap-3 px-1 text-xs sm:text-sm font-subheading">
        <span className="inline-flex items-center gap-2 font-bold text-sky-300 truncate max-w-[40%]">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shrink-0" />
          <span className="truncate">{team1Name}</span>
        </span>
        <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          {matchResult === 'team1'
            ? `${team1Name} Victory!`
            : matchResult === 'team2'
              ? `${team2Name} Victory!`
              : matchResult === 'tie'
                ? "It's a Draw!"
                : frame.pos < 48
                  ? `${team1Name} pulling`
                  : frame.pos > 52
                    ? `${team2Name} pulling`
                    : 'Balanced'}
        </span>
        <span className="inline-flex items-center gap-2 font-bold text-rose-300 truncate max-w-[40%]">
          <span className="truncate">{team2Name}</span>
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0" />
        </span>
      </div>

      {/* Cartoon Physics SVG Stage */}
      <div
        className={`relative w-full rounded-2xl bg-black/25 border-2 border-[var(--border-subtle)] overflow-hidden ${
          compact ? 'h-40 sm:h-48' : 'h-52 sm:h-60'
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
              <stop offset="50%" stopColor="#fcd34d" />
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

          {/* Ground Floor Turf */}
          <rect
            x="0"
            y={GROUND_Y + 2}
            width={VIEW_W}
            height={VIEW_H - GROUND_Y}
            fill="rgba(0, 0, 0, 0.28)"
          />
          <line
            x1="16"
            y1={GROUND_Y + 2}
            x2={VIEW_W - 16}
            y2={GROUND_Y + 2}
            stroke="rgba(255,255,255,0.24)"
            strokeWidth="2.5"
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
            stroke="rgba(255,255,255,0.45)"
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

          {/* PASS 1: Character Bodies (behind the rope) */}
          {leftList.map((puller, idx) => {
            const charX = Math.max(66, flagX - 118 - idx * 68);
            const t = Math.max(
              0,
              Math.min(1, (charX + 24 - ropeStartX) / Math.max(1, ropeEndX - ropeStartX)),
            );
            const localRopeY = quadY(ropeEndY, ropeCtrlY, ropeEndY, t);
            return (
              <CartoonPuller
                key={`body-l-${puller.id}`}
                layer="body"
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

          {rightList.map((puller, idx) => {
            const charX = Math.min(VIEW_W - 66, flagX + 118 + idx * 68);
            const t = Math.max(
              0,
              Math.min(1, (charX - 24 - ropeStartX) / Math.max(1, ropeEndX - ropeStartX)),
            );
            const localRopeY = quadY(ropeEndY, ropeCtrlY, ropeEndY, t);
            return (
              <CartoonPuller
                key={`body-r-${puller.id}`}
                layer="body"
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

          {/* LAYER 2: Chunky Outlined Braided Cartoon Rope + Center Flag */}
          <path
            d={ropePath}
            stroke="#0f172a"
            strokeWidth="12.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={ropePath}
            stroke="url(#ropeGrad)"
            strokeWidth="8.5"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d={ropePath}
            stroke="rgba(120, 53, 15, 0.65)"
            strokeWidth="6.5"
            strokeDasharray="6 7"
            strokeDashoffset={-frame.ropeScroll}
            strokeLinecap="round"
            fill="none"
          />

          {/* Center Pennant Flag Tied to Rope */}
          <g transform={`translate(${flagX}, ${flagY}) rotate(${flagTilt})`}>
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="-38"
              stroke="#f8fafc"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <path
              d="M 1 -38 L 30 -28 L 1 -17 Z"
              fill="#ef4444"
              stroke="#0f172a"
              strokeWidth="1.8"
            />
            <circle cx="0" cy="0" r="6.5" fill="#fef08a" stroke="#0f172a" strokeWidth="2" />
          </g>

          {/* PASS 3: Front Arms & Gloved Hands ON TOP of the rope (both P1 & P2 hands 100% visible!) */}
          {leftList.map((puller, idx) => {
            const charX = Math.max(66, flagX - 118 - idx * 68);
            const t = Math.max(
              0,
              Math.min(1, (charX + 24 - ropeStartX) / Math.max(1, ropeEndX - ropeStartX)),
            );
            const localRopeY = quadY(ropeEndY, ropeCtrlY, ropeEndY, t);
            return (
              <CartoonPuller
                key={`hands-l-${puller.id}`}
                layer="frontHands"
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

          {rightList.map((puller, idx) => {
            const charX = Math.min(VIEW_W - 66, flagX + 118 + idx * 68);
            const t = Math.max(
              0,
              Math.min(1, (charX - 24 - ropeStartX) / Math.max(1, ropeEndX - ropeStartX)),
            );
            const localRopeY = quadY(ropeEndY, ropeCtrlY, ropeEndY, t);
            return (
              <CartoonPuller
                key={`hands-r-${puller.id}`}
                layer="frontHands"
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
