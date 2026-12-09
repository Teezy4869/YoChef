// =============================================================================
// Edge Function: youtube-refresh (YoChef v2, steps 4.4 and 4.9)
// Daily, bounded re-verification of stored YouTube data, then automatic video suggestions for
// published recipes without one (4.9), then the retention step (E10: rows not verified within
// 30 days are deleted). Called by pg_cron through pg_net with the header x-refresh-secret;
// deployed with --no-verify-jwt. Body (optional): {"autofillLimit": 0..90}, default 60.
// Scheduled execution is NOT VERIFIED until the owner runs supabase/scripts/youtube_schedule.sql.
// =============================================================================
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';

import { checkRefreshSecret } from '../_shared/auth.ts';
import { ContractError, errorResponse, jsonResponse } from '../_shared/http.ts';
import {
  autofillLimit,
  checkVideos,
  planAutofill,
  toRefreshResults,
  type AutofillDue,
  type VideoCheck,
} from '../youtube-search/contract.ts';

// 50 ids cost one unit; several batches keep up when many videos fall due on the same day.
const REFRESH_BATCHES = 6;

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  try {
    if (req.method !== 'POST') throw new ContractError('method_not_allowed', 'Only POST requests are supported.');
    checkRefreshSecret(req.headers.get('x-refresh-secret'), Deno.env.get('YOUTUBE_REFRESH_SECRET'));
    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceKey) throw new ContractError('config_error', 'The function is missing its Supabase settings.');
    const db = createClient(url, serviceKey, { auth: { persistSession: false } });
    const body = await req.json().catch(() => ({}));
    const deps = { fetchImpl: fetch, apiKey: Deno.env.get('YOUTUBE_API_KEY') };

    let claimedTotal = 0;
    let quotaExhausted = false;
    const applied = { verified: 0, unavailable: 0, failed: 0 };
    for (let batch = 0; batch < REFRESH_BATCHES && !quotaExhausted; batch++) {
      const { data: claimed, error: claimError } = await db.rpc('claim_videos_for_refresh', { p_limit: 50 });
      if (claimError) throw new ContractError('internal_error', 'Could not claim videos for refresh.');
      const ids = [...new Set(((claimed ?? []) as { youtube_video_id: string }[]).map((r) => r.youtube_video_id))];
      if (ids.length === 0) break;
      claimedTotal += ids.length;
      let checks: Map<string, VideoCheck> | null = null;
      try {
        checks = await checkVideos(ids, deps);
      } catch (err) {
        // Recorded as failed for each id, never as verified; retention below still runs.
        quotaExhausted = err instanceof ContractError && err.code === 'quota_exceeded';
      }
      const { data, error } = await db.rpc('apply_video_refresh', { p_results: toRefreshResults(ids, checks) });
      if (error) throw new ContractError('internal_error', 'Could not apply refresh results.');
      for (const k of ['verified', 'unavailable', 'failed'] as const) applied[k] += Number(data?.[k] ?? 0);
      if ((claimed ?? []).length < 50) break;
    }

    let autofill: unknown = { assigned: 0, no_result: 0, failed: 0, skipped: 0 };
    const limit = autofillLimit(body?.autofillLimit);
    if (!quotaExhausted && limit > 0) {
      const { data: due, error: dueError } = await db.rpc('claim_recipes_for_autofill', { p_limit: limit });
      if (dueError) throw new ContractError('internal_error', 'Could not claim recipes for autofill.');
      if ((due ?? []).length > 0) {
        const plan = await planAutofill(due as AutofillDue[], deps);
        quotaExhausted = plan.quotaExhausted;
        const { data, error } = await db.rpc('apply_video_autofill', { p_results: plan.results });
        if (error) throw new ContractError('internal_error', 'Could not apply autofill results.');
        autofill = data;
      }
    }

    const { data: deleted, error: expireError } = await db.rpc('expire_stale_videos');
    if (expireError) throw new ContractError('internal_error', 'Could not run the retention step.');
    return jsonResponse({ claimed: claimedTotal, applied, autofill, deleted, quotaExhausted, requestId });
  } catch (err) {
    return errorResponse(err, requestId);
  }
});
