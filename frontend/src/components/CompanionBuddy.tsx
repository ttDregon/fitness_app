import React, { useEffect, useRef, useState } from 'react';
import { View, Pressable, Animated, Easing, PanResponder, AccessibilityInfo, StyleSheet } from 'react-native';
import { Text } from './AppText';
import { Ionicons } from '@expo/vector-icons';
import { Mascot, type MascotFace } from './Mascot';
import { buddyPhrases, isBuddyAsleep } from '../utils/buddy';
import { COLORS, TOP_INSET } from '../theme';
import { useApp } from '../context/AppContext';

const PET = 76;
const BUBBLE_W = 210;
const BOTTOM_GAP = 100;   // высота нижней панели вкладок
const WALK_SPEED = 55;    // точек в секунду

type Bubble = { text: string; face: MascotFace; question?: string };

// Живут вне компонента, чтобы переживать переключение вкладок: питомец остаётся там,
// где его оставили, и не повторяет один и тот же совет при каждом заходе на главную.
let lastSpot: { x: number; y: number } | null = null;
let announced = '';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

// Пудик гуляет поверх главного экрана. Тап — короткая реплика, тап по реплике — чат,
// пальцем его можно перетащить в другое место.
export function CompanionBuddy() {
  const {
    displayName, companionBrief, isBriefLoading, askCompanion, createNewChat, handleTabChange,
    waterIntake, consumedCalories, dailyCalorieNorm, workoutSummary,
  } = useApp();

  const [area, setArea] = useState<{ w: number; h: number } | null>(null);
  const [mode, setMode] = useState<'rest' | 'walk' | 'held'>('rest');
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [blinking, setBlinking] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);

  const pos = useRef(new Animated.ValueXY()).current;
  const spot = useRef({ x: 0, y: 0 });
  const grab = useRef({ x: 0, y: 0 });
  const hop = useRef(new Animated.Value(0)).current;
  const tapCount = useRef(0);

  const limits = (a: { w: number; h: number }) => ({
    minX: 4, maxX: a.w - PET - 4, minY: TOP_INSET + 8, maxY: a.h - PET - BOTTOM_GAP,
  });

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const id = pos.addListener(v => { spot.current = v; lastSpot = v; });
    return () => { pos.stopAnimation(); pos.removeListener(id); };
  }, [pos]);

  const onLayout = (w: number, h: number) => {
    const next = { w, h };
    const l = limits(next);
    const from = lastSpot || { x: l.maxX - 12, y: l.maxY };
    const start = { x: clamp(from.x, l.minX, l.maxX), y: clamp(from.y, l.minY, l.maxY) };
    spot.current = start;
    pos.setValue(start);
    setArea(next);
  };

  const asleep = isBuddyAsleep(new Date().getHours());

  // Прогулка: постоял несколько секунд — пошёл в случайную точку неподалёку.
  // Пока говорит, спит или его держат пальцем, никуда не идёт.
  useEffect(() => {
    if (!area || mode !== 'rest' || bubble || asleep || reduceMotion) return;
    const timer = setTimeout(() => {
      const l = limits(area);
      const from = spot.current;
      const to = {
        x: l.minX + Math.random() * (l.maxX - l.minX),
        y: clamp(from.y + (Math.random() - 0.5) * 360, l.minY, l.maxY),
      };
      const distance = Math.hypot(to.x - from.x, to.y - from.y);
      setMode('walk');
      Animated.timing(pos, { toValue: to, duration: (distance / WALK_SPEED) * 1000, easing: Easing.linear, useNativeDriver: false })
        .start(({ finished }) => { if (finished) setMode('rest'); });
    }, 2000 + Math.random() * 3000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [area, mode, bubble, asleep, reduceMotion]);

  // Перебирает ногами, пока идёт.
  useEffect(() => {
    if (mode !== 'walk') { setStep(0); return; }
    const timer = setInterval(() => setStep(s => (s === 1 ? 2 : 1)), 220);
    return () => clearInterval(timer);
  }, [mode]);

  // Моргает через случайные промежутки.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        setBlinking(true);
        timer = setTimeout(() => { setBlinking(false); schedule(); }, 140);
      }, 2500 + Math.random() * 3500);
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!bubble) return;
    const timer = setTimeout(() => setBubble(null), 5000);
    return () => clearTimeout(timer);
  }, [bubble]);

  // Новый совет дня: говорит только заголовок, подробности — в чате по тапу.
  useEffect(() => {
    if (!area || !companionBrief) return;
    const key = `${companionBrief.date}:${companionBrief.headline}`;
    if (announced === key) return;
    const timer = setTimeout(() => {
      announced = key;
      pos.stopAnimation();
      setMode('rest');
      setBubble({ text: companionBrief.headline, face: 'wink', question: companionBrief.suggestion });
    }, 1200);
    return () => clearTimeout(timer);
  }, [area, companionBrief, pos]);

  const poke = () => {
    const phrases = buddyPhrases({
      name: displayName, hour: new Date().getHours(), water: waterIntake, calories: consumedCalories,
      calorieNorm: dailyCalorieNorm, weekWorkouts: workoutSummary.weekWorkouts, weekStreak: workoutSummary.weekStreak,
    });
    if (companionBrief) phrases.splice(1, 0, companionBrief.headline);
    const n = tapCount.current++;
    const text = phrases[n % phrases.length];
    setBubble({
      text, face: n % 2 ? 'wink' : 'joy',
      question: text === companionBrief?.headline ? companionBrief.suggestion : undefined,
    });
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 150, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.spring(hop, { toValue: 0, friction: 3, tension: 120, useNativeDriver: false }),
    ]).start();
  };

  const talk = () => {
    const question = bubble?.question;
    setBubble(null);
    if (question) { askCompanion(question); return; }
    createNewChat();
    handleTabChange('chat');
  };

  // PanResponder создаётся один раз, а обработчикам нужны свежие данные — берём через ref.
  const latest = useRef({ area, poke });
  latest.current = { area, poke };

  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      pos.stopAnimation();
      grab.current = { ...spot.current };
      setMode('held');
    },
    onPanResponderMove: (_, g) => {
      const a = latest.current.area;
      if (!a || Math.hypot(g.dx, g.dy) < 6) return;
      setBubble(null);
      const l = limits(a);
      pos.setValue({ x: clamp(grab.current.x + g.dx, l.minX, l.maxX), y: clamp(grab.current.y + g.dy, l.minY, l.maxY) });
    },
    onPanResponderRelease: (_, g) => {
      setMode('rest');
      if (Math.hypot(g.dx, g.dy) < 6) latest.current.poke();
    },
    onPanResponderTerminate: () => setMode('rest'),
  })).current;

  const face: MascotFace = mode === 'held' ? 'joy'
    : bubble ? bubble.face
    : isBriefLoading ? 'think'
    : asleep ? 'sleep'
    : blinking ? 'blink' : 'idle';

  // Облачко рисуется отдельно от питомца: он в этот момент стоит, а у краёв экрана
  // облачко сдвигается внутрь и переезжает под него, если сверху нет места.
  const at = spot.current;
  const below = at.y < TOP_INSET + 90;
  const bubbleLeft = area ? clamp(at.x + PET / 2 - BUBBLE_W / 2, 10, area.w - BUBBLE_W - 10) : 0;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={e => onLayout(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}>
      {area && bubble && mode !== 'held' && (
        <View
          pointerEvents="box-none"
          style={[{ position: 'absolute', left: bubbleLeft, width: BUBBLE_W, alignItems: 'center' },
            below ? { top: at.y + PET + 6 } : { bottom: area.h - at.y + 6 }]}
        >
          <Pressable onPress={talk} style={bubbleBox} accessibilityRole="button" accessibilityHint="Открыть чат с Пудиком">
            <Text style={bubbleText} numberOfLines={3} accessibilityLiveRegion="polite">{bubble.text}</Text>
            <Ionicons name="chatbubble-ellipses" size={16} color={COLORS.accentHover} style={{ marginLeft: 8 }} />
          </Pressable>
        </View>
      )}

      {area && (
        <Animated.View
          {...pan.panHandlers}
          style={{ position: 'absolute', left: 0, top: 0, width: PET, height: PET, transform: pos.getTranslateTransform() }}
          accessible
          accessibilityRole="button"
          accessibilityLabel="Пудик, твой компаньон. Нажми, чтобы он ответил"
          onAccessibilityTap={poke}
        >
          <Animated.View style={{ transform: [
            { translateY: Animated.add(hop.interpolate({ inputRange: [0, 1], outputRange: [0, -18] }), step === 1 ? -3 : 0) },
            { rotate: step === 1 ? '-5deg' : step === 2 ? '5deg' : '0deg' },
          ] }}>
            <Mascot face={face} step={step} size={PET} />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
}

const bubbleBox = { flexDirection: 'row' as const, alignItems: 'center' as const, maxWidth: BUBBLE_W, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, backgroundColor: COLORS.cardHover, borderWidth: 1, borderColor: 'rgba(167,139,250,0.5)', elevation: 8, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } };
const bubbleText = { color: COLORS.textPrimary, fontSize: 14, lineHeight: 19, fontWeight: '700' as const, flexShrink: 1 };
