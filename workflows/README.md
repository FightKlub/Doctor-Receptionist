# n8n Workflows

Store your exported n8n workflow JSON files in `workflows/exports`.

Recommended workflow idea:
1. Webhook receives triage request.
2. Call backend `/api/triage`.
3. Persist an audit summary to Supabase.
4. Optionally trigger alert channels for `HIGH` and `CRITICAL` urgency.
