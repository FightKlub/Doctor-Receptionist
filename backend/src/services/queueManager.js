const { supabase } = require("../lib/supabase");

const AVG_CONSULT_MINUTES = 8;
const QUEUE_ORDER = { EMERGENCY: 0, PRIORITY: 1, STANDARD: 2, ROUTINE: 3 };
const PROTECTION_THRESHOLD = 3; // times_pushed_back >= this → protected

/**
 * effective_priority = base_score + floor(wait_minutes / 5) + 15 × times_pushed_back
 * Higher = more urgent within band.
 */
function calcEffectivePriority(baseScore, triagedAt, timesPushedBack) {
  const waitMs      = Date.now() - new Date(triagedAt).getTime();
  const waitMinutes = Math.max(0, waitMs / 60000);
  return baseScore + Math.floor(waitMinutes / 5) + 15 * (timesPushedBack || 0);
}

/**
 * Re-sorts all triaged visits using the effective_priority formula and writes
 * new slot numbers. Protected patients (pushed_back ≥ 3) are never pushed back
 * further — they are kept at slot 1 within their band.
 */
async function rebalanceQueue() {
  const { data: activeVisits, error } = await supabase
    .from("visits")
    .select("id, queue, score, triaged_at, started_at, queue_slot, times_pushed_back, protected")
    .eq("status", "triaged");

  if (error) {
    console.error("rebalanceQueue fetch error:", error.message);
    return;
  }
  if (!activeVisits || activeVisits.length === 0) return;

  const now = Date.now();

  const withPriority = activeVisits.map((v) => ({
    ...v,
    effectivePriority: calcEffectivePriority(
      v.score          || 0,
      v.triaged_at     || v.started_at,
      v.times_pushed_back || 0,
    ),
  }));

  // Sort: band order first (EMERGENCY=0 … ROUTINE=3), then effectivePriority DESC
  const sorted = [...withPriority].sort((a, b) => {
    const bandDiff = (QUEUE_ORDER[a.queue] ?? 99) - (QUEUE_ORDER[b.queue] ?? 99);
    if (bandDiff !== 0) return bandDiff;
    return b.effectivePriority - a.effectivePriority;
  });

  for (let i = 0; i < sorted.length; i++) {
    const visit      = sorted[i];
    const newSlot    = i + 1;
    const oldSlot    = visit.queue_slot;
    const pushedBack = oldSlot !== null && newSlot > oldSlot;

    // Skip pushing protected patients back
    if (visit.protected && pushedBack) continue;

    const newPushedBack = pushedBack
      ? (visit.times_pushed_back || 0) + 1
      : (visit.times_pushed_back || 0);

    const isNowProtected = newPushedBack >= PROTECTION_THRESHOLD;

    await supabase
      .from("visits")
      .update({
        queue_slot:          newSlot,
        estimated_wait_mins: newSlot * AVG_CONSULT_MINUTES,
        times_pushed_back:   newPushedBack,
        protected:           isNowProtected || visit.protected,
      })
      .eq("id", visit.id);
  }
}

/**
 * Marks the visit as triaged with score data, then rebalances all active visits.
 * Returns the final slot and estimated wait for this visit.
 */
async function assignAndRebalance(visitId, scoreResult) {
  const { error: updateErr } = await supabase
    .from("visits")
    .update({
      score:              scoreResult.score,
      queue:              scoreResult.queue,
      score_breakdown:    scoreResult.breakdown,
      red_flags:          scoreResult.red_flags,
      status:             "triaged",
      triaged_at:         new Date().toISOString(),
      times_pushed_back:  0,
      protected:          false,
    })
    .eq("id", visitId);

  if (updateErr) {
    console.error("❌ Failed to update visit with score:", updateErr.message);
    throw updateErr;
  }

  await rebalanceQueue();

  const { data: updatedVisit } = await supabase
    .from("visits")
    .select("queue_slot, estimated_wait_mins")
    .eq("id", visitId)
    .single();

  return {
    queue_slot:          updatedVisit?.queue_slot || 1,
    estimated_wait_mins: updatedVisit?.estimated_wait_mins || AVG_CONSULT_MINUTES,
  };
}

module.exports = { assignAndRebalance, rebalanceQueue };
