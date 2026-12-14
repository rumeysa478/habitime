import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Alert,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  getHabits,
  deleteHabit,
  snoozeHabit,
  resetHabit,
  isWithinActiveHours,
  DAY_KEYS,
} from '../services/storage';
import {
  requestNotificationPermissions,
  scheduleSnoozeNotification,
  sendInstantNotification,
} from '../services/notifications';
import {
  startPersistentVibration,
  stopVibration,
} from '../services/vibration';
import { getStoredApiKey, setStoredApiKey, testApiKey } from '../services/visionAi';
import { getUserProfile } from '../services/userService';
import LivingWidget from '../components/LivingWidget';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

export default function HomeScreen({ navigation }) {
  const { t } = useLanguage();
  const [habits, setHabits] = useState([]);
  const [profile, setProfile] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [activeAlertHabit, setActiveAlertHabit] = useState(null);

  // Gemini API Anahtarı Modalı
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [inputApiKey, setInputApiKey] = useState('');
  const [isTestingKey, setIsTestingKey] = useState(false);

  // Bildirim izinlerini kontrol et
  useEffect(() => {
    requestNotificationPermissions();
    getStoredApiKey().then((k) => setInputApiKey(k || ''));

    return () => {
      stopVibration();
    };
  }, []);

  const handleTestKey = async () => {
    setIsTestingKey(true);
    const result = await testApiKey(inputApiKey);
    setIsTestingKey(false);
    if (result.success) {
      Alert.alert(
        t('home_conn_success'),
        t('home_conn_success_msg', { model: result.model })
      );
    } else {
      Alert.alert(t('home_conn_error'), result.error || t('home_conn_error_default'));
    }
  };

  const handleSaveApiKey = async () => {
    await setStoredApiKey(inputApiKey);
    const result = await testApiKey(inputApiKey);
    setShowApiKeyModal(false);
    if (result.success) {
      Alert.alert(t('home_saved'), t('home_api_saved_model', { model: result.model }));
    } else {
      Alert.alert(t('home_saved'), t('home_api_saved'));
    }
  };

  // Ekran her odaklandığında listeyi ve profili güncelle
  const loadData = useCallback(async () => {
    try {
      const [habitsData, profileData] = await Promise.all([
        getHabits(),
        getUserProfile(),
      ]);
      setHabits(habitsData);
      setProfile(profileData);

      // Saatlik su tüketimi yapılmamış ve erteleme hakkı bitmiş aktif alışkanlık kontrolü
      const now = Date.now();
      const overdueHabit = habitsData.find((h) => {
        const isMedication = h.type === 'medication';
        const maxSnoozes = h.maxSnooze || 3;
        const snoozeCount = h.snoozeCount || 0;
        if (snoozeCount < maxSnoozes) return false;
        if (!isWithinActiveHours(h)) return false;

        if (isMedication) {
          const targetDoses = Number(h.targetDoses || (h.medicationTimes?.length || 1));
          return Number(h.dosesToday || 0) < targetDoses;
        }

        const targetLiters = Number(h.dailyTargetLiters) || 2.5;
        if (Number(h.todayIntakeLiters || 0) >= targetLiters) return false;

        const intervalMs = Math.max(1, Number(h.intervalMinutes) || 60) * 60 * 1000;
        const lastProofMs = h.lastProofAt ? new Date(h.lastProofAt).getTime() : 0;
        return !lastProofMs || now - lastProofMs >= intervalMs;
      });

      if (overdueHabit) {
        setActiveAlertHabit(overdueHabit);
        startPersistentVibration();
      } else {
        setActiveAlertHabit(null);
        stopVibration();
      }
    } catch (error) {
      console.error('Veriler yüklenemedi:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  // Erteleme (Snooze) Mantığı (Maksimum 3 kez)
  const handleSnooze = async (item) => {
    if (!isWithinActiveHours(item)) {
      Alert.alert(
        t('home_sleep_mode_title'),
        t('home_sleep_mode_msg', { title: item.title, hours: getTodayHoursText(item) })
      );
      return;
    }

    const currentSnooze = item.snoozeCount || 0;

    if (currentSnooze < 3) {
      try {
        const isMedication = item.type === 'medication';
        const snoozeMins = isMedication ? 15 : (Number(item.snoozeMinutes) || 30);
        const updated = await snoozeHabit(item.id);
        const { fact } = await scheduleSnoozeNotification(item, snoozeMins);
        await loadData();

        const remaining = 3 - (updated ? updated.snoozeCount : currentSnooze + 1);

        Alert.alert(
          t('home_snoozed_title', { mins: snoozeMins }),
          t('home_snoozed_msg', { mins: snoozeMins, remaining, fact: fact.fact })
        );
      } catch (error) {
        Alert.alert(t('common_error'), t('home_snooze_error'));
        console.error(error);
      }
    } else {
      triggerZorunluMod(item);
    }
  };

  // Zorunlu Mod (Titreşimli Alarm) Tetikleyici
  const triggerZorunluMod = (item) => {
    setActiveAlertHabit(item);
    startPersistentVibration();

    const isMedication = item.type === 'medication';
    const proofTargetText = isMedication ? t('home_proof_target_med') : t('home_proof_target_water');

    Alert.alert(
      t('home_mandatory_title'),
      t('home_mandatory_msg', { target: proofTargetText }),
      [
        {
          text: t('home_mandatory_btn'),
          onPress: () => handleOpenProofCamera(item, 'mandatory'),
        },
      ],
      { cancelable: false }
    );
  };

  // Kamera Kanıt Ekranına Yönlendirme (Zorunlu veya Ek Kanıt)
  const handleOpenProofCamera = (item, proofType = 'mandatory') => {
    stopVibration();
    const isMedication = item.type === 'medication';
    navigation.navigate('CameraProof', {
      habitId: item.id,
      habitTitle: item.title,
      habitType: isMedication ? 'medication' : 'water',
      portionLiters: Number(item.portionLiters) || 0.25,
      proofType,
      zeroSnooze: (item.snoozeCount || 0) === 0,
      onTime: isWithinActiveHours(item),
    });
  };

  // Her An Hızlı Kanıt Ekle
  const handleQuickProof = () => {
    const waterHabit = habits.find((h) => h.type === 'water' || !h.type) || habits[0];
    if (waterHabit) {
      handleOpenProofCamera(waterHabit, 'extra');
    } else {
      navigation.navigate('AddHabit');
    }
  };

  // Alışkanlık Düzenleme Ekranına Yönlendirme
  const handleEditHabit = (item) => {
    navigation.navigate('EditHabit', { habit: item });
  };

  // Alışkanlığı Sıfırla
  const handleReset = async (item) => {
    const isMedication = item.type === 'medication';
    const textTarget = isMedication ? t('home_reset_target_med') : t('home_reset_target_water');

    Alert.alert(
      t('home_reset_title'),
      t('home_reset_msg', { title: item.title, target: textTarget }),
      [
        { text: t('home_reset_cancel'), style: 'cancel' },
        {
          text: t('home_reset_confirm'),
          style: 'destructive',
          onPress: async () => {
            await resetHabit(item.id);
            await loadData();
          },
        },
      ]
    );
  };

  // Alışkanlık Silme
  const handleDelete = (id, title) => {
    Alert.alert(
      t('home_delete_title'),
      t('home_delete_msg', { title }),
      [
        { text: t('home_reset_cancel'), style: 'cancel' },
        {
          text: t('common_delete'),
          style: 'destructive',
          onPress: async () => {
            if (activeAlertHabit && activeAlertHabit.id === id) {
              stopVibration();
              setActiveAlertHabit(null);
            }
            const updated = await deleteHabit(id);
            setHabits(updated);
          },
        },
      ]
    );
  };

  // Anında Bildirim Testi
  const handleTestNotification = async () => {
    try {
      await sendInstantNotification(t('home_notif_title'));
      Alert.alert(
        t('home_notif_sent_title'),
        t('home_notif_sent_msg')
      );
    } catch (error) {
      Alert.alert(t('home_notif_error_title'), t('home_notif_error_msg'));
    }
  };

  const formatProofTime = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      const hours = d.getHours().toString().padStart(2, '0');
      const minutes = d.getMinutes().toString().padStart(2, '0');
      return `${hours}:${minutes}`;
    } catch {
      return '';
    }
  };

  const getTodayHoursText = (item) => {
    if (!item?.daysConfig) return '09:00 - 23:00';
    const dayKey = DAY_KEYS[new Date().getDay()];
    const setting = item.daysConfig[dayKey];
    if (!setting || !setting.active) return t('home_today_inactive');
    return `${setting.startHour || '09:00'} - ${setting.endHour || '23:00'}`;
  };

  const renderHabitCard = ({ item }) => {
    const isMedication = item.type === 'medication';
    const maxSnooze = item.maxSnooze || 3;
    const currentSnooze = item.snoozeCount || 0;
    const remainingSnooze = Math.max(0, maxSnooze - currentSnooze);
    const isAlertActive = activeAlertHabit && activeAlertHabit.id === item.id;

    // Su değişkenleri
    const targetLiters = Number(item.dailyTargetLiters) || 2.5;
    const currentIntake = Number(item.todayIntakeLiters || 0);

    // İlaç değişkenleri
    const targetDoses = Number(item.targetDoses || (item.medicationTimes?.length || 1));
    const currentDoses = Number(item.dosesToday || 0);

    // İlerleme ve Tamamlanma
    const percentage = isMedication
      ? Math.min(100, Math.round((currentDoses / targetDoses) * 100))
      : Math.min(100, Math.round((currentIntake / targetLiters) * 100));

    const isGoalCompleted = isMedication
      ? currentDoses >= targetDoses
      : currentIntake >= targetLiters;

    const isWorkingHours = isWithinActiveHours(item);
    const snoozeDurationText = t('home_snooze_min', { mins: isMedication ? 15 : 30 });

    return (
      <View
        style={[
          styles.card,
          isMedication ? styles.medCard : styles.waterCard,
          isAlertActive && styles.cardInAlert,
        ]}
      >
        {/* Kart Başlığı ve Eylem İkonları */}
        <View style={styles.cardHeader}>
          <View style={styles.headerLeftGroup}>
            <View
              style={[
                styles.iconCircle,
                isMedication ? styles.medIconCircle : styles.waterIconCircle,
              ]}
            >
              <Text style={styles.iconCircleEmoji}>
                {isMedication ? '💊' : '💧'}
              </Text>
            </View>

            <View style={styles.titleInfoColumn}>
              <Text style={styles.cardHeadline} numberOfLines={1} ellipsizeMode="tail">
                {item.title}
              </Text>
              <Text style={styles.intervalSubtext} numberOfLines={2} ellipsizeMode="tail">
                {isMedication
                  ? t('home_med_subtitle', { doses: targetDoses })
                  : t('home_water_subtitle', { liters: targetLiters.toFixed(2) })}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.actionCircleBtn}
              onPress={() => handleEditHabit(item)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.actionCircleText}>✏️</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionCircleBtn}
              onPress={() => handleDelete(item.id, item.title)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.actionCircleText}>🗑️</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* İlerleme Çubuğu ve Metrikler */}
        <View style={styles.progressSection}>
          <View style={styles.metricRow}>
            <Text style={styles.metricLabel} numberOfLines={1} ellipsizeMode="tail">
              {isMedication
                ? t('home_med_progress', { current: currentDoses, target: targetDoses })
                : t('home_water_progress', { current: currentIntake.toFixed(2), target: targetLiters.toFixed(2) })}
            </Text>
            <Text
              style={[
                styles.percentText,
                isMedication ? styles.medPercentText : styles.waterPercentText,
              ]}
            >
              %{percentage}
            </Text>
          </View>

          <View
            style={[
              styles.progressTrack,
              isMedication ? styles.medProgressTrack : styles.waterProgressTrack,
            ]}
          >
            <View
              style={[
                styles.progressFill,
                isMedication ? styles.medProgressFill : styles.waterProgressFill,
                { width: `${percentage}%` },
              ]}
            />
          </View>
        </View>

        {/* Bilgilendirme Rozetleri */}
        <View style={styles.badgesRow}>
          <View style={[styles.pillBadge, styles.neutralBadge]}>
            <Text style={styles.neutralBadgeText} numberOfLines={1}>
              {isWorkingHours
                ? `🕒 ${getTodayHoursText(item)}`
                : t('home_sleep_badge', { hours: getTodayHoursText(item) })}
            </Text>
          </View>

          {item.lastProofAt && (
            <View
              style={[
                styles.pillBadge,
                isMedication ? styles.medPillBadge : styles.waterPillBadge,
              ]}
            >
              <Text
                style={[
                  styles.pillBadgeText,
                  isMedication ? styles.medPillBadgeText : styles.waterPillBadgeText,
                ]}
                numberOfLines={1}
              >
                {t('home_last_proof', { time: formatProofTime(item.lastProofAt) })}
              </Text>
            </View>
          )}

          {!isGoalCompleted && (
            <View
              style={[
                styles.pillBadge,
                remainingSnooze === 0 ? styles.dangerBadge : styles.warningBadge,
              ]}
            >
              <Text
                style={[
                  styles.pillBadgeText,
                  remainingSnooze === 0 ? styles.dangerBadgeText : styles.warningBadgeText,
                ]}
                numberOfLines={1}
              >
                {t('home_snooze_badge', { current: currentSnooze, max: maxSnooze })}
              </Text>
            </View>
          )}

          {isGoalCompleted && (
            <View style={[styles.pillBadge, styles.completedPillBadge]}>
              <Text style={styles.completedPillBadgeText} numberOfLines={1}>
                {t('home_goal_completed')}
              </Text>
            </View>
          )}

          {isAlertActive && (
            <View style={[styles.pillBadge, styles.dangerBadge]}>
              <Text style={styles.dangerBadgeText} numberOfLines={1}>
                {t('home_mandatory_active')}
              </Text>
            </View>
          )}
        </View>

        {/* Alt Aksiyon Butonları */}
        <View style={styles.actionButtonsRow}>
          <TouchableOpacity
            style={[
              styles.primaryActionBtn,
              isAlertActive
                ? styles.alertActionBtn
                : isMedication
                ? styles.medActionBtn
                : styles.waterActionBtn,
            ]}
            activeOpacity={0.85}
            onPress={() =>
              handleOpenProofCamera(
                item,
                isAlertActive ? 'mandatory' : isGoalCompleted ? 'extra' : 'mandatory'
              )
            }
          >
            <Text style={styles.primaryActionText} numberOfLines={1} adjustsFontSizeToFit>
              {isAlertActive
                ? t('home_btn_silence_prove')
                : isGoalCompleted
                ? t('home_btn_extra_proof')
                : t('home_btn_add_proof')}
            </Text>
          </TouchableOpacity>

          {isGoalCompleted ? (
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              activeOpacity={0.8}
              onPress={() => handleReset(item)}
            >
              <Text style={styles.secondaryActionText} numberOfLines={1} adjustsFontSizeToFit>
                {t('home_btn_reset')}
              </Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[
                styles.secondaryActionBtn,
                remainingSnooze === 0 && styles.disabledActionBtn,
              ]}
              activeOpacity={0.8}
              onPress={() => handleSnooze(item)}
              disabled={remainingSnooze === 0}
            >
              <Text
                style={[
                  styles.secondaryActionText,
                  remainingSnooze === 0 && styles.disabledActionText,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {remainingSnooze === 0
                  ? t('home_btn_no_snooze')
                  : t('home_btn_snooze', { duration: snoozeDurationText })}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Üst Bar */}
      <View style={styles.topHeader}>
        <TouchableOpacity
          style={styles.avatarBtn}
          activeOpacity={0.8}
          onPress={() => navigation.navigate('Profile')}
        >
          <Text style={styles.avatarEmoji}>{profile?.avatar || '🌟'}</Text>
        </TouchableOpacity>

        <View style={styles.centerBrand}>
          <Text style={styles.brandTitle} numberOfLines={1}>
            HabiTime
          </Text>
          <View style={styles.scoreRow}>
            <View style={styles.scorePillSmall}>
              <Text style={styles.scorePillSmallText} numberOfLines={1}>
                {t('home_score_points', { score: profile?.totalScore || 0 })}
              </Text>
            </View>
            {profile?.isDoublePointsActiveToday && (
              <View style={styles.multiplierPill}>
                <Text style={styles.multiplierBadgeText}>🔥 2x</Text>
              </View>
            )}
          </View>
        </View>

        <View style={styles.headerRightCircles}>
          <TouchableOpacity
            style={styles.iconHeaderBtn}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('WidgetShop')}
          >
            <Text style={styles.circleBtnIcon}>🪴</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconHeaderBtn}
            activeOpacity={0.8}
            onPress={() => navigation.navigate('Leaderboard')}
          >
            <Text style={styles.circleBtnIcon}>🏆</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Aktif Titreşim / Zorunlu Mod Üst Bildirim Şeridi */}
      {activeAlertHabit && (
        <View style={styles.alertBanner}>
          <View style={styles.alertBannerContent}>
            <Text style={styles.alertBannerTitle}>
              {t('home_alert_banner_title')}
            </Text>
            <Text style={styles.alertBannerSubtitle}>
              {t('home_alert_banner_sub', { title: activeAlertHabit.title })}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.alertBannerButton}
            onPress={() => handleOpenProofCamera(activeAlertHabit)}
          >
            <Text style={styles.alertBannerButtonText}>{t('home_alert_banner_btn')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Alışkanlıklar ve Maskot Listesi */}
      <FlatList
        data={habits}
        keyExtractor={(item) => item.id}
        renderItem={renderHabitCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[THEME.colors.primary]}
            tintColor={THEME.colors.primary}
          />
        }
        ListHeaderComponent={
          <>
            <LivingWidget
              activeWidgetId={
                profile?.activeWidgetId ||
                (habits.some((h) => h.type === 'medication') &&
                !habits.some((h) => h.type === 'water' || !h.type)
                  ? 'healer_tier_1'
                  : 'flower_tier_1')
              }
              healthPercent={profile?.widgetHealth || 65}
              progressPercent={
                Math.min(
                  100,
                  Math.round(
                    ((habits.find((h) => h.type === 'water' || !h.type)?.todayIntakeLiters || 0) /
                      (habits.find((h) => h.type === 'water' || !h.type)?.dailyTargetLiters || 2.5)) *
                      100
                  )
                )
              }
              totalIntake={habits.find((h) => h.type === 'water' || !h.type)?.todayIntakeLiters || 0}
              targetIntake={habits.find((h) => h.type === 'water' || !h.type)?.dailyTargetLiters || 2.5}
              dosesToday={habits.find((h) => h.type === 'medication')?.dosesToday || 0}
              targetDoses={
                habits.find((h) => h.type === 'medication')?.targetDoses ||
                habits.find((h) => h.type === 'medication')?.medicationTimes?.length ||
                2
              }
              onOpenShop={() => navigation.navigate('WidgetShop')}
              onQuickWater={handleQuickProof}
            />

            {/* Hızlı Aksiyon & Araç Çubuğu */}
            <View style={styles.quickBar}>
              <TouchableOpacity
                style={styles.quickProofPill}
                onPress={handleQuickProof}
                activeOpacity={0.85}
              >
                <Text style={styles.quickProofPillText} numberOfLines={1} adjustsFontSizeToFit>
                  {t('home_quick_proof')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickToolBtn}
                onPress={handleTestNotification}
                activeOpacity={0.8}
              >
                <Text style={styles.quickToolBtnText} numberOfLines={1}>
                  {t('home_quick_notif')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.quickToolBtn}
                onPress={() => setShowApiKeyModal(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.quickToolBtnText} numberOfLines={1}>
                  🔑 AI
                </Text>
              </TouchableOpacity>
            </View>
          </>
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🌱</Text>
            <Text style={styles.emptyTitle}>{t('home_empty_title')}</Text>
            <Text style={styles.emptySubtitle}>
              {t('home_empty_sub')}
            </Text>
          </View>
        }
      />

      {/* FAB: Yeni Alışkanlık Ekle Butonu */}
      <TouchableOpacity
        style={styles.fabButton}
        activeOpacity={0.85}
        onPress={() => navigation.navigate('AddHabit')}
      >
        <Text style={styles.fabButtonText}>+</Text>
      </TouchableOpacity>

      {/* Gemini API Anahtarı Modalı */}
      <Modal
        visible={showApiKeyModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowApiKeyModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>{t('home_api_modal_title')}</Text>
            <Text style={styles.modalSubtitle}>
              {t('home_api_modal_sub')}
            </Text>

            <TextInput
              style={styles.modalInput}
              placeholder="AIzaSy..."
              placeholderTextColor={THEME.colors.textMuted}
              value={inputApiKey}
              onChangeText={setInputApiKey}
              autoCapitalize="none"
              autoCorrect={false}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalTestBtn}
                onPress={handleTestKey}
                disabled={isTestingKey}
              >
                <Text style={styles.modalTestText}>
                  {isTestingKey ? t('home_api_testing') : t('home_api_test')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowApiKeyModal(false)}
              >
                <Text style={styles.modalCancelText}>{t('home_api_close')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveApiKey}
              >
                <Text style={styles.modalSaveText}>{t('common_save')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.canvas,
  },

  // Üst Bar
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: THEME.spacing.gutter,
    paddingVertical: 10,
    backgroundColor: THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
  },
  avatarBtn: {
    width: 42,
    height: 42,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarEmoji: {
    fontSize: 20,
  },
  centerBrand: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 8,
    minWidth: 0,
  },
  brandTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    letterSpacing: -0.4,
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  scorePillSmall: {
    backgroundColor: THEME.colors.status.warningBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radii.pill,
  },
  scorePillSmallText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.status.warningText,
  },
  multiplierPill: {
    backgroundColor: THEME.colors.status.bonusBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: THEME.radii.pill,
  },
  multiplierBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: THEME.colors.status.bonusText,
  },
  headerRightCircles: {
    flexDirection: 'row',
    gap: 8,
    flexShrink: 0,
  },
  iconHeaderBtn: {
    width: 40,
    height: 40,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnIcon: {
    fontSize: 18,
  },

  // Hızlı Araç Çubuğu
  quickBar: {
    flexDirection: 'row',
    paddingHorizontal: THEME.spacing.gutter,
    marginBottom: 14,
    gap: 8,
  },
  quickProofPill: {
    flex: 2,
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radii.pill,
    height: 40,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickProofPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  quickToolBtn: {
    flex: 1,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radii.pill,
    height: 40,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickToolBtnText: {
    color: THEME.colors.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },

  // Liste
  listContent: {
    paddingTop: 6,
    paddingBottom: 96,
  },

  // Alışkanlık Kartları
  card: {
    borderRadius: THEME.radii.card,
    padding: THEME.spacing.cardPadding,
    marginHorizontal: THEME.spacing.gutter,
    marginBottom: THEME.spacing.cardGap,
    borderWidth: 1,
    ...THEME.shadows.card,
  },
  waterCard: {
    backgroundColor: THEME.colors.water.card,
    borderColor: THEME.colors.water.border,
  },
  medCard: {
    backgroundColor: THEME.colors.medication.card,
    borderColor: THEME.colors.medication.border,
  },
  cardInAlert: {
    borderWidth: 2,
    borderColor: '#EF4444',
  },

  // Kart Başlığı
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  headerLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    flexShrink: 0,
  },
  waterIconCircle: {
    backgroundColor: THEME.colors.water.circle,
  },
  medIconCircle: {
    backgroundColor: THEME.colors.medication.circle,
  },
  iconCircleEmoji: {
    fontSize: 20,
  },
  titleInfoColumn: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  cardHeadline: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  intervalSubtext: {
    fontSize: 12,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 0,
  },
  actionCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCircleText: {
    fontSize: 14,
  },

  // İlerleme Çubuğu ve Metrikler
  progressSection: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.container,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  metricRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  metricLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  percentText: {
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 0,
  },
  waterPercentText: {
    color: THEME.colors.water.percent,
  },
  medPercentText: {
    color: THEME.colors.medication.percent,
  },
  progressTrack: {
    height: 10,
    borderRadius: THEME.radii.pill,
    overflow: 'hidden',
  },
  waterProgressTrack: {
    backgroundColor: THEME.colors.water.track,
  },
  medProgressTrack: {
    backgroundColor: THEME.colors.medication.track,
  },
  progressFill: {
    height: '100%',
    borderRadius: THEME.radii.pill,
  },
  waterProgressFill: {
    backgroundColor: THEME.colors.water.fill,
  },
  medProgressFill: {
    backgroundColor: THEME.colors.medication.fill,
  },

  // Bilgilendirme Rozetleri
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  pillBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radii.pill,
    maxWidth: '100%',
  },
  pillBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  neutralBadge: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  neutralBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  waterPillBadge: {
    backgroundColor: THEME.colors.water.badgeBg,
  },
  waterPillBadgeText: {
    color: THEME.colors.water.badgeText,
  },
  medPillBadge: {
    backgroundColor: THEME.colors.medication.badgeBg,
  },
  medPillBadgeText: {
    color: THEME.colors.medication.badgeText,
  },
  warningBadge: {
    backgroundColor: THEME.colors.status.warningBg,
  },
  warningBadgeText: {
    color: THEME.colors.status.warningText,
  },
  dangerBadge: {
    backgroundColor: THEME.colors.status.dangerBg,
  },
  dangerBadgeText: {
    color: THEME.colors.status.dangerText,
  },
  completedPillBadge: {
    backgroundColor: THEME.colors.status.successBg,
  },
  completedPillBadgeText: {
    color: THEME.colors.status.successText,
    fontSize: 11,
    fontWeight: '700',
  },

  // Aksiyon Butonları
  actionButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryActionBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterActionBtn: {
    backgroundColor: THEME.colors.water.actionBg,
  },
  medActionBtn: {
    backgroundColor: THEME.colors.medication.actionBg,
  },
  alertActionBtn: {
    backgroundColor: '#DC2626',
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: THEME.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  disabledActionBtn: {
    backgroundColor: THEME.colors.status.dangerBg,
    borderColor: THEME.colors.status.dangerBorder,
  },
  disabledActionText: {
    color: THEME.colors.status.dangerText,
  },

  // FAB
  fabButton: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 58,
    height: 58,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...THEME.shadows.floating,
  },
  fabButtonText: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '400',
    lineHeight: 32,
  },

  // Alert Banner
  alertBanner: {
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  alertBannerContent: {
    flex: 1,
    flexShrink: 1,
  },
  alertBannerTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  alertBannerSubtitle: {
    color: '#FEE2E2',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  alertBannerButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radii.pill,
    flexShrink: 0,
  },
  alertBannerButtonText: {
    color: '#DC2626',
    fontWeight: '800',
    fontSize: 12,
  },

  // Empty State
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 28,
  },
  emptyIcon: {
    fontSize: 52,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginBottom: 6,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 13,
    color: THEME.colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },

  // Modal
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
    lineHeight: 18,
    marginBottom: 14,
  },
  modalInput: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.input,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: THEME.colors.textPrimary,
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 8,
  },
  modalTestBtn: {
    backgroundColor: THEME.colors.primaryLight,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: THEME.radii.pill,
  },
  modalTestText: {
    color: THEME.colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  modalCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  modalCancelText: {
    color: THEME.colors.textMuted,
    fontWeight: '600',
  },
  modalSaveBtn: {
    backgroundColor: THEME.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: THEME.radii.pill,
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
