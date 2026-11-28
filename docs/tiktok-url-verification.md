# TikTok URL verification (tikcast.cloud)

TikTok does **not** auto-check that pages return 200. You must **verify ownership** in the Developer Portal. Until then, Terms / Privacy / Website show **“This URL is not verified.”**

## Recommended: verify the whole domain (DNS)

Works for `https://tikcast.cloud/`, `/terms`, `/privacy`, and Login Kit redirect in one step.

1. Open [TikTok Developer Portal](https://developers.tiktok.com/) → your app.
2. At the top of the app page, click **URL properties** (or **Verify URL properties** under any URL field).
3. In the modal, set **URL properties for** to **Production** (required for Terms/Privacy/Website — even if you test Login in **Sandbox**).
4. Choose **Domain** (not URL prefix).
5. Enter: `tikcast.cloud` (no `https://`, no path).
6. TikTok shows a **DNS TXT** record (host/name + value). Copy it.
7. In **IONOS** → DNS for `tikcast.cloud` → add **TXT** record exactly as TikTok specifies (often host `@` or `_tiktok` — follow their label).
8. Wait **5–30 minutes** (sometimes up to 24h), then click **Verify** again in TikTok.

After domain verification succeeds, **Verify URL properties** on each field should pass for:

- `https://tikcast.cloud/`
- `https://tikcast.cloud/terms`
- `https://tikcast.cloud/privacy`

## Alternative: URL prefix + signature file

If DNS is slow:

1. **URL properties** → **URL prefix** → enter `https://tikcast.cloud/` (include trailing slash if TikTok shows it).
2. Download the `.txt` verification file from TikTok.
3. Put it in the repo at:
   ```text
   apps/dashboard/public/<exact-filename-from-tiktok>.txt
   ```
4. Deploy: `./scripts/deploy-vps.sh`
5. Open in browser: `https://tikcast.cloud/<exact-filename-from-tiktok>.txt` → must show plain text, **200**, no redirect.
6. Click **Verify** in TikTok.

## Portal fields (use these exact URLs)

| Field | URL |
|--------|-----|
| Web/Desktop URL | `https://tikcast.cloud/` |
| Terms of Service | `https://tikcast.cloud/terms` |
| Privacy Policy | `https://tikcast.cloud/privacy` |
| Login redirect (Login Kit) | `https://tikcast.cloud/api/auth/tiktok/callback` |

**Security → Trusted domains:** add `https://tikcast.cloud` (no path).

## Sandbox vs Production

| Mode | Purpose |
|------|---------|
| **Production** | Verify URLs, submit for review, public release |
| **Sandbox** | Test Login with **target users** only |

You can verify URLs in **Production** while still developing Login in **Sandbox**.

## Quick checks

```bash
curl -sI https://tikcast.cloud/terms | head -3
curl -sI https://tikcast.cloud/privacy | head -3
```

All should be `HTTP/2 200` with no redirect chain.