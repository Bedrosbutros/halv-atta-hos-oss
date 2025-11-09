import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://dcsxvurrvaulhbsfkrqk.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjc3h2dXJydmF1bGhic2ZrcnFrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjI2OTg5MjYsImV4cCI6MjA3ODI3NDkyNn0.HDMQPQTfNv7KCn4xrgwFwsmcO0X8pZc2BJw0ZfDv60M'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)
