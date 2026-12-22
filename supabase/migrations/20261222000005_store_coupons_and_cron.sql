-- =============================================================================
-- Operon Store P1: Coupons & Automated pg_cron Maintenance (Idempotent)
-- =============================================================================

-- 1. Coupons table (managed exclusively via store-api)
CREATE TABLE IF NOT EXISTS commerce.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(40) NOT NULL UNIQUE,
  discount_type VARCHAR(16) NOT NULL CHECK (discount_type IN ('percent', 'fixed_credits')),
  discount_value BIGINT NOT NULL CHECK (discount_value > 0),
  min_order_credits BIGINT NOT NULL DEFAULT 0 CHECK (min_order_credits >= 0),
  max_uses INT NULL CHECK (max_uses IS NULL OR max_uses > 0),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE commerce.coupons ENABLE ROW LEVEL SECURITY;

-- Keep uppercase index clean
CREATE INDEX IF NOT EXISTS idx_commerce_coupons_active_code
  ON commerce.coupons (UPPER(code)) WHERE is_active = TRUE;

-- 2. Daily subscription status refresh helper
CREATE OR REPLACE FUNCTION commerce.refresh_subscription_statuses()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_now TIMESTAMPTZ := timezone('utc'::text, now());
  v_expired INT := 0;
  v_expiring INT := 0;
BEGIN
  UPDATE commerce.customer_subscriptions
  SET status = 'expired'::commerce.subscription_status,
      updated_at = v_now
  WHERE status IN ('active'::commerce.subscription_status, 'expiring_soon'::commerce.subscription_status)
    AND expires_at IS NOT NULL
    AND expires_at <= v_now;
  GET DIAGNOSTICS v_expired = ROW_COUNT;

  UPDATE commerce.customer_subscriptions
  SET status = 'expiring_soon'::commerce.subscription_status,
      updated_at = v_now
  WHERE status = 'active'::commerce.subscription_status
    AND expires_at IS NOT NULL
    AND expires_at > v_now
    AND expires_at <= v_now + interval '3 days';
  GET DIAGNOSTICS v_expiring = ROW_COUNT;

  RETURN jsonb_build_object(
    'marked_expired', v_expired,
    'marked_expiring', v_expiring,
    'ran_at', v_now
  );
END;
$function$;

-- 3. Enable pg_cron & register idempotent maintenance schedules
CREATE EXTENSION IF NOT EXISTS pg_cron;

DO $do$
BEGIN
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'operon-release-expired-reservations') THEN
    PERFORM cron.unschedule('operon-release-expired-reservations');
  END IF;
  PERFORM cron.schedule(
    'operon-release-expired-reservations',
    '*/10 * * * *',
    $$SELECT commerce.release_expired_reservations(NULL);$$
  );

  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'operon-refresh-subscriptions-daily') THEN
    PERFORM cron.unschedule('operon-refresh-subscriptions-daily');
  END IF;
  -- 02:00 UTC = 09:00 UTC+7 (Vietnam)
  PERFORM cron.schedule(
    'operon-refresh-subscriptions-daily',
    '0 2 * * *',
    $$SELECT commerce.refresh_subscription_statuses();$$
  );
END;
$do$;
