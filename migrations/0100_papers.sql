-- A home, its pharmacy and the hours of its medication rounds.
create table home (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  zone text not null default 'America/New_York',
  rounds text not null default '["08:00","12:00","16:00","20:00"]',
  pharmacy text not null default '',
  pharmacy_fax text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index home_name on home (workspace_id, name collate nocase);

create table person (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  home_id text not null references home(id) on delete cascade,
  name text not null,
  prescriber text not null default '',
  prescriber_fax text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index person_name on person (workspace_id, home_id, name collate nocase);

-- One line of an order, a pharmacy label or the chart, as a person confirmed it. ended_at is set when a newer line takes its place.
create table entry (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  person_id text not null references person(id) on delete cascade,
  source text not null check (source in ('order', 'label', 'chart')),
  text text not null,
  file_id text,
  by_name text not null,
  ended_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index entry_person on entry (workspace_id, person_id, source, ended_at);

-- What a person decided about one difference. "print" ties it to the exact words, so a new paper opens the question again.
create table decision (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  person_id text not null references person(id) on delete cascade,
  medicine text not null,
  print text not null,
  how text not null check (how in ('pharmacy', 'prescriber', 'fine')),
  note text not null default '',
  shown text not null,
  by_name text not null,
  undone_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index decision_person on decision (workspace_id, person_id, medicine);

-- A signed check: everything as it stood that minute.
create table sheet (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  person_id text not null references person(id) on delete cascade,
  home_name text not null,
  person_name text not null,
  print text not null,
  rows text not null,
  by_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index sheet_person on sheet (workspace_id, person_id, created_at);

-- People other than owners who may settle differences and sign, and who gets a message.
create table signer (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  user_id text not null,
  sign integer not null default 0,
  told integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index signer_user on signer (workspace_id, user_id);
