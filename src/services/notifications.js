import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getRandomFact } from '../data/didYouKnow';
import { translate } from '../context/LanguageContext';

// Uygulama ön plandayken bildirim davranışını ayarla
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

/**
 * Bildirim izinlerini kontrol eder ve kullanıcıdan izin ister.
 * Android için yüksek öncelikli bildirim kanalını yapılandırır.
 * @returns {Promise<boolean>} İzin verilip verilmediği
 */
export const requestNotificationPermissions = async () => {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('habitime-channel', {
        name: translate('notif_channel_name'),
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 250, 500],
        lightColor: '#4F46E5',
        sound: 'default',
        enableVibrate: true,
      });
    }

    return finalStatus === 'granted';
  } catch (error) {
    console.error('Bildirim izni alınırken hata oluştu:', error);
    return false;
  }
};

/**
 * Bir alışkanlık için zamanlanmış bildirim oluşturur.
 * İçeriğinde rastgele "Biliyor muydunuz?" bilgisi barındırır.
 * Su veya İlaç türüne göre mesaj metnini dinamik olarak uyarlar.
 *
 * @param {Object} habit
 * @param {string} habit.title
 * @param {string} [habit.type='water']
 * @param {number} [habit.intervalMinutes]
 * @param {number} [customSeconds] - Test için opsiyonel saniye değeri
 * @returns {Promise<string>} Notification ID
 */
export const scheduleHabitNotification = async (habit, customSeconds = null) => {
  const fact = getRandomFact();
  const isMedication = habit.type === 'medication';
  const seconds = customSeconds || Math.max(60, Number(habit.intervalMinutes || 60) * 60);

  let title = translate('notif_water_title', { title: habit.title });
  let body = '';

  if (isMedication) {
    const doseText = habit.targetDoses
      ? translate('notif_med_dose', { done: habit.dosesToday || 0, target: habit.targetDoses })
      : '';
    title = translate('notif_med_title', { title: habit.title });
    body = translate('notif_med_body', { fact: fact.fact, doseText });
  } else {
    const targetText = habit.dailyTargetLiters
      ? translate('notif_water_target', { done: habit.todayIntakeLiters || 0, target: habit.dailyTargetLiters })
      : '';
    body = translate('notif_water_body', { fact: fact.fact, targetText });
  }

  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: {
        habitId: habit.id,
        habitType: habit.type || 'water',
        factId: fact.id,
        category: fact.category,
      },
      sound: 'default',
      channelId: 'habitime-channel',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
    },
  });

  return identifier;
};

/**
 * Erteleme (Snooze) bildirimi planlar.
 * KURAL 2: İlaç alışkanlıklarında 15 dakika, su alışkanlıklarında 30 dakika erteleme uygulanır.
 *
 * @param {Object} habit
 * @param {number} [snoozeMinutes=null] - Belirtilmezse habit.type'a göre 15 veya 30 dk
 * @param {number} [customSeconds=null] - Hızlı test için saniye parametresi
 * @returns {Promise<{ identifier: string, fact: Object, seconds: number, minutes: number }>}
 */
export const scheduleSnoozeNotification = async (
  habit,
  snoozeMinutes = null,
  customSeconds = null
) => {
  const fact = getRandomFact();
  const isMedication = habit?.type === 'medication';
  // İlaç ise 15 dakika, su ise 30 dakika (veya alışkanlıkta tanımlı değer)
  const resolvedMinutes = Number(snoozeMinutes) || (isMedication ? 15 : Number(habit?.snoozeMinutes) || 30);
  const seconds = customSeconds || Math.max(10, resolvedMinutes * 60);
  const nextSnoozeCount = (habit?.snoozeCount || 0) + 1;
  const remainingRights = Math.max(0, 3 - nextSnoozeCount);

  const titlePrefix = isMedication
    ? translate('notif_snooze_med_prefix')
    : translate('notif_snooze_water_prefix');

  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: translate('notif_snooze_title', {
        prefix: titlePrefix,
        title: habit?.title || translate('notif_default_habit'),
      }),
      body: translate('notif_snooze_body', {
        fact: fact.fact,
        remaining: remainingRights,
        minutes: resolvedMinutes,
      }),
      data: {
        habitId: habit?.id,
        habitType: habit?.type || 'water',
        isSnooze: true,
        snoozeCount: nextSnoozeCount,
      },
      sound: 'default',
      channelId: 'habitime-channel',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
    },
  });

  return { identifier, fact, seconds, minutes: resolvedMinutes };
};

/**
 * Anında test bildirimi gönderir ("Biliyor muydunuz?" içerir).
 * @param {string} habitTitle
 * @returns {Promise<string>}
 */
export const sendInstantNotification = async (habitTitle) => {
  const fact = getRandomFact();
  const resolvedTitle = habitTitle || translate('notif_default_habit');
  const identifier = await Notifications.scheduleNotificationAsync({
    content: {
      title: translate('notif_instant_title', { title: resolvedTitle }),
      body: translate('notif_instant_body', { fact: fact.fact, category: fact.category }),
      sound: 'default',
      channelId: 'habitime-channel',
    },
    trigger: null, // Hemen göster
  });
  return identifier;
};

/**
 * Zamanlanmış bildirimi iptal eder.
 * @param {string} notificationId
 */
export const cancelNotification = async (notificationId) => {
  if (notificationId) {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  }
};
