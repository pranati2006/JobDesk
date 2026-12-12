# JobDesk

JobDesk imports LinkedIn job alert emails, prepares tailored résumés, and tracks applications and selection rounds. It runs on your computer with React, FastAPI, and SQLite.

## Start on Windows

1. Extract the ZIP to a writable folder. Install Python 3.11 or newer and the Windows Python launcher if you do not already have them.
2. Double-click **Start-JobDesk.bat**. The first run installs Python dependencies. The React build is included. If you want to rebuild the frontend from source, install Node.js LTS and run `npm ci` and `npm run build` inside `web`.
3. Open [JobDesk](http://127.0.0.1:8000). Select **Load sample** to try the workflow. The sample job URL is illustrative.
4. Enter your résumé details under **Profile**. Put each project or experience bullet on a separate line.

## Connect Gmail

1. Enable email notifications for your LinkedIn job alerts.
2. In Gmail, create a label called `LinkedInJobs`. Label one actual alert to test. You can make a Gmail filter based on the sender and subject of your genuine alerts to apply the label automatically.
3. Turn on 2-Step Verification and create a [Google app password](https://myaccount.google.com/apppasswords). A dedicated Gmail inbox for alerts limits the mail that is available to the app password. App password availability depends on your account settings or administrator.
4. Open the local `.env` file created on first launch and fill in `JOBDESK_GMAIL_ADDRESS` and `JOBDESK_GMAIL_APP_PASSWORD`. If you chose a different label, set `JOBDESK_GMAIL_LABEL` accordingly. Keep this file private.
5. Restart JobDesk. It syncs at startup and every five minutes while running. You can also select **Sync Gmail**. It opens only the configured label in read-only mode and deduplicates jobs by LinkedIn ID.

If you cannot create an app password or want to test an alert without connecting Gmail, open the email in Gmail, choose **More → Download message**, then use **Import .eml**. JobDesk reads direct LinkedIn job links in the email. The linked post may contain details that the alert omits. Fill in any missing company or location and paste the full description in the job details.

## Enable local AI

Install [Ollama for Windows](https://ollama.com/download/windows), then run:

```powershell
ollama pull qwen2.5:3b
```

Keep Ollama running and choose **Tailor with Ollama**. You can set a different locally installed model using `JOBDESK_OLLAMA_MODEL` in `.env`. Review the draft for accuracy, save it as a version, and download the PDF. **Tailor without AI** ranks your existing résumé material locally and works without Ollama.

## Apply and track

Open the LinkedIn link and submit your application directly. In JobDesk, choose the PDF version you used and mark the job as applied. Use **Applications** to update statuses and add selection rounds. Round times are entered and displayed as local wall-clock times.

JobDesk creates `jobdesk.sqlite3` beside the startup script. Back up this file to retain your profile, jobs, résumé versions, and rounds. Run the app on the local loopback address for personal use.
