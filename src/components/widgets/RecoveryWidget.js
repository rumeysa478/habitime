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
  Defs,
  LinearGradient,
  Stop,
  G,
  Text as SvgText,
} from 'react-native-svg';
import THEME from '../../theme/theme';
import { useLanguage } from '../../context/LanguageContext';

/**
 * İlaç/Sağlık Alışkanlığına Bağlı Yaşayan İyileşme Widget'ı (RecoveryWidget)
 */
export default function RecoveryWidget({
  dosesToday = 0,
  targetDoses = 2,
  health = 75,
  showShareCard = false,
  triggerBounce = false,
  onPress,
}) {
  const { t } = useLanguage();
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;

  const runReactionAnimation = () => {
    sparkleAnim.setValue(0);
    Animated.timing(sparkleAnim, {
      toValue: 1,
      duration: 700,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
      useNativeDriver: true,
    }).start();

    Animated.sequence([
      Animated.timing(bounceAnim, {
        toValue: 1.08,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(bounceAnim, {
        toValue: 1,
        friction: 4,
        tension: 45,
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    if (triggerBounce) {
      runReactionAnimation();
    }
  }, [triggerBounce]);

  const target = Math.max(1, Number(targetDoses) || 1);
  const current = Math.max(0, Number(dosesToday) || 0);
  const progressPercent = Math.min(100, Math.round((current / target) * 100));

  let stage = 1;
  let stageTitle = '🛌 Dinlenme Vakti';
  let stageDescription = 'İlaç dozunu alarak gücünü topla.';

  if (current >= target) {
    stage = 3;
    stageTitle = '🌟 Tamamen İyileşti!';
    stageDescription = 'Bugünün tüm dozları alındı, enerji zirvede!';
  } else if (current > 0) {
    stage = 2;
    stageTitle = '🩹 Güç Topluyor';
    stageDescription = 'İlaçlar etkisini gösteriyor, morali yüksek!';
  }

  const handleShare = async () => {
    try {
      await Share.share({
        message: `💊 Habitime İyileşme Takibim: Bugün ${current}/${target} doz ilacımı aldım! Maskot Sağlığım: %${health} 🌟 Sen de sağlığını ihmal etme!`,
      });
    } catch (e) {
      console.warn('Paylaşım hatası:', e);
    }
  };

  const sparkleTranslateY = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -30],
  });

  const sparkleOpacity = sparkleAnim.interpolate({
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
            { transform: [{ scale: bounceAnim }] },
          ]}
        >
          {/* İyileşme Işıltısı Katmanı */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.sparkleLayer,
              {
                opacity: sparkleOpacity,
                transform: [{ translateY: sparkleTranslateY }],
              },
            ]}
          >
            <Svg width="24" height="24" viewBox="0 0 28 28">
              <Rect x="11" y="2" width="6" height="24" rx="2" fill="#10B981" />
              <Rect x="2" y="11" width="24" height="6" rx="2" fill="#10B981" />
            </Svg>
          </Animated.View>

          {/* SVG Karakter Görünümü */}
          <View style={styles.svgWrapper}>
            <Svg width="92" height="100" viewBox="0 0 120 130">
              <Defs>
                <LinearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#FED7AA" />
                  <Stop offset="1" stopColor="#FDBA74" />
                </LinearGradient>
                <LinearGradient id="heroGrad" x1="0" y1="0" x2="1" y2="1">
                  <Stop offset="0" stopColor="#818CF8" />
                  <Stop offset="1" stopColor="#4F46E5" />
                </LinearGradient>
                <LinearGradient id="bedGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#E0E7FF" />
                  <Stop offset="1" stopColor="#C7D2FE" />
                </LinearGradient>
              </Defs>

              {stage === 1 && (
                <G>
                  <Rect x="15" y="75" width="90" height="40" rx="8" fill="url(#bedGrad)" />
                  <Rect x="20" y="55" width="40" height="25" rx="6" fill="#FFFFFF" />
                  <Circle cx="40" cy="62" r="18" fill="url(#skinGrad)" />
                  <Path d="M30 62 Q34 65 38 62" stroke="#451A03" strokeWidth="2" strokeLinecap="round" fill="none" />
                  <Path d="M42 62 Q46 65 50 62" stroke="#451A03" strokeWidth="2" strokeLinecap="round" fill="none" />
                  <Path d="M36 71 Q40 68 44 71" stroke="#451A03" strokeWidth="1.5" strokeLinecap="round" fill="none" />
                  <Rect x="30" y="44" width="20" height="8" rx="3" fill="#67E8F9" />
                  <Path d="M45 75 L105 75 C107 75, 107 105, 105 105 L45 105 Z" fill="#93C5FD" />
                  <SvgText x="78" y="44" fontSize="13" fontWeight="bold" fill="#64748B">
                    Zzz
                  </SvgText>
                </G>
              )}

              {stage === 2 && (
                <G>
                  <Path d="M42 68 C42 55, 78 55, 78 68 L76 105 L44 105 Z" fill="#A5B4FC" />
                  <Circle cx="60" cy="46" r="22" fill="url(#skinGrad)" />
                  <Circle cx="52" cy="45" r="3" fill="#1E1B4B" />
                  <Circle cx="68" cy="45" r="3" fill="#1E1B4B" />
                  <Path d="M53 54 Q60 61 67 54" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                  <Circle cx="46" cy="51" r="4" fill="#F87171" opacity="0.6" />
                  <Circle cx="74" cy="51" r="4" fill="#F87171" opacity="0.6" />
                  <G transform="rotate(15 60 28)">
                    <Rect x="50" y="24" width="20" height="8" rx="2" fill="#FDE047" />
                    <Circle cx="60" cy="28" r="1.5" fill="#B45309" />
                  </G>
                  <Path d="M44 75 Q32 80 38 90" stroke="url(#skinGrad)" strokeWidth="6" strokeLinecap="round" fill="none" />
                  <Path d="M76 75 Q88 80 82 90" stroke="url(#skinGrad)" strokeWidth="6" strokeLinecap="round" fill="none" />
                </G>
              )}

              {stage === 3 && (
                <G>
                  <Path d="M38 60 Q20 85 25 110 Q60 100 95 110 Q100 85 82 60 Z" fill="#EF4444" />
                  <Path d="M40 60 C40 48, 80 48, 80 60 L78 100 L42 100 Z" fill="url(#heroGrad)" />
                  <Path d="M60 68 L64 76 L58 76 L62 86 L54 78 L60 78 Z" fill="#FDE047" />
                  <Circle cx="60" cy="38" r="22" fill="url(#skinGrad)" />
                  <Path d="M50 36 Q54 30 58 36" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                  <Path d="M62 36 Q66 30 70 36" stroke="#1E1B4B" strokeWidth="2.5" strokeLinecap="round" fill="none" />
                  <Path d="M52 44 Q60 55 68 44 Z" fill="#DC2626" />
                  <Circle cx="46" cy="43" r="4" fill="#F87171" opacity="0.6" />
                  <Circle cx="74" cy="43" r="4" fill="#F87171" opacity="0.6" />
                  <Path d="M40 62 Q25 45 28 30" stroke="url(#skinGrad)" strokeWidth="7" strokeLinecap="round" fill="none" />
                  <Path d="M80 62 Q95 45 92 30" stroke="url(#skinGrad)" strokeWidth="7" strokeLinecap="round" fill="none" />
                  <Path d="M52 14 L55 20 L60 14 L65 20 L68 14 L67 24 L53 24 Z" fill="#FACC15" />
                  <Circle cx="18" cy="22" r="3" fill="#FACC15" />
                  <Circle cx="102" cy="22" r="3" fill="#FACC15" />
                </G>
              )}
            </Svg>
          </View>

          {/* İyileşme Detayları */}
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
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${progressPercent}%`,
                      backgroundColor: stage === 3 ? '#10B981' : '#6366F1',
                    },
                  ]}
                />
              </View>
              <Text style={styles.percentText}>%{progressPercent}</Text>
            </View>

            <Text style={styles.intakeSummaryText} numberOfLines={1}>
              💊 Bugün:{' '}
              <Text style={styles.boldText}>
                {current} / {target} Doz
              </Text>{' '}
              Alındı
            </Text>
          </View>
        </Animated.View>
      </TouchableOpacity>

      {/* Paylaşım Kartı / Özeti Modu */}
      {showShareCard && (
        <View style={styles.shareCardBox}>
          <Text style={styles.shareCardTitle}>💊 İyileşme Durumunu Paylaş</Text>
          <Text style={styles.shareCardSubtitle}>
            Bugünkü ilaç disiplinini ve maskotunun sağlığını arkadaşlarına göster.
          </Text>
          <TouchableOpacity
            style={styles.shareBtn}
            activeOpacity={0.8}
            onPress={handleShare}
          >
            <Text style={styles.shareBtnText}>📢 Arkadaşlarınla Paylaş</Text>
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
  sparkleLayer: {
    position: 'absolute',
    top: 4,
    left: 48,
    zIndex: 10,
  },
  svgWrapper: {
    width: 96,
    height: 106,
    backgroundColor: '#EDE9FE',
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
    borderColor: '#DDD6FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: THEME.radii.pill,
    flexShrink: 0,
  },
  healthTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#5B21B6',
  },
  stageDesc: {
    fontSize: 12,
    fontWeight: '500',
    color: '#5B21B6',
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
    backgroundColor: '#E0E7FF',
    borderRadius: THEME.radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: THEME.radii.pill,
  },
  percentText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#4F46E5',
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
    borderColor: '#DDD6FE',
    borderRadius: THEME.radii.container,
    padding: 12,
    alignItems: 'center',
  },
  shareCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6D28D9',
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
    backgroundColor: '#6366F1',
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
