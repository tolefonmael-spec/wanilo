import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, Modal, FlatList,
  KeyboardAvoidingView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { mapsService, PlaceSuggestion, Coordinates } from '@/services/mapsService';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';

interface AddressInputProps {
  label?: string;
  placeholder?: string;
  value: string;
  onSelect: (address: string, coords: Coordinates | null, placeId: string) => void;
  leftIcon?: keyof typeof Ionicons.glyphMap;
  error?: string;
}

export const AddressInput: React.FC<AddressInputProps> = ({
  label, placeholder, value, onSelect, leftIcon, error }) => {
  const [query, setQuery] = useState(value);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleChange = useCallback((text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (text.length < 2) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      setIsLoading(true);
      const results = await mapsService.autocomplete(text);
      setSuggestions(results);
      setIsLoading(false);
    }, 400);
  }, []);

  const handleSelect = async (suggestion: PlaceSuggestion) => {
    setQuery(suggestion.description);
    setShowModal(false);
    setSuggestions([]);
    const coords = await mapsService.getCoordinates(suggestion.place_id);
    onSelect(suggestion.description, coords, suggestion.place_id);
  };

  const handleClear = () => {
    setQuery('');
    setSuggestions([]);
    onSelect('', null, '');
  };

  const handleFocus = () => {
    setIsFocused(true);
    setShowModal(true);
  };

  return (
    <View style={s.wrapper}>
      {label ? <Text style={s.label}>{label}</Text> : null}

      <TouchableOpacity
        style={[s.inputRow, isFocused && s.focused, !!error && s.errored]}
        onPress={() => { setIsFocused(true); setShowModal(true); }}
        activeOpacity={1}>
        {leftIcon && (
          <Ionicons name={leftIcon} size={18}
            color={isFocused ? Colors.primary : Colors.gray400}
            style={{ marginRight: 8 }} />
        )}
        <Text style={[s.inputText, !query && s.placeholder]} numberOfLines={1}>
          {query || (placeholder ?? 'Entrez une adresse...')}
        </Text>
        {query.length > 0 ? (
          <TouchableOpacity onPress={handleClear} style={{ padding: 4 }}>
            <Ionicons name="close-circle" size={16} color={Colors.gray400} />
          </TouchableOpacity>
        ) : (
          <Ionicons name="search-outline" size={16} color={Colors.gray400} />
        )}
      </TouchableOpacity>

      {error && <Text style={s.error}>{error}</Text>}

      {/* Modal plein écran pour la recherche */}
      <Modal
        visible={showModal}
        animationType="slide"
        transparent={false}
        onRequestClose={() => { setShowModal(false); setIsFocused(false); }}>
        <View style={s.modal}>
          {/* Header modal */}
          <View style={s.modalHeader}>
            <TouchableOpacity
              onPress={() => { setShowModal(false); setIsFocused(false); }}
              style={s.closeBtn}>
              <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
            </TouchableOpacity>
            <Text style={s.modalTitle}>{label || 'Rechercher une adresse'}</Text>
          </View>

          {/* Search input */}
          <View style={s.modalSearch}>
            <Ionicons name="search-outline" size={18} color={Colors.gray400} style={{ marginRight: 8 }} />
            <TextInput
              style={s.modalInput}
              value={query}
              onChangeText={handleChange}
              placeholder={placeholder ?? 'Tapez une ville, quartier, rue...'}
              placeholderTextColor={Colors.gray400}
              autoFocus
              returnKeyType="search"
            />
            {isLoading && <ActivityIndicator size="small" color={Colors.primary} />}
            {query.length > 0 && !isLoading && (
              <TouchableOpacity onPress={handleClear} style={{ padding: 4 }}>
                <Ionicons name="close-circle" size={16} color={Colors.gray400} />
              </TouchableOpacity>
            )}
          </View>

          {/* Suggestions */}
          <FlatList
            data={suggestions}
            keyExtractor={item => item.place_id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              query.length >= 2 && !isLoading ? (
                <View style={s.emptyState}>
                  <Ionicons name="location-outline" size={32} color={Colors.gray300} />
                  <Text style={s.emptyText}>Aucun résultat pour "{query}"</Text>
                  <Text style={s.emptySubText}>Essayez avec le nom de la ville ou du quartier</Text>
                </View>
              ) : query.length < 2 ? (
                <View style={s.hintBox}>
                  <Text style={s.hintTitle}>Conseils de recherche</Text>
                  {['Cotonou, Quartier Cadjèhoun', 'Parakou, Centre-ville', 'Porto-Novo, Adjarra', 'Abomey-Calavi'].map(h => (
                    <TouchableOpacity key={h} style={s.hintItem} onPress={() => handleChange(h)}>
                      <Ionicons name="time-outline" size={14} color={Colors.gray400} />
                      <Text style={s.hintText}>{h}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : null
            }
            renderItem={({ item, index }) => (
              <TouchableOpacity
                style={[s.suggestion, index === suggestions.length - 1 && s.suggestionLast]}
                onPress={() => handleSelect(item)}
                activeOpacity={0.7}>
                <View style={s.suggestionIcon}>
                  <Ionicons name="location" size={16} color={Colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.suggestionMain}>{item.main_text}</Text>
                  {item.secondary_text ? (
                    <Text style={s.suggestionSub} numberOfLines={1}>{item.secondary_text}</Text>
                  ) : null}
                </View>
                <Ionicons name="chevron-forward" size={14} color={Colors.gray300} />
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>
    </View>
  );
};

const s = StyleSheet.create({
  wrapper: { marginBottom: Spacing.base },
  label: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.textSecondary, marginBottom: 6 },
  inputRow: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.gray50, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, height: 52 },
  focused: { borderColor: Colors.primary, backgroundColor: Colors.white },
  errored: { borderColor: Colors.error },
  inputText: { flex: 1, fontSize: Typography.fontSize.base, color: Colors.textPrimary },
  placeholder: { color: Colors.gray400 },
  error: { fontSize: 11, color: Colors.error, marginTop: 4 },

  // Modal
  modal: { flex: 1, backgroundColor: Colors.white },
  modalHeader: {
    flexDirection: 'row', alignItems: 'center', 
    paddingTop: Platform.OS === 'ios' ? 56 : 40,
    paddingHorizontal: Spacing.xl, paddingBottom: Spacing.base,
    borderBottomWidth: 1, borderBottomColor: Colors.border },
  closeBtn: { padding: 4 },
  modalTitle: { fontSize: Typography.fontSize.base, fontWeight: '700', color: Colors.textPrimary },
  modalSearch: {
    flexDirection: 'row', alignItems: 'center',
    margin: Spacing.base,
    backgroundColor: Colors.gray50, borderRadius: BorderRadius.lg,
    borderWidth: 1.5, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, height: 52 },
  modalInput: { flex: 1, fontSize: Typography.fontSize.base, color: Colors.textPrimary, paddingVertical: 0 },

  // Suggestions
  suggestion: {
    flexDirection: 'row', alignItems: 'center', 
    paddingHorizontal: Spacing.xl, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: Colors.gray50 },
  suggestionLast: { borderBottomWidth: 0 },
  suggestionIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#EEF0FF', alignItems: 'center', justifyContent: 'center',
    flexShrink: 0 },
  suggestionMain: { fontSize: Typography.fontSize.sm, fontWeight: '600', color: Colors.textPrimary, marginBottom: 2 },
  suggestionSub: { fontSize: 11, color: Colors.textSecondary },

  // Empty state
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: Spacing.xl },
  emptyText: { fontSize: Typography.fontSize.base, fontWeight: '600', color: Colors.textSecondary, marginTop: 12, textAlign: 'center' },
  emptySubText: { fontSize: 12, color: Colors.gray400, marginTop: 4, textAlign: 'center' },

  // Hints
  hintBox: { padding: Spacing.xl },
  hintTitle: { fontSize: 12, fontWeight: '700', color: Colors.gray400, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.base },
  hintItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: Colors.gray50 },
  hintText: { fontSize: Typography.fontSize.sm, color: Colors.textSecondary } });
