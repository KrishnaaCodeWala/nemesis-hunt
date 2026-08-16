-- Nemesis Hunt schema.
-- Paste this whole file into the Supabase dashboard -> SQL Editor -> Run.
-- Safe to re-run: everything is IF NOT EXISTS / OR REPLACE.

-- ---------------------------------------------------------------- players
-- Anonymous identity. The id lives in an httpOnly cookie on the client, so a
-- player keeps their name and unlocks without ever making an account.
create table if not exists players (
  id uuid primary key,
  name text not null default 'Anonymous',
  krishna_unlocked boolean not null default false,
  gooners_unlocked boolean not null default false,
  best_normal_streak integer not null default 0,
  start_end_streak integer not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- scores
create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  player_id uuid references players (id) on delete set null,
  player_name text not null default 'Anonymous',
  score integer not null check (score >= 0),
  streak integer not null default 0 check (streak >= 0),
  kills integer not null default 0 check (kills >= 0),
  difficulty text not null check (difficulty in ('easy', 'normal', 'hard', 'nightmare')),
  character_id text not null default 'funny',
  created_at timestamptz not null default now()
);

-- The leaderboard is global and always ordered by score: this index is the
-- only one it needs, and the difficulty filter rides along on it.
create index if not exists scores_board_idx on scores (score desc, created_at asc);
create index if not exists scores_difficulty_idx on scores (difficulty, score desc);

-- ---------------------------------------------------------------- sets
create table if not exists sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references players (id) on delete cascade,
  share_code text unique,
  name text not null,
  character_id text not null default 'funny',
  difficulty text not null default 'normal'
    check (difficulty in ('easy', 'normal', 'hard', 'nightmare')),
  -- Six slots of { behaviorType, label, sprite }. Sprites are Storage URLs,
  -- not data URLs — six inlined photos would be megabytes per row.
  nemeses jsonb not null default '[]'::jsonb,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists sets_owner_idx on sets (owner_id, created_at desc);

-- ------------------------------------------------------- row level security
-- The app talks to Postgres two ways: the browser with the publishable key
-- (subject to these policies) and route handlers with the secret key (which
-- bypasses them). Writes are deliberately server-only so the policies below
-- can stay read-only and simple.
alter table players enable row level security;
alter table scores enable row level security;
alter table sets enable row level security;

-- Leaderboard is public to read; nothing else about a player is exposed.
drop policy if exists "scores are world readable" on scores;
create policy "scores are world readable" on scores for select using (true);

-- A shared Set has to be readable by whoever holds the link.
drop policy if exists "public sets are world readable" on sets;
create policy "public sets are world readable" on sets for select using (is_public);

-- No public policies on players: that table is server-side only.

-- ---------------------------------------------------------------- storage
-- Bucket for uploaded nemesis photos. Public read so <img src> works directly;
-- uploads go through a route handler using the secret key.
insert into storage.buckets (id, name, public)
values ('nemesis-photos', 'nemesis-photos', true)
on conflict (id) do nothing;

drop policy if exists "nemesis photos are world readable" on storage.objects;
create policy "nemesis photos are world readable"
  on storage.objects for select
  using (bucket_id = 'nemesis-photos');
