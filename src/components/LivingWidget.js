import React, { useState } from 'react';
import { StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { getWidgetStage } from '../data/widgetThemes';
import PlantWidget from './widgets/PlantWidget';
import RecoveryWidget from './widgets/RecoveryWidget';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

export default function LivingWidget({
  activeWidgetId = 'flower_tier_1',
  healthPercent = 50,
  progressPercent = 0,
  totalIntake = 0,
  targetIntake = 2.5,
  dosesToday = 0,
  targetDoses = 2,
  triggerReaction = false,
  onOpenShop,
  onQuickWater,
}) {
  const { t } = useLanguage();
  const { tier, healthPercent: percent } = getWidgetStage(
    activeWidgetId,
    healthPercent
  );

  const isWaterTheme = tier?.themeType === 'water';
  const [showShare, setShowShare] = useState(false);

  return (
    <View style={[styles.card, isWaterTheme ? styles.waterCard : styles.healthCard]}>
      {/* Üst Başlık ve Aksiyon Rozetleri */}
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.headerTitle} numberOfLines={1} ellipsizeMode="tail">
            {isWaterTheme ? t('widget_living_flower') : t('widget_healing_mascot')}
          </Text>
          <View style={[styles.tierBadge, isWaterTheme ? styles.waterBadge : styles.healthBadge]}>
            <Text
              style={[styles.tierBadgeText, isWaterTheme ? styles.waterBadgeText : styles.healthBadgeText]}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {tier.name}
            </Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.headerPillBtn}
            onPress={() => setShowShare(!showShare)}
            activeOpacity={0.75}
          >
            <Text style={styles.headerPillBtnText} numberOfLines={1}>
              {showShare ? t('widget_close') : t('widget_share')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.headerPillBtn}
            onPress={onOpenShop}
            activeOpacity={0.75}
          >
            <Text style={styles.headerPillBtnText} numberOfLines={1}>
              {t('widget_shop')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Özel Tasarım Canlı SVG Widget */}
      {isWaterTheme ? (
        <PlantWidget
          progressPercent={progressPercent}
          health={percent}
          totalIntake={totalIntake}
          targetIntake={targetIntake}
          showShareCard={showShare}
          triggerBounce={triggerReaction}
          onPress={onQuickWater}
        />
      ) : (
        <RecoveryWidget
          dosesToday={dosesToday}
          targetDoses={targetDoses}
          health={percent}
          showShareCard={showShare}
          triggerBounce={triggerReaction}
          onPress={onQuickWater}
        />
      )}

      {/* Alt Hızlı Aksiyon */}
      {onQuickWater && (
        <TouchableOpacity
          style={[
            styles.quickActionBtn,
            isWaterTheme ? styles.waterActionBtn : styles.healthActionBtn,
          ]}
          onPress={onQuickWater}
          activeOpacity={0.85}
        >
          <Text style={styles.quickActionText} numberOfLines={1} adjustsFontSizeToFit>
            {isWaterTheme
              ? t('widget_water_action')
              : t('widget_med_action')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: THEME.radii.card,
    padding: 16,
    marginHorizontal: THEME.spacing.gutter,
    marginTop: 8,
    marginBottom: 14,
    borderWidth: 1,
    ...THEME.shadows.card,
  },
  waterCard: {
    backgroundColor: THEME.colors.living.card,
    borderColor: THEME.colors.living.border,
  },
  healthCard: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    flex: 1,
    flexShrink: 1,
    gap: 6,
    minWidth: 150,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    flexShrink: 1,
  },
  tierBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: THEME.radii.pill,
    maxWidth: 160,
  },
  waterBadge: {
    backgroundColor: THEME.colors.living.container,
  },
  healthBadge: {
    backgroundColor: '#EDE9FE',
  },
  tierBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  waterBadgeText: {
    color: THEME.colors.living.text,
  },
  healthBadgeText: {
    color: '#5B21B6',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  headerPillBtn: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radii.pill,
  },
  headerPillBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
  },
  quickActionBtn: {
    marginTop: 8,
    borderRadius: THEME.radii.pill,
    height: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  waterActionBtn: {
    backgroundColor: THEME.colors.living.fill,
  },
  healthActionBtn: {
    backgroundColor: '#6366F1',
  },
  quickActionText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
