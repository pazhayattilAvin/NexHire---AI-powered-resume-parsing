# NexHire

NexHire is a recruitment prototype for uploading a PDF resume, reviewing a candidate profile and working with job applications. The React frontend calls a TypeScript API that handles accounts, files and saved results.

**Demo mode.** The tested parser returns sample skills. It does not extract the applicant’s actual skills. Use a fictional resume and test account. The report below records the limitations of the real AI path.

## Screenshots

These screenshots follow a fictional internship from the recruiter’s editor to the candidate’s job board. The React frontend and Express API ran locally using SQLite and the project’s mock parsing mode.

| Recruiter job editor | Saved job listing | Candidate dashboard |
| --- | --- | --- |
| ![Recruiter job editor](job-editor.jpg) | ![Saved job listing](listings.jpg) | ![Candidate dashboard](candidate-jobs.jpg) |

## Try the upload flow

Register a test account, sign in and upload a sample PDF. Retrieve the saved record and compare the displayed skills with the document. The flow demonstrates persistence, while the skills remain mock data.

## Internal test report

Tested on 25 August 2026 using the repository's installed dependencies.

## Checks completed

| Check | Result |
| --- | --- |
| Frontend production build (`npm.cmd run build`) | Passed |
| Frontend lint (`npm.cmd run lint`) | Passed with 7 warnings |
| Backend TypeScript check (`npx.cmd tsc --noEmit`) | Passed |
| Backend automated test (`npm.cmd test`) | Failed: the script is a placeholder |
| API health endpoint | Passed: `GET /api/health` returned 200 |
| Supplied upload workflow | Passed: registration, authentication, PDF upload, mock parsing, persistence, and resume retrieval all returned 201/200 |

## Issues found

| Severity | Area | Issue | Evidence / impact |
| --- | --- | --- | --- |
| High | Backend startup | `npm run dev` does not start in this environment. | `tsx watch src/index.ts` exits with `uv_os_get_passwd returned ENOMEM` on Node 24.13.0. Compiling with TypeScript and running the generated JavaScript starts the API successfully. Pin a supported Node version and/or update `tsx`. |
| High | AI features | Setting `OPENAI_API_KEY` disables the mock but the real AI implementation always throws `Real AI parsing not implemented yet`. | Resume uploads, job creation, and job applications fail with HTTP 500 whenever an API key is configured. |
| High | Authorization | A candidate can apply using any resume ID. | `POST /api/jobs/:jobId/apply` fetches the resume by ID but never verifies `resume.candidate_id === req.user.userId`; this permits a user to submit another candidate's resume. |
| Medium | File uploads | Uploads have no file type, MIME, or size validation. | The endpoint accepts the uploaded field and reads it synchronously. A client can upload arbitrary or very large files, which creates security and availability risk. |
| Medium | Document parsing | The advertised PDF/DOC/DOCX parsing is not implemented. | The service merely extracts printable ASCII sequences from binary data. Scanned PDFs and typical DOC/DOCX files will not yield reliable text; mock AI then returns the same hard-coded profile regardless of the file. |
| Medium | Authentication | The server falls back to a known JWT secret. | If `JWT_SECRET` is missing, it signs tokens using `default_secret`, enabling token forgery in a misconfigured deployment. Require a strong secret at startup. |
| Medium | Input validation | Authentication and job endpoints lack request-body validation. | Missing or malformed fields can reach Prisma/bcrypt/AI calls and produce generic HTTP 500 errors instead of clear 400 responses. Add schema validation and length limits. |
| Medium | Deployment config | Frontend API URLs are hard-coded to `http://localhost:5000`. | A production deployment or a different host/port cannot work without rebuilding the frontend. Use a Vite environment variable and document it. |
| Low | Test coverage | No backend test suite is configured. | `npm test` runs `echo "Error: no test specified" && exit 1`; current behavior is not protected by automated regression tests. |
| Low | Frontend quality | Lint reports seven warnings. | Unused imports/catch variables appear in the dashboards, and both data-fetch effects omit their fetch function from dependencies. This can lead to stale-closure problems if those components evolve. |
| Low | API policy | CORS allows every origin. | `app.use(cors())` accepts requests from any website. Restrict permitted origins for production. |

<img width="621" height="610" alt="image" src="https://github.com/user-attachments/assets/5fcd0485-5381-455c-9c2b-34594b20df36" />

<img width="1476" height="662" alt="image" src="https://github.com/user-attachments/assets/a8cd2a57-1043-4895-ac02-d92a36bdcc99" />




## Notes

- The end-to-end upload check created one test candidate and one resume in the local SQLite development database.
- The test uses mock AI because no OpenAI API key is configured. The parsed skills are therefore not derived from the uploaded resume.
- The project compiled successfully despite the development launcher issue; the launcher failure is environment/runtime compatibility, not a TypeScript compilation error.


## Recommended priority

1. Fix resume ownership validation and remove the fallback JWT secret.
2. Add upload validation and a real document-extraction pipeline.
3. Implement the real AI integration or keep mock mode explicitly limited to development.
4. Make backend startup reproducible with a supported Node/`tsx` combination.
5. Add API integration tests and address the frontend lint warnings.
