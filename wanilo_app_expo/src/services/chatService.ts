import { supabase } from './supabase';
import { Conversation, Message, MessageCreate, MessageType } from '@/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

export const chatService = {
  // Créer une conversation directe entre passager et conducteur (depuis la recherche de trajet)
  async getOrCreateDirectConversation(
    tripId: string,
    passengerId: string,
    driverId: string
  ): Promise<Conversation> {
    // Chercher une convo existante pour ce trip entre ces deux personnes
    const { data: participants } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', passengerId);

    if (participants && participants.length > 0) {
      const convIds = participants.map((p) => p.conversation_id);
      for (const convId of convIds) {
        const { data: driverParticipant } = await supabase
          .from('conversation_participants')
          .select('conversation_id')
          .eq('conversation_id', convId)
          .eq('user_id', driverId)
          .maybeSingle();
        if (driverParticipant) {
          const { data: conv } = await supabase
            .from('conversations')
            .select('*').eq('id', convId).maybeSingle();
          if (conv) return conv as Conversation;
        }
      }
    }

    // Créer nouvelle conversation
    const { data: conv, error } = await supabase
      .from('conversations')
      .insert({ trip_id: tripId, booking_id: null })
      .select().single();
    if (error) throw error;

    await supabase.from('conversation_participants').insert([
      { conversation_id: (conv as Conversation).id, user_id: passengerId },
      { conversation_id: (conv as Conversation).id, user_id: driverId },
    ]);

    return conv as Conversation;
  },

  async getOrCreateConversation(
    bookingId: string,
    tripId: string,
    participantIds: string[]
  ): Promise<Conversation> {
    const { data: existing } = await supabase
      .from('conversations').select('*').eq('booking_id', bookingId).maybeSingle();
    if (existing) return existing as Conversation;

    const { data: conv, error } = await supabase
      .from('conversations').insert({ booking_id: bookingId, trip_id: tripId }).select().single();
    if (error) throw error;

    await supabase.from('conversation_participants').insert(
      participantIds.map((userId) => ({ conversation_id: (conv as Conversation).id, user_id: userId }))
    );
    return conv as Conversation;
  },

  async getUserConversations(userId: string): Promise<Conversation[]> {
    const { data: participations, error } = await supabase
      .from('conversation_participants')
      .select('conversation_id')
      .eq('user_id', userId);
    if (error) throw error;

    const convIds = (participations ?? []).map((p) => p.conversation_id);
    if (convIds.length === 0) return [];

    const conversations: Conversation[] = [];
    for (const convId of convIds) {
      const { data: lastMsg } = await supabase
        .from('messages')
        .select('*, sender:profiles!messages_sender_id_fkey(id, first_name, last_name, avatar_url)')
        .eq('conversation_id', convId)
        .order('created_at', { ascending: false })
        .limit(1).maybeSingle();

      const { data: otherParticipant } = await supabase
        .from('conversation_participants')
        .select('user:profiles!conversation_participants_user_id_fkey(id, first_name, last_name, avatar_url)')
        .eq('conversation_id', convId).neq('user_id', userId).maybeSingle();

      const { count: unreadCount } = await supabase
        .from('messages')
        .select('id', { count: 'exact', head: true })
        .eq('conversation_id', convId).eq('is_read', false).neq('sender_id', userId);

      const { data: conv } = await supabase
        .from('conversations').select('*').eq('id', convId).maybeSingle();

      conversations.push({
        id: convId,
        trip_id: (conv as Conversation)?.trip_id ?? null,
        booking_id: (conv as Conversation)?.booking_id ?? null,
        created_at: (conv as Conversation)?.created_at ?? '',
        last_message: lastMsg as Message | undefined,
        other_participant: otherParticipant?.user as Conversation['other_participant'],
        unread_count: unreadCount ?? 0 });
    }

    return conversations.sort((a, b) => {
      const aTime = a.last_message?.created_at ?? a.created_at;
      const bTime = b.last_message?.created_at ?? b.created_at;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });
  },

  async getMessages(conversationId: string, page = 0): Promise<Message[]> {
    const { data, error } = await supabase
      .from('messages')
      .select('*, sender:profiles!messages_sender_id_fkey(id, first_name, last_name, avatar_url)')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .range(page * 50, (page + 1) * 50 - 1);
    if (error) throw error;
    return ((data ?? []) as Message[]).reverse();
  },

  async sendMessage(senderId: string, messageData: MessageCreate): Promise<Message> {
    const { data, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: messageData.conversation_id,
        sender_id: senderId,
        content: messageData.content,
        message_type: messageData.message_type ?? 'text',
        media_url: messageData.media_url ?? null,
        is_read: false })
      .select('*, sender:profiles!messages_sender_id_fkey(id, first_name, last_name, avatar_url)')
      .single();
    if (error) throw error;
    return data as Message;
  },

  // Upload image ou audio pour le chat
  async uploadMedia(senderId: string, localUri: string, type: 'image' | 'audio'): Promise<string> {
    const ext = type === 'audio' ? 'm4a' : 'jpg';
    const fileName = `${senderId}/${type}-${Date.now()}.${ext}`;
    const contentType = type === 'audio' ? 'audio/m4a' : 'image/jpeg';
    const formData = new FormData();
    formData.append('file', { uri: localUri, name: fileName, type: contentType } as any);
    const { data: { session } } = await supabase.auth.getSession();
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
    const res = await fetch(`${supabaseUrl}/storage/v1/object/chat-media/${fileName}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${session?.access_token ?? anonKey}`,
        'apikey': anonKey,
        'x-upsert': 'true' },
      body: formData });
    if (!res.ok) throw new Error(`Upload échoué: ${await res.text()}`);
    const { data } = supabase.storage.from('chat-media').getPublicUrl(fileName);
    return data.publicUrl;
  },

  async markMessagesAsRead(conversationId: string, userId: string): Promise<void> {
    await supabase.from('messages')
      .update({ is_read: true })
      .eq('conversation_id', conversationId)
      .neq('sender_id', userId).eq('is_read', false);
    await supabase.from('conversation_participants')
      .update({ last_read_at: new Date().toISOString() })
      .eq('conversation_id', conversationId).eq('user_id', userId);
  },

  subscribeToMessages(conversationId: string, onMessage: (message: Message) => void): () => void {
    const channel: RealtimeChannel = supabase
      .channel(`messages:${conversationId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'messages',
        filter: `conversation_id=eq.${conversationId}` }, async (payload) => {
        const { data } = await supabase
          .from('messages')
          .select('*, sender:profiles!messages_sender_id_fkey(id, first_name, last_name, avatar_url)')
          .eq('id', payload.new.id).single();
        if (data) onMessage(data as Message);
      })
      .subscribe();
    return () => supabase.removeChannel(channel);
  } };
