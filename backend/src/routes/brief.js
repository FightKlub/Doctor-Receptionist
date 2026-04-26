const express = require("express");
const router  = express.Router();
const { supabase } = require("../lib/supabase");

/**
 * GET /brief/list/active
 * Returns all triaged visits ordered by queue slot.
 * IMPORTANT: must be defined BEFORE /:visitId so Express doesn't treat "list" as a param.
 */
router.get("/list/active", async (req, res) => {
  const { data, error } = await supabase
    .from("visits")
    .select(`
      id, score, queue, queue_slot,
      estimated_wait_mins, status, started_at,
      escalated, escalated_from,
      patients ( name, age )
    `)
    .eq("status", "triaged")
    .order("queue_slot", { ascending: true });

  if (error) return res.status(500).json({ error: error.message });
  res.json(data || []);
});

/**
 * GET /brief/:visitId
 * Returns full visit data + pre_visit_brief for the selected patient.
 */
router.get("/:visitId", async (req, res) => {
  const { visitId } = req.params;

  const { data, error } = await supabase
    .from("visits")
    .select(`
      id, score, queue, queue_slot,
      estimated_wait_mins, status, started_at,
      score_breakdown, red_flags,
      pre_visit_brief, brief_generated_at,
      escalated, escalated_from,
      patients ( name, age )
    `)
    .eq("id", visitId)
    .single();

  if (error || !data) return res.status(404).json({ error: "Visit not found" });
  res.json(data);
});

module.exports = router;
