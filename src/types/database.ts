export type UserRole = "user" | "admin";
export type RestaurantStatus = "open" | "temporarily_closed" | "permanently_closed" | "unverified";
export type PriorityLevel = "low" | "medium" | "high";

export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: UserRole;
  home_municipality_id: number | null;
  default_journal_public: boolean;
  preferred_theme: "light" | "dark" | "system";
  created_at: string;
}

export interface Municipality {
  id: number;
  name: string;
  slug: string;
  region: "Metro" | "North" | "South" | "East" | "West" | "Central" | "Islands";
  latitude: number;
  longitude: number;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  kind: "cuisine" | "type";
  icon: string | null;
}

export interface Tag {
  id: string;
  name: string;
  slug: string;
}

export interface Restaurant {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  address: string;
  municipality_id: number;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  website: string | null;
  menu_url: string | null;
  reservation_url: string | null;
  google_maps_url: string | null;
  google_place_id: string | null;
  google_rating: number | null;
  google_review_count: number | null;
  comepr_avg_rating: number | null;
  comepr_review_count: number;
  price_range: 1 | 2 | 3 | 4 | null;
  primary_cuisine: string | null;
  opening_hours: Record<string, string> | null;
  delivery_options: string[];
  status: RestaurantStatus;
  is_approved: boolean;
  is_local_business: boolean;
  main_photo_url: string | null;
  created_by: string | null;
  created_at: string;
  municipality?: Municipality;
  tags?: string[];
}