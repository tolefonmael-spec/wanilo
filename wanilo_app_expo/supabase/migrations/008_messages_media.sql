-- WANILO — Migration 008 : Support audio/image dans les messages
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS message_type TEXT NOT NULL DEFAULT 'text'
    CHECK (message_type IN ('text', 'image', 'audio')),
  ADD COLUMN IF NOT EXISTS media_url TEXT;

-- Bucket pour les médias de chat
INSERT INTO storage.buckets (id, name, public)
  VALUES ('chat-media', 'chat-media', true)
  ON CONFLICT (id) DO UPDATE SET public = true;
