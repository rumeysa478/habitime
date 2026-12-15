import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  TextInput,
  Alert,
  RefreshControl,
  ScrollView,
  Modal,
} from 'react-native';
import { getWeeklyLeaderboard } from '../services/leaderboardService';
import {
  getUserProfile,
  addFriend,
  sendPointsToFriend,
} from '../services/userService';
import {
  getWeeklyChallenge,
  calculateChallengeProgress,
} from '../data/dailyChallenges';
import { getHabits } from '../services/storage';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

export default function LeaderboardScreen() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState('global'); // 'global' | 'friends'
  const [leaderboardData, setLeaderboardData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [challengeProgress, setChallengeProgress] = useState(null);
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Puan Gönderme Modalı
  const [sendPointModalVisible, setSendPointModalVisible] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [pointAmount, setPointAmount] = useState('25');

  // Arkadaş Widget Görüntüleme Modalı
  const [widgetModalVisible, setWidgetModalVisible] = useState(false);
  const [viewedFriendWidget, setViewedFriendWidget] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [board, prof, habits] = await Promise.all([
        getWeeklyLeaderboard(),
        getUserProfile(),
        getHabits(),
      ]);
      setLeaderboardData(board);
      setProfile(prof);
      setChallengeProgress(calculateChallengeProgress(habits, prof));
    } catch (e) {
      console.error('Skor tablosu yükleme hatası:', e);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const handleAddFriend = async () => {
    const code = friendCodeInput.trim();
    if (!code) {
      Alert.alert(t('habit_error_title'), t('lb_error_enter_code'));
      return;
    }

    try {
      const friend = await addFriend(code);
      setFriendCodeInput('');
      Alert.alert(t('lb_friend_added_title'), t('lb_friend_added_msg', { username: friend.username, code: friend.friendCode }));
      await loadData();
    } catch (e) {
      Alert.alert(t('common_error'), e.message);
    }
  };

  const handleSendPoints = async () => {
    if (!selectedFriend) return;
    try {
      const result = await sendPointsToFriend(selectedFriend.id, pointAmount);
      setSendPointModalVisible(false);
      Alert.alert(
        t('lb_points_sent_title'),
        t('lb_points_sent_msg', { name: result.friendName, amount: result.sentAmount, remaining: result.newTotalScore })
      );
      await loadData();
    } catch (e) {
      Alert.alert('Hata', e.message);
    }
  };

  const weeklyChallenge = getWeeklyChallenge();

  const displayedList = (leaderboardData?.leaderboard || []).filter((item) => {
    if (activeTab === 'friends') {
      return item.isUser || item.isFriend;
    }
    return true;
  });

  const renderRankItem = ({ item }) => {
    const isTopThree = item.rank <= 3;
    const rankMedal =
      item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : `#${item.rank}`;

    return (
      <View style={[styles.rankCard, item.isUser && styles.userRankCard]}>
        <View style={styles.rankNumContainer}>
          <Text style={[styles.rankNumText, isTopThree && styles.medalText]}>
            {rankMedal}
          </Text>
        </View>

        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{item.avatar || '👤'}</Text>
        </View>

        <View style={styles.userInfo}>
          <View style={styles.nameRow}>
            <Text
              style={[styles.usernameText, item.isUser && styles.boldUsername]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {item.username}{item.isUser ? ' (Sen)' : ''}
            </Text>
            {item.isFriend && <Text style={styles.friendBadge}>Arkadaş</Text>}
          </View>

          {item.isTop10 && (
            <View style={styles.top10BadgeWrap}>
              <Text style={styles.top10Badge}>🔥 Üst %10 (2x Ödül)</Text>
            </View>
          )}

          {item.isFriend && (
            <View style={styles.friendActionsRow}>
              <TouchableOpacity
                style={styles.friendActionBtn}
                onPress={() => {
                  setSelectedFriend(item);
                  setSendPointModalVisible(true);
                }}
              >
                <Text style={styles.friendActionBtnText}>🎁 Puan Gönder</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.friendActionBtn, styles.widgetSeeBtn]}
                onPress={() => {
                  setViewedFriendWidget(item);
                  setWidgetModalVisible(true);
                }}
              >
                <Text style={styles.widgetSeeBtnText}>🪴 Maskotu Gör</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        <View style={styles.scoreContainer}>
          <Text style={styles.scoreText}>{item.score}</Text>
          <Text style={styles.scoreLabel}>Puan</Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[THEME.colors.primary]}
          />
        }
      >
        {/* Ortak Haftalık Yarışma Kartı */}
        <View style={styles.challengeCard}>
          <View style={styles.challengeHeader}>
            <Text style={styles.challengeBadge}>{weeklyChallenge.badge}</Text>
            <View style={styles.challengeTitleGroup}>
              <Text style={styles.challengeTitle}>{weeklyChallenge.title}</Text>
              <Text style={styles.challengeDesc}>{weeklyChallenge.description}</Text>
            </View>
          </View>

          {challengeProgress && (
            <View style={styles.challengeProgressArea}>
              <View style={styles.challengeProgressLabelRow}>
                <Text style={styles.challengeProgressLabel} numberOfLines={1}>
                  Haftalık İlerlemeniz: {challengeProgress.current} / {challengeProgress.target}
                </Text>
                <Text style={styles.challengePercentText}>
                  %{challengeProgress.percentage}
                </Text>
              </View>
              <View style={styles.challengeProgressBg}>
                <View
                  style={[
                    styles.challengeProgressFill,
                    { width: `${challengeProgress.percentage}%` },
                    challengeProgress.isCompleted && styles.challengeProgressFillDone,
                  ]}
                />
              </View>
            </View>
          )}
        </View>

        {/* Kullanıcının Canlı Durumu ve %10 Ödülü */}
        <View style={styles.myStandingCard}>
          <View style={styles.standingRow}>
            <View>
              <Text style={styles.standingLabel}>HAFTALIK SIRANIZ</Text>
              <Text style={styles.standingRank}>
                #{leaderboardData?.userRank || '-'} / {leaderboardData?.totalCount || '-'}
              </Text>
            </View>
            <View style={styles.standingScoreGroup}>
              <Text style={styles.standingLabel}>HAFTALIK PUAN</Text>
              <Text style={styles.standingScore}>
                🪙 {leaderboardData?.userEntry?.score ?? leaderboardData?.userScore ?? 0}
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.rewardBanner,
              leaderboardData?.isTop10Percent
                ? styles.rewardBannerSuccess
                : styles.rewardBannerNormal,
            ]}
          >
            <Text style={styles.rewardBannerText}>
              {leaderboardData?.isTop10Percent
                ? `🏆 Tebrikler! Üst %10 dilimdesiniz (Eşik: ${leaderboardData.cutoffScore} puan). Yarın tüm zorunlu görevlerde 2x puan avantajınız aktif olacak!`
                : `📊 Üst %10 eşiği şu an ${leaderboardData?.cutoffScore || 0} puandır. Sınır puanına eşit olan herkes 2x puan kazanır!`}
            </Text>
          </View>

          {profile?.isDoublePointsActiveToday && (
            <View style={styles.doublePointsActiveBadge}>
              <Text style={styles.doublePointsActiveText}>
                🔥 2x Puan Çarpanı Bugün Aktif (Zorunlu kanıtlar çift puan kazandırır)
              </Text>
            </View>
          )}
        </View>

        {/* Arkadaş Bağlantısı ve Davet Kodu */}
        <View style={styles.socialCard}>
          <View style={styles.myCodeRow}>
            <Text style={styles.myCodeLabel}>Arkadaş Davet Kodunuz:</Text>
            <TouchableOpacity
              style={styles.codePill}
              onPress={() => {
                Alert.alert(
                  t('lb_my_code_title'),
                  `Kodunuz: ${profile?.friendCode}\nBu kodu arkadaşlarınızla paylaşarak yarışabilirsiniz!`
                );
              }}
            >
              <Text style={styles.codePillText}>{profile?.friendCode || 'HAB-1234'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.addFriendRow}>
            <TextInput
              style={styles.friendInput}
              placeholder={t('lb_code_placeholder')}
              placeholderTextColor={THEME.colors.textMuted}
              value={friendCodeInput}
              onChangeText={setFriendCodeInput}
              autoCapitalize="characters"
            />
            <TouchableOpacity style={styles.addFriendBtn} onPress={handleAddFriend}>
              <Text style={styles.addFriendBtnText}>Ekle</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Sekme Seçici */}
        <View style={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'global' && styles.tabButtonActive]}
            onPress={() => setActiveTab('global')}
          >
            <Text style={[styles.tabText, activeTab === 'global' && styles.tabTextActive]}>
              🌍 Genel ({leaderboardData?.totalCount || 0})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'friends' && styles.tabButtonActive]}
            onPress={() => setActiveTab('friends')}
          >
            <Text style={[styles.tabText, activeTab === 'friends' && styles.tabTextActive]}>
              👥 Arkadaşlar ({(profile?.friends || []).length + 1})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Sıralama Listesi */}
        <View style={styles.listSection}>
          <FlatList
            data={displayedList}
            keyExtractor={(item) => item.id}
            renderItem={renderRankItem}
            scrollEnabled={false}
          />
        </View>
      </ScrollView>

      {/* Puan Gönderme Modalı */}
      <Modal
        visible={sendPointModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSendPointModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>🎁 Puan Hediye Et</Text>
            <Text style={styles.modalSubtitle}>
              {t('lb_send_points_desc', { name: selectedFriend?.username || '' })}
            </Text>

            <View style={styles.pointPresetsRow}>
              {['10', '25', '50', '100'].map((val) => (
                <TouchableOpacity
                  key={val}
                  style={[styles.presetChip, pointAmount === val && styles.presetChipActive]}
                  onPress={() => setPointAmount(val)}
                >
                  <Text
                    style={[styles.presetChipText, pointAmount === val && styles.presetChipTextActive]}
                  >
                    +{val} Puan
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.balanceNote}>
              Mevcut Puanınız: 🪙 {profile?.totalScore || 0}
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setSendPointModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Vazgeç</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSaveBtn} onPress={handleSendPoints}>
                <Text style={styles.modalSaveText}>Gönder</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Arkadaş Maskotu Görüntüleme Modalı */}
      <Modal
        visible={widgetModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setWidgetModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle} numberOfLines={2}>
              🪴 {viewedFriendWidget?.username} • Maskot Durumu
            </Text>

            <View style={styles.friendWidgetCenter}>
              <Text style={styles.friendWidgetAvatar}>
                {viewedFriendWidget?.avatar === '🌊' ? '🌷' : '🪴'}
              </Text>
              <Text style={styles.friendWidgetStage}>
                {viewedFriendWidget?.widgetStatus?.label || t('lb_status_developing')}
              </Text>
              <Text style={styles.friendWidgetHealth}>
                Sağlık Durumu: %{viewedFriendWidget?.widgetStatus?.health || 50}
              </Text>
              <Text style={styles.friendWidgetHint}>
                Arkadaşınız alışkanlıklarını düzenli doğrulayarak maskotunu gün be gün büyütüyor!
              </Text>
            </View>

            <TouchableOpacity
              style={styles.modalCloseFullBtn}
              onPress={() => setWidgetModalVisible(false)}
            >
              <Text style={styles.modalSaveText}>Kapat</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.canvas,
  },
  challengeCard: {
    backgroundColor: '#0F172A',
    margin: THEME.spacing.gutter,
    marginBottom: 12,
    borderRadius: THEME.radii.card,
    padding: 16,
    ...THEME.shadows.card,
  },
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  challengeBadge: {
    fontSize: 32,
  },
  challengeTitleGroup: {
    flex: 1,
    flexShrink: 1,
  },
  challengeTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  challengeDesc: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 3,
    lineHeight: 17,
  },
  challengeProgressArea: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.14)',
  },
  challengeProgressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  challengeProgressLabel: {
    flex: 1,
    flexShrink: 1,
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  challengePercentText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '800',
  },
  challengeProgressBg: {
    height: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderRadius: THEME.radii.pill,
    overflow: 'hidden',
  },
  challengeProgressFill: {
    height: '100%',
    backgroundColor: '#38BDF8',
    borderRadius: THEME.radii.pill,
  },
  challengeProgressFillDone: {
    backgroundColor: '#10B981',
  },
  myStandingCard: {
    backgroundColor: THEME.colors.surface,
    marginHorizontal: THEME.spacing.gutter,
    marginBottom: 12,
    borderRadius: THEME.radii.card,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.card,
  },
  standingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  standingLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textMuted,
  },
  standingRank: {
    fontSize: 22,
    fontWeight: '800',
    color: THEME.colors.primary,
    marginTop: 2,
  },
  standingScoreGroup: {
    alignItems: 'flex-end',
  },
  standingScore: {
    fontSize: 20,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginTop: 2,
  },
  rewardBanner: {
    padding: 12,
    borderRadius: THEME.radii.input,
    marginTop: 4,
  },
  rewardBannerSuccess: {
    backgroundColor: THEME.colors.status.warningBg,
    borderWidth: 1,
    borderColor: THEME.colors.status.warningBorder,
  },
  rewardBannerNormal: {
    backgroundColor: THEME.colors.surfaceMuted,
  },
  rewardBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textPrimary,
    lineHeight: 17,
  },
  doublePointsActiveBadge: {
    backgroundColor: THEME.colors.status.successBg,
    borderWidth: 1,
    borderColor: THEME.colors.status.successBorder,
    borderRadius: THEME.radii.input,
    padding: 9,
    marginTop: 8,
    alignItems: 'center',
  },
  doublePointsActiveText: {
    color: THEME.colors.status.successText,
    fontWeight: '700',
    fontSize: 12,
    textAlign: 'center',
  },
  socialCard: {
    backgroundColor: THEME.colors.surface,
    marginHorizontal: THEME.spacing.gutter,
    marginBottom: 12,
    borderRadius: THEME.radii.card,
    padding: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.card,
  },
  myCodeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 10,
  },
  myCodeLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  codePill: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: THEME.radii.pill,
  },
  codePillText: {
    color: THEME.colors.primary,
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.4,
  },
  addFriendRow: {
    flexDirection: 'row',
    gap: 8,
  },
  friendInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.input,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: THEME.colors.textPrimary,
  },
  addFriendBtn: {
    backgroundColor: THEME.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: THEME.radii.pill,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  addFriendBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  tabsContainer: {
    flexDirection: 'row',
    marginHorizontal: THEME.spacing.gutter,
    marginBottom: 12,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radii.pill,
    padding: 4,
    gap: 6,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: 'center',
    borderRadius: THEME.radii.pill,
  },
  tabButtonActive: {
    backgroundColor: THEME.colors.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textMuted,
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  listSection: {
    marginHorizontal: THEME.spacing.gutter,
    paddingBottom: 40,
  },
  rankCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    padding: 12,
    borderRadius: THEME.radii.container,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    gap: 8,
  },
  userRankCard: {
    borderColor: THEME.colors.primary,
    borderWidth: 1.5,
    backgroundColor: THEME.colors.water.card,
  },
  rankNumContainer: {
    width: 30,
    alignItems: 'center',
    flexShrink: 0,
  },
  rankNumText: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.colors.textSecondary,
  },
  medalText: {
    fontSize: 19,
  },
  avatarCircle: {
    width: 38,
    height: 38,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 19,
  },
  userInfo: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  usernameText: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    flexShrink: 1,
  },
  boldUsername: {
    fontWeight: '800',
    color: THEME.colors.primary,
  },
  friendBadge: {
    backgroundColor: THEME.colors.status.warningBg,
    color: THEME.colors.status.warningText,
    fontSize: 10,
    fontWeight: '700',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: THEME.radii.pill,
  },
  top10BadgeWrap: {
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  top10Badge: {
    fontSize: 10,
    color: THEME.colors.status.bonusText,
    backgroundColor: THEME.colors.status.bonusBg,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radii.pill,
  },
  friendActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  friendActionBtn: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radii.pill,
  },
  friendActionBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  widgetSeeBtn: {
    backgroundColor: THEME.colors.living.container,
  },
  widgetSeeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.living.text,
  },
  scoreContainer: {
    alignItems: 'flex-end',
    flexShrink: 0,
    marginLeft: 4,
  },
  scoreText: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  scoreLabel: {
    fontSize: 10,
    color: THEME.colors.textMuted,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.card,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    marginBottom: 14,
    lineHeight: 18,
  },
  pointPresetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    flex: 1,
    minWidth: 68,
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingVertical: 9,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
  },
  presetChipActive: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  presetChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  presetChipTextActive: {
    color: '#FFFFFF',
  },
  balanceNote: {
    fontSize: 12,
    color: THEME.colors.status.warningText,
    fontWeight: '700',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  modalCancelText: {
    color: THEME.colors.textMuted,
    fontWeight: '600',
  },
  modalSaveBtn: {
    backgroundColor: THEME.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
  },
  modalCloseFullBtn: {
    backgroundColor: THEME.colors.primary,
    paddingVertical: 12,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
    marginTop: 8,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  friendWidgetCenter: {
    alignItems: 'center',
    paddingVertical: 14,
  },
  friendWidgetAvatar: {
    fontSize: 52,
    marginBottom: 8,
  },
  friendWidgetStage: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginBottom: 4,
  },
  friendWidgetHealth: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.living.accent,
    marginBottom: 8,
  },
  friendWidgetHint: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
    paddingHorizontal: 12,
  },
});
