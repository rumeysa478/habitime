import React, { useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Animated,
  Easing,
  Share,
} from 'react-native';
import Svg, {
  Path,
  Circle,
  Rect,
  Ellipse,
  Defs,
  LinearGradient,
  Stop,
  G,
} from 'react-native-svg';
import THEME from '../../theme/theme';
import { useLanguage } from '../../context/LanguageContext';

/**
 * Su Alışkanlığına Bağlı Yaşayan Bitki Widget'ı (PlantWidget)
 */
export default function PlantWidget({
  progressPercent = 0,
  health = 80,
  totalIntake = 0,
  targetIntake = 2.5,
  showShareCard = false,
  triggerBounce = false,
  onPress,
}) {
  const { t } = useLanguage();
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const dropletAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  const runReactionAnimation = () => {
    dropletAnim.setValue(0);
    Animated.timing(dropletAnim, {
      toValue: 1,
      duration: 600,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: true,
    }).start();

    Animated.sequence([
      Animated.timing(bounceAnim, {
        toValue: 1.08,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(bounceAnim, {
        toValue: 1,
        friction: 4,
        tension: 45,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.sequence([
      Animated.timing(glowAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(glowAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    if (triggerBounce) {
      runReactionAnimation();
    }
  }, [triggerBounce]);

  const percent = Math.min(100, Math.max(0, Number(progressPercent) || 0));

  let stage = 1;
  let stageTitle = t('plant_stage_0_title');
  let stageDescription = t('plant_stage_0_desc');

  if (percent >= 90) {
    stage = 4;
    stageTitle = '🌸 Çiçek Açmış Bitki';
    stageDescription = 'Günlük su hedefine ulaşıldı!';
  } else if (percent >= 55) {
    stage = 3;
    stageTitle = '🌿 Canlı ve Gür Fidan';
    stageDescription = 'Düzenli su içtikçe yaprakları parlıyor.';
  } else if (percent >= 25) {
    stage = 2;
    stageTitle = t('plant_stage_1_title');
    stageDescription = t('plant_stage_1_desc');
  }

  const handleShare = async () => {
    try {
      await Share.share({
        message: `🌱 Habitime Bitkim büyüyor! Bugün ${Number(totalIntake).toFixed(2)} / ${Number(targetIntake).toFixed(2)} L su içtim ve bitkim %${percent} aşamasına ulaştı! Sağlık Puanı: %${health} 💧 Sen de bana katıl!`,
      });
    } catch (e) {
      console.warn('Paylaşım hatası:', e);
    }
  };

  const dropletTranslateY = dropletAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-30, 15],
  });

  const dropletOpacity = dropletAnim.interpolate({
    inputRange: [0, 0.2, 0.8, 1],
    outputRange: [0, 1, 1, 0],
  });

  return (
    <View style={styles.container}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => {
          runReactionAnimation();
          if (onPress) onPress();
        }}
      >
        <Animated.View
          style={[
            styles.widgetCard,
            {
              transform: [{ scale: bounceAnim }],
            },
          ]}
        >
          {/* Su Damlası Reaksiyon Animasyonu */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.dropletLayer,
              {
                opacity: dropletOpacity,
                transform: [{ translateY: dropletTranslateY }],
              },
            ]}
          >
            <Svg width="22" height="26" viewBox="0 0 24 28">
              <Path
                d="M12 2 C12 2, 3 14, 3 20 C3 24.5 7 28 12 28 C17 28 21 24.5 21 20 C21 14, 12 2, 12 2 Z"
                fill="#38BDF8"
              />
            </Svg>
          </Animated.View>

          {/* SVG Bitki Çizimi */}
          <View style={styles.svgWrapper}>
            <Svg width="92" height="100" viewBox="0 0 120 130">
              <Defs>
                <LinearGradient id="potGrad" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#D97706" />
                  <Stop offset="0.5" stopColor="#F59E0B" />
                  <Stop offset="1" stopColor="#B45309" />
                </LinearGradient>
                <LinearGradient id="leafGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#4ADE80" />
                  <Stop offset="1" stopColor="#15803D" />
                </LinearGradient>
                <LinearGradient id="flowerGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#F43F5E" />
                  <Stop offset="1" stopColor="#BE123C" />
                </LinearGradient>
                <LinearGradient id="soilGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#78350F" />
                  <Stop offset="1" stopColor="#451A03" />
                </LinearGradient>
              </Defs>

              <G y="75">
                <Path
                  d="M25 15 L35 50 C36 53, 40 54, 45 54 L75 54 C80 54, 84 53, 85 50 L95 15 Z"
                  fill="url(#potGrad)"
                />
                <Rect x="20" y="8" width="80" height="10" rx="4" fill="#F59E0B" />
                <Ellipse cx="60" cy="9" rx="35" ry="5" fill="url(#soilGrad)" />
                <Circle cx="50" cy="32" r="3" fill="#451A03" />
                <Circle cx="70" cy="32" r="3" fill="#451A03" />
                <Path
                  d="M54 38 Q60 44 66 38"
                  stroke="#451A03"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
                <Circle cx="44" cy="36" r="3.5" fill="#F87171" opacity="0.6" />
                <Circle cx="76" cy="36" r="3.5" fill="#F87171" opacity="0.6" />
              </G>

              {stage === 1 && (
                <G>
                  <Path d="M60 80 Q60 62 60 55" stroke="#16A34A" strokeWidth="4" strokeLinecap="round" />
                  <Path d="M60 65 Q75 60 70 50 Q60 54 60 65 Z" fill="url(#leafGrad)" />
                  <Path d="M60 70 Q45 66 50 56 Q58 60 60 70 Z" fill="url(#leafGrad)" />
                </G>
              )}

              {stage === 2 && (
                <G>
                  <Path d="M60 80 Q62 55 58 40" stroke="#15803D" strokeWidth="5" strokeLinecap="round" />
                  <Path d="M59 62 Q35 52 40 38 Q55 45 59 62 Z" fill="url(#leafGrad)" />
                  <Path d="M59 55 Q85 45 80 30 Q65 38 59 55 Z" fill="url(#leafGrad)" />
                  <Path d="M58 40 Q58 20 66 22 Q68 35 58 40 Z" fill="#86EFAC" />
                </G>
              )}

              {stage === 3 && (
                <G>
                  <Path d="M60 80 Q60 50 60 30" stroke="#15803D" strokeWidth="6" strokeLinecap="round" />
                  <Path d="M60 68 Q30 65 32 46 Q50 54 60 68 Z" fill="url(#leafGrad)" />
                  <Path d="M60 62 Q90 58 88 40 Q70 50 60 62 Z" fill="url(#leafGrad)" />
                  <Path d="M60 48 Q35 32 46 20 Q56 32 60 48 Z" fill="url(#leafGrad)" />
                  <Path d="M60 42 Q85 26 76 14 Q65 26 60 42 Z" fill="url(#leafGrad)" />
                  <Circle cx="60" cy="28" r="6" fill="#86EFAC" />
                </G>
              )}

              {stage === 4 && (
                <G>
                  <Path d="M60 80 Q60 50 60 35" stroke="#15803D" strokeWidth="6" strokeLinecap="round" />
                  <Path d="M60 65 Q28 58 30 40 Q50 48 60 65 Z" fill="url(#leafGrad)" />
                  <Path d="M60 58 Q92 52 90 35 Q70 42 60 58 Z" fill="url(#leafGrad)" />
                  <Circle cx="60" cy="18" r="9" fill="url(#flowerGrad)" />
                  <Circle cx="48" cy="24" r="9" fill="url(#flowerGrad)" />
                  <Circle cx="72" cy="24" r="9" fill="url(#flowerGrad)" />
                  <Circle cx="52" cy="36" r="9" fill="url(#flowerGrad)" />
                  <Circle cx="68" cy="36" r="9" fill="url(#flowerGrad)" />
                  <Circle cx="60" cy="27" r="8" fill="#FDE047" />
                  <Circle cx="58" cy="25" r="2" fill="#78350F" />
                  <Circle cx="62" cy="25" r="2" fill="#78350F" />
                  <Path d="M58 29 Q60 31 62 29" stroke="#78350F" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                  <Path d="M25 22 L27 28 L33 30 L27 32 L25 38 L23 32 L17 30 L23 28 Z" fill="#FACC15" />
                  <Path d="M95 18 L96.5 22 L101 23.5 L96.5 25 L95 29 L93.5 25 L89 23.5 L93.5 22 Z" fill="#FACC15" />
                </G>
              )}
            </Svg>
          </View>

          {/* İlerleme Bilgileri */}
          <View style={styles.infoCol}>
            <View style={styles.titleRow}>
              <Text style={styles.stageTitle} numberOfLines={2}>
                {stageTitle}
              </Text>
              <View style={styles.healthTag}>
                <Text style={styles.healthTagText}>❤️ %{health}</Text>
              </View>
            </View>

            <Text style={styles.stageDesc} numberOfLines={2}>
              {stageDescription}
            </Text>

            {/* İlerleme Çubuğu */}
            <View style={styles.progressContainer}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${percent}%` }]} />
              </View>
              <Text style={styles.percentText}>%{percent}</Text>
            </View>

            <Text style={styles.intakeSummaryText} numberOfLines={1}>
              {t('plant_today')}
              <Text style={styles.boldText}>{Number(totalIntake).toFixed(2)} L</Text> / {Number(targetIntake).toFixed(2)} L
            </Text>
          </View>
        </Animated.View>
      </TouchableOpacity>

      {/* Paylaşım Kartı / Özeti Modu */}
      {showShareCard && (
        <View style={styles.shareCardBox}>
          <Text style={styles.shareCardTitle}>🌱 Bitkini Arkadaşlarınla Paylaş</Text>
          <Text style={styles.shareCardSubtitle}>
            Bugünkü su tüketimin ve sağlıklı bitkinle arkadaşlarına ilham ver.
          </Text>
          <TouchableOpacity
            style={styles.shareBtn}
            activeOpacity={0.8}
            onPress={handleShare}
          >
            <Text style={styles.shareBtnText}>📢 Arkadaşlarına Gönder</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
  },
  widgetCard: {
    flexDirection: 'row',
    backgroundColor: 'transparent',
    alignItems: 'center',
    position: 'relative',
    overflow: 'visible',
    paddingVertical: 4,
  },
  dropletLayer: {
    position: 'absolute',
    top: -4,
    left: 48,
    zIndex: 10,
  },
  svgWrapper: {
    width: 96,
    height: 106,
    backgroundColor: THEME.colors.living.container,
    borderRadius: THEME.radii.container,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    flexShrink: 0,
  },
  infoCol: {
    flex: 1,
    flexShrink: 1,
    marginLeft: 12,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 4,
  },
  stageTitle: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  healthTag: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.living.border,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radii.pill,
    flexShrink: 0,
  },
  healthTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.living.text,
  },
  stageDesc: {
    fontSize: 12,
    fontWeight: '500',
    color: THEME.colors.living.text,
    marginBottom: 8,
    lineHeight: 16,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  progressTrack: {
    flex: 1,
    height: 10,
    backgroundColor: THEME.colors.living.track,
    borderRadius: THEME.radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: THEME.colors.living.fill,
    borderRadius: THEME.radii.pill,
  },
  percentText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.colors.living.accent,
    minWidth: 34,
    textAlign: 'right',
  },
  intakeSummaryText: {
    fontSize: 12,
    fontWeight: '500',
    color: THEME.colors.textSecondary,
  },
  boldText: {
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  shareCardBox: {
    marginTop: 10,
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.living.border,
    borderRadius: THEME.radii.container,
    padding: 12,
    alignItems: 'center',
  },
  shareCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.living.text,
    marginBottom: 3,
  },
  shareCardSubtitle: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 16,
  },
  shareBtn: {
    backgroundColor: THEME.colors.living.accent,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: THEME.radii.pill,
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
