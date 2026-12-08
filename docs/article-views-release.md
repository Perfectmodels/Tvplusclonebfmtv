# Article views — release procedure

Base: deployed replay correction 8d17acd. No production changes yet.

1. On a staging database, apply `article-views-per-click.sql`. Confirm RLS is enabled and existing published-only SELECT policy is present. Verify anon cannot execute record_article_view_v2, service_role can.
2. On staging, use a published test article. Record its initial count N, open it twice in under 3 seconds, verify the API returns N+1 and N+2 (assuming no concurrent visitors), and confirm the row increased by two. Test concurrent POSTs, reload, two distinct browsers, internal navigation, back/forward restore, canonical links, invalid code (404/400), cross-site request (403), crawler (204). Verify no count on link prefetch and no double count on re-render.
3. Once authorized, apply the migration to production; check permissions and schema reload. Deploy this exact commit. Verify on the live site. No historical totals are reset.
4. The previous RPC is left unchanged for rollback; after the release is verified, revoke its anonymous/authenticated execution in a separately approved change if no old clients depend on it.
5. Rollback uses the prior deployment; the migration is additive and retains existing rows.

One POST and one atomic SQL upsert per actual view. No polling, no new cron, no new secret. The existing per-IP API rate limiter and origin/bot checks remain; failed network requests or blocked abusive traffic are not counted. No automatic retry of a non-idempotent request.
