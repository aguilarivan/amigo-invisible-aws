ALTER TABLE games ADD COLUMN title TEXT NOT NULL DEFAULT 'Amigo invisible';
ALTER TABLE games ADD COLUMN public_id TEXT;
CREATE UNIQUE INDEX games_public_id ON games(public_id);
