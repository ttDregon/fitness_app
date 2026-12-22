import React, { useState, useEffect } from 'react';
import { View, TouchableOpacity, ActivityIndicator, ScrollView, StatusBar, Modal } from 'react-native';
import { Text, TextInput } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { GradientButton } from '../components/Gradient';
import { KeyboardAvoid } from '../components/KeyboardAvoid';
import type { CompanionPersona } from '../api/backend';
import type { ChatMessage } from '../types';

// Быстрые вопросы компаньону. Только «аналитические»: пример вроде «съел 200 г курицы»
// записал бы в дневник выдуманную еду, поэтому про действия — подсказка текстом ниже.
const SUGGESTIONS = [
  'Пересмотри мои тренировки и посоветуй, что сделать сегодня',
  'Как у меня с питанием сегодня? Что добрать до нормы?',
  'Оцени мой прогресс по весу и скажи, всё ли идёт по плану',
  'Составь тренировку на грудь с учётом моих рекордов',
  'Какие группы мышц я давно не тренировал?',
];

const PERSONAS: { key: CompanionPersona; label: string; icon: any }[] = [
  { key: 'friendly', label: 'Дружелюбный', icon: 'happy-outline' },
  { key: 'strict', label: 'Строгий', icon: 'flash-outline' },
  { key: 'calm', label: 'Спокойный', icon: 'leaf-outline' },
];

const fmtLiters = (l: number) => `${l > 0 ? '+' : ''}${+l.toFixed(2)} л`;

// Что компаньон сделал в приложении по этому сообщению — видно сразу под ответом.
function ActionBadges({ msg }: { msg: ChatMessage }) {
  const items: { icon: any; color: string; text: string }[] = [];
  if (msg.logged) items.push({ icon: 'restaurant', color: COLORS.emerald, text: `В дневник: ${msg.logged.calories} ккал · Б${msg.logged.protein} Ж${msg.logged.fat} У${msg.logged.carbs}` });
  if (msg.waterLogged) items.push({ icon: 'water', color: COLORS.cyan, text: `Вода ${fmtLiters(msg.waterLogged.liters)}` });
  if (msg.weightLogged) items.push({ icon: 'scale', color: COLORS.violet, text: `Вес ${msg.weightLogged} кг записан` });
  if (!items.length) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
      {items.map((it, i) => (
        <View key={i} style={[actionBadge, { borderColor: `${it.color}66` }]}>
          <Ionicons name={it.icon} size={13} color={it.color} />
          <Text style={{ color: it.color, fontSize: 12, fontWeight: '700', marginLeft: 5 }}>{it.text}</Text>
        </View>
      ))}
    </View>
  );
}
import { styles } from '../styles';
import { COLORS, GRADIENTS } from '../theme';
import { useApp } from '../context/AppContext';

// Плавное «печатающееся» появление текста ответа ИИ.
// Анимируется только при animate=true (новые сообщения); история выводится сразу.
function TypewriterText({ text, animate, onDone, style }: { text: string; animate: boolean; onDone?: () => void; style?: any }) {
  const [count, setCount] = useState(animate ? 0 : text.length);
  useEffect(() => {
    if (!animate) { setCount(text.length); return; }
    setCount(0);
    const step = Math.max(1, Math.ceil(text.length / 140)); // вся анимация ≤ ~2.3с
    let i = 0;
    const timer = setInterval(() => {
      i += step;
      if (i >= text.length) { i = text.length; clearInterval(timer); onDone?.(); }
      setCount(i);
    }, 16);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, animate]);
  const done = count >= text.length;
  return <Text style={style}>{text.slice(0, count)}{done ? '' : '▌'}</Text>;
}

