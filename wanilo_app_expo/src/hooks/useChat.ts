import { useState, useEffect, useCallback, useRef } from 'react';
import { Message, MessageType } from '@/types';
import { chatService } from '@/services/chatService';

export function useChat(conversationId: string, currentUserId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const loadMessages = useCallback(async () => {
    if (!conversationId) return;
    setIsLoading(true);
    setError(null);
    try {
      const msgs = await chatService.getMessages(conversationId);
      setMessages(msgs);
      await chatService.markMessagesAsRead(conversationId, currentUserId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur de chargement');
    } finally { setIsLoading(false); }
  }, [conversationId, currentUserId]);

  useEffect(() => {
    if (!conversationId) return;
    loadMessages();
    cleanupRef.current = chatService.subscribeToMessages(conversationId, (newMessage) => {
      setMessages((prev) => {
        if (prev.some((m) => m.id === newMessage.id)) return prev;
        return [...prev, newMessage];
      });
      if (newMessage.sender_id !== currentUserId) {
        chatService.markMessagesAsRead(conversationId, currentUserId);
      }
    });
    return () => { cleanupRef.current?.(); };
  }, [conversationId, currentUserId, loadMessages]);

  const sendMessage = useCallback(async (
    content: string,
    type: MessageType = 'text',
    mediaUrl?: string
  ) => {
    setIsSending(true);
    setError(null);
    try {
      await chatService.sendMessage(currentUserId, {
        conversation_id: conversationId,
        content,
        message_type: type,
        media_url: mediaUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur envoi');
      throw e;
    } finally { setIsSending(false); }
  }, [conversationId, currentUserId]);

  const sendMedia = useCallback(async (localUri: string, type: 'image' | 'audio') => {
    setIsSending(true);
    try {
      const mediaUrl = await chatService.uploadMedia(currentUserId, localUri, type);
      await chatService.sendMessage(currentUserId, {
        conversation_id: conversationId,
        content: type === 'image' ? '📷 Photo' : '🎵 Audio',
        message_type: type,
        media_url: mediaUrl });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur upload');
      throw e;
    } finally { setIsSending(false); }
  }, [conversationId, currentUserId]);

  return { messages, isLoading, isSending, error, sendMessage, sendMedia };
}
