-- Class-level curriculum games (Mathematics, Science and English).
-- Existing game_plays rows and arcade XP are untouched.
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CLASS_QUIZ';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CLASS_SPELLING';
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'CLASS_MEMORY';
