-- Stripe payments removed: drop unused checkout session column.
ALTER TABLE `validation_leads` DROP COLUMN `stripe_session_id`;
