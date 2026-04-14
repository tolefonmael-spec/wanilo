import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

interface DatePickerProps {
  label: string;
  value: string; // format: DD/MM/YYYY
  onChange: (val: string) => void;
  error?: string;
  maxYear?: number;
  minYear?: number;
}

const MONTHS = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];

export const DatePicker: React.FC<DatePickerProps> = ({
  label, value, onChange, error, maxYear, minYear }) => {
  const [open, setOpen] = useState(false);
  const currentYear = new Date().getFullYear();
  const max = maxYear ?? currentYear;
  const min = minYear ?? 1940;

  // Parse value
  const parts = value ? value.split('/') : [];
  const [day, setDay] = useState(parts[0] ? parseInt(parts[0]) : 1);
  const [month, setMonth] = useState(parts[1] ? parseInt(parts[1]) : 1);
  const [year, setYear] = useState(parts[2] ? parseInt(parts[2]) : max - 25);

  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const years = Array.from({ length: max - min + 1 }, (_, i) => max - i);

  const confirm = () => {
    const d = String(day).padStart(2, '0');
    const m = String(month).padStart(2, '0');
    onChange(`${d}/${m}/${year}`);
    setOpen(false);
  };

  return (
    <View style={s.container}>
      <Text style={s.label}>{label}</Text>
      <TouchableOpacity style={[s.trigger, error && s.triggerError]} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <Ionicons name="calendar-outline" size={18} color={value ? Colors.primary : Colors.gray400} style={{ marginRight: 8 }} />
        <Text style={[s.triggerText, !value && s.placeholder]}>
          {value || 'Sélectionner une date'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={Colors.gray400} />
      </TouchableOpacity>
      {error && <Text style={s.error}>{error}</Text>}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Sélectionner la date</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            <View style={s.columns}>
              {/* Jours */}
              <View style={s.col}>
                <Text style={s.colTitle}>Jour</Text>
                <ScrollView style={s.colScroll} showsVerticalScrollIndicator={false}>
                  {days.map((d) => (
                    <TouchableOpacity key={d} style={[s.item, day === d && s.itemActive]} onPress={() => setDay(d)}>
                      <Text style={[s.itemText, day === d && s.itemTextActive]}>{String(d).padStart(2, '0')}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Mois */}
              <View style={[s.col, { flex: 2 }]}>
                <Text style={s.colTitle}>Mois</Text>
                <ScrollView style={s.colScroll} showsVerticalScrollIndicator={false}>
                  {months.map((m) => (
                    <TouchableOpacity key={m} style={[s.item, month === m && s.itemActive]} onPress={() => setMonth(m)}>
                      <Text style={[s.itemText, month === m && s.itemTextActive]}>{MONTHS[m - 1]}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Années */}
              <View style={s.col}>
                <Text style={s.colTitle}>Année</Text>
                <ScrollView style={s.colScroll} showsVerticalScrollIndicator={false}>
                  {years.map((y) => (
                    <TouchableOpacity key={y} style={[s.item, year === y && s.itemActive]} onPress={() => setYear(y)}>
                      <Text style={[s.itemText, year === y && s.itemTextActive]}>{y}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            <TouchableOpacity style={s.confirmBtn} onPress={confirm} activeOpacity={0.85}>
              <Text style={s.confirmText}>Confirmer</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const s = StyleSheet.create({
  container: { marginBottom: Spacing.base },
  label: { fontSize: Typography.fontSize.sm, fontWeight: '500', color: Colors.textSecondary, marginBottom: 6 },
  trigger: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.gray50, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 52 },
  triggerError: { borderColor: Colors.error },
  triggerText: { flex: 1, fontSize: Typography.fontSize.base, color: Colors.textPrimary },
  placeholder: { color: Colors.gray400 },
  error: { fontSize: Typography.fontSize.xs, color: Colors.error, marginTop: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Spacing.xl, paddingBottom: 40 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  sheetTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  columns: { flexDirection: 'row', height: 200 },
  col: { flex: 1 },
  colTitle: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', textAlign: 'center', marginBottom: 6 },
  colScroll: { flex: 1 },
  item: { paddingVertical: 8, paddingHorizontal: 6, borderRadius: BorderRadius.sm, alignItems: 'center' },
  itemActive: { backgroundColor: Colors.primary },
  itemText: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary },
  itemTextActive: { color: Colors.white, fontWeight: '700' },
  confirmBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.lg },
  confirmText: { color: Colors.white, fontWeight: '700', fontSize: Typography.fontSize.base } });
