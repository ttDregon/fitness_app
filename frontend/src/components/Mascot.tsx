import React from 'react';
import Svg, { Defs, LinearGradient, Stop, G, Circle, Ellipse, Path, Text as SvgText } from 'react-native-svg';

// Пудик — питомец Striva: живая гиря в спортивной повязке. Здесь только рисунок:
// какое выражение показать и как двигаться, решает CompanionBuddy.
export type MascotFace = 'idle' | 'blink' | 'wink' | 'joy' | 'think' | 'sleep';

const INK = '#3A1C0A';
const line = { stroke: INK, strokeWidth: 3.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const openEye = (x: number, lookUp = false) => (
  <G>
    <Ellipse cx={x} cy={72} rx={9} ry={10.5} fill="#FFFFFF" />
    <Circle cx={x} cy={lookUp ? 67 : 73} r={5.5} fill={INK} />
    <Circle cx={x + 2} cy={lookUp ? 65 : 71} r={2} fill="#FFFFFF" />
  </G>
);
const happyEye = (x: number) => <Path d={`M${x - 8} 75 q8 -11 16 0`} {...line} />;
const closedEye = (x: number) => <Path d={`M${x - 8} 71 q8 8 16 0`} {...line} />;

function Face({ face }: { face: MascotFace }) {
  const left = 45;
  const right = 75;
  switch (face) {
    case 'blink':
      return <G>{closedEye(left)}{closedEye(right)}<Path d="M52 87 q8 6 16 0" {...line} /></G>;
    case 'wink':
      return <G>{openEye(left)}{happyEye(right)}<Path d="M50 85 q10 11 20 0" {...line} /></G>;
    case 'joy':
      return <G>{happyEye(left)}{happyEye(right)}<Path d="M50 84 q10 16 20 0 z" fill={INK} /></G>;
    case 'think':
      return <G>{openEye(left, true)}{openEye(right, true)}<Path d="M54 89 h12" {...line} /></G>;
    case 'sleep':
      return <G>{closedEye(left)}{closedEye(right)}<Circle cx={60} cy={89} r={3.5} fill={INK} /></G>;
    default:
      return <G>{openEye(left)}{openEye(right)}<Path d="M52 87 q8 6 16 0" {...line} /></G>;
  }
}

// step: 0 — стоит, 1 и 2 — поднята левая или правая нога (ходьба).
export function Mascot({ face, step = 0, size = 76 }: { face: MascotFace; step?: 0 | 1 | 2; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      <Defs>
        <LinearGradient id="pudikBody" x1="0" y1="34" x2="0" y2="108" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor="#FFC65C" />
          <Stop offset="1" stopColor="#F2682A" />
        </LinearGradient>
      </Defs>

      {/* ступни */}
      <Ellipse cx={42} cy={step === 1 ? 105 : 111} rx={13} ry={7} fill="#B5481A" />
      <Ellipse cx={78} cy={step === 2 ? 105 : 111} rx={13} ry={7} fill="#B5481A" />

      {/* ручка гири */}
      <Path d="M35 50 C24 4 96 4 85 50" stroke="#D95A1E" strokeWidth={13} strokeLinecap="round" fill="none" />

      {/* ручки */}
      <Path d={face === 'joy' ? 'M18 72 q-12 -6 -11 -20' : 'M18 74 q-12 6 -11 18'} stroke="#F2682A" strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d={face === 'joy' || face === 'wink' ? 'M102 72 q12 -6 11 -20' : 'M102 74 q12 6 11 18'} stroke="#F2682A" strokeWidth={8} strokeLinecap="round" fill="none" />

      {/* тело с плоским дном */}
      <Path d="M60 34 C91 34 106 55 106 76 C106 93 98 103 87 108 L33 108 C22 103 14 93 14 76 C14 55 29 34 60 34 Z" fill="url(#pudikBody)" />

      {/* спортивная повязка с узелком */}
      <Path d="M25 55 Q60 39 95 55" stroke="#22D3EE" strokeWidth={8} fill="none" />
      <Path d="M94 54 l16 -6 M94 55 l14 7" stroke="#22D3EE" strokeWidth={5} strokeLinecap="round" />

      {/* щёчки и «вес» на пузе */}
      <Circle cx={30} cy={85} r={5} fill="#FF5C7A" opacity={0.45} />
      <Circle cx={90} cy={85} r={5} fill="#FF5C7A" opacity={0.45} />
      <SvgText x={60} y={105} fontSize={11} fontWeight="bold" textAnchor="middle" fill="#FFE3C2">16</SvgText>

      <Face face={face} />
    </Svg>
  );
}
