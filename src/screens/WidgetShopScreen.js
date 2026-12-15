import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  FlatList,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { WIDGET_THEMES } from '../data/widgetThemes';
import {
  getUserProfile,
  unlockWidget,
  setActiveWidget,
} from '../services/userService';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

export default function WidgetShopScreen() {
  const { t } = useLanguage();
  const [profile, setProfile] = useState(null);

  const loadData = async () => {
    try {
      const p = await getUserProfile();
      setProfile(p);
    } catch (e) {
      console.error('Widget mağazası yüklenemedi:', e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSelectOrUnlock = async (tier) => {
    const isUnlocked =
      tier.cost === 0 || (profile?.unlockedWidgets || []).includes(tier.id);
    const isActive = profile?.activeWidgetId === tier.id;

    if (isActive) return;

    if (isUnlocked) {
      const updated = await setActiveWidget(tier.id);
      setProfile(updated);
      Alert.alert(t('common_success'), t('shop_mascot_activated', { name: tier.name }));
    } else {
      Alert.alert(
        t('shop_unlock_title'),
        t('shop_unlock_msg', { name: tier.name, cost: tier.cost, score: profile?.totalScore || 0 }),
        [
          { text: t('cancel'), style: 'cancel' },
          {
            text: t('shop_unlock_btn'),
            onPress: async () => {
              try {
                const updated = await unlockWidget(tier.id, tier.cost);
                setProfile(updated);
                Alert.alert(
                  t('shop_congrats_title'),
                  t('shop_congrats_msg', { name: tier.name })
                );
              } catch (e) {
                Alert.alert(t('shop_action_failed'), e.message);
              }
            },
          },
        ]
      );
    }
  };

  const renderTierCard = ({ item }) => {
    const isUnlocked =
      item.cost === 0 || (profile?.unlockedWidgets || []).includes(item.id);
    const isActive = profile?.activeWidgetId === item.id;
    const isWater = item.themeType === 'water';

    return (
      <View style={[styles.card, isActive && styles.cardActive]}>
        <View style={styles.cardHeader}>
          <View style={styles.titleGroup}>
            <Text style={styles.tierName} numberOfLines={2}>
              {item.name}
            </Text>
            <Text style={[styles.tierType, isWater ? styles.tierTypeWater : styles.tierTypeHealth]}>
              {isWater ? t('shop_category_water') : t('shop_category_med')}
            </Text>
          </View>

          {item.cost > 0 && !isUnlocked && (
            <View style={styles.costBadge}>
              <Text style={styles.costText}>🪙 {item.cost} Puan</Text>
            </View>
          )}
        </View>

        <Text style={styles.description}>{item.description}</Text>

        {/* Evreler Önizleme Şeridi */}
        <View style={styles.stagesStrip}>
          {item.stages.map((stage, idx) => (
            <View key={idx} style={styles.stagePreviewItem}>
              <Text style={styles.stageIcon}>{stage.icon}</Text>
              <Text style={styles.stageName} numberOfLines={2} ellipsizeMode="tail">
                {stage.label}
              </Text>
            </View>
          ))}
        </View>

        {/* Eylem Butonu */}
        <TouchableOpacity
          style={[
            styles.actionBtn,
            isActive && styles.activeBtn,
            !isUnlocked && styles.unlockBtn,
          ]}
          onPress={() => handleSelectOrUnlock(item)}
          activeOpacity={0.85}
        >
          <Text
            style={[
              styles.actionBtnText,
              isActive && styles.activeBtnText,
              !isUnlocked && styles.unlockBtnText,
            ]}
          >
            {isActive
              ? t('shop_active_mascot_btn')
              : isUnlocked
              ? t('shop_use_btn')
              : t('shop_unlock_cost_btn', { cost: item.cost })}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Üst Bakiye Başlığı */}
      <View style={styles.balanceHeader}>
        <View style={styles.balanceLeft}>
          <Text style={styles.balanceLabel}>{t('shop_total_points')}</Text>
          <Text style={styles.balanceAmount}>{t('shop_points_value', { score: profile?.totalScore || 0 })}</Text>
        </View>
        <Text style={styles.balanceHint}>
          {t('shop_balance_hint')}
        </Text>
      </View>

      <FlatList
        data={WIDGET_THEMES}
        keyExtractor={(item) => item.id}
        renderItem={renderTierCard}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.canvas,
  },
  balanceHeader: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  balanceLeft: {
    flex: 1,
    flexShrink: 1,
  },
  balanceLabel: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  balanceAmount: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginTop: 2,
  },
  balanceHint: {
    color: '#CBD5E1',
    fontSize: 11,
    flexShrink: 1,
    maxWidth: 165,
    textAlign: 'right',
    lineHeight: 16,
  },
  listContent: {
    padding: THEME.spacing.gutter,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.card,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.card,
  },
  cardActive: {
    borderColor: THEME.colors.living.accent,
    borderWidth: 2,
    backgroundColor: THEME.colors.living.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  titleGroup: {
    flex: 1,
    flexShrink: 1,
  },
  tierName: {
    fontSize: 17,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  tierType: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 3,
  },
  tierTypeWater: {
    color: THEME.colors.primary,
  },
  tierTypeHealth: {
    color: '#6366F1',
  },
  costBadge: {
    backgroundColor: THEME.colors.status.warningBg,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radii.pill,
    flexShrink: 0,
  },
  costText: {
    color: THEME.colors.status.warningText,
    fontSize: 12,
    fontWeight: '800',
  },
  description: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    marginBottom: 12,
    lineHeight: 18,
  },
  stagesStrip: {
    flexDirection: 'row',
    backgroundColor: THEME.colors.surfaceMuted,
    borderRadius: THEME.radii.container,
    padding: 10,
    marginBottom: 14,
    gap: 4,
    justifyContent: 'space-between',
  },
  stagePreviewItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  stageIcon: {
    fontSize: 22,
    marginBottom: 4,
  },
  stageName: {
    fontSize: 10,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 13,
  },
  actionBtn: {
    backgroundColor: THEME.colors.primaryLight,
    borderRadius: THEME.radii.pill,
    paddingVertical: 12,
    alignItems: 'center',
  },
  actionBtnText: {
    color: THEME.colors.primary,
    fontSize: 14,
    fontWeight: '800',
  },
  activeBtn: {
    backgroundColor: THEME.colors.living.accent,
  },
  activeBtnText: {
    color: '#FFFFFF',
  },
  unlockBtn: {
    backgroundColor: THEME.colors.primary,
  },
  unlockBtnText: {
    color: '#FFFFFF',
  },
});
