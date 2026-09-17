import React from 'react';
import { motion } from 'framer-motion';

export type RibbonTheme = 'brand' | 'work' | 'goal' | 'social' | 'study';
export type RibbonVariant = 'hero' | 'card-bleed' | 'ambient' | 'compact';

export interface RibbonBlob3DProps {
  theme?: RibbonTheme;
  variant?: RibbonVariant;
  className?: string;
  interactive?: boolean;
}

export const RibbonBlob3D: React.FC<RibbonBlob3DProps> = ({
  theme = 'brand',
  variant = 'hero',
  className = '',
  interactive = false,
}) => {
  // Theme Gradients & Palette
  const colorSets = {
    brand: {
      g1Start: '#6C5CE7',
      g1Mid: '#E056FD',
      g1End: '#FFB648',
      g2Start: '#8B7CF6',
      g2End: '#FF8A3D',
      glow: '#8B7CF6',
      orb1: '#6C5CE7',
      orb2: '#FFB648',
    },
    work: {
      g1Start: '#FFB648',
      g1Mid: '#FF8A3D',
      g1End: '#E65100',
      g2Start: '#FFA726',
      g2End: '#FF7043',
      glow: '#FFB648',
      orb1: '#FFB648',
      orb2: '#FF8A3D',
    },
    goal: {
      g1Start: '#7FF0D0',
      g1Mid: '#4ED8B8',
      g1End: '#00B894',
      g2Start: '#2ED573',
      g2End: '#10AC84',
      glow: '#7FF0D0',
      orb1: '#7FF0D0',
      orb2: '#4ED8B8',
    },
    social: {
      g1Start: '#FFC2E2',
      g1Mid: '#F79CC9',
      g1End: '#FD79A8',
      g2Start: '#FF7675',
      g2End: '#E84393',
      glow: '#FFC2E2',
      orb1: '#FFC2E2',
      orb2: '#F79CC9',
    },
    study: {
      g1Start: '#6C5CE7',
      g1Mid: '#8B7CF6',
      g1End: '#A29BFE',
      g2Start: '#5A45DC',
      g2End: '#9B59B6',
      glow: '#8B7CF6',
      orb1: '#6C5CE7',
      orb2: '#8B7CF6',
    },
  };

  const colors = colorSets[theme] || colorSets.brand;
  const idPrefix = `ribbon-${theme}-${variant}-${Math.random().toString(36).substr(2, 5)}`;

  if (variant === 'card-bleed') {
    return (
      <div className={`absolute top-0 right-0 bottom-0 w-3/5 pointer-events-none overflow-hidden ${className}`}>
        {/* Soft Ambient Underglow */}
        <div
          className="absolute -right-8 top-1/2 -translate-y-1/2 w-48 h-48 rounded-full blur-3xl opacity-40"
          style={{ background: colors.glow }}
        />
        <svg
          viewBox="0 0 400 240"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full object-cover object-right"
          preserveAspectRatio="xMidYMid slice"
        >
          <defs>
            <linearGradient id={`${idPrefix}-bleed-1`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={colors.g1Start} stopOpacity="0.85" />
              <stop offset="50%" stopColor={colors.g1Mid} stopOpacity="0.9" />
              <stop offset="100%" stopColor={colors.g1End} stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id={`${idPrefix}-bleed-2`} x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={colors.g2Start} stopOpacity="0.9" />
              <stop offset="100%" stopColor={colors.g2End} stopOpacity="0.75" />
            </linearGradient>
            <filter id={`${idPrefix}-blur`} x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Deep Ambient Flow */}
          <path
            d="M120,40 C220,10 320,120 380,80 C440,40 380,220 280,210 C180,200 60,180 120,40 Z"
            fill={`url(#${idPrefix}-bleed-2)`}
            opacity="0.5"
          />

          {/* Ribbon Front Fold */}
          <path
            d="M80,180 C140,80 240,40 340,90 C400,120 420,200 320,220 C220,240 160,190 80,180 Z"
            fill={`url(#${idPrefix}-bleed-1)`}
            filter={`url(#${idPrefix}-blur)`}
          />

          {/* Specular Highlight Strip */}
          <path
            d="M150,110 C210,75 290,75 350,115"
            stroke="rgba(255,255,255,0.7)"
            strokeWidth="3.5"
            strokeLinecap="round"
            filter="blur(1.5px)"
          />

          {/* Floating glowing micro-dots */}
          <circle cx="280" cy="60" r="3" fill="#FFFFFF" opacity="0.8" />
          <circle cx="340" cy="160" r="4" fill="#FFFFFF" opacity="0.6" />
        </svg>
      </div>
    );
  }

  // Hero Variant (Top ~60% of Onboarding / Splash screen)
  return (
    <div className={`relative w-full flex items-center justify-center pointer-events-none select-none ${className}`}>
      {/* Background Soft Glow Orbs */}
      <motion.div
        animate={{
          scale: [1, 1.08, 0.98, 1],
          opacity: [0.35, 0.5, 0.35],
        }}
        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute w-[360px] h-[360px] md:w-[480px] md:h-[480px] rounded-full blur-[100px] pointer-events-none"
        style={{ background: colors.glow }}
      />
      <div
        className="absolute -top-12 -left-8 w-64 h-64 rounded-full blur-[80px] opacity-30 pointer-events-none"
        style={{ background: colors.orb1 }}
      />
      <div
        className="absolute -bottom-8 -right-8 w-64 h-64 rounded-full blur-[80px] opacity-30 pointer-events-none"
        style={{ background: colors.orb2 }}
      />

      {/* Main 3D Ribbon / Blob Vector Artwork */}
      <motion.svg
        viewBox="0 0 600 500"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full max-w-[540px] h-auto relative z-10 drop-shadow-[0_20px_40px_rgba(0,0,0,0.5)]"
        animate={
          interactive
            ? undefined
            : {
                y: [-6, 6, -6],
                rotate: [-1, 1.5, -1],
              }
        }
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
      >
        <defs>
          {/* Main Primary Ribbon Gradient */}
          <linearGradient id={`${idPrefix}-grad-primary`} x1="10%" y1="15%" x2="90%" y2="85%">
            <stop offset="0%" stopColor={colors.g1Start} />
            <stop offset="45%" stopColor={colors.g1Mid} />
            <stop offset="100%" stopColor={colors.g1End} />
          </linearGradient>

          {/* Secondary Ribbon Layer Gradient */}
          <linearGradient id={`${idPrefix}-grad-secondary`} x1="90%" y1="10%" x2="10%" y2="90%">
            <stop offset="0%" stopColor={colors.g2Start} />
            <stop offset="60%" stopColor={colors.g2End} />
            <stop offset="100%" stopColor={colors.g1Start} />
          </linearGradient>

          {/* Deep Shadow Underlayer */}
          <linearGradient id={`${idPrefix}-grad-deep`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0F0A17" stopOpacity="0.8" />
            <stop offset="100%" stopColor={colors.g1Start} stopOpacity="0.2" />
          </linearGradient>

          {/* High Gloss Specular Filter */}
          <filter id={`${idPrefix}-glow`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="12" stdDeviation="16" floodColor={colors.glow} floodOpacity="0.4" />
          </filter>
        </defs>

        {/* Back Ambient Curve */}
        <path
          d="M180,120 C280,30 420,60 480,180 C540,300 450,420 320,440 C190,460 90,360 110,240 C125,150 140,140 180,120 Z"
          fill={`url(#${idPrefix}-grad-secondary)`}
          opacity="0.85"
        />

        {/* Shadow Intersect */}
        <path
          d="M210,160 C290,110 390,140 430,220 C470,300 400,380 300,390 C220,400 160,320 170,240 Z"
          fill={`url(#${idPrefix}-grad-deep)`}
        />

        {/* Front Twisted 3D Organic Ribbon (Loop 1) */}
        <path
          d="M140,280 C110,160 210,80 340,90 C470,100 520,220 460,330 C400,440 260,450 180,390 C120,345 150,320 140,280 Z"
          fill={`url(#${idPrefix}-grad-primary)`}
          filter={`url(#${idPrefix}-glow)`}
        />

        {/* Center Dynamic Twist & Ribbon Fold (Loop 2) */}
        <path
          d="M220,150 C320,110 440,160 410,290 C380,410 270,390 200,330 C150,285 170,170 220,150 Z"
          fill={`url(#${idPrefix}-grad-secondary)`}
          opacity="0.92"
        />

        {/* 3D Specular Highlight Curves */}
        <path
          d="M200,135 C280,95 380,110 430,175"
          stroke="rgba(255, 255, 255, 0.75)"
          strokeWidth="5"
          strokeLinecap="round"
          filter="blur(1.5px)"
        />
        <path
          d="M175,290 C210,360 290,400 370,380"
          stroke="rgba(255, 255, 255, 0.45)"
          strokeWidth="3.5"
          strokeLinecap="round"
          filter="blur(1.5px)"
        />
        <path
          d="M260,170 C330,150 400,190 395,270"
          stroke="rgba(255, 255, 255, 0.6)"
          strokeWidth="3"
          strokeLinecap="round"
        />

        {/* Orbiting Glass Orbs */}
        <circle cx="160" cy="110" r="10" fill="#FFFFFF" opacity="0.85" filter="blur(0.5px)" />
        <circle cx="470" cy="140" r="14" fill={colors.g1End} opacity="0.9" />
        <circle cx="480" cy="350" r="8" fill="#FFFFFF" opacity="0.75" />
        <circle cx="130" cy="370" r="12" fill={colors.g1Start} opacity="0.85" />
      </motion.svg>
    </div>
  );
};
