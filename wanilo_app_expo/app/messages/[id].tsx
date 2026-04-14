import React, { useRef, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
  Image, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Audio } from 'expo-av';
import { useChat } from '@/hooks/useChat';
import { useAuthStore } from '@/hooks/useAuthStore';
import { Message } from '@/types';
import { Colors, Typography, Spacing, BorderRadius } from '@/theme';
import { formatTime, getInitials } from '@/utils';

export default function ConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuthStore();
  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [showMediaMenu, setShowMediaMenu] = useState(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const flatListRef = useRef<FlatList>(null);

  const { messages, isLoading, isSending, sendMessage, sendMedia } = useChat(
    id ?? '', profile?.id ?? ''
  );

  const handleSendText = async () => {
    const content = text.trim();
    if (!content || !id) return;
    setText('');
    try {
      await sendMessage(content);
      flatListRef.current?.scrollToEnd({ animated: true });
    } catch { /* handled in hook */ }
  };

  const handleSendImage = async () => {
    setShowMediaMenu(false);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      try {
        await sendMedia(result.assets[0].uri, 'image');
        flatListRef.current?.scrollToEnd({ animated: true });
      } catch { Alert.alert('Erreur', 'Impossible d\'envoyer la photo.'); }
    }
  };

  const handleTakePhoto = async () => {
    setShowMediaMenu(false);
    const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
    if (!result.canceled && result.assets[0]) {
      try {
        await sendMedia(result.assets[0].uri, 'image');
        flatListRef.current?.scrollToEnd({ animated: true });
      } catch { Alert.alert('Erreur', 'Impossible d\'envoyer la photo.'); }
    }
  };

  const startRecording = async () => {
    try {
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) { Alert.alert('Permission refusée', 'Autorisez l\'accès au microphone.'); return; }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setIsRecording(true);
    } catch { Alert.alert('Erreur', 'Impossible de démarrer l\'enregistrement.'); }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;
    setIsRecording(false);
    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      recordingRef.current = null;
      if (uri) {
        await sendMedia(uri, 'audio');
        flatListRef.current?.scrollToEnd({ animated: true });
      }
    } catch { Alert.alert('Erreur', 'Impossible d\'envoyer l\'audio.'); }
  };

  const renderMessage = ({ item, index }: { item: Message; index: number }) => {
    const isMe = item.sender_id === profile?.id;
    const sender = item.sender;
    const prevItem = messages[index - 1];
    const showAvatar = !isMe && (!prevItem || prevItem.sender_id !== item.sender_id);

    return (
      <View style={[ms.row, isMe && ms.rowMe]}>
        {!isMe && (
          <View style={ms.avatarSlot}>
            {showAvatar ? (
              sender?.avatar_url
                ? <Image source={{ uri: sender.avatar_url }} style={ms.avatar} />
                : <View style={ms.avatarFb}>
                    <Text style={ms.avatarText}>{sender ? getInitials(sender.first_name, sender.last_name) : '?'}</Text>
                  </View>
            ) : null}
          </View>
        )}
        <View style={[ms.bubble, isMe ? ms.bubbleMe : ms.bubbleThem]}>
          {/* Contenu selon le type */}
          {item.message_type === 'image' && item.media_url ? (
            <Image source={{ uri: item.media_url }} style={ms.mediaImage} resizeMode="cover" />
          ) : item.message_type === 'audio' && item.media_url ? (
            <AudioPlayer url={item.media_url} isMe={isMe} />
          ) : (
            <Text style={[ms.bubbleText, isMe && ms.bubbleTextMe]}>{item.content}</Text>
          )}
          <Text style={[ms.time, isMe && ms.timeMe]}>
            {formatTime(item.created_at)}{isMe ? (item.is_read ? ' ✓✓' : ' ✓') : ''}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={ms.container}>
        {/* Header */}
        <View style={ms.header}>
          <TouchableOpacity onPress={() => router.back()} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={ms.headerTitle}>Conversation</Text>
        </View>

        {/* Messages */}
        {isLoading
          ? <View style={ms.center}><ActivityIndicator color={Colors.primary} /></View>
          : <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              renderItem={renderMessage}
              contentContainerStyle={ms.list}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={ms.center}>
                  <Text style={ms.emptyText}>Démarrez la conversation</Text>
                </View>
              }
            />
        }

        {/* Menu média */}
        {showMediaMenu && (
          <View style={ms.mediaMenu}>
            <TouchableOpacity style={ms.mediaMenuBtn} onPress={handleTakePhoto}>
              <Ionicons name="camera-outline" size={24} color={Colors.primary} />
              <Text style={ms.mediaMenuText}>Caméra</Text>
            </TouchableOpacity>
            <TouchableOpacity style={ms.mediaMenuBtn} onPress={handleSendImage}>
              <Ionicons name="images-outline" size={24} color={Colors.primary} />
              <Text style={ms.mediaMenuText}>Galerie</Text>
            </TouchableOpacity>
            <TouchableOpacity style={ms.mediaMenuBtn} onPress={() => setShowMediaMenu(false)}>
              <Ionicons name="close-outline" size={24} color={Colors.gray400} />
              <Text style={[ms.mediaMenuText, { color: Colors.gray400 }]}>Annuler</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Barre de saisie */}
        <View style={ms.inputBar}>
          <TouchableOpacity style={ms.attachBtn} onPress={() => setShowMediaMenu(!showMediaMenu)}>
            <Ionicons name="attach-outline" size={24} color={Colors.gray400} />
          </TouchableOpacity>

          <TextInput
            style={ms.input}
            value={text}
            onChangeText={setText}
            placeholder="Écrire un message..."
            placeholderTextColor={Colors.gray400}
            multiline maxLength={500}
          />

          {text.trim().length > 0 ? (
            // Bouton envoyer texte
            <TouchableOpacity
              style={[ms.sendBtn, isSending && ms.sendBtnDisabled]}
              onPress={handleSendText}
              disabled={isSending}>
              {isSending
                ? <ActivityIndicator size="small" color={Colors.white} />
                : <Ionicons name="send" size={18} color={Colors.white} />}
            </TouchableOpacity>
          ) : (
            // Bouton enregistrer audio
            <TouchableOpacity
              style={[ms.sendBtn, isRecording && { backgroundColor: Colors.error }]}
              onPressIn={startRecording}
              onPressOut={stopRecording}>
              {isSending
                ? <ActivityIndicator size="small" color={Colors.white} />
                : <Ionicons name={isRecording ? 'stop' : 'mic'} size={18} color={Colors.white} />}
            </TouchableOpacity>
          )}
        </View>

        {isRecording && (
          <View style={ms.recordingBanner}>
            <View style={ms.recordingDot} />
            <Text style={ms.recordingText}>Enregistrement en cours... Relâchez pour envoyer</Text>
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

// Composant lecteur audio simple
function AudioPlayer({ url, isMe }: { url: string; isMe: boolean }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const togglePlay = async () => {
    try {
      if (isPlaying && soundRef.current) {
        await soundRef.current.pauseAsync();
        setIsPlaying(false);
      } else {
        if (soundRef.current) {
          await soundRef.current.playAsync();
        } else {
          const { sound } = await Audio.Sound.createAsync({ uri: url });
          soundRef.current = sound;
          sound.setOnPlaybackStatusUpdate((status) => {
            if (status.isLoaded && status.didJustFinish) {
              setIsPlaying(false);
              soundRef.current = null;
            }
          });
          await sound.playAsync();
        }
        setIsPlaying(true);
      }
    } catch { Alert.alert('Erreur', 'Impossible de lire l\'audio.'); }
  };

  return (
    <TouchableOpacity style={ms.audioPlayer} onPress={togglePlay}>
      <Ionicons
        name={isPlaying ? 'pause-circle' : 'play-circle'}
        size={32}
        color={isMe ? Colors.white : Colors.primary}
      />
      <View style={[ms.audioBar, isMe && { backgroundColor: 'rgba(255,255,255,0.4)' }]} />
      <Text style={[ms.audioLabel, isMe && { color: 'rgba(255,255,255,0.8)' }]}>
        {isPlaying ? 'En lecture...' : 'Message vocal'}
      </Text>
    </TouchableOpacity>
  );
}

const ms = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.gray50 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: 56, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.md, backgroundColor: Colors.white, borderBottomWidth: 1, borderBottomColor: Colors.border },
  headerTitle: { fontSize: Typography.fontSize.lg, fontWeight: '700', color: Colors.textPrimary },
  list: { padding: Spacing.md, paddingBottom: Spacing.sm },
  row: { flexDirection: 'row', marginBottom: 6, alignItems: 'flex-end' },
  rowMe: { flexDirection: 'row-reverse' },
  avatarSlot: { width: 32, marginRight: 6 },
  avatar: { width: 28, height: 28, borderRadius: 14 },
  avatarFb: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: Colors.white, fontSize: 10, fontWeight: '700' },
  bubble: { maxWidth: '75%', borderRadius: BorderRadius.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  bubbleThem: { backgroundColor: Colors.white, borderBottomLeftRadius: 4 },
  bubbleMe: { backgroundColor: Colors.primary, borderBottomRightRadius: 4 },
  bubbleText: { fontSize: Typography.fontSize.sm, color: Colors.textPrimary, lineHeight: 20 },
  bubbleTextMe: { color: Colors.white },
  mediaImage: { width: 200, height: 200, borderRadius: BorderRadius.md },
  audioPlayer: { flexDirection: 'row', alignItems: 'center', minWidth: 180 },
  audioBar: { flex: 1, height: 3, backgroundColor: 'rgba(0,0,0,0.15)', borderRadius: 2 },
  audioLabel: { fontSize: 11, color: Colors.textSecondary },
  time: { fontSize: 10, color: Colors.gray400, marginTop: 2, textAlign: 'right' },
  timeMe: { color: 'rgba(255,255,255,0.6)' },
  emptyText: { color: Colors.textSecondary, fontSize: Typography.fontSize.sm },
  mediaMenu: { backgroundColor: Colors.white, borderTopWidth: 1, borderTopColor: Colors.border, flexDirection: 'row', paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md },
  mediaMenuBtn: { flex: 1, alignItems: 'center' },
  mediaMenuText: { fontSize: 12, color: Colors.primary },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: Colors.white, paddingHorizontal: Spacing.base, paddingVertical: Spacing.sm, paddingBottom: 28, borderTopWidth: 1, borderTopColor: Colors.border },
  attachBtn: { padding: 6 },
  input: { flex: 1, backgroundColor: Colors.gray50, borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.base, paddingVertical: 10, fontSize: Typography.fontSize.sm, color: Colors.textPrimary, maxHeight: 100, borderWidth: 1, borderColor: Colors.border },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: Colors.gray300 },
  recordingBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.errorLight, paddingHorizontal: Spacing.xl, paddingVertical: Spacing.sm },
  recordingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.error },
  recordingText: { fontSize: 12, color: Colors.error, fontWeight: '500' } });
