CREATE TABLE games (
  game_id TEXT PRIMARY KEY,
  roster TEXT NOT NULL
);
CREATE TABLE clues (
  game_id TEXT NOT NULL REFERENCES games(game_id),
  recipient TEXT NOT NULL,
  options TEXT NOT NULL CHECK(json_valid(options) AND json_array_length(options) = 2),
  PRIMARY KEY (game_id, recipient)
);
