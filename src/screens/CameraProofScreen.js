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
        t('cam_conn_success_title'),
        t('cam_conn_success_msg', { model: result.model })
      );
    } else {
      Alert.alert(t('cam_conn_error_title'), result.error || t('cam_api_invalid'));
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

  if (!permission) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={THEME.colors.primary} />
        <Text style={styles.loadingText}>{t('cam_loading')}</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer} edges={['top', 'bottom']}>
        <Text style={styles.permissionIcon}>📷</Text>
        <Text style={styles.permissionTitle}>{t('cam_perm_title')}</Text>
        <Text style={styles.permissionSubtitle}>
          {isMedication
            ? t('cam_perm_med')
            : t('cam_perm_water')}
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
      Alert.alert(t('common_error'), t('cam_error_no_habit'));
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
          const failTitle = isMedication ? t('cam_fail_med_title') : t('cam_fail_water_title');
          const failMsg = isMedication
            ? t('cam_fail_med_msg', { reason: aiResult.reason || aiResult.message || t('cam_reason_unspecified') })
            : t('cam_fail_water_msg', { reason: aiResult.reason || aiResult.message || t('cam_reason_unspecified') });

          Alert.alert(failTitle, failMsg, [
            { text: t('cam_retake_photo'), onPress: () => setPhoto(null) },
          ]);
          setIsAnalyzing(false);
          return;
        }

        if (aiResult.isApiKeyMissing || aiResult.isNetworkError) {
          Alert.alert(
            t('cam_ai_warn_title'),
            `${aiResult.message}\n\n${t('cam_ai_warn_sub')}`,
            [
              {
                text: t('cam_retake'),
                style: 'cancel',
                onPress: () => setPhoto(null),
              },
              {
                text: t('cam_enter_api_key'),
                onPress: () => setShowApiKeyModal(true),
              },
              {
                text: t('cam_manual_confirm'),
                onPress: async () => {
                  await finalizeIntake(portionLiters, t('cam_manual_label'));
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
        await finalizeIntake(portionLiters, isMedication ? t('cam_test_med_label') : t('cam_test_water_label'));
      }
    } catch (error) {
      console.error('Doğrulama hatası:', error);
      Alert.alert(
        t('common_error'),
        t('cam_analysis_error'),
        [
          { text: t('cam_retake'), onPress: () => setPhoto(null) },
          { text: t('cam_manual_confirm'), onPress: () => finalizeIntake(portionLiters, t('cam_manual_confirm_label')) },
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
      if (onTime) breakdown.push(t('cam_pts_ontime'));
      else breakdown.push(t('cam_pts_late'));
      if (zeroSnooze) breakdown.push(t('cam_pts_zero_snooze'));
      if (result.goalReached) breakdown.push(t('cam_pts_goal'));

      const breakdownText = breakdown.join(', ');
      if (scoreResult.multiplier > 1) {
        pointsMsg = t('cam_pts_2x', { points: scoreResult.earnedPoints, breakdown: breakdownText });
      } else {
        pointsMsg = t('cam_pts_1x', { points: scoreResult.earnedPoints, breakdown: breakdownText });
      }
    } else {
      if (scoreResult.isCapped) {
        pointsMsg = t('cam_pts_capped', { type: isMedication ? t('cam_type_med_dose') : t('cam_type_water_intake') });
      } else {
        pointsMsg = t('cam_pts_extra', { points: scoreResult.earnedPoints });
      }
    }

    const mascotMsg = t('cam_mascot_health', { health: scoreResult.newWidgetHealth });

    if (isMedication) {
      const currentDoses = result.habit.dosesToday || 1;
      const targetDoses = result.habit.targetDoses || 1;

      if (result.goalReached) {
        Alert.alert(
          t('cam_med_goal_title'),
          t('cam_med_goal_msg', {
            detected: detectedName ? ` (${detectedName})` : '',
            done: currentDoses,
            target: targetDoses,
            pointsMsg,
            mascotMsg,
          }),
          [{ text: t('cam_great'), onPress: () => navigation.goBack() }]
        );
      } else {
        Alert.alert(
          t('cam_med_verified_title'),
          t('cam_med_verified_msg', {
            detected: detectedName ? ` (${detectedName})` : '',
            done: currentDoses,
            target: targetDoses,
            pointsMsg,
            mascotMsg,
          }),
          [{ text: t('ok'), onPress: () => navigation.goBack() }]
        );
      }
    } else {
      const amountMl = Math.round(amount * 1000);
      const totalIntake = result.habit.todayIntakeLiters;
      const target = result.habit.dailyTargetLiters;

      if (result.goalReached) {
        Alert.alert(
          t('cam_water_goal_title'),
          t('cam_water_goal_msg', {
            detected: detectedName ? ` (${detectedName})` : '',
            ml: amountMl,
            done: totalIntake,
            target,
            pointsMsg,
            mascotMsg,
          }),
          [{ text: t('cam_great'), onPress: () => navigation.goBack() }]
        );
      } else {
        const remaining = (target - totalIntake).toFixed(2);
        Alert.alert(
          t('cam_water_verified_title'),
          t('cam_water_verified_msg', {
            detected: detectedName ? ` (${detectedName})` : '',
            ml: amountMl,
            done: totalIntake,
            target,
            remaining,
            pointsMsg,
            mascotMsg,
          }),
          [{ text: t('ok'), onPress: () => navigation.goBack() }]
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
                  ? (isMedication ? t('cam_mandatory_med') : t('cam_mandatory_water'))
                  : (isMedication ? t('cam_extra_med') : t('cam_extra_water'))}
              </Text>
              <Text style={styles.previewSubtitle}>
                {proofType === 'mandatory'
                  ? t('cam_mandatory_sub')
                  : t('cam_extra_sub')}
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
                    {isMedication ? t('cam_verify_med_btn') : t('cam_verify_water_btn', { ml: Math.round(portionLiters * 1000) })}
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
                  {proofType === 'mandatory' ? t('cam_badge_mandatory') : t('cam_badge_extra')} • {habitTitle || (isMedication ? t('cam_default_med') : t('cam_default_water'))}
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
                    ? t('cam_frame_med')
                    : t('cam_frame_water')}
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
