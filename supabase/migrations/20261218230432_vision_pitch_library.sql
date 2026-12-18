begin;

create table public.vision_pitch_decks (
  id uuid primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  client_name text not null,
  recipient_email text not null default '',
  place_id text check (place_id is null or place_id ~ '^[a-zA-Z0-9_-]{1,255}$'),
  details jsonb not null check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 3400000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_sent_at timestamptz,
  last_sent_to text,
  last_share_id uuid,
  unique (owner_id, id)
);

create index vision_pitch_decks_owner_updated on public.vision_pitch_decks (owner_id, updated_at desc, id);

create table public.vision_pitch_deliveries (
  id uuid primary key,
  deck_id uuid not null,
  owner_id uuid not null,
  client_name text not null,
  recipient_email text not null,
  details jsonb not null check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 3400000),
  created_at timestamptz not null default now(),
  email_id text,
  sent_at timestamptz,
  check ((email_id is null) = (sent_at is null)),
  foreign key (owner_id, deck_id) references public.vision_pitch_decks (owner_id, id) on delete cascade
);

create index vision_pitch_deliveries_deck on public.vision_pitch_deliveries (owner_id, deck_id);

alter table public.vision_pitch_decks enable row level security;
alter table public.vision_pitch_deliveries enable row level security;
revoke all on public.vision_pitch_decks, public.vision_pitch_deliveries from public, anon, authenticated, service_role;
grant select, insert, update on public.vision_pitch_decks, public.vision_pitch_deliveries to service_role;

commit;
