import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import {
  getUserProfile,
  updateUserProfile,
  calculateRecommendedWater,
} from '../services/userService';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

const AVATARS = ['🌟', '💧', '🌿', '🚀', '🎯', '🌸', '⚡', '🧸', '🌊', '👑'];

export default function ProfileScreen({ navigation }) {
  const { language, setLanguage, t } = useLanguage();
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState('🌟');
  const [age, setAge] = useState('');
  const [height, setHeight] = useState('');
  const [weight, setWeight] = useState('');
  const [customLiters, setCustomLiters] = useState('2.5');
  const [friendCode, setFriendCode] = useState('');
  const [totalScore, setTotalScore] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    getUserProfile().then((p) => {
      if (p) {
        setUsername(p.username || '');
        setAvatar(p.avatar || '🌟');
        setAge(p.age ? String(p.age) : '');
        setHeight(p.height ? String(p.height) : '');
        setWeight(p.weight ? String(p.weight) : '');
        setCustomLiters(p.recommendedLiters ? String(p.recommendedLiters) : '2.5');
        setFriendCode(p.friendCode || '');
        setTotalScore(p.totalScore || 0);
      }
    });
  }, []);

  const recommendedWater = calculateRecommendedWater(weight, age, height);

  const handleApplyRecommended = () => {
    setCustomLiters(String(recommendedWater));
  };

  const handleSave = async () => {
    if (!username.trim()) {
      Alert.alert(t('profile_missing_info'), t('profile_enter_username'));
      return;
    }

    try {
      setIsSubmitting(true);
      await updateUserProfile({
        username: username.trim(),
        avatar,
        age: age ? parseInt(age, 10) : null,
        height: height ? parseFloat(height) : null,
        weight: weight ? parseFloat(weight) : null,
        recommendedLiters: parseFloat(customLiters) || 2.5,
      });

      Alert.alert(t('profile_saved_title'), t('profile_saved_msg'), [
        { text: t('common_ok'), onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert(t('common_error'), t('profile_save_error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Avatar Seçimi */}
        <View style={styles.avatarSection}>
          <View style={styles.currentAvatarCircle}>
            <Text style={styles.currentAvatarText}>{avatar}</Text>
          </View>
          <Text style={styles.avatarHint}>{t('profile_avatar_hint')}</Text>

          <View style={styles.avatarsRow}>
            {AVATARS.map((av) => (
              <TouchableOpacity
                key={av}
                style={[styles.avatarChoice, avatar === av && styles.avatarChoiceSelected]}
                onPress={() => setAvatar(av)}
              >
                <Text style={styles.avatarChoiceText}>{av}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Dil Seçimi */}
        <View style={styles.sectionCard}>
          <Text style={styles.label}>🌐 {t('common_language')}</Text>
          <View style={styles.langRow}>
            <TouchableOpacity
              style={[styles.langBtn, language === 'tr' && styles.langBtnActive]}
              onPress={() => setLanguage('tr')}
            >
              <Text style={[styles.langBtnText, language === 'tr' && styles.langBtnTextActive]}>
                🇹🇷 {t('common_turkish')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.langBtn, language === 'en' && styles.langBtnActive]}
              onPress={() => setLanguage('en')}
            >
              <Text style={[styles.langBtnText, language === 'en' && styles.langBtnTextActive]}>
                🇬🇧 {t('common_english')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Kullanıcı Adı */}
        <View style={styles.sectionCard}>
          <Text style={styles.label}>{t('profile_username_label')}</Text>
          <TextInput
            style={styles.input}
            value={username}
            onChangeText={setUsername}
            placeholder={t('profile_username_placeholder')}
            placeholderTextColor={THEME.colors.textMuted}
            maxLength={30}
          />
        </View>

        {/* Arkadaş Kodu & Puan Bilgisi */}
        <View style={styles.infoCardsRow}>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>{t('profile_friend_code')}</Text>
            <Text style={styles.infoValue} numberOfLines={1} adjustsFontSizeToFit>
              {friendCode || '—'}
            </Text>
          </View>
          <View style={styles.infoCard}>
            <Text style={styles.infoLabel}>{t('profile_total_score')}</Text>
            <Text style={styles.infoValueScore} numberOfLines={1} adjustsFontSizeToFit>
              🪙 {totalScore}
            </Text>
          </View>
        </View>

        {/* Kişisel Bilgiler */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t('profile_personal_info_title')}</Text>
          <Text style={styles.sectionSubtitle}>
            {t('profile_personal_info_sub')}
          </Text>

          <View style={styles.rowInputs}>
            <View style={styles.smallInputGroup}>
              <Text style={styles.smallLabel}>{t('profile_age')}</Text>
              <TextInput
                style={styles.smallInput}
                value={age}
                onChangeText={(t) => setAge(t.replace(/[^0-9]/g, ''))}
                placeholder="25"
                placeholderTextColor={THEME.colors.textMuted}
                keyboardType="numeric"
                maxLength={3}
              />
            </View>

            <View style={styles.smallInputGroup}>
              <Text style={styles.smallLabel}>{t('profile_height')}</Text>
              <TextInput
                style={styles.smallInput}
                value={height}
                onChangeText={(t) => setHeight(t.replace(/[^0-9]/g, ''))}
                placeholder="175"
                placeholderTextColor={THEME.colors.textMuted}
                keyboardType="numeric"
                maxLength={3}
              />
            </View>

            <View style={styles.smallInputGroup}>
              <Text style={styles.smallLabel}>{t('profile_weight')}</Text>
              <TextInput
                style={styles.smallInput}
                value={weight}
                onChangeText={(t) => setWeight(t.replace(/[^0-9.]/g, ''))}
                placeholder="70"
                placeholderTextColor={THEME.colors.textMuted}
                keyboardType="numeric"
                maxLength={4}
              />
            </View>
          </View>

          <View style={styles.calcBox}>
            <View style={styles.calcLeft}>
              <Text style={styles.calcTitle}>{t('profile_recommended_water')}</Text>
              <Text style={styles.calcReference}>
                {t('profile_recommended_ref')}
              </Text>
            </View>
            <View style={styles.calcRight}>
              <Text style={styles.calcValue}>{recommendedWater} L</Text>
              <TouchableOpacity
                style={styles.applyBtn}
                onPress={handleApplyRecommended}
              >
                <Text style={styles.applyBtnText}>{t('profile_apply')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Günlük Hedef Litre */}
        <View style={styles.sectionCard}>
          <Text style={styles.label}>{t('profile_daily_water_label')}</Text>
          <Text style={styles.helperText}>
            {t('profile_daily_water_helper')}
          </Text>

          <View style={styles.litersInputRow}>
            <TextInput
              style={styles.litersInput}
              value={customLiters}
              onChangeText={(t) => setCustomLiters(t.replace(/[^0-9.]/g, ''))}
              keyboardType="numeric"
              maxLength={4}
            />
            <Text style={styles.litersSuffix}>{t('profile_liters_suffix')}</Text>
          </View>
        </View>

        {/* Kaydet Butonu */}
        <TouchableOpacity
          style={[styles.saveButton, isSubmitting && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={isSubmitting}
        >
          <Text style={styles.saveButtonText}>
            {isSubmitting ? t('profile_saving') : t('profile_save_btn')}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.colors.canvas,
  },
  scrollContent: {
    padding: THEME.spacing.gutter,
    paddingBottom: 40,
  },
  avatarSection: {
    alignItems: 'center',
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.card,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.card,
  },
  currentAvatarCircle: {
    width: 78,
    height: 78,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.primaryLight,
    borderWidth: 2,
    borderColor: THEME.colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  currentAvatarText: {
    fontSize: 40,
  },
  avatarHint: {
    fontSize: 13,
    color: THEME.colors.textPrimary,
    marginBottom: 12,
    fontWeight: '700',
  },
  avatarsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  avatarChoice: {
    width: 42,
    height: 42,
    borderRadius: THEME.radii.pill,
    backgroundColor: THEME.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  avatarChoiceSelected: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primaryLight,
  },
  avatarChoiceText: {
    fontSize: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginBottom: 6,
  },
  helperText: {
    fontSize: 12,
    color: THEME.colors.textMuted,
    marginBottom: 10,
    lineHeight: 17,
  },
  input: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  infoCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  infoCard: {
    flex: 1,
    backgroundColor: THEME.colors.surface,
    padding: 14,
    borderRadius: THEME.radii.container,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.card,
  },
  infoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textMuted,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.primary,
    marginTop: 4,
  },
  infoValueScore: {
    fontSize: 16,
    fontWeight: '800',
    color: THEME.colors.status.warningText,
    marginTop: 4,
  },
  sectionCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.card,
    padding: THEME.spacing.cardPadding,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    ...THEME.shadows.card,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: THEME.colors.textMuted,
    lineHeight: 17,
    marginBottom: 14,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  smallInputGroup: {
    flex: 1,
    minWidth: 0,
  },
  smallLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    marginBottom: 4,
  },
  smallInput: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.input,
    paddingHorizontal: 8,
    paddingVertical: 9,
    fontSize: 14,
    color: THEME.colors.textPrimary,
    textAlign: 'center',
    fontWeight: '700',
  },
  calcBox: {
    backgroundColor: THEME.colors.living.card,
    borderWidth: 1,
    borderColor: THEME.colors.living.border,
    borderRadius: THEME.radii.container,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  calcLeft: {
    flex: 1,
    flexShrink: 1,
  },
  calcTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.living.text,
  },
  calcReference: {
    fontSize: 11,
    color: THEME.colors.living.accent,
    marginTop: 2,
  },
  calcRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  calcValue: {
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.living.text,
  },
  applyBtn: {
    backgroundColor: THEME.colors.living.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: THEME.radii.pill,
    marginTop: 4,
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  litersInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  litersInput: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 18,
    fontWeight: '800',
    color: THEME.colors.primary,
    width: 100,
    textAlign: 'center',
  },
  litersSuffix: {
    fontSize: 14,
    color: THEME.colors.textSecondary,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: THEME.colors.primary,
    borderRadius: THEME.radii.pill,
    paddingVertical: 15,
    alignItems: 'center',
    elevation: 2,
    marginTop: 4,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  langRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  langBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: THEME.radii.md,
    borderWidth: 1.5,
    borderColor: THEME.colors.border,
    backgroundColor: THEME.colors.canvas,
    alignItems: 'center',
  },
  langBtnActive: {
    borderColor: THEME.colors.primary,
    backgroundColor: THEME.colors.primary + '15',
  },
  langBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  langBtnTextActive: {
    color: THEME.colors.primary,
    fontWeight: '700',
  },
});
