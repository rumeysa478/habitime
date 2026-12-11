import { Vibration, Platform } from 'react-native';

let vibrationInterval = null;
let isVibrating = false;

// Android için titreşim deseni: [bekleme, titreşim, bekleme, titreşim...]
const VIBRATION_PATTERN = [0, 800, 400, 800, 400, 1000];

/**
 * Sürekli ve zorlayıcı titreşim uyarısını başlatır.
 * Kullanıcı "Sustur / Kanıtla" eylemini yapana kadar devam eder.
 */
export const startPersistentVibration = () => {
  if (isVibrating) return;

  if (vibrationInterval) {
    clearInterval(vibrationInterval);
    vibrationInterval = null;
  }

  isVibrating = true;

  if (Platform.OS === 'android') {
    // Android'de repeat=true ile desen sürekli döner (index 0'dan başlar)
    Vibration.vibrate(VIBRATION_PATTERN, true);
  } else {
    // iOS için periyodik tetikleme
    Vibration.vibrate();
    vibrationInterval = setInterval(() => {
      Vibration.vibrate();
    }, 1500);
  }
};

/**
 * Aktif titreşimi durdurur.
 */
export const stopVibration = () => {
  if (vibrationInterval) {
    clearInterval(vibrationInterval);
    vibrationInterval = null;
  }
  try {
    Vibration.cancel();
  } catch (e) {
    console.warn('Titreşim durdurulurken hata:', e);
  }
  isVibrating = false;
};

/**
 * Titreşimin şu an aktif olup olmadığını döndürür.
 * @returns {boolean}
 */
export const isVibrationActive = () => {
  return isVibrating;
};
