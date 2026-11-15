-- Full-text search over posts. A trigger keeps `search` in sync because array_to_string is not
-- immutable, so it can't be used in a generated column.

alter table posts add column search tsvector;

create function posts_search_update() returns trigger as $$
begin
  new.search :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.body, '')), 'B') ||
    setweight(to_tsvector('simple', array_to_string(new.tags || new.companies || new.instruments, ' ')), 'C');
  return new;
end
$$ language plpgsql;

create trigger posts_search_trigger
  before insert or update of title, body, tags, companies, instruments on posts
  for each row execute function posts_search_update();

-- Backfill existing rows through the trigger.
update posts set title = title;

create index posts_search_idx on posts using gin (search);
create index users_username_prefix_idx on users (lower(username) text_pattern_ops);
