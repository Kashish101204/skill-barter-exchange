-- =====================================================================
-- Skill Barter Exchange Platform
-- Milestone 1: Authentication & Users schema
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- users
-- Core identity table. Everything else in the platform (skills, offers,
-- trades, reviews - future milestones) will hang off users.id.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name           VARCHAR(120)  NOT NULL,
    email               VARCHAR(255)  NOT NULL UNIQUE,
    password_hash       TEXT          NOT NULL,
    is_email_verified   BOOLEAN       NOT NULL DEFAULT FALSE,
    is_active           BOOLEAN       NOT NULL DEFAULT TRUE,
    role                VARCHAR(20)   NOT NULL DEFAULT 'user'
                         CHECK (role IN ('user', 'admin')),
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);

-- ---------------------------------------------------------------------
-- refresh_tokens
-- Refresh tokens are stored (hashed) so sessions can be invalidated
-- individually (logout, logout-all-devices, password change) instead of
-- trusting a stateless JWT until it naturally expires.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_tokens (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash    TEXT NOT NULL,
    user_agent    TEXT,
    ip_address    VARCHAR(64),
    revoked       BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at    TIMESTAMPTZ NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_hash ON refresh_tokens (token_hash);

-- ---------------------------------------------------------------------
-- auto-update updated_at on users
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
BEFORE UPDATE ON users
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- =====================================================================
-- Milestone 2: Skills Marketplace
-- =====================================================================

-- ---------------------------------------------------------------------
-- skill_categories
-- A small, admin-curated lookup table (Design, Programming, Music...).
-- Normalized instead of a free-text column on `skills` so that:
--   1. Filtering/searching by category is exact and typo-free
--      ("Programming" vs "programing" vs "Coding" never happens).
--   2. The frontend can populate a dropdown from real data.
--   3. We can add metadata later (icon, description) in one place
--      instead of updating thousands of skill rows.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skill_categories (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(60) NOT NULL UNIQUE,
    slug          VARCHAR(60) NOT NULL UNIQUE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO skill_categories (name, slug) VALUES
    ('Programming & Tech',   'programming-tech'),
    ('Design & Creative',    'design-creative'),
    ('Music & Audio',        'music-audio'),
    ('Languages',            'languages'),
    ('Business & Marketing', 'business-marketing'),
    ('Writing & Translation','writing-translation'),
    ('Health & Fitness',     'health-fitness'),
    ('Cooking & Culinary',   'cooking-culinary'),
    ('Home & Repair',        'home-repair'),
    ('Other',                'other')
ON CONFLICT (name) DO NOTHING;

-- ---------------------------------------------------------------------
-- skills
-- One row = one thing a user offers to teach OR wants to learn.
-- `type` distinguishes the two instead of two separate tables, because
-- offered/wanted skills share every other column (title, category,
-- level, description) and a user's profile needs to query "all skills
-- for this user" in one pass, then split by type in the app layer -
-- two tables would mean two queries + a UNION for that same profile view.
--
-- `level` is a fixed, small enum (nobody adds new proficiency levels at
-- runtime), so a CHECK constraint is simpler and faster than a lookup
-- table + join for something that will never change.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skills (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    category_id     INTEGER NOT NULL REFERENCES skill_categories (id) ON DELETE RESTRICT,
    title           VARCHAR(120) NOT NULL,
    description     TEXT,
    type            VARCHAR(10) NOT NULL CHECK (type IN ('offered', 'wanted')),
    level           VARCHAR(20) NOT NULL DEFAULT 'beginner'
                    CHECK (level IN ('beginner', 'intermediate', 'advanced', 'expert')),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Every list/browse query filters by these columns (often together),
-- so each gets its own index rather than relying on sequential scans.
CREATE INDEX IF NOT EXISTS idx_skills_user_id      ON skills (user_id);
CREATE INDEX IF NOT EXISTS idx_skills_category_id  ON skills (category_id);
CREATE INDEX IF NOT EXISTS idx_skills_type          ON skills (type);
CREATE INDEX IF NOT EXISTS idx_skills_level         ON skills (level);

-- Composite index for the most common marketplace query shape:
-- "active skills of type X, optionally in category Y, newest first".
CREATE INDEX IF NOT EXISTS idx_skills_browse
    ON skills (is_active, type, category_id, created_at DESC);

-- Full-text search index on title + description so `search=` queries
-- use Postgres's GIN-indexed tsvector instead of a slow ILIKE scan.
CREATE INDEX IF NOT EXISTS idx_skills_search
    ON skills USING GIN (to_tsvector('english', title || ' ' || coalesce(description, '')));

DROP TRIGGER IF EXISTS trg_skills_updated_at ON skills;
CREATE TRIGGER trg_skills_updated_at
BEFORE UPDATE ON skills
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- =====================================================================
-- Milestone 3: Barter Exchange Workflow
-- =====================================================================

-- ---------------------------------------------------------------------
-- barter_requests
--
-- One row = one proposal: "I'll teach you my `offered_skill`, in
-- exchange for you teaching me your `requested_skill`."
--
-- NORMALIZATION NOTES (3NF):
--   - We store only IDs (requester_id, recipient_id, offered_skill_id,
--     requested_skill_id), never denormalized copies of names or skill
--     titles. Every non-key column here (status, message, the two
--     confirmation flags, timestamps) describes the REQUEST itself, not
--     a user or a skill - so there's no transitive dependency to worry
--     about. Anything about the user/skill is fetched via JOIN, so it's
--     always current, never stale.
--
--   - COUNTER-OFFERS ARE NEW ROWS, not an edit of the original. This
--     table is intentionally append-only for negotiation history:
--     `parent_request_id` self-references the row that was countered.
--     This means a full negotiation thread can be reconstructed with a
--     recursive query, and nothing is ever silently overwritten.
--
--   - TWO-SIDED COMPLETION: `requester_confirmed` / `recipient_confirmed`
--     model the real-world fact that both parties must agree the trade
--     actually happened before it's "completed". A single boolean
--     "isDone" would let either party unilaterally close out a trade
--     the other party never received - this is why it's two columns,
--     not one.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS barter_requests (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    recipient_id          UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- RESTRICT (not CASCADE): a skill that's part of a live negotiation
    -- cannot be silently deleted out from under the trade. The app
    -- layer surfaces this as a friendly 409 (see errorHandler.js).
    offered_skill_id      UUID NOT NULL REFERENCES skills (id) ON DELETE RESTRICT,
    requested_skill_id    UUID NOT NULL REFERENCES skills (id) ON DELETE RESTRICT,
    parent_request_id     UUID REFERENCES barter_requests (id) ON DELETE SET NULL,
    status                VARCHAR(20) NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled', 'countered', 'completed')),
    message               TEXT,
    requester_confirmed   BOOLEAN NOT NULL DEFAULT FALSE,
    recipient_confirmed   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_not_self_request CHECK (requester_id <> recipient_id)
);

-- The two most common lookups: "requests I sent" and "requests I received",
-- usually filtered by status (the dashboard tabs) - composite indexes
-- match that access pattern directly instead of relying on two separate
-- single-column indexes plus a filter step.
CREATE INDEX IF NOT EXISTS idx_barter_requester_status
    ON barter_requests (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_barter_recipient_status
    ON barter_requests (recipient_id, status);
CREATE INDEX IF NOT EXISTS idx_barter_parent
    ON barter_requests (parent_request_id);
CREATE INDEX IF NOT EXISTS idx_barter_offered_skill
    ON barter_requests (offered_skill_id);
CREATE INDEX IF NOT EXISTS idx_barter_requested_skill
    ON barter_requests (requested_skill_id);

-- Prevents a requester from spamming the same person with duplicate
-- pending proposals for the same skill. Partial index (only applies
-- while status = 'pending') because once a request is resolved, a new
-- request for the same skill is legitimate.
CREATE UNIQUE INDEX IF NOT EXISTS uq_barter_pending_per_skill
    ON barter_requests (requester_id, requested_skill_id)
    WHERE status = 'pending';

DROP TRIGGER IF EXISTS trg_barter_requests_updated_at ON barter_requests;
CREATE TRIGGER trg_barter_requests_updated_at
BEFORE UPDATE ON barter_requests
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();

-- =====================================================================
-- Milestone 4: Reviews & Ratings, Notifications, production hardening
-- =====================================================================

-- ---------------------------------------------------------------------
-- Denormalized rating summary on `users`.
--
-- Why denormalize: the profile page and every skill/marketplace card
-- needs to show "4.8 (23 reviews)". Computing AVG(rating)/COUNT(*) from
-- the reviews table on every single card render does not scale - at
-- 100k users browsing a marketplace, that's a full aggregate query per
-- card shown. Instead we maintain two running-total columns here and
-- update them incrementally via trigger (below) whenever a review is
-- inserted/updated/deleted - O(1) per write instead of O(n) per read.
-- ---------------------------------------------------------------------
ALTER TABLE users ADD COLUMN IF NOT EXISTS rating_average NUMERIC(3,2) NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS rating_count   INTEGER NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------
-- reviews
--
-- One row = one person's feedback on ONE completed trade. Tied to
-- `barter_request_id` (not just "user reviews user" in the abstract)
-- so a review is always traceable to a specific verified exchange -
-- this is what prevents fake/unearned reviews: the app layer requires
-- the underlying barter_requests row to have status = 'completed' and
-- the reviewer to be one of its two participants before allowing INSERT.
--
-- UNIQUE (barter_request_id, reviewer_id): each participant can leave
-- exactly one review per trade - stops rating manipulation via repeat
-- submissions and keeps the aggregate in `users` trustworthy.
--
-- No UPDATE/DELETE endpoints are exposed for reviews (see controller) -
-- once submitted, feedback is permanent, the same way most real
-- marketplaces treat completed reviews.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reviews (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    barter_request_id   UUID NOT NULL REFERENCES barter_requests (id) ON DELETE CASCADE,
    reviewer_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    reviewee_id         UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    rating              SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment             TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT chk_review_not_self CHECK (reviewer_id <> reviewee_id),
    CONSTRAINT uq_review_per_request_reviewer UNIQUE (barter_request_id, reviewer_id)
);

-- Profile pages query "all reviews received by user X, newest first" -
-- this composite index serves that exactly.
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews (reviewee_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_barter_request ON reviews (barter_request_id);

-- Incrementally maintains users.rating_average / rating_count so reads
-- never have to touch the reviews table. Uses a numerically stable
-- running-average update: new_avg = old_avg + (rating - old_avg) / new_count.
CREATE OR REPLACE FUNCTION apply_review_to_rating()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE users
        SET rating_count   = rating_count + 1,
            rating_average = ROUND(
                (rating_average * rating_count + NEW.rating) / (rating_count + 1), 2
            )
        WHERE id = NEW.reviewee_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE users
        SET rating_count   = GREATEST(rating_count - 1, 0),
            rating_average = CASE
                WHEN rating_count - 1 <= 0 THEN 0
                ELSE ROUND((rating_average * rating_count - OLD.rating) / (rating_count - 1), 2)
            END
        WHERE id = OLD.reviewee_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_reviews_apply_rating ON reviews;
CREATE TRIGGER trg_reviews_apply_rating
AFTER INSERT OR DELETE ON reviews
FOR EACH ROW
EXECUTE FUNCTION apply_review_to_rating();

-- ---------------------------------------------------------------------
-- notifications
--
-- One row = one event a user should be told about (a request arrived,
-- was accepted, a review came in, etc). `related_request_id` /
-- `related_review_id` are nullable pointers back to the source record
-- so the frontend can deep-link "View request" from the notification -
-- kept as two separate nullable FKs rather than a generic
-- (entity_type, entity_id) pair, because Postgres can enforce real
-- referential integrity on typed FKs but not on a polymorphic pair.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    type                 VARCHAR(40) NOT NULL CHECK (type IN (
                            'request_received', 'request_accepted', 'request_rejected',
                            'request_cancelled', 'request_countered', 'request_completed',
                            'review_received'
                          )),
    title                VARCHAR(150) NOT NULL,
    message              TEXT,
    related_request_id   UUID REFERENCES barter_requests (id) ON DELETE SET NULL,
    related_review_id    UUID REFERENCES reviews (id) ON DELETE SET NULL,
    is_read              BOOLEAN NOT NULL DEFAULT FALSE,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- The notification bell always queries "my unread, newest first" or
-- "all of mine, newest first, paginated" - this one composite index
-- covers both access patterns (is_read is a leading boolean filter,
-- so Postgres can also use it for the unread-only query).
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
    ON notifications (user_id, is_read, created_at DESC);

-- =====================================================================
-- Production indexing pass
-- Composite indexes added after real query patterns emerged in
-- Milestones 2-4, covering the JOIN'd lookups the review/notification
-- controllers now perform against users/skills.
-- =====================================================================
CREATE INDEX IF NOT EXISTS idx_users_rating ON users (rating_average DESC) WHERE rating_count > 0;

