import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import THEME from '../theme/theme';
import { useLanguage } from '../context/LanguageContext';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

export default function TimePickerModal({
  visible,
  initialTime = '09:00',
  title,
  onConfirm,
  onClose,
}) {
  const { t } = useLanguage();
  const resolvedTitle = title || t('time_picker_default_title');
  const [selectedHour, setSelectedHour] = useState('09');
  const [selectedMinute, setSelectedMinute] = useState('00');

  useEffect(() => {
    if (initialTime && initialTime.includes(':')) {
      const [h, m] = initialTime.split(':');
      setSelectedHour(h.padStart(2, '0'));
      const roundedMin = Math.round(parseInt(m || '0', 10) / 5) * 5;
      const minStr = String(Math.min(55, roundedMin)).padStart(2, '0');
      setSelectedMinute(MINUTES.includes(minStr) ? minStr : '00');
    }
  }, [initialTime, visible]);

  const handleSave = () => {
    const formatted = `${selectedHour}:${selectedMinute}`;
    onConfirm(formatted);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          {/* Başlık */}
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={2}>
              {resolvedTitle}
            </Text>
            <Text style={styles.selectedDisplay}>
              ⏰ {selectedHour}:{selectedMinute}
            </Text>
          </View>

          {/* Saat ve Dakika Seçim Izgarası */}
          <View style={styles.pickersContainer}>
            {/* Saat Sütunu */}
            <View style={styles.column}>
              <Text style={styles.columnHeader}>{t('time_picker_hour')}</Text>
              <ScrollView style={styles.scrollList} showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                  {HOURS.map((h) => {
                    const isSelected = selectedHour === h;
                    return (
                      <TouchableOpacity
                        key={h}
                        style={[styles.timeChip, isSelected && styles.timeChipSelected]}
                        onPress={() => setSelectedHour(h)}
                      >
                        <Text
                          style={[
                            styles.timeChipText,
                            isSelected && styles.timeChipTextSelected,
                          ]}
                        >
                          {h}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {/* Ayırıcı */}
            <View style={styles.divider} />

            {/* Dakika Sütunu */}
            <View style={styles.column}>
              <Text style={styles.columnHeader}>{t('time_picker_minute')}</Text>
              <ScrollView style={styles.scrollList} showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                  {MINUTES.map((m) => {
                    const isSelected = selectedMinute === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        style={[styles.timeChip, isSelected && styles.timeChipSelected]}
                        onPress={() => setSelectedMinute(m)}
                      >
                        <Text
                          style={[
                            styles.timeChipText,
                            isSelected && styles.timeChipTextSelected,
                          ]}
                        >
                          {m}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>
          </View>

          {/* Eylem Butonları */}
          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>{t('cancel')}</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.confirmBtn} onPress={handleSave}>
              <Text style={styles.confirmText}>{t('time_picker_confirm')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: THEME.colors.surface,
    borderRadius: THEME.radii.card,
    width: '100%',
    maxWidth: 380,
    maxHeight: '85%',
    padding: 20,
    elevation: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: THEME.colors.border,
    paddingBottom: 12,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.colors.textSecondary,
    marginBottom: 4,
    textAlign: 'center',
  },
  selectedDisplay: {
    fontSize: 28,
    fontWeight: '800',
    color: THEME.colors.primary,
    letterSpacing: 1,
  },
  pickersContainer: {
    flexDirection: 'row',
    height: 210,
    gap: 8,
  },
  column: {
    flex: 1,
    minWidth: 0,
  },
  columnHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.colors.textMuted,
    textAlign: 'center',
    marginBottom: 8,
  },
  scrollList: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    paddingBottom: 6,
  },
  timeChip: {
    width: 40,
    height: 36,
    borderRadius: 10,
    backgroundColor: THEME.colors.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeChipSelected: {
    backgroundColor: THEME.colors.primary,
    borderColor: THEME.colors.primary,
  },
  timeChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.colors.textPrimary,
  },
  timeChipTextSelected: {
    color: '#FFFFFF',
  },
  divider: {
    width: 1,
    backgroundColor: THEME.colors.border,
    marginVertical: 8,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: THEME.colors.border,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  cancelText: {
    color: THEME.colors.textMuted,
    fontWeight: '600',
    fontSize: 14,
  },
  confirmBtn: {
    backgroundColor: THEME.colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: THEME.radii.pill,
  },
  confirmText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
