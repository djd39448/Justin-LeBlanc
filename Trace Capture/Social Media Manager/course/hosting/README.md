# Hosted course package

This folder builds the complete **From Idea to Build** learner site for ordinary static hosting.
The live address is [course.trustcore.50by50.dev](https://course.trustcore.50by50.dev/). Hosting is isolated from Justin's website
and from other TrustCore services. The builder makes no provider changes; deployment is a separate
authorized step. The first release was verified and shared on December 1, 2026.

The hosted course requires no sign-in. Learners open the lessons online and download the reusable
skill separately from the homepage. Progress remains local to each learner's browser. There is no
payment or account service in this package.

## Build

Run from the `Social Media Manager` directory with the repository's documented Node runtime:

```sh
node course/hosting/build-hosted.cjs --help
node course/hosting/build-hosted.cjs --json
```

The default output is `course/hosting/dist/`; rebuilding replaces that generated directory.
Use `--out /path/to/new-empty-directory` for a separate release copy. The tool needs only Node's
built-in modules and makes no network requests. JSON output reports the output directory, file
count, total bytes, and largest file; errors go to stderr with a remedy and nonzero exit code.

The allowlist includes all ten lesson pages, finished videos, approved Brian narration, animated
presentations, captions, transcripts, images, shared styles/scripts, and the original interactive
guide. Lesson content and media bytes are copied unchanged. The homepage gains a skill download
link and hosted-course footer. Curriculum files retain only shipped learner-material paths.

The skill is copied byte-for-byte from the verified
`course/hosting/Idea-to-Build-Skill.zip` archive (the verified December 1 delivery). Restore that archive if it is missing rather
than silently substituting another skill revision. Raw voice clips, production caches, provider
receipts, internal build logs, local preview servers, and old checksum files are not published.

## Host requirements and verification

Publish the **contents** of `dist/` at the new site's root, preserving paths and case. Do not deploy
the repository root, the full development course directory, or the output folder's parent. Do not
replace Justin's site, the TrustCore homepage, or any existing service.

Use a static host with HTTPS, directory-index support, real 404 responses, and byte-range responses
for MP4 and M4A files. Serve MP4 as `video/mp4`, M4A as `audio/mp4`, VTT as `text/vtt`, and the skill
ZIP as `application/zip`. `_headers` provides portable Netlify/Cloudflare-style MIME and attachment
hints plus `nosniff`; if the selected host ignores that file, configure the equivalent headers in
its own supported mechanism. No restrictive CSP or aggressive cache policy is introduced.

Before calling a deployment live, verify the homepage's Begin lesson link, all ten lesson routes,
video and narration playback/seek behavior, chapter navigation, caption responses, the original
guide, the skill download and ZIP integrity, and an unknown route's 404 response. Record the real
host, domain, deployment identifier, source revision, validation results, and rollback procedure in
the release evidence. This document does not itself claim a deployment exists.

## Cloudflare deployment

The isolated target is Worker `trustcore-course` in account
`b393d8ff72d57912119b872640d3511f`, using Custom Domain
`course.trustcore.50by50.dev` in zone `2ad6b3d042155b73baca25bea5b3be2d`.
`wrangler.jsonc` disables workers.dev and preview URLs. It routes only the twenty MP4/M4A
paths through `worker.mjs`; ordinary pages and other assets use native static delivery.
There is no database, API secret, payment service, or account creation in this deployment.

The Worker adds single HTTP byte ranges because Cloudflare Assets currently returns full
responses for Range requests. It streams selected bytes with `FixedLengthStream`, preserves
media types, uses the generated file-size manifest when Assets omits internal Content-Length, checks `If-Range`, and returns 416 for unsatisfiable ranges. Multipart or malformed
ranges fall back to a full response. HTML paths use Cloudflare's default extensionless redirects;
relative links remain in their original directories. The compatibility date is pinned to
2026-09-28, supported by the locally tested Wrangler 4.137.0 runtime.

```sh
node course/hosting/build-hosted.cjs --json
node --test course/hosting/worker.test.mjs
npx --yes wrangler@4.137.0 deploy --dry-run --config course/hosting/wrangler.jsonc
# Only with authorized deployment access and after checking target collisions:
npx --yes wrangler@4.137.0 deploy --config course/hosting/wrangler.jsonc
```

Use the existing authenticated host; never copy credentials into the release package. For this
release, Astra has a working existing Wrangler session. Transfer only `dist/`, `worker.mjs`, `media-sizes.json`, and
`wrangler.jsonc` to a new isolated release directory, check its archive checksum, and deploy from
that directory. Do not reuse a broader website workflow: some existing workflows also configure
mail and other unrelated services. Do not change plans or purchase services as part of deployment.

For a future update, record the current course version first, rebuild, validate, dry-run, deploy,
and verify the custom domain. Rollback restores the recorded course Worker version with Wrangler's
`rollback <version-id> --name trustcore-course` from this configuration directory. Do not roll back
or delete unrelated Workers, Pages projects, DNS, mail, or the parent TrustCore site. A first
release has no prior course version to restore; if it fails verification, leave the email unsent
and repair or remove only the newly created course resources after confirming their identifiers.

See `release-evidence.json` for actual deployment status and checks; configuration alone is not
proof that a site is live.
