import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

const SUPABASE_URL = 'https://yhbkwhdaorposeorduqm.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InloYmt3aGRhb3Jwb3Nlb3JkdXFtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5NDY5MTQsImV4cCI6MjA4OTUyMjkxNH0.-WAwpwQ0iCKfHwcgq5JXUrjBlVRMiROUxPWNXc148pk'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
