import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Switch,
} from 'react-native';
import { updateHabit, DEFAULT_DAYS_CONFIG } from '../services/storage';
import TimePickerModal from '../components/TimePickerModal';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

const PRESET_INTERVALS = [15, 30, 45, 60, 120, 180];
const PRESET_TARGETS = [1.5, 2.0, 2.5, 3.0, 3.5];
const PRESET_PORTIONS = [0.2, 0.25, 0.33, 0.5];
const PRESET_MED_TIMES = ['08:00', '12:00', '18:00', '21:00'];

const DAY_LABEL_KEYS = {
  monday: 'day_monday',
  tuesday: 'day_tuesday',
  wednesday: 'day_wednesday',
  thursday: 'day_thursday',
  friday: 'day_friday',
  saturday: 'day_saturday',
  sunday: 'day_sunday',
};

export default function EditHabitScreen({ route, navigation }) {
  const { t } = useLanguage();
  const { habit } = route.params || {};
  const isMedication = habit?.type === 'medication';

  const [title, setTitle] = useState(habit?.title || '');
  const [intervalMinutes, setIntervalMinutes] = useState(
    (habit?.intervalMinutes || 60).toString()
  );
  const [dailyTargetLiters, setDailyTargetLiters] = useState(
    (habit?.dailyTargetLiters || 2.5).toString()
  );
  const [portionLiters, setPortionLiters] = useState(
    (habit?.portionLiters || 0.25).toString()
  );
  const [medicationTimes, setMedicationTimes] = useState(
    habit?.medicationTimes && habit.medicationTimes.length > 0
      ? habit.medicationTimes
      : ['09:00', '21:00']
  );

  const [daysConfig, setDaysConfig] = useState(
    habit?.daysConfig || DEFAULT_DAYS_CONFIG
  );

  const [isSubmitting, setIsSubmitting] = useState(false);

  const [pickerModal, setPickerModal] = useState({
    visible: false,
    dayKey: null,
    field: null,
    title: '',
    initialTime: '09:00',
    mode: 'dayHour',
  });

  const accentColor = isMedication ? THEME.colors.medication.actionBg : THEME.colors.primary;

  const openTimePicker = (dayKey, field) => {
    const currentVal =
      daysConfig[dayKey]?.[field] || (field === 'startHour' ? '09:00' : '23:00');
    const dayName = DAY_LABEL_KEYS[dayKey] ? t(DAY_LABEL_KEYS[dayKey]) : '';
    const fieldName = field === 'startHour' ? t('habit_start_hour') : t('habit_end_hour');
    setPickerModal({
      visible: true,
      dayKey,
      field,
      initialTime: currentVal,
      title: `${dayName} - ${fieldName}`,
      mode: 'dayHour',
    });
  };

  const openAddMedicationTimePicker = () => {
    setPickerModal({
      visible: true,
      dayKey: null,
      field: null,
      initialTime: '08:00',
      title: t('habit_add_med_time'),
      mode: 'medicationDose',
    });
  };

  const handleConfirmTime = (timeStr) => {
    if (pickerModal.mode === 'medicationDose') {
      if (!medicationTimes.includes(timeStr)) {
        setMedicationTimes((prev) => [...prev, timeStr].sort());
      }
    } else if (pickerModal.dayKey && pickerModal.field) {
      updateDaySetting(pickerModal.dayKey, pickerModal.field, timeStr);
    }
    setPickerModal((prev) => ({ ...prev, visible: false }));
  };

  const removeMedicationTime = (timeToRemove) => {
    if (medicationTimes.length <= 1) {
      Alert.alert(t('common_error'), t('habit_error_med_times'));
      return;
    }
    setMedicationTimes((prev) => prev.filter((t) => t !== timeToRemove));
  };

  const addPresetMedTime = (timeStr) => {
    if (!medicationTimes.includes(timeStr)) {
      setMedicationTimes((prev) => [...prev, timeStr].sort());
    }
  };

  const updateDaySetting = (dayKey, field, value) => {
    setDaysConfig((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        [field]: value,
      },
    }));
  };

  const applyHoursToAllDays = (sourceDayKey) => {
    const source = daysConfig[sourceDayKey];
    if (!source) return;

    const newConfig = {};
    Object.keys(daysConfig).forEach((key) => {
      newConfig[key] = {
        ...daysConfig[key],
        startHour: source.startHour,
        endHour: source.endHour,
      };
    });

    setDaysConfig(newConfig);
    Alert.alert(
      t('common_applied'),
      `${t(DAY_LABEL_KEYS[sourceDayKey])} saatleri (${source.startHour} - ${source.endHour}) haftanın tüm günlerine uygulandı.`
    );
  };

  const handleUpdate = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      Alert.alert(t('habit_error_title'), t('habit_error_name'));
      return;
    }

    if (isMedication) {
      if (!medicationTimes || medicationTimes.length === 0) {
        Alert.alert(t('habit_error_title'), t('habit_error_med_times'));
        return;
      }

      try {
        setIsSubmitting(true);
        await updateHabit({
          ...habit,
          title: trimmedTitle,
          type: 'medication',
          medicationTimes,
          targetDoses: medicationTimes.length,
          snoozeMinutes: 15,
          daysConfig,
        });

        Alert.alert(t('edit_updated_title'), t('edit_med_updated_msg'), [
          { text: t('ok'), onPress: () => navigation.goBack() },
        ]);
      } catch (error) {
        Alert.alert(t('common_error'), t('edit_error_msg'));
        console.error(error);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const minutes = parseInt(intervalMinutes, 10);
    if (isNaN(minutes) || minutes <= 0) {
      Alert.alert(t('edit_invalid_interval_title'), t('edit_invalid_interval_msg'));
      return;
    }

    const targetLiters = parseFloat(dailyTargetLiters);
    if (isNaN(targetLiters) || targetLiters <= 0) {
      Alert.alert(t('edit_invalid_target_title'), t('edit_invalid_target_msg'));
      return;
    }

    const portion = parseFloat(portionLiters) || 0.25;

    try {
      setIsSubmitting(true);
      await updateHabit({
        ...habit,
        title: trimmedTitle,
        type: 'water',
        intervalMinutes: minutes,
        dailyTargetLiters: targetLiters,
        portionLiters: portion,
        snoozeMinutes: 30,
        daysConfig,
      });

      Alert.alert(t('edit_updated_title'), t('edit_water_updated_msg'), [
        { text: t('ok'), onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Alert.alert(t('common_error'), t('edit_error_msg'));
      console.error(error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Alışkanlık Türü Rozeti */}
        <View style={styles.typeBadgeRow}>
          <View style={[styles.typeBadge, isMedication ? styles.typeBadgeMed : styles.typeBadgeWater]}>
            <Text style={[styles.typeBadgeText, isMedication ? styles.typeBadgeTextMed : styles.typeBadgeTextWater]}>
              {isMedication ? t('edit_badge_med') : t('edit_badge_water')}
            </Text>
          </View>
        </View>

        {/* Alışkanlık / İlaç Adı */}
        <View style={styles.sectionCard}>
          <Text style={styles.label}>
            {isMedication ? `💊 ${t('habit_name_label')}` : `📝 ${t('habit_name_label')}`}
          </Text>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            maxLength={60}
            placeholderTextColor={THEME.colors.textMuted}
          />
        </View>

        {/* ================= SU ALANLARI ================= */}
        {!isMedication && (
          <>
            <View style={styles.sectionCard}>
              <Text style={styles.label}>💧 Günlük Su Hedefi (Litre)</Text>
              <Text style={styles.helperText}>
                Günlük hedef litre dolduğunda alışkanlık tamamlandı olarak işaretlenir.
              </Text>

              <View style={styles.chipsRow}>
                {PRESET_TARGETS.map((target) => {
                  const isSelected = dailyTargetLiters === target.toString();
                  return (
                    <TouchableOpacity
                      key={target}
                      style={[
                        styles.chipButton,
                        isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                      ]}
                      onPress={() => setDailyTargetLiters(target.toString())}
                    >
                      <Text
                        style={[
                          styles.chipButtonText,
                          isSelected && styles.chipButtonTextActive,
                        ]}
                      >
                        {target} L
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.customInputRow}>
                <TextInput
                  style={styles.customInput}
                  keyboardType="numeric"
                  value={dailyTargetLiters}
                  onChangeText={(t) => setDailyTargetLiters(t.replace(/[^0-9.]/g, ''))}
                />
                <Text style={styles.suffixText}>Litre / gün</Text>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.label}>🥛 Tek Seferlik Bardak Miktarı</Text>
              <View style={styles.chipsRow}>
                {PRESET_PORTIONS.map((portion) => {
                  const isSelected = portionLiters === portion.toString();
                  return (
                    <TouchableOpacity
                      key={portion}
                      style={[
                        styles.chipButton,
                        isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                      ]}
                      onPress={() => setPortionLiters(portion.toString())}
                    >
                      <Text
                        style={[
                          styles.chipButtonText,
                          isSelected && styles.chipButtonTextActive,
                        ]}
                      >
                        {portion * 1000} ml
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.label}>⏱️ Hatırlatma Sıklığı</Text>
              <View style={styles.chipsRow}>
                {PRESET_INTERVALS.map((mins) => {
                  const isSelected = intervalMinutes === mins.toString();
                  return (
                    <TouchableOpacity
                      key={mins}
                      style={[
                        styles.chipButton,
                        isSelected && { backgroundColor: accentColor, borderColor: accentColor },
                      ]}
                      onPress={() => setIntervalMinutes(mins.toString())}
                    >
                      <Text
                        style={[
                          styles.chipButtonText,
                          isSelected && styles.chipButtonTextActive,
                        ]}
                      >
                        {mins >= 60 ? `${mins / 60} saat` : `${mins} dk`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionHeaderLabel}>📅 Haftalık Aktif Saatler</Text>
                <TouchableOpacity
                  style={styles.applyAllBtn}
                  onPress={() => applyHoursToAllDays('monday')}
                >
                  <Text style={styles.applyAllBtnText}>Tüm Günlere Uygula</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.helperText}>
                Uygulama bu saatler dışında uyku modunda kalır ve alarm çalmaz.
              </Text>

              {Object.keys(daysConfig).map((dayKey) => {
                const day = daysConfig[dayKey];
                return (
                  <View key={dayKey} style={styles.dayCard}>
                    <View style={styles.dayHeader}>
                      <Text style={styles.dayName}>{t(DAY_LABEL_KEYS[dayKey])}</Text>
                      <View style={styles.switchRow}>
                        <Text style={day.active ? styles.activeStatus : styles.passiveStatus}>
                          {day.active ? t('common_active') : t('common_passive')}
                        </Text>
                        <Switch
                          value={day.active}
                          onValueChange={(val) => updateDaySetting(dayKey, 'active', val)}
                          trackColor={{ false: '#CBD5E1', true: '#7DD3FC' }}
                          thumbColor={day.active ? THEME.colors.primary : '#F1F5F9'}
                        />
                      </View>
                    </View>

                    {day.active && (
                      <View style={styles.hoursRow}>
                        <View style={styles.hourInputGroup}>
                          <Text style={styles.hourLabel}>Başla:</Text>
                          <TouchableOpacity
                            style={styles.timeSelectButton}
                            onPress={() => openTimePicker(dayKey, 'startHour')}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.timeSelectButtonText}>
                              ⏰ {day.startHour || '09:00'}
                            </Text>
                          </TouchableOpacity>
                        </View>

                        <View style={styles.hourInputGroup}>
                          <Text style={styles.hourLabel}>Bitir:</Text>
                          <TouchableOpacity
                            style={styles.timeSelectButton}
                            onPress={() => openTimePicker(dayKey, 'endHour')}
                            activeOpacity={0.7}
                          >
                            <Text style={styles.timeSelectButtonText}>
                              ⏰ {day.endHour || '23:00'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          </>
        )}

        {/* ================= İLAÇ ALANLARI ================= */}
        {isMedication && (
          <>
            <View style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionHeaderLabel}>⏰ İlaç Alınacak Saatler</Text>
                <TouchableOpacity
                  style={styles.addDoseButton}
                  onPress={openAddMedicationTimePicker}
                  activeOpacity={0.8}
                >
                  <Text style={styles.addDoseButtonText}>+ Saat Ekle</Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.helperText}>
                Günde {medicationTimes.length} doz planlandı. Seçilen saatlerdeki dozlar doğrulandığında günün ilaç hedefi tamamlanır.
              </Text>

              <View style={styles.dosePillsRow}>
                {medicationTimes.map((doseTime) => (
                  <View key={doseTime} style={styles.dosePill}>
                    <Text style={styles.dosePillText}>⏰ {doseTime}</Text>
                    <TouchableOpacity
                      onPress={() => removeMedicationTime(doseTime)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={styles.dosePillDelete}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              <Text style={styles.quickAddLabel}>Hızlı Ekle:</Text>
              <View style={styles.chipsRow}>
                {PRESET_MED_TIMES.map((timeStr) => {
                  const isAdded = medicationTimes.includes(timeStr);
                  return (
                    <TouchableOpacity
                      key={timeStr}
                      style={[
                        styles.chipButton,
                        isAdded && { backgroundColor: accentColor, borderColor: accentColor },
                      ]}
                      onPress={() => (isAdded ? removeMedicationTime(timeStr) : addPresetMedTime(timeStr))}
                    >
                      <Text
                        style={[
                          styles.chipButtonText,
                          isAdded && styles.chipButtonTextActive,
                        ]}
                      >
                        {isAdded ? `✓ ${timeStr}` : `+ ${timeStr}`}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.label}>📅 İlacın Alınacağı Günler</Text>
              <Text style={styles.helperText}>
                Haftanın hangi günlerinde bu ilacı alacağınızı belirleyin:
              </Text>

              <View style={styles.medDaysGrid}>
                {Object.keys(daysConfig).map((dayKey) => {
                  const day = daysConfig[dayKey];
                  return (
                    <TouchableOpacity
                      key={dayKey}
                      style={[
                        styles.medDayChip,
                        day.active && styles.medDayChipActive,
                      ]}
                      onPress={() => updateDaySetting(dayKey, 'active', !day.active)}
                    >
                      <Text
                        style={[
                          styles.medDayChipText,
                          day.active && styles.medDayChipTextActive,
                        ]}
                      >
                        {t(DAY_LABEL_KEYS[dayKey]).substring(0, 3)}
                      </Text>
                      <Text
                        style={[
                          styles.medDayStatusText,
                          day.active && styles.medDayStatusTextActive,
                        ]}
                      >
                        {day.active ? '✓' : '—'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.medSnoozeBanner}>
              <Text style={styles.medSnoozeTitle}>⏳ 15 Dakika Erteleme Kuralı</Text>
              <Text style={styles.medSnoozeText}>
                İlaç takibinde erteleme süresi sabit 15 dakikadır. En fazla 3 erteleme hakkı dolduğunda zorunlu mod başlar.
              </Text>
            </View>
          </>
        )}

        {/* Güncelle Butonu */}
        <TouchableOpacity
          style={[
            styles.saveButton,
            { backgroundColor: accentColor },
            isSubmitting && styles.saveButtonDisabled,
          ]}
          activeOpacity={0.85}
          onPress={handleUpdate}
          disabled={isSubmitting}
        >
          <Text style={styles.saveButtonText}>
            {isSubmitting ? t('common_saving') : t('edit_save_changes')}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <TimePickerModal
        visible={pickerModal.visible}
        initialTime={pickerModal.initialTime}
        title={pickerModal.title}
        onConfirm={handleConfirmTime}
        onClose={() => setPickerModal((prev) => ({ ...prev, visible: false }))}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: THEME.colors.canvas,
  },
  scrollContent: {
    padding: THEME.spacing.gutter,
    paddingBottom: 40,
  },
  typeBadgeRow: {
    marginBottom: 14,
    alignItems: 'flex-start',
  },
  typeBadge: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: THEME.radii.pill,
  },
  typeBadgeWater: {
    backgroundColor: THEME.colors.water.badgeBg,
  },
  typeBadgeMed: {
    backgroundColor: THEME.colors.medication.badgeBg,
  },
  typeBadgeText: {
    fontSize: 13,
    fontWeight: '800',
  },
  typeBadgeTextWater: {
    color: THEME.colors.water.badgeText,
  },
  typeBadgeTextMed: {
    color: THEME.colors.medication.badgeText,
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
  label: {
    fontSize: 15,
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
    paddingVertical: 11,
    fontSize: 15,
    color: THEME.colors.textPrimary,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  chipButton: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radii.pill,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  chipButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.colors.textSecondary,
  },
  chipButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  customInputRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  customInput: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.input,
    paddingHorizontal: 12,
    paddingVertical: 8,
    width: 90,
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
    textAlign: 'center',
  },
  suffixText: {
    fontSize: 13,
    color: THEME.colors.textSecondary,
    fontWeight: '600',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  sectionHeaderLabel: {
    flex: 1,
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '800',
    color: THEME.colors.textPrimary,
  },
  applyAllBtn: {
    backgroundColor: THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: THEME.radii.pill,
    flexShrink: 0,
  },
  applyAllBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  dayCard: {
    backgroundColor: THEME.colors.surfaceMuted,
    borderRadius: THEME.radii.input,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: THEME.colors.border,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dayName: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  activeStatus: {
    fontSize: 11,
    color: THEME.colors.status.successText,
    fontWeight: '700',
  },
  passiveStatus: {
    fontSize: 11,
    color: THEME.colors.textMuted,
    fontWeight: '600',
  },
  hoursRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
    gap: 10,
  },
  hourInputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hourLabel: {
    fontSize: 12,
    color: THEME.colors.textSecondary,
    fontWeight: '600',
  },
  timeSelectButton: {
    backgroundColor: THEME.colors.surface,
    borderWidth: 1,
    borderColor: THEME.colors.borderStrong,
    borderRadius: THEME.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 82,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeSelectButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.primary,
  },
  addDoseButton: {
    backgroundColor: THEME.colors.medication.badgeBg,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: THEME.radii.pill,
    flexShrink: 0,
  },
  addDoseButtonText: {
    color: THEME.colors.medication.badgeText,
    fontSize: 12,
    fontWeight: '700',
  },
  dosePillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
    marginTop: 4,
  },
  dosePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.colors.medication.card,
    borderWidth: 1,
    borderColor: THEME.colors.medication.border,
    borderRadius: THEME.radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
  },
  dosePillText: {
    color: THEME.colors.medication.text,
    fontSize: 13,
    fontWeight: '700',
  },
  dosePillDelete: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '800',
  },
  quickAddLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.colors.textMuted,
    marginBottom: 6,
    marginTop: 4,
  },
  medDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  medDayChip: {
    flex: 1,
    minWidth: 38,
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    borderRadius: THEME.radii.input,
    paddingVertical: 8,
    alignItems: 'center',
  },
  medDayChipActive: {
    backgroundColor: THEME.colors.medication.badgeBg,
    borderColor: THEME.colors.medication.actionBg,
  },
  medDayChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textMuted,
  },
  medDayChipTextActive: {
    color: THEME.colors.medication.text,
  },
  medDayStatusText: {
    fontSize: 11,
    color: THEME.colors.textMuted,
    marginTop: 2,
    fontWeight: '700',
  },
  medDayStatusTextActive: {
    color: THEME.colors.medication.actionBg,
  },
  medSnoozeBanner: {
    backgroundColor: THEME.colors.status.warningBg,
    borderWidth: 1,
    borderColor: THEME.colors.status.warningBorder,
    borderRadius: THEME.radii.container,
    padding: 14,
    marginBottom: 14,
  },
  medSnoozeTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.colors.status.warningText,
    marginBottom: 4,
  },
  medSnoozeText: {
    fontSize: 12,
    color: THEME.colors.status.warningText,
    lineHeight: 17,
  },
  saveButton: {
    borderRadius: THEME.radii.pill,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    marginBottom: 20,
    elevation: 2,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
