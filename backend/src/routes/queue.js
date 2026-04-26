const express = require("express");
const router  = express.Router();
const { supabase }      = require("../lib/supabase");
const { rebalanceQueue } = require("../services/queueManager");

/**
 * PATCH /queue/:visitId/call
 * Doctor calls the patient — removes from triaged queue, marks in_consultation.
 */
router.patch("/:visitId/call", async (req, res) => {
  const { visitId } = req.params;

  const { error } = await supabase
    .from("visits")
    .update({ status: "in_consultation", called_at: new Date().toISOString() })
    .eq("id", visitId);

  if (error) return res.status(500).json({ error: error.message });

  await rebalanceQueue();
  console.log(`📢 Patient called for visit ${visitId}`);
  res.json({ status: "called" });
});

/**
 * PATCH /queue/:visitId/complete
 * Doctor finishes the consultation — final status update.
 */
router.patch("/:visitId/complete", async (req, res) => {
  const { visitId } = req.params;

  const { error } = await supabase
    .from("visits")
    .update({ status: "completed", completed_at: new Date().toISOString() })
    .eq("id", visitId);

  if (error) return res.status(500).json({ error: error.message });

  await rebalanceQueue();
  console.log(`✅ Consultation complete for visit ${visitId}`);
  res.json({ status: "completed" });
});

module.exports = router;
