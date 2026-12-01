import React, { useId } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export interface HanmaoLogoProps {
  /** Width and height of the logo in dp/px (default: 40) */
  size?: number;
  /** Canvas theme used to style the central split channel (default: 'light') */
  theme?: 'light' | 'dark';
}

/**
 * Hanmao V2 brand symbol ("Coin Split + Toast Glass + Sparkle Pip").
 * Uses the 16x16 pixel-grid-optimized geometry when rendered at <= 24px.
 */
export function HanmaoLogo({ size = 40, theme = 'light' }: HanmaoLogoProps) {
  const uid = useId().replace(/:/g, '');
  const tealBlueId = `hanmaoTealBlue_${uid}`;
  const mintId = `hanmaoMint_${uid}`;
  const sliceColor = theme === 'dark' ? '#0F172A' : '#FFFFFF';

  if (size <= 24) {
    return (
      <Svg width={size} height={size} viewBox="0 0 16 16" fill="none">
        <Path
          d="M 7 1 C 3.7 1.4 1 4.2 1 8 C 1 11.8 3.8 14.6 7 15 L 7 10 L 4 10 L 4 7 L 7 7 L 7 1 Z"
          fill="#0F766E"
        />
        <Path
          d="M 9 1 L 9 6 L 12 6 C 12 7.5 11 8.5 9 9 L 9 15 C 12.3 14.6 15 11.8 15 8 C 15 4.2 12.3 1.4 9 1 Z"
          fill="#10B981"
        />
        <Rect x={7} y={0.5} width={2} height={15} fill={sliceColor} />
        <Circle cx={12} cy={4} r={1.5} fill="#10B981" />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <Defs>
        <LinearGradient
          id={tealBlueId}
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0%" stopColor="#0F766E" />
          <Stop offset="100%" stopColor="#0D6EFD" />
        </LinearGradient>
        <LinearGradient
          id={mintId}
          x1="20"
          y1="4"
          x2="44"
          y2="28"
          gradientUnits="userSpaceOnUse"
        >
          <Stop offset="0%" stopColor="#10B981" />
          <Stop offset="100%" stopColor="#00D2B4" />
        </LinearGradient>
      </Defs>
      {/* Left Half (Coin Split / Toast Glass Base) */}
      <Path
        d="M 22 5.2 C 12.2 6.5 4.5 14.8 4.0 25.0 C 3.5 35.8 11.8 44.8 22.5 44.9 C 23.3 44.9 24 44.9 24 44.9 L 24 29 L 14 29 C 13.4 29 13 28.6 13 28 C 13 24 16 21 20 21 L 24 21 L 24 5.2 C 23.3 5.2 22.7 5.2 22 5.2 Z"
        fill={`url(#${tealBlueId})`}
      />
      {/* Right Half (Coin Split & Elevated Clink) */}
      <Path
        d="M 26 5.2 L 26 19 L 34 19 C 34.6 19 35 19.4 35 20 C 35 23.5 32.5 26.5 29 27 L 26 27 L 26 44.8 C 36.2 43.6 44.1 35.1 44.0 24.5 C 43.9 14.2 35.9 5.8 26 5.2 Z"
        fill={`url(#${mintId})`}
      />
      {/* Central Precision Slice Channel */}
      <Path
        d="M 23 2 L 25 2 L 25 46 L 23 46 Z"
        fill={sliceColor}
        opacity={theme === 'dark' ? 1 : 0.9}
      />
      {/* Celebratory Sparkle Pip */}
      <Circle cx={36} cy={12} r={3.5} fill="#10B981" />
      <Circle cx={36} cy={12} r={1.5} fill="#FFFFFF" />
    </Svg>
  );
}

export default HanmaoLogo;
