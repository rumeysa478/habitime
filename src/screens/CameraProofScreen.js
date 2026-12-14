import React, { useState, useRef, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system/legacy';
import { recordWaterIntakeProof } from '../services/storage';
import { stopVibration } from '../services/vibration';
import { addProofScore } from '../services/userService';
import {
  analyzeProofImage,
  getStoredApiKey,
  setStoredApiKey,
  testApiKey,
} from '../services/visionAi';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

export default function CameraProofScreen({ route, navigation }) {
  const {
    habitId,
    habitTitle,
    habitType = 'water',
    portionLiters = 0.25,
    proofType = 'mandatory',
    zeroSnooze = false,
    onTime = true,
  } = route.params || {};
  const isMedication = habitType === 'medication';
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState('back');
  const [photo, setPhoto] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCameraReady, setIsCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState(null);

  // API Anahtarı Modal Durumu
  const [showApiKeyModal, setShowApiKeyModal] = useState(false);
  const [inputApiKey, setInputApiKey] = useState('');
  const [isTestingKey, setIsTestingKey] = useState(false);

  const cameraRef = useRef(null);

  useEffect(() => {
    stopVibration();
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
        '✓ Bağlantı Başarılı',
        `API anahtarı doğrulandı!\nAktif Kullanılacak Model: ${result.model}`
      );
    } else {
      Alert.alert('Bağlantı Hatası', result.error || 'API anahtarı geçersiz.');
    }
  };

  const handleSaveApiKey = async () => {
    await setStoredApiKey(inputApiKey);
    const result = await testApiKey(inputApiKey);
    setShowApiKeyModal(false);
    if (result.success) {
      Alert.alert('Kaydedildi', `API anahtarı kaydedildi ve model bağlandı (${result.model}).`);
    } else {
      Alert.alert('Kaydedildi', 'API anahtarı kaydedildi.');
    }
  };

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
        <Text style={styles.loadingText}>Kamera başlatılıyor...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer} edges={['top', 'bottom']}>
        <Text style={styles.permissionIcon}>📷</Text>
        <Text style={styles.permissionTitle}>Kamera İzni Gerekli</Text>
        <Text style={styles.permissionSubtitle}>
          {isMedication
            ? 'Habitime ilacınızı veya kutusunu yapay zekâ ile doğrulayabilmek için kamera erişimine ihtiyaç duyar.'
            : 'Habitime su kabınızı yapay zekâ ile doğrulayabilmek için kamera erişimine ihtiyaç duyar.'}
        </Text>

        <TouchableOpacity
          style={styles.permissionButton}
          activeOpacity={0.85}
          onPress={requestPermission}
        >
          <Text style={styles.permissionButtonText}>Kamera İzni Ver</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.mockButton}
          activeOpacity={0.8}
          onPress={() => {
            setPhoto({
              uri: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=600&auto=format&fit=crop&q=60',
              base64: null,
            });
          }}
        >
          <Text style={styles.mockButtonText}>🧪 Test Fotoğrafı ile Devam Et</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.cancelButtonText}>Geri Dön</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const handleTakePhoto = async () => {
    if (isProcessing) return;

    try {
      setIsProcessing(true);
      if (cameraRef.current) {
        const captured = await cameraRef.current.takePictureAsync({
          quality: 0.5,
          base64: true,
        });

        if (captured && captured.uri) {
          let base64String = captured.base64;

          if (!base64String) {
            try {
              base64String = await FileSystem.readAsStringAsync(captured.uri, {
                encoding: FileSystem.EncodingType.Base64,
              });
            } catch (fsErr) {
              console.warn('expo-file-system fallback okuma hatası:', fsErr);
            }
          }

          setPhoto({
            uri: captured.uri,
            base64: base64String,
          });
          return;
        }
      }

      setPhoto({
        uri: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=600&auto=format&fit=crop&q=60',
        base64: null,
      });
    } catch (error) {
      console.warn('Fotoğraf çekme hatası (emülatör olabilir):', error);
      setPhoto({
        uri: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?w=600&auto=format&fit=crop&q=60',
        base64: null,
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const toggleCameraFacing = () => {
    setFacing((current) => (current === 'back' ? 'front' : 'back'));
  };

  const handleVerifyAndConfirm = async () => {
    if (!habitId) {
      Alert.alert('Hata', 'Alışkanlık kimliği bulunamadı.');
      return;
    }

    try {
      setIsAnalyzing(true);

      let base64ToUse = photo?.base64;
      if (!base64ToUse && photo?.uri && photo.uri.startsWith('file:')) {
        try {
          base64ToUse = await FileSystem.readAsStringAsync(photo.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          setPhoto((prev) => ({ ...prev, base64: base64ToUse }));
        } catch (readErr) {
          console.warn('Doğrulama öncesi base64 okunamadı:', readErr);
        }
      }

      if (base64ToUse) {
        const aiResult = await analyzeProofImage(base64ToUse, habitType);
        const isSuccess = Boolean(aiResult.isValidProof || aiResult.containsWaterContainer);

        if (!isSuccess && !aiResult.isApiKeyMissing && !aiResult.isNetworkError) {
          const failTitle = isMedication ? '❌ İlaç Doğrulanamadı' : '❌ Su Kabı Doğrulanamadı';
          const failMsg = isMedication
            ? `Yapay zekâ fotoğrafta bir ilaç kutusu, blister ambalaj, tablet, hap veya şurup tespit edemedi.\n\nAçıklama: ${aiResult.reason || aiResult.message || 'Belirtilmedi'}\n\nLütfen ilacınızı net gösterecek şekilde kadraja alın ve tekrar çekin.`
            : `Yapay zekâ fotoğrafta bir su bardağı, su şişesi veya matara tespit edemedi.\n\nAçıklama: ${aiResult.reason || aiResult.message || 'Belirtilmedi'}\n\nLütfen su kabınızı net gösterecek şekilde kadraja alın ve tekrar çekin.`;

          Alert.alert(failTitle, failMsg, [
            { text: 'Tekrar Fotoğraf Çek', onPress: () => setPhoto(null) },
          ]);
          setIsAnalyzing(false);
          return;
        }

        if (aiResult.isApiKeyMissing || aiResult.isNetworkError) {
          Alert.alert(
            '⚠️ Yapay Zekâ Uyarısı',
            `${aiResult.message}\n\nKanıtınızı bu seferlik manuel olarak onaylamak ister misiniz?`,
            [
              {
                text: 'Tekrar Çek',
                style: 'cancel',
                onPress: () => setPhoto(null),
              },
              {
                text: '🔑 API Anahtarı Gir',
                onPress: () => setShowApiKeyModal(true),
              },
              {
                text: 'Manuel Onayla',
                onPress: async () => {
                  await finalizeIntake(portionLiters, 'Manuel Doğrulama');
                },
              },
            ]
          );
          setIsAnalyzing(false);
          return;
        }

        if (isSuccess) {
          await finalizeIntake(portionLiters, aiResult.reason || aiResult.detectedObject);
          return;
        }
      } else {
        await finalizeIntake(portionLiters, isMedication ? 'Test İlaç Ambalajı' : 'Test Su Kabı');
      }
    } catch (error) {
      console.error('Doğrulama hatası:', error);
      Alert.alert(
        'Hata',
        'Analiz sırasında bir sorun oluştu. Manuel olarak onaylamak ister misiniz?',
        [
          { text: 'Tekrar Çek', onPress: () => setPhoto(null) },
          { text: 'Manuel Onayla', onPress: () => finalizeIntake(portionLiters, 'Manuel Onay') },
        ]
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const finalizeIntake = async (amount, detectedName = null) => {
    stopVibration();
    const result = await recordWaterIntakeProof(habitId, amount);

    const scoreResult = await addProofScore({
      type: proofType,
      onTime: onTime,
      zeroSnooze: zeroSnooze,
      goalReached: result.goalReached,
    });

    setPhoto(null);

    let pointsMsg = '';
    if (proofType === 'mandatory') {
      const breakdown = [];
      if (onTime) breakdown.push('+20 zamanında');
      else breakdown.push('+10 geç');
      if (zeroSnooze) breakdown.push('+15 sıfır erteleme bonusu');
      if (result.goalReached) breakdown.push('+35 hedef tamamlandı');

      const breakdownText = breakdown.join(', ');
      if (scoreResult.multiplier > 1) {
        pointsMsg = `🪙 +${scoreResult.earnedPoints} Puan (🔥 2x bonus: [${breakdownText}] × 2)`;
      } else {
        pointsMsg = `🪙 +${scoreResult.earnedPoints} Puan (${breakdownText})`;
      }
    } else {
      if (scoreResult.isCapped) {
        pointsMsg = `🪙 Günlük ek kanıt puan kotası (5/5) doldu. Puan eklenmedi ancak ${isMedication ? 'ilaç dozu' : 'su tüketimi'} kaydedildi.`;
      } else {
        pointsMsg = `🪙 +${scoreResult.earnedPoints} Puan (Ek kanıt: +10 puan, 2x bonus uygulanmaz)`;
      }
    }

    const mascotMsg = `🌱 Maskot Sağlığı: %${scoreResult.newWidgetHealth} (Günde en fazla +15 büyüme)`;

    if (isMedication) {
      const currentDoses = result.habit.dosesToday || 1;
      const targetDoses = result.habit.targetDoses || 1;

      if (result.goalReached) {
        Alert.alert(
          '🎉 Günlük İlaç Hedefi Tamamlandı!',
          `İlaç doğrulandı${detectedName ? ` (${detectedName})` : ''}.\n\nBugünkü doz: ${currentDoses} / ${targetDoses} (Tüm dozlar alındı)\n\n${pointsMsg}\n\n${mascotMsg}`,
          [{ text: 'Harika!', onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert(
          '✅ İlaç Dozu Doğrulandı',
          `İlaç başarıyla doğrulandı${detectedName ? ` (${detectedName})` : ''}.\n\nBugünkü doz: ${currentDoses} / ${targetDoses} tamamlandı.\n\n${pointsMsg}\n\n${mascotMsg}`,
          [{ text: 'Tamam', onPress: () => navigation.goBack() }]
        );
      }
    } else {
      const amountMl = Math.round(amount * 1000);
      const totalIntake = result.habit.todayIntakeLiters;
      const target = result.habit.dailyTargetLiters;

      if (result.goalReached) {
        Alert.alert(
          '🎉 Günlük Su Hedefi Tamamlandı!',
          `Su kabı doğrulandı${detectedName ? ` (${detectedName})` : ''}.\n\n+${amountMl} ml eklendi.\nBugünkü toplam: ${totalIntake} L / ${target} L\n\n${pointsMsg}\n\n${mascotMsg}`,
          [{ text: 'Harika!', onPress: () => navigation.goBack() }]
        );
      } else {
        const remaining = (target - totalIntake).toFixed(2);
        Alert.alert(
          '✅ Su Kanıtı Doğrulandı',
          `Su kabı başarıyla doğrulandı${detectedName ? ` (${detectedName})` : ''}.\n\n+${amountMl} ml kaydedildi.\nBugünkü toplam: ${totalIntake} L / ${target} L (Kalan: ${remaining} L)\n\n${pointsMsg}\n\n${mascotMsg}`,
          [{ text: 'Tamam', onPress: () => navigation.goBack() }]
        );
      }
    }
  };

  return (
    <View style={styles.container}>
      {photo ? (
        <View style={styles.previewContainer}>
          <Image
            source={{ uri: photo.uri }}
            style={styles.previewImage}
            resizeMode="contain"
          />

          <SafeAreaView style={styles.previewOverlay} edges={['top', 'bottom']}>
            <View style={styles.previewHeader}>
              <Text style={styles.previewTitle}>
                {proofType === 'mandatory'
                  ? (isMedication ? '💊 Zorunlu İlaç Doğrulaması' : '💧 Zorunlu Su Doğrulaması')
                  : (isMedication ? '💊 Ek İlaç Doğrulaması' : '💧 Ek Su Doğrulaması')}
              </Text>
              <Text style={styles.previewSubtitle}>
                {proofType === 'mandatory'
                  ? 'Zamanında: +20, Sıfır erteleme: +15, Hedef: +35 puan (2x aktifse çarpılır).'
                  : 'Ek Kanıt: +10 puan (Günde en fazla 5 kez, 2x bonus uygulanmaz).'}
              </Text>
            </View>

            <View style={styles.previewActions}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.retakeBtn]}
                onPress={() => setPhoto(null)}
                disabled={isAnalyzing}
              >
                <Text style={styles.retakeBtnText} numberOfLines={1} adjustsFontSizeToFit>
                  🔄 Tekrar Çek
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.actionBtn, styles.verifyBtn]}
                onPress={handleVerifyAndConfirm}
                disabled={isAnalyzing}
              >
                {isAnalyzing ? (
                  <View style={styles.analyzingRow}>
                    <ActivityIndicator color="#FFFFFF" size="small" />
                    <Text style={styles.verifyBtnText}> İnceleniyor...</Text>
                  </View>
                ) : (
                  <Text style={styles.verifyBtnText} numberOfLines={1} adjustsFontSizeToFit>
                    {isMedication ? '✓ İlacı Doğrula' : `✓ Doğrula (+${Math.round(portionLiters * 1000)} ml)`}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </View>
      ) : (
        <View style={styles.cameraContainer}>
          <CameraView
            style={styles.cameraView}
            facing={facing}
            mode="picture"
            ref={cameraRef}
            onCameraReady={() => setIsCameraReady(true)}
            onMountError={(e) => setCameraError(e.message)}
          />

          {cameraError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>
                ⚠️ Kamera uyarısı: {cameraError}
              </Text>
            </View>
          )}

          <SafeAreaView style={styles.cameraOverlay} edges={['top', 'bottom']}>
            {/* Üst Çubuk */}
            <View style={styles.topBar}>
              <TouchableOpacity
                style={styles.topBtn}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.topBtnText}>✕ Kapat</Text>
              </TouchableOpacity>

              <View style={styles.guideBadge}>
                <Text
                  style={styles.guideBadgeText}
                  numberOfLines={1}
                  ellipsizeMode="tail"
                >
                  {proofType === 'mandatory' ? '🚨 Zorunlu' : '✨ Ek Kanıt'} • {habitTitle || (isMedication ? 'İlaç' : 'Su')}
                </Text>
              </View>

              <View style={styles.topRightActions}>
                <TouchableOpacity
                  style={styles.keyBtn}
                  onPress={() => setShowApiKeyModal(true)}
                >
                  <Text style={styles.keyBtnText}>🔑 AI</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.topBtn}
                  onPress={toggleCameraFacing}
                >
                  <Text style={styles.topBtnText}>🔄</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Merkez Hedef Çerçevesi */}
            <View style={styles.frameContainer}>
              <View style={styles.focusFrame}>
                <Text style={styles.frameHint}>
                  {isMedication
                    ? 'İlaç kutusunu veya tableti çerçeveye alın'
                    : 'Su bardağı veya matarayı çerçeveye alın'}
                </Text>
              </View>
            </View>

            {/* Alt Deklanşör Paneli */}
            <View style={styles.bottomBar}>
              <TouchableOpacity
                style={styles.shutterOuter}
                activeOpacity={0.7}
                onPress={handleTakePhoto}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <ActivityIndicator color={THEME.colors.primary} size="large" />
                ) : (
                  <View style={styles.shutterInner}>
                    <Text style={styles.shutterIcon}>📸</Text>
                  </View>
                )}
              </TouchableOpacity>
              <Text style={styles.shutterLabel}>Fotoğraf Çek</Text>
            </View>
          </SafeAreaView>
        </View>
      )}

      {/* Gemini API Anahtarı Ayar Modalı */}
      <Modal
        visible={showApiKeyModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowApiKeyModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>🔑 Gemini Vision API Anahtarı</Text>
            <Text style={styles.modalSubtitle}>
              Google AI Studio'dan aldığınız Gemini API anahtarını girerek yapay zekâ görüntü doğrulamasını etkinleştirebilirsiniz.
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
                {isTestingKey ? (
                  <ActivityIndicator size="small" color={THEME.colors.primary} />
                ) : (
                  <Text style={styles.modalTestText}>⚡ Test Et</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalCancelBtn}
                onPress={() => setShowApiKeyModal(false)}
              >
                <Text style={styles.modalCancelText}>Kapat</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalSaveBtn}
                onPress={handleSaveApiKey}
              >
                <Text style={styles.modalSaveText}>Kaydet</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
    width: '100%',
    height: '100%',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: THEME.colors.canvas,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 15,
    color: THEME.colors.textSecondary,
    fontWeight: '600',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: THEME.colors.canvas,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  permissionIcon: {
    fontSize: 60,
    marginBottom: 16,
  },
  permissionTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  permissionSubtitle: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 24,
  },
  permissionButton: {
    backgroundColor: THEME.colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: THEME.radii.pill,
    width: '100%',
    alignItems: 'center',
    marginBottom: 12,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  mockButton: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: THEME.radii.pill,
    width: '100%',
    alignItems: 'center',
    marginBottom: 16,
  },
  mockButtonText: {
    color: THEME.colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  cancelButton: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: THEME.colors.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  cameraContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
  cameraView: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  errorBanner: {
    position: 'absolute',
    top: 64,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(220, 38, 38, 0.9)',
    padding: 10,
    borderRadius: 12,
    zIndex: 10,
  },
  errorBannerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 8,
  },
  topRightActions: {
    flexDirection: 'row',
    gap: 6,
    flexShrink: 0,
  },
  topBtn: {
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    flexShrink: 0,
  },
  topBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  keyBtn: {
    backgroundColor: 'rgba(2, 132, 199, 0.88)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: THEME.radii.pill,
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  keyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  guideBadge: {
    flex: 1,
    flexShrink: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: THEME.radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.5)',
    alignItems: 'center',
  },
  guideBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  frameContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  focusFrame: {
    width: 245,
    height: 245,
    borderWidth: 2.5,
    borderColor: '#38BDF8',
    borderRadius: 24,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingBottom: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.08)',
  },
  frameHint: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radii.pill,
    textAlign: 'center',
  },
  bottomBar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 14,
    paddingBottom: Platform.OS === 'ios' ? 12 : 22,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: THEME.radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: THEME.radii.pill,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterIcon: {
    fontSize: 28,
  },
  shutterLabel: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  previewContainer: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  previewOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  previewHeader: {
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    padding: 16,
    borderRadius: THEME.radii.card,
    marginTop: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.45)',
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  previewSubtitle: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
    fontWeight: '500',
  },
  previewActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: Platform.OS === 'ios' ? 10 : 18,
  },
  actionBtn: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: THEME.radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  retakeBtn: {
    backgroundColor: '#FFFFFF',
  },
  retakeBtnText: {
    color: THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  verifyBtn: {
    backgroundColor: '#10B981',
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  analyzingRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
