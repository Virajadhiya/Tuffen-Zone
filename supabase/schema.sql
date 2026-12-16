-- Run this in your Supabase SQL Editor ONLY if deploying to Vercel
-- and you want persistent cloud storage across serverless invocations.

create table if not exists public.store_settings (
  id text primary key,
  data jsonb not null
);

insert into public.store_settings (id, data)
values (
  'default',
  '{
    "storeName": "Tuffen Zone",
    "tagline": "Curated Studio Phone Covers — Try & Buy In-Store",
    "announcement": "New Drops Available In-Store • Select Your Phone Model to Explore",
    "address": "Shop 14, Ground Floor, Tech Galleria, MG Road",
    "city": "Bengaluru",
    "phone": "+91 98765 43210",
    "whatsapp": "919876543210",
    "instagram": "@tuffenzone.store",
    "hours": "Mon – Sun · 10:30 AM – 9:30 PM",
    "mapsUrl": "https://maps.google.com/?q=MG+Road+Bengaluru",
    "accentColor": "#111827",
    "codePrefix": "TZ"
  }'::jsonb
)
on conflict (id) do nothing;

create table if not exists public.phone_models (
  id text primary key,
  brand text not null,
  name text not null,
  series text,
  popular boolean default false
);

create table if not exists public.covers (
  id text primary key,
  design_code text not null,
  title text not null,
  style text not null,
  color_name text not null,
  description text not null default '',
  highlights jsonb not null default '[]'::jsonb,
  model_ids jsonb not null default '[]'::jsonb,
  image_url text not null,
  is_new_launch boolean not null default true,
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.user_likes (
  phone text not null,
  cover_id text not null references public.covers(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (phone, cover_id)
);

-- Create a public storage bucket named "cover-images" in Supabase Storage
insert into storage.buckets (id, name, public)
values ('cover-images', 'cover-images', true)
on conflict (id) do nothing;
