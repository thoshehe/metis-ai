import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/utils';

export type BlobState =
  | 'on-track'
  | 'behind'
  | 'ahead'
  | 'needs-attention'
  | 'celebrating'
  | 'sleeping';

export interface BlobCharacterProps {
  state?: BlobState;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  animate?: boolean;
}

const sizeMap = {
  xs: 'w-8 h-8',
  sm: 'w-12 h-12',
  md: 'w-20 h-20',
  lg: 'w-32 h-32',
  xl: 'w-44 h-44',
};

export const BlobCharacter: React.FC<BlobCharacterProps> = ({
  state = 'on-track',
  size = 'md',
  className,
  animate = true,
}) => {
  const shouldReduceMotion = useReducedMotion();

  // Color mappings
  const blobThemes: Record<BlobState, { fill: string; stroke: string; blush: string; secondary: string }> = {
    'on-track': {
      fill: '#C8EAD1', // Mint
      stroke: '#1E1E1E',
      blush: '#F7C6B8',
      secondary: '#E5F6EB',
    },
    behind: {
      fill: '#F4A896', // Coral
      stroke: '#1E1E1E',
      blush: '#E58A75',
      secondary: '#FCE0D9',
    },
    ahead: {
      fill: '#D9CFF2', // Lavender
      stroke: '#1E1E1E',
      blush: '#F7C6D9',
      secondary: '#ECE6F9',
    },
    'needs-attention': {
      fill: '#F7D9B8', // Peach
      stroke: '#1E1E1E',
      blush: '#F4A896',
      secondary: '#FBF0E2',
    },
    celebrating: {
      fill: '#B9E0F0', // Sky
      stroke: '#1E1E1E',
      blush: '#F7C6D9',
      secondary: '#E2F3FB',
    },
    sleeping: {
      fill: '#D9CFF2', // Soft Night Lavender
      stroke: '#1E1E1E',
      blush: '#C8EAD1',
      secondary: '#EAE3DA',
    },
  };

  const theme = blobThemes[state];

  // Motion variants
  const floatAnimation =
    animate && !shouldReduceMotion
      ? {
          y: [0, -4, 0],
          rotate: [-0.5, 0.8, -0.5],
          transition: {
            duration: state === 'celebrating' ? 2 : 3.5,
            repeat: Infinity,
            ease: 'easeInOut',
          },
        }
      : {};

  return (
    <motion.div
      animate={floatAnimation}
      className={cn('relative inline-flex items-center justify-center select-none', sizeMap[size], className)}
    >
      <svg viewBox="0 0 120 120" className="w-full h-full drop-shadow-sm overflow-visible">
        <defs>
          <filter id={`shadow-${state}`} x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.08" floodColor="#1E1E1E" />
          </filter>
        </defs>

        {/* --- Blob Organic Body Shapes --- */}
        {state === 'on-track' && (
          // Balanced, happy rounded droplet blob
          <path
            d="M60,15 C88,15 105,38 105,65 C105,92 85,105 60,105 C32,105 15,92 15,65 C15,38 32,15 60,15 Z"
            fill={theme.fill}
            filter={`url(#shadow-${state})`}
          />
        )}

        {state === 'ahead' && (
          // Perky, tilted celebratory blob
          <path
            d="M62,12 C92,10 108,35 106,64 C104,95 82,106 58,106 C30,106 14,88 16,58 C18,28 35,14 62,12 Z"
            fill={theme.fill}
            filter={`url(#shadow-${state})`}
          />
        )}

        {state === 'behind' && (
          // Slightly slumped, rounded squish blob
          <path
            d="M60,22 C85,22 102,42 102,70 C102,96 82,104 60,104 C35,104 18,96 18,70 C18,42 35,22 60,22 Z"
            fill={theme.fill}
            filter={`url(#shadow-${state})`}
          />
        )}

        {state === 'needs-attention' && (
          // Wide-eyed, alert rounded egg-like blob
          <path
            d="M60,14 C86,14 104,36 104,66 C104,94 84,106 60,106 C34,106 16,94 16,66 C16,36 34,14 60,14 Z"
            fill={theme.fill}
            filter={`url(#shadow-${state})`}
          />
        )}

        {state === 'celebrating' && (
          // Leaping, energetic starburst blob
          <path
            d="M60,10 C90,14 108,38 104,68 C100,96 78,108 58,106 C32,104 14,88 16,58 C18,28 32,6 60,10 Z"
            fill={theme.fill}
            filter={`url(#shadow-${state})`}
          />
        )}

        {state === 'sleeping' && (
          // Cozy resting wide blob
          <path
            d="M60,26 C90,26 106,46 106,72 C106,96 86,104 60,104 C34,104 14,96 14,72 C14,46 30,26 60,26 Z"
            fill={theme.fill}
            filter={`url(#shadow-${state})`}
          />
        )}

        {/* --- Facial Expressions --- */}
        {state === 'on-track' && (
          <g>
            {/* Blushes */}
            <ellipse cx="36" cy="66" rx="6" ry="4" fill={theme.blush} opacity="0.6" />
            <ellipse cx="84" cy="66" rx="6" ry="4" fill={theme.blush} opacity="0.6" />
            {/* Eyes */}
            <circle cx="44" cy="54" r="5" fill={theme.stroke} />
            <circle cx="76" cy="54" r="5" fill={theme.stroke} />
            <circle cx="45.5" cy="52.5" r="1.5" fill="#FFFFFF" />
            <circle cx="77.5" cy="52.5" r="1.5" fill="#FFFFFF" />
            {/* Smile */}
            <path
              d="M48,68 Q60,78 72,68"
              stroke={theme.stroke}
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {state === 'ahead' && (
          <g>
            {/* Blushes */}
            <ellipse cx="34" cy="64" rx="7" ry="4.5" fill={theme.blush} opacity="0.7" />
            <ellipse cx="86" cy="64" rx="7" ry="4.5" fill={theme.blush} opacity="0.7" />
            {/* Star Sparkle Eyes */}
            <path
              d="M44,48 L46,55 L53,55 L47,59 L49,66 L44,62 L39,66 L41,59 L35,55 L42,55 Z"
              fill={theme.stroke}
              transform="scale(0.8) translate(8, 8)"
            />
            <path
              d="M44,48 L46,55 L53,55 L47,59 L49,66 L44,62 L39,66 L41,59 L35,55 L42,55 Z"
              fill={theme.stroke}
              transform="scale(0.8) translate(48, 8)"
            />
            {/* Open Happy Mouth */}
            <path
              d="M46,66 Q60,82 74,66 Z"
              fill={theme.stroke}
            />
            <path
              d="M52,72 Q60,78 68,72"
              fill="#F4A896"
            />
          </g>
        )}

        {state === 'behind' && (
          <g>
            {/* Worried Eyebrows */}
            <path d="M38,46 Q46,42 50,47" stroke={theme.stroke} strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M82,46 Q74,42 70,47" stroke={theme.stroke} strokeWidth="3" strokeLinecap="round" fill="none" />
            {/* Wide anxious eyes */}
            <circle cx="44" cy="56" r="4.5" fill={theme.stroke} />
            <circle cx="76" cy="56" r="4.5" fill={theme.stroke} />
            {/* Little wavy sigh mouth */}
            <path
              d="M48,72 Q54,68 60,72 Q66,76 72,72"
              stroke={theme.stroke}
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            {/* Sweat Drop */}
            <path
              d="M90,38 C90,38 96,48 96,52 C96,55 93,58 90,58 C87,58 84,55 84,52 C84,48 90,38 90,38 Z"
              fill="#B9E0F0"
              stroke={theme.stroke}
              strokeWidth="2"
            />
          </g>
        )}

        {state === 'needs-attention' && (
          <g>
            {/* Raised Inquisitive Brow */}
            <path d="M38,44 Q46,40 50,45" stroke={theme.stroke} strokeWidth="3" strokeLinecap="round" fill="none" />
            <path d="M70,40 Q76,36 84,40" stroke={theme.stroke} strokeWidth="3" strokeLinecap="round" fill="none" />
            {/* Curious Big Eyes */}
            <circle cx="44" cy="56" r="6" fill={theme.stroke} />
            <circle cx="76" cy="56" r="6" fill={theme.stroke} />
            <circle cx="46" cy="54" r="2" fill="#FFFFFF" />
            <circle cx="78" cy="54" r="2" fill="#FFFFFF" />
            {/* Small 'O' Mouth */}
            <ellipse cx="60" cy="72" rx="4" ry="5" fill={theme.stroke} />
          </g>
        )}

        {state === 'celebrating' && (
          <g>
            {/* Confetti Sparks around Blob */}
            <path d="M20,24 L24,18" stroke="#F4A896" strokeWidth="3" strokeLinecap="round" />
            <path d="M96,20 L102,26" stroke="#C8EAD1" strokeWidth="3" strokeLinecap="round" />
            <path d="M106,56 L112,54" stroke="#F7D9B8" strokeWidth="3" strokeLinecap="round" />
            <path d="M10,60 L6,64" stroke="#D9CFF2" strokeWidth="3" strokeLinecap="round" />
            {/* Joyful Closed Eyes (Curved Arcs) */}
            <path d="M38,54 Q44,46 50,54" stroke={theme.stroke} strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M70,54 Q76,46 82,54" stroke={theme.stroke} strokeWidth="4" strokeLinecap="round" fill="none" />
            {/* Cheeks */}
            <ellipse cx="34" cy="62" rx="6" ry="4" fill={theme.blush} opacity="0.8" />
            <ellipse cx="86" cy="62" rx="6" ry="4" fill={theme.blush} opacity="0.8" />
            {/* Big Grin */}
            <path d="M46,64 Q60,82 74,64" stroke={theme.stroke} strokeWidth="4" strokeLinecap="round" fill="none" />
          </g>
        )}

        {state === 'sleeping' && (
          <g>
            {/* Cute Zzz */}
            <text x="84" y="32" fontFamily="Fredoka, sans-serif" fontSize="14" fontWeight="bold" fill="#737373">Z</text>
            <text x="96" y="22" fontFamily="Fredoka, sans-serif" fontSize="11" fontWeight="bold" fill="#A6A6A6">z</text>
            {/* Sleeping Peaceful Crescent Eyes */}
            <path d="M38,58 Q44,66 50,58" stroke={theme.stroke} strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d="M70,58 Q76,66 82,58" stroke={theme.stroke} strokeWidth="3.5" strokeLinecap="round" fill="none" />
            {/* Soft Cheeks */}
            <ellipse cx="34" cy="64" rx="5" ry="3.5" fill={theme.blush} opacity="0.5" />
            <ellipse cx="86" cy="64" rx="5" ry="3.5" fill={theme.blush} opacity="0.5" />
            {/* Tiny Resting Smile */}
            <path d="M54,68 Q60,72 66,68" stroke={theme.stroke} strokeWidth="3" strokeLinecap="round" fill="none" />
          </g>
        )}
      </svg>
    </motion.div>
  );
};
