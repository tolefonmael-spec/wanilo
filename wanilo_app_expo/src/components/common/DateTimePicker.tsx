import React, { useState } from 'react';
import { View, Text, TouchableOpacity, Modal, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

interface DateTimePickerProps {
  label: string;
  value: string; // ISO string ou vide
  onChange: (isoString: string) => void;
  error?: string;
  minDate?: Date;
}

const MONTHS = ['Janv','Févr','Mars','Avr','Mai','Juin','Juil','Août','Sept','Oct','Nov','Déc'];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

function formatDisplay(iso: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const day = String(d.getDate()).padStart(2, '0');
    const month = MONTHS[d.getMonth()];
    const year = d.getFullYear();
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${day} ${month} ${year} à ${h}h${m}`;
  } catch { return iso; }
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  label, value, onChange, error, minDate }) => {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const min = minDate ?? now;

  const initDate = value ? new Date(value) : new Date(now.getTime() + 3600000);
  const [day, setDay] = useState(initDate.getDate());
  const [month, setMonth] = useState(initDate.getMonth() + 1);
  const [year, setYear] = useState(initDate.getFullYear());
  const [hour, setHour] = useState(initDate.getHours());
  const [minute, setMinute] = useState(Math.ceil(initDate.getMinutes() / 5) * 5 % 60);

  const currentYear = now.getFullYear();
  const days = Array.from({ length: 31 }, (_, i) => i + 1);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);
  const years = Array.from({ length: 3 }, (_, i) => currentYear + i);

  const confirm = () => {
    const d = new Date(year, month - 1, day, hour, minute, 0, 0);
    onChange(d.toISOString());
    setOpen(false);
  };

  return (
    <View style={s.container}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TouchableOpacity style={[s.trigger, error && s.triggerError]} onPress={() => setOpen(true)} activeOpacity={0.8}>
        <Ionicons name="calendar-outline" size={18} color={value ? Colors.primary : Colors.gray400} style={{ marginRight: 8 }} />
        <Text style={[s.triggerText, !value && s.placeholder]}>
          {value ? formatDisplay(value) : 'Sélectionner date et heure'}
        </Text>
        <Ionicons name="chevron-down" size={16} color={Colors.gray400} />
      </TouchableOpacity>
      {error && <Text style={s.error}>{error}</Text>}

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>Date et heure de départ</Text>
              <TouchableOpacity onPress={() => setOpen(false)}>
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Date row */}
            <Text style={s.sectionLabel}>📅 Date</Text>
            <View style={s.columns}>
              {/* Jour */}
              <View style={s.col}>
                <Text style={s.colTitle}>Jour</Text>
                <ScrollView style={s.colScroll} showsVerticalScrollIndicator={false}>
                  {days.map((d) => (
                    <TouchableOpacity key={d} style={[s.item, day === d && s.itemActive]} onPress={() => setDay(d)}>
                      <Text style={[s.itemText, day === d && s.itemTextActive]}>{String(d).padStart(2,'0')}</Text>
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
                      <Text style={[s.itemText, month === m && s.itemTextActive]}>{MONTHS[m-1]}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              {/* Année */}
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

            {/* Heure row */}
            <Text style={[s.sectionLabel, { marginTop: Spacing.md }]}>🕐 Heure</Text>
            <View style={s.columns}>
              <View style={[s.col, { flex: 1 }]}>
                <Text style={s.colTitle}>Heure</Text>
                <ScrollView style={s.colScroll} showsVerticalScrollIndicator={false}>
                  {HOURS.map((h) => (
                    <TouchableOpacity key={h} style={[s.item, hour === h && s.itemActive]} onPress={() => setHour(h)}>
                      <Text style={[s.itemText, hour === h && s.itemTextActive]}>{String(h).padStart(2,'0')}h</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
              <View style={[s.col, { flex: 1 }]}>
                <Text style={s.colTitle}>Minutes</Text>
                <ScrollView style={s.colScroll} showsVerticalScrollIndicator={false}>
                  {MINUTES.map((m) => (
                    <TouchableOpacity key={m} style={[s.item, minute === m && s.itemActive]} onPress={() => setMinute(m)}>
                      <Text style={[s.itemText, minute === m && s.itemTextActive]}>{String(m).padStart(2,'0')}</Text>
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
  trigger: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.gray50, borderRadius: BorderRadius.md, borderWidth: 1.5, borderColor: Colors.border, paddingHorizontal: Spacing.md, height: 52 },
  triggerError: { borderColor: Colors.error },
  triggerText: { flex: 1, fontSize: Typography.fontSize.base, color: Colors.textPrimary },
  placeholder: { color: Colors.gray400 },
  error: { fontSize: Typography.fontSize.xs, color: Colors.error, marginTop: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Spacing.xl, paddingBottom: 40 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  sheetTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  sectionLabel: { fontSize: Typography.fontSize.sm, fontWeight: '700', color: Colors.textSecondary, marginBottom: 8 },
  columns: { flexDirection: 'row', height: 160 },
  col: { flex: 1 },
  colTitle: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase', textAlign: 'center', marginBottom: 4 },
  colScroll: { flex: 1 },
  item: { paddingVertical: 7, paddingHorizontal: 6, borderRadius: BorderRadius.sm, alignItems: 'center' },
  itemActive: { backgroundColor: Colors.primary },
  itemText: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary },
  itemTextActive: { color: Colors.white, fontWeight: '700' },
  confirmBtn: { backgroundColor: Colors.primary, borderRadius: BorderRadius.lg, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.lg },
  confirmText: { color: Colors.white, fontWeight: '700', fontSize: Typography.fontSize.base } });