export default function ChatScreen() {
  const {
    isChatSidebarVisible, setIsChatSidebarVisible, createNewChat, chatSessions, activeChatId,
    smoothStateUpdate, setActiveChatId, deleteChat, displayName, openAnimatedModal, handleTabChange,
    editingMessageId, editInput, setEditInput, setEditingMessageId, saveEditMessage, startEditMessage,
    isChatLoading, handleSendChatMessage, chatScrollRef, sendPlanToJournal,
    companionPersona, setCompanionPersona,
  } = useApp();
  // Локальный стейт ввода — чтобы набор текста не перерисовывал весь общий контекст.
  const [chatInput, setChatInput] = useState('');

  // Какие сообщения уже показаны (без повторной анимации) — анимируется только новый
  // ответ ИИ, который приходит уже после того, как экран открыт. Это НЕ useEffect
  // специально: useEffect срабатывает уже после первого рендера, а нам нужно узнать
  // "какие сообщения уже были" ДО того, как отрисуются TypewriterText с их animate —
  // иначе при каждом возврате на вкладку чата (экран пересоздаётся) всё успевает на
  // долю кадра решить "это новое" и переиграть анимацию заново для всей истории.
  // Здесь используется официально поддерживаемый паттерн React — вызов setState прямо
  // во время рендера при смене activeChatId (React тут же перерендерит с уже верным
  // значением, до отрисовки на экране).
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());
  const [seenForChatId, setSeenForChatId] = useState<string | null | undefined>(undefined);
  if (activeChatId !== seenForChatId) {
    setSeenForChatId(activeChatId);
    const chat = chatSessions.find(c => c.id === activeChatId);
    setSeenIds(new Set((chat?.messages || []).map(m => m.id)));
  }

  const renderChatSidebar = () => {
    if (!isChatSidebarVisible) return null;
    return (
      <Modal visible={true} transparent animationType="fade" onRequestClose={() => setIsChatSidebarVisible(false)}>
        <View style={styles.chatSidebarOverlay}>
           <View style={styles.chatSidebarContent}>
              <GradientButton colors={GRADIENTS.indigo} style={styles.newChatBtnSidebar} onPress={createNewChat}>
                 <Ionicons name="add" size={24} color="#fff" />
                 <Text style={styles.newChatBtnTextSidebar}>Новый чат</Text>
              </GradientButton>

              <Text style={styles.sidebarSectionTitle}>Характер компаньона</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 }}>
                {PERSONAS.map(p => (
                  <TouchableOpacity key={p.key} onPress={() => setCompanionPersona(p.key)} style={[personaChip, companionPersona === p.key && personaChipActive]}>
                    <Text style={{ color: companionPersona === p.key ? '#fff' : COLORS.textSecondary, fontSize: 12, fontWeight: '700' }}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.sidebarSectionTitle}>Чаты</Text>
              <ScrollView showsVerticalScrollIndicator={false}>
                {[...chatSessions].sort((a,b) => b.updatedAt - a.updatedAt).map(chat => (
                   <View key={chat.id} style={[styles.chatSidebarItem, activeChatId === chat.id && styles.chatSidebarItemActive]}>
                      <TouchableOpacity style={{flex: 1, flexDirection: 'row', alignItems: 'center'}} onPress={() => { smoothStateUpdate(() => { setActiveChatId(chat.id); setIsChatSidebarVisible(false); }); }}>
                         <Ionicons name="chatbubble-outline" size={20} color={COLORS.chatSidebarText} style={{marginRight: 12}} />
                         <Text style={styles.chatSidebarItemText} numberOfLines={1}>{chat.title}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => deleteChat(chat.id)} style={{padding: 8}}>
                         <Ionicons name="trash-outline" size={20} color={COLORS.error} />
                      </TouchableOpacity>
                   </View>
                ))}
                {chatSessions.length === 0 && <Text style={{color: COLORS.textSecondary, marginTop: 15, fontSize: 14, textAlign: 'center'}}>Нет диалогов</Text>}
              </ScrollView>
           </View>
           <TouchableOpacity style={styles.chatSidebarCloseArea} onPress={() => setIsChatSidebarVisible(false)} />
        </View>
      </Modal>
    );
  };

  const activeChat = chatSessions.find(c => c.id === activeChatId);
  const currentMessages = activeChat ? activeChat.messages : [];

  const send = (text: string) => { if (!text.trim() || isChatLoading) return; handleSendChatMessage(text); setChatInput(''); };

  return (
    // offset −98: под полем ввода оставлено ~110 px под таб-бар; при открытой клавиатуре
    // таб-бар уходит под неё, и этот отступ не нужен — поле встаёт прямо над клавиатурой.
    <KeyboardAvoid offset={-98}>
    <View style={styles.mainContent}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={styles.header}>
        <TouchableOpacity onPress={() => setIsChatSidebarVisible(true)} style={{padding: 5, marginRight: 15}}>
           <Ionicons name="menu" size={32} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginRight: 15 }}>
           <Text style={styles.pageTitle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{activeChatId ? activeChat?.title : 'Компаньон'}</Text>
        </View>
        <TouchableOpacity onPress={() => handleTabChange('profile')} style={styles.profileBtn}>
           <Ionicons name="person-circle-outline" size={42} color={COLORS.textPrimary} />
        </TouchableOpacity>
      </View>

      {renderChatSidebar()}

      {!activeChatId && currentMessages.length === 0 ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 10 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
           <View style={{ alignItems: 'center' }}>
             <View style={companionAvatar}><Ionicons name="sparkles" size={34} color="#fff" /></View>
             <Text style={{fontSize: 24, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 8, textAlign: 'center'}}>
                Привет, {displayName}!
             </Text>
             <Text style={{fontSize: 15, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: 18}}>
                Я — Striva, твой ИИ-компаньон. Вижу твой журнал, рекорды, вес, питание и воду, так что отвечаю по твоим реальным данным.
             </Text>
           </View>
           {SUGGESTIONS.map(q => (
             <TouchableOpacity key={q} onPress={() => send(q)} style={suggestionChip} disabled={isChatLoading}>
               <Ionicons name="arrow-forward-circle" size={18} color={COLORS.indigo} style={{ marginRight: 10 }} />
               <Text style={{ flex: 1, color: COLORS.textPrimary, fontSize: 14, fontWeight: '600' }}>{q}</Text>
             </TouchableOpacity>
           ))}
           <Text style={{ color: COLORS.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 18, marginTop: 10 }}>
             Можно просто написать «съел 200 г курицы», «выпил 500 мл воды» или «вешу 82,5» — я сам запишу это в приложение.
           </Text>
           <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', marginTop: 14 }}>
             {PERSONAS.map(p => (
               <TouchableOpacity key={p.key} onPress={() => setCompanionPersona(p.key)} style={[personaChip, companionPersona === p.key && personaChipActive]}>
                 <Ionicons name={p.icon} size={13} color={companionPersona === p.key ? '#fff' : COLORS.textSecondary} />
                 <Text style={{ color: companionPersona === p.key ? '#fff' : COLORS.textSecondary, fontSize: 12, fontWeight: '700', marginLeft: 4 }}>{p.label}</Text>
               </TouchableOpacity>
             ))}
           </View>
        </ScrollView>
      ) : (
        <ScrollView style={styles.chatContainer} contentContainerStyle={{ paddingBottom: 20 }} ref={chatScrollRef} onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })} showsVerticalScrollIndicator={false}>
          {currentMessages.map(msg => (
            editingMessageId === msg.id ? (
              <View key={msg.id} style={styles.editMessageContainer}>
                <TextInput style={styles.editMessageInput} value={editInput} onChangeText={setEditInput} multiline />
                <View style={styles.editMessageActions}>
                  <TouchableOpacity onPress={() => smoothStateUpdate(() => setEditingMessageId(null))} style={{padding: 8}}><Text style={{color: COLORS.error, marginRight: 20, fontSize: 16, fontWeight: '600'}}>Отмена</Text></TouchableOpacity>
                  <TouchableOpacity onPress={saveEditMessage} style={{padding: 8}}><Text style={{color: COLORS.indigo, fontWeight: 'bold', fontSize: 16}}>Сохранить</Text></TouchableOpacity>
                </View>
              </View>
            ) : (
              <View key={msg.id} style={[styles.chatBubble, msg.sender === 'user' ? styles.chatBubbleUser : styles.chatBubbleAI]}>
                {msg.sender === 'ai' ? (
                  <TypewriterText
                    text={msg.text}
                    animate={!seenIds.has(msg.id)}
                    style={[styles.chatText, styles.chatTextAI]}
                  />
                ) : (
                  <Text style={[styles.chatText, styles.chatTextUser]}>{msg.text}</Text>
                )}
                {msg.sender === 'ai' && <ActionBadges msg={msg} />}
                {msg.sender === 'user' && !isChatLoading && (
                  <TouchableOpacity onPress={() => startEditMessage(msg)} style={styles.editIconBtn}>
                    <Ionicons name="pencil" size={14} color="#fff" />
                  </TouchableOpacity>
                )}
                {/* ИИ предложил конкретную тренировку прямо в чате — можно закинуть её
                    в конструктор журнала одним нажатием, не переписывая руками. */}
                {msg.sender === 'ai' && msg.workoutPlan && (
                  <View style={workoutPlanCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
                      <Ionicons name="barbell" size={16} color={COLORS.amber} />
                      <Text style={[workoutPlanTitle, { flexShrink: 1 }]}>{msg.workoutPlan.plan_name || 'Тренировка'}</Text>
                    </View>
                    <Text style={workoutPlanExercises}>
                      {msg.workoutPlan.exercises.map(e => e.exercise).join(' · ')}
                    </Text>
                    <TouchableOpacity onPress={() => sendPlanToJournal(msg.workoutPlan!)} style={addPlanBtn}>
                      <Ionicons name="add-circle" size={18} color="#1A1205" />
                      <Text style={addPlanBtnText}>Добавить в тренировку</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            )
          ))}
          {isChatLoading && ( <View style={[styles.chatBubble, styles.chatBubbleAI, { width: 70, alignItems: 'center' }]}><ActivityIndicator size="small" color={COLORS.indigo} /></View> )}
        </ScrollView>
      )}

      <View style={styles.chatInputRow}>
        <TextInput style={styles.chatInput} placeholder="Спроси компаньона..." placeholderTextColor={COLORS.textSecondary} value={chatInput} onChangeText={setChatInput} multiline maxLength={2000} />
        <GradientButton colors={GRADIENTS.indigo} style={styles.chatSendBtn} onPress={() => send(chatInput)} disabled={isChatLoading || !chatInput.trim()}><Ionicons name="send" size={22} color="#fff" /></GradientButton>
      </View>
    </View>
    </KeyboardAvoid>
  );
}

