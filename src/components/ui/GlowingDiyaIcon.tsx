'use client';

import React, { useId } from 'react';

/**
 * Volumetric 3D Animated Glowing Burning Diya
 * Uses React useId() so multiple instances never collide on SVG <defs> IDs.
 * Animations respect prefers-reduced-motion via globals.css.
 */
export default function GlowingDiyaIcon({
  size = 26,
  className = '',
}: {
  size?: number;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const auraId = `${uid}-aura`;
  const flameOuterId = `${uid}-flame-outer`;
  const flameInnerId = `${uid}-flame-inner`;
  const bowlBodyId = `${uid}-bowl-body`;
  const bowlRimId = `${uid}-bowl-rim`;
  const oilPoolId = `${uid}-oil-pool`;
  const shadowId = `${uid}-shadow`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 overflow-visible ${className}`}
    >
      <defs>
        {/* Warm breathing halo behind the flame */}
        <radialGradient id={auraId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE69A" stopOpacity="0.95" />
          <stop offset="38%" stopColor="#FF9E2C" stopOpacity="0.48" />
          <stop offset="72%" stopColor="#E05A1B" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#E05A1B" stopOpacity="0" />
        </radialGradient>

        {/* Outer burning saffron-orange flame */}
        <linearGradient id={flameOuterId} x1="32" y1="8" x2="32" y2="37" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5B8" />
          <stop offset="32%" stopColor="#FFC13B" />
          <stop offset="72%" stopColor="#F26E1B" />
          <stop offset="100%" stopColor="#B83214" />
        </linearGradient>

        {/* Inner incandescent golden-white core */}
        <linearGradient id={flameInnerId} x1="32" y1="16" x2="32" y2="35" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#FFF2B2" />
          <stop offset="100%" stopColor="#FFA726" />
        </linearGradient>

        {/* 3D sculpted terracotta & antique-brass bowl curvature */}
        <linearGradient id={bowlBodyId} x1="12" y1="36" x2="52" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E08B55" />
          <stop offset="28%" stopColor="#C35E2F" />
          <stop offset="68%" stopColor="#8A3418" />
          <stop offset="100%" stopColor="#4F1C0D" />
        </linearGradient>

        {/* Beveled upper lip highlight */}
        <linearGradient id={bowlRimId} x1="12" y1="35" x2="52" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F3C382" />
          <stop offset="45%" stopColor="#D78E45" />
          <stop offset="80%" stopColor="#A95524" />
          <stop offset="100%" stopColor="#7C3414" />
        </linearGradient>

        {/* Glowing warm oil pool reflecting flame */}
        <radialGradient id={oilPoolId} cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor="#FFD27A" stopOpacity="0.92" />
          <stop offset="52%" stopColor="#B8561F" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#4A1A0B" stopOpacity="0.96" />
        </radialGradient>

        {/* Soft ambient ground shadow */}
        <radialGradient id={shadowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#090604" stopOpacity="0.58" />
          <stop offset="100%" stopColor="#090604" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft grounded shadow */}
      <ellipse cx="32" cy="56" rx="18" ry="4" fill={`url(#${shadowId})`} />

      {/* Breathing ambient flame glow */}
      <circle
        cx="32"
        cy="23"
        r="19"
        fill={`url(#${auraId})`}
        className="diya-aura-breath"
      />

      {/* 3D Clay / Brass Diya Body */}
      <path
        d="M11 39.5C11.8 48.2 20.5 54.5 32 54.5C43.5 54.5 52.2 48.2 53 39.5C49 42.5 41.2 44.5 32 44.5C22.8 44.5 15 42.5 11 39.5Z"
        fill={`url(#${bowlBodyId})`}
      />

      {/* Subtle carved brass decorative band across front curve */}
      <path
        d="M15.5 45.2C20.2 48 25.8 49.4 32 49.4C38.2 49.4 43.8 48 48.5 45.2"
        stroke="#F4C77B"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />

      {/* Outer beveled rim */}
      <ellipse cx="32" cy="39.2" rx="21" ry="6.2" fill={`url(#${bowlRimId})`} />

      {/* Inner glowing ghee/oil basin */}
      <ellipse cx="32" cy="39.4" rx="17.2" ry="4.5" fill={`url(#${oilPoolId})`} />

      {/* Crisp specular highlight along lower front lip */}
      <path
        d="M19 43.2C23 44.4 27.4 45 32 45C36.6 45 41 44.4 45 43.2"
        stroke="#FFE4B5"
        strokeOpacity="0.55"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Cotton wick rising from the oil pool */}
      <path
        d="M32 39.8L32 34.4"
        stroke="#2E1A12"
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Animated 3-Layer Burning Flame */}
      <g className="diya-flame-outer">
        <path
          d="M32 8.5C35.2 15.2 41.2 20.6 41.2 27.6C41.2 33.1 37.1 36.6 32 36.6C26.9 36.6 22.8 33.1 22.8 27.6C22.8 20.6 28.8 15.2 32 8.5Z"
          fill={`url(#${flameOuterId})`}
        />
      </g>

      <g className="diya-flame-inner">
        <path
          d="M32 16.4C34.1 20.6 37.3 23.8 37.3 28.2C37.3 31.6 34.9 33.8 32 33.8C29.1 33.8 26.7 31.6 26.7 28.2C26.7 23.8 29.9 20.6 32 16.4Z"
          fill={`url(#${flameInnerId})`}
        />
        {/* Incandescent tip */}
        <ellipse cx="32" cy="27.5" rx="2.1" ry="3.2" fill="#FFFFFF" fillOpacity="0.92" />
      </g>
    </svg>
  );
}
