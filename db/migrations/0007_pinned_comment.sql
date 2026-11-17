-- A post's author or a moderator can pin one comment to the top of its thread.
alter table posts add column pinned_comment_id text references comments (id) on delete set null;
