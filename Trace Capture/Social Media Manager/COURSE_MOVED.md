# The course has its own repository

The complete course and reusable skill are saved in the private personal repository:

[From Idea to Build course](https://github.com/djd39448/from-idea-to-build-course)

[Take the course online](https://course.trustcore.50by50.dev/) · [Original ZIP archives](https://github.com/djd39448/from-idea-to-build-course/releases/tag/archive-2026-12-01)

On December 1, 2026, a fresh GitHub clone verified all 721 original files, all 507 narration
sources, and all 48 tests. Its hosted build matched all 95 original hosted files byte for byte.
Both release ZIPs were downloaded from GitHub and matched their original SHA-256 checksums.
Only after those checks, the local course files, render caches, and delivery/verification copies
were removed: 1,571 files totaling 2,679,338,405 bytes. See `COURSE_MIGRATION_RECEIPT.json`.

The live course operates independently of this computer. The installed personal `idea-to-build`
skill remains available. Justin’s application and its existing Git history are preserved.

To restore an editable copy when needed:

```sh
git clone https://github.com/djd39448/from-idea-to-build-course.git
cd from-idea-to-build-course
node migration/verify-archive.cjs --json
npm ci
npm test
npm run serve
```

Use Node 24 and your authorized personal GitHub access. The new repository README includes
production, hosting, and restoration instructions. The old localhost preview has been stopped;
use the hosted course link above for everyday viewing.
