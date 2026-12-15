# /3d "Notify me": automatic sign-ups

## Current setup: FormSubmit (no sheet, no script)

`race.notify.endpoint` in `public/data/going3d.json` is `https://formsubmit.co/ajax/contact@roboracer.ai`.
Each sign-up on `/3d` is emailed to contact@roboracer.ai by FormSubmit (a third-party form service).

**One-time activation:** the first sign-up ever sent makes FormSubmit email an activation link to
contact@roboracer.ai. Submit your own address once on the live page, open that email, click the link.
Until then the form shows "That didn't go through" (nothing is lost; the address that triggered the
activation is not delivered, so enter it again after activating). Sign-ups then arrive as emails with a
subject "New ICRA 2027 sign-up". There is no list kept anywhere except that inbox: to announce, search
the inbox and export the addresses.

FormSubmit can take a minute or more to answer (measured: 78 s). The form therefore waits at most 5 s: a quick
refusal (for example before activation) shows "That didn't go through"; a slow answer is taken as sent and the
request finishes in the background, so the button never sits on "Sending". The inbox is the record.

Trade-offs: visitors' addresses pass through FormSubmit (a company outside the project); there is no
spreadsheet. To change either, use the Apps Script setup below and point `notify.endpoint` at its URL
(the form handles both), or empty `endpoint` to go back to the email-app fallback.

---

## Alternative: Google Sheet + Apps Script

The form on `/3d` (ICRA 2027 section) can sign people up by itself. The site is static, so it needs one
small web app to receive the email address. This uses a Google Sheet and a Google Apps Script web app
(free, no server). Until `notify.endpoint` is set in `public/data/going3d.json`, the button falls back to
opening the visitor's email app, addressed to contact@roboracer.ai.

## One-time setup (about 5 minutes, a Google account of the team)

1. Make a new Google Sheet, e.g. "ICRA 2027 sign-ups".
2. **Extensions > Apps Script**. Delete what is there and paste the script below. Save.
3. **Deploy > New deployment > type: Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy,
   and allow the permissions it asks for (it writes to the sheet and sends mail as you).
4. Copy the **Web app URL** (it ends in `/exec`).
5. Paste it into `public/data/going3d.json`, `race.notify.endpoint`. Commit it in a `content/` branch. Done:
   the form now says "Only used to tell you when the ICRA 2027 rules and registration open." and signs
   people up by itself.

## The script

```js
const SHEET = "ICRA 2027";
const NOTIFY_TO = "contact@roboracer.ai"; // a copy of each new sign-up; set "" for none

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.website) return ok(); // the hidden field: only bots fill it
    const email = String(d.email || "").trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return ok();

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
    if (sh.getLastRow() === 0) sh.appendRow(["Time", "Email", "Page"]);
    const have = sh.getLastRow() > 1 ? sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues().flat() : [];
    if (!have.includes(email)) {
      sh.appendRow([new Date(), email, String(d.page || "").slice(0, 300)]);
      if (NOTIFY_TO) MailApp.sendEmail(NOTIFY_TO, "New ICRA 2027 sign-up", email);
    }
  } catch (err) {
    // a bad request is ignored
  }
  return ok();
}

function ok() {
  return ContentService.createTextOutput("ok");
}

/** Run by hand when the rules or registration open: sends one message to everyone on the sheet. */
function announce() {
  const subject = "ICRA 2027 RoboRacer: the rules are out"; // edit before running
  const body = "Write the message here, with the link.";   // edit before running
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET);
  const emails = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues().flat();
  emails.forEach((to) => MailApp.sendEmail(to, subject, body));
}
```

After changing the script, **Deploy > Manage deployments > edit > New version** so the URL serves the new code.

## Notes

- The page cannot read the web app's reply (Google sends no CORS headers), so a request that leaves the
  browser is treated as sent and the visitor sees the thank-you line. The sheet is the record.
- The web app URL is public, as any form endpoint is. The hidden field, the address check, the length
  limit and the duplicate check keep junk out of the sheet.
- Gmail limits sending to about 100 messages a day on a free account (1,500 on Workspace). For a larger
  list, send the announcement from a mailing tool instead and export the sheet to it.
- Visitors' addresses are personal data. The line on the form says what they are used for; keep to it,
  and delete the sheet's rows when the race is over.
