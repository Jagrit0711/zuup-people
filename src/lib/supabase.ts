import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://auth.zuup.dev";
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "unconfigured";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Keep account ownership and internal moderation fields out of public directory reads.
export const PUBLIC_EMPLOYEE_COLUMNS = [
  "id", "slug", "name", "photo_url", "position", "department", "location", "chapter",
  "parent_id", "is_founder", "bio", "instagram", "linkedin", "twitter", "website", "github",
  "phone", "email_primary", "email_secondary", "joined_at", "skills", "pronouns", "tagline", "created_at",
].join(",");

export type Employee = {
  id: string;
  user_id: string | null;
  listing_consent: boolean;
  listed_at: string | null;
  slug: string;
  name: string;
  photo_url: string | null;
  position: string | null;
  department: string | null;
  location: string | null;
  chapter: string | null;
  parent_id: string | null;
  is_founder: boolean;
  bio: string | null;
  instagram: string | null;
  linkedin: string | null;
  twitter: string | null;
  website: string | null;
  github: string | null;
  phone: string | null;
  email_primary: string | null;
  email_secondary: string | null;
  joined_at: string | null;
  skills: string[] | null;
  pronouns: string | null;
  tagline: string | null;
  created_at: string;
};
