-- CREATE MESSAGES TABLE
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name TEXT NOT NULL,
  content TEXT,
  image_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ENABLE ROW LEVEL SECURITY
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- ALLOW ANON SELECT (read messages in realtime)
CREATE POLICY "Allow anon select messages" ON messages
  FOR SELECT USING (true);

-- ALLOW ANON INSERT (send messages)
CREATE POLICY "Allow anon insert messages" ON messages
  FOR INSERT WITH CHECK (true);

-- REALTIME CONFIGURATION
-- This enables realtime broadcasts for the messages table
ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- ========================================================
-- RUN THE ABOVE FIRST
-- THEN, go to Storage in the Supabase Dashboard, and create
-- a new bucket manually named "chat-images". Set it to "Public".
-- Finally, run the policy below to allow uploads to it:
-- ========================================================

-- ALLOW ANON UPLOADS TO CHAT-IMAGES
CREATE POLICY "Allow anon uploads" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'chat-images');
  
-- ALLOW ANON READS FROM CHAT-IMAGES 
CREATE POLICY "Allow anon reads" ON storage.objects
  FOR SELECT USING (bucket_id = 'chat-images');
