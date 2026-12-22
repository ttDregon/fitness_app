import React from 'react';
import {
  Dimensions, StyleSheet, Text as RNText, TextInput as RNTextInput,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle,
} from 'react-native';
import { deviceTextScale, scaleFont } from '../utils/layout';

// Text и TextInput приложения. Во всех экранах импортировать их отсюда, а не из 'react-native'
// (за этим следит scripts/logic-test.js).
//
// 1. Системный размер шрифта игнорируется. Раньше его отключали через Text.defaultProps в App.tsx,
//    но в React 19 defaultProps у функциональных компонентов не работают, и с крупным системным
//    шрифтом интерфейс разъезжался на маленьких экранах.
// 2. Размер шрифта подстраивается под ширину экрана — см. utils/layout.ts.
//
// Экран приложения закреплён в портретной ориентации, поэтому коэффициент считается один раз.
const win = Dimensions.get('window');
export const TEXT_SCALE = deviceTextScale(win.width, win.height);

function scaledStyle(style: StyleProp<TextStyle>): StyleProp<TextStyle> {
  if (TEXT_SCALE === 1 || !style) return style;
  const flat = StyleSheet.flatten(style);
  if (!flat) return style;
  const { fontSize, lineHeight } = flat;
  const extra: TextStyle = {};
  if (typeof fontSize === 'number') extra.fontSize = scaleFont(fontSize, TEXT_SCALE);
  if (typeof lineHeight === 'number') {
    // Межстрочный интервал — в той же пропорции, что и шрифт.
    extra.lineHeight = typeof fontSize === 'number' && fontSize > 0
      ? Math.round(lineHeight * (extra.fontSize as number) / fontSize)
      : scaleFont(lineHeight, TEXT_SCALE);
  }
  return extra.fontSize === undefined && extra.lineHeight === undefined ? style : [style, extra];
}

export function Text(props: TextProps) {
  return <RNText {...props} allowFontScaling={false} style={scaledStyle(props.style)} />;
}

export function TextInput(props: TextInputProps & { ref?: React.Ref<React.ComponentRef<typeof RNTextInput>> }) {
  return <RNTextInput {...props} allowFontScaling={false} style={scaledStyle(props.style)} />;
}