const actionBadge = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 10, borderWidth: 1, marginRight: 6, marginBottom: 6, backgroundColor: 'rgba(255,255,255,0.03)' };
const suggestionChip = { flexDirection: 'row' as const, alignItems: 'center' as const, backgroundColor: COLORS.card, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, marginBottom: 8, borderWidth: 1, borderColor: 'rgba(99,102,241,0.3)' };
const personaChip = { flexDirection: 'row' as const, alignItems: 'center' as const, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, marginRight: 6, marginBottom: 6, backgroundColor: COLORS.cardAlt, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' };
const personaChipActive = { backgroundColor: COLORS.indigo, borderColor: COLORS.indigo };
const companionAvatar = { width: 68, height: 68, borderRadius: 24, backgroundColor: COLORS.indigo, alignItems: 'center' as const, justifyContent: 'center' as const, marginBottom: 14, shadowColor: COLORS.indigo, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 14, elevation: 8 };
const workoutPlanCard = { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.08)' };
const workoutPlanTitle = { color: COLORS.textPrimary, fontWeight: '800' as const, fontSize: 14, marginLeft: 6, flex: 1 };
const workoutPlanExercises = { color: COLORS.textSecondary, fontSize: 12, marginBottom: 10, lineHeight: 17 };
const addPlanBtn = { flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, backgroundColor: COLORS.amber, paddingVertical: 10, borderRadius: 14 };
const addPlanBtnText = { color: '#1A1205', fontWeight: '800' as const, fontSize: 13, marginLeft: 6 };
