import React from 'react';
import { View, ScrollView, TouchableOpacity, StatusBar, Modal, Animated, Platform } from 'react-native';
import { Text } from '../components/AppText';
import { Ionicons } from '@expo/vector-icons';
import { TabErrorBoundary } from '../components/TabErrorBoundary';
import { PremiumPaywall } from '../components/PremiumPaywall';
import { ScreenBackground, GradientView } from '../components/Gradient';
import { styles } from '../styles';
import { COLORS, GRADIENTS } from '../theme';
import { useApp } from '../context/AppContext';
import HomeScreen from './HomeScreen';
import WorkoutScreen from './WorkoutScreen';
import ClubScreen from './ClubScreen';
import SettingsScreen from './SettingsScreen';
import ChatScreen from './ChatScreen';
import StatsScreen from './StatsScreen';
import NutritionScreen from './NutritionScreen';
import ProfileScreen from './ProfileScreen';
import type { SavedAccount } from '../types';

export default function MainShell() {
  const {
    currentTab, activeGroup, contentFadeAnim, setActiveGroup, setCurrentTab,
    closeAnimatedModal, modalOpacityAnim, modalScaleAnim, setIsAccountSwitcherVisible,
    isAccountSwitcherVisible, savedAccounts, session, handleSwitchAccount, handleAddAnotherAccount,
    handleTabChange,
  } = useApp();

  const renderContent = () => {
    switch (currentTab) {
      case 'home': return <HomeScreen />;
      case 'workout': return <WorkoutScreen />;
      case 'club': return <ClubScreen />;
      case 'settings': return <SettingsScreen />;
      case 'profile': return <ProfileScreen />;
      case 'chat': return <ChatScreen />;
      case 'stats': return <StatsScreen />;
      case 'nutrition': return <NutritionScreen />;
      default: return <HomeScreen />;
    }
  };

  return (
    <ScreenBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <Animated.View style={[styles.contentArea, { opacity: contentFadeAnim }]}>
        <TabErrorBoundary key={`${currentTab}_${activeGroup?.id || 'none'}`} onReset={() => { setActiveGroup(null); setCurrentTab('home'); }}>
          {renderContent()}
        </TabErrorBoundary>
      </Animated.View>

      {isAccountSwitcherVisible && (
        <Modal transparent animationType="none" onRequestClose={() => closeAnimatedModal(setIsAccountSwitcherVisible)}>
          <Animated.View style={[styles.accountSwitcherOverlay, { opacity: modalOpacityAnim }]}>
            <Animated.View style={[styles.accountSwitcherContent, { transform: [{ translateY: modalScaleAnim.interpolate({ inputRange: [0.9, 1], outputRange: [100, 0] }) }] }]}>
              <View style={styles.accountSwitcherHeader}><Text style={styles.accountSwitcherTitle}>Выберите аккаунт</Text><TouchableOpacity onPress={() => closeAnimatedModal(setIsAccountSwitcherVisible)}><Ionicons name="close-circle" size={36} color={COLORS.textSecondary} /></TouchableOpacity></View>
              <ScrollView style={{maxHeight: 350}} showsVerticalScrollIndicator={false}>
                {savedAccounts.map((acc: SavedAccount) => {
                  const isActive = session?.user?.id === acc.id;
                  return ( <TouchableOpacity key={acc.id} style={[styles.accountItem, isActive && styles.accountItemActive]} onPress={() => handleSwitchAccount(acc)}><Ionicons name="person-circle" size={50} color={isActive ? COLORS.tabBar : COLORS.textSecondary} /><View style={{flex: 1, marginLeft: 15}}><Text style={styles.accName}>{acc.name}</Text><Text style={styles.accEmail}>{acc.email}</Text>{!isActive && !acc.refreshToken && !acc.password && <Text style={{ color: COLORS.amber, fontSize: 12, marginTop: 2 }}>нужно войти заново</Text>}</View>{isActive && <Ionicons name="checkmark" size={26} color={COLORS.tabBar} />}</TouchableOpacity> )
                })}
                <TouchableOpacity style={styles.addAccountBtn} onPress={handleAddAnotherAccount}><Ionicons name="person-add-outline" size={24} color={COLORS.textPrimary} /><Text style={styles.addAccountText}>Добавить аккаунт</Text></TouchableOpacity>
              </ScrollView>
            </Animated.View>
          </Animated.View>
        </Modal>
      )}

      <PremiumPaywall />

      <View style={[styles.tabBar, { paddingBottom: Platform.OS === 'ios' ? 35 : 20, paddingTop: 15 }]}>
        <TouchableOpacity accessibilityRole="tab" accessibilityLabel="Чат" accessibilityState={{ selected: currentTab === 'chat' }} style={styles.tabItem} onPress={() => handleTabChange('chat')}><Ionicons name={currentTab === 'chat' ? "chatbubble" : "chatbubble-outline"} size={28} color={currentTab === 'chat' ? COLORS.indigo : COLORS.textSecondary} /></TouchableOpacity>
        <TouchableOpacity accessibilityRole="tab" accessibilityLabel="Тренировки" accessibilityState={{ selected: currentTab === 'workout' }} style={styles.tabItem} onPress={() => handleTabChange('workout')}><Ionicons name={currentTab === 'workout' ? "barbell" : "barbell-outline"} size={32} color={currentTab === 'workout' ? COLORS.amber : COLORS.textSecondary} /></TouchableOpacity>
        <TouchableOpacity accessibilityRole="tab" accessibilityLabel="Главная" accessibilityState={{ selected: currentTab === 'home' }} style={styles.tabItem} onPress={() => handleTabChange('home')}>
          {currentTab === 'home' ? (
            <GradientView colors={GRADIENTS.violetIndigo} style={styles.homeTabIcon}>
              <Ionicons name="home" size={32} color="#fff" />
            </GradientView>
          ) : (
            <View style={styles.homeTabIcon}>
              <Ionicons name="home-outline" size={32} color={COLORS.textSecondary} />
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="tab" accessibilityLabel="Клуб" accessibilityState={{ selected: currentTab === 'club' }} style={styles.tabItem} onPress={() => handleTabChange('club')}><Ionicons name={currentTab === 'club' ? "people" : "people-outline"} size={32} color={currentTab === 'club' ? COLORS.rose : COLORS.textSecondary} /></TouchableOpacity>
        <TouchableOpacity accessibilityRole="tab" accessibilityLabel="Статистика" accessibilityState={{ selected: currentTab === 'stats' }} style={styles.tabItem} onPress={() => handleTabChange('stats')}><Ionicons name={currentTab === 'stats' ? "stats-chart" : "stats-chart-outline"} size={28} color={currentTab === 'stats' ? COLORS.cyan : COLORS.textSecondary} /></TouchableOpacity>
      </View>
    </ScreenBackground>
  );
}
