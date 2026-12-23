# Setting up Sign in with Google

The app sends the weekly reports through the Gmail account of the person using it. For the **Sign in with Google** button to work, the app itself has to be registered with Google once. This page is for whoever maintains the app.

**Until this is done the button does not show**, and the app offers the app password only.

## 1. Register the app

In the [Google Cloud console](https://console.cloud.google.com/), signed in as the owner of the app:

1. Make a **new project**, called Weekly Performance. Do not share one with another app: Google approves a project as a whole and shows one app name for it, and when someone takes away the project's permission, every app in it is signed out.
2. In **APIs & Services > Library**, find **Gmail API** and click **Enable**.
3. In **Google Auth Platform**, fill in the app name and a support email address. For the audience, choose **External**.
4. Under **Data access**, add these permissions: `openid`, `.../auth/userinfo.email` and `.../auth/gmail.send`. The app asks for nothing else.
5. Under **Clients**, create a client of the type **Desktop app**. Copy the client ID and client secret before you close the box: Google may not show the secret again.

## 2. Give the two values to the build

**Never write them in a file in this repository.** It is public.

- **On GitHub:** in the repository's **Settings > Secrets and variables > Actions**, add two repository secrets named `GOOGLE_OAUTH_CLIENT_ID` and `GOOGLE_OAUTH_CLIENT_SECRET`. The next build of the app has the button. The build's log says `Google sign-in: included`, or what is wrong with the two values.
- **On your own computer:** set environment variables with the same two names, then run `npm start`.

Anyone who has the installed app can dig these two values out of it. Google knows this about desktop apps and does not rely on the secret staying secret; the sign-in is protected in another way (PKCE). They are kept out of the repository so that nobody can lift them from there and pretend to be this app.

## 3. Who can sign in

This is set under **Audience** in the same place.

| Setting                         | Who can sign in                          | What they notice                                    |
| ------------------------------- | ---------------------------------------- | --------------------------------------------------- |
| Testing                         | Only people you list by hand (up to 100) | A warning, and they must sign in again every 7 days |
| In production, not approved yet | Anyone, up to 100 new people ever        | An "unverified app" warning                         |
| In production, approved         | Anyone                                   | No warning                                          |

The 100 cannot be raised or reset, so use Testing while trying things out. See Google's page on [app audience](https://support.google.com/cloud/answer/15549945).

## 4. Ask Google to approve it

Sending email is what Google calls a sensitive permission, so it checks the app first. Google says this can take up to 10 days. It needs:

- A **home page** for the app that anyone can open, saying what the app does.
- A **privacy policy** on the same website, linked from the home page. It must say what the app does with the Google account: it keeps the email address and the sign-in on the person's own computer, uses them only to send the reports the person asks for, and shares them with nobody.
- Proof that you own that website, in **Google Search Console**.
- A short **unlisted YouTube video** showing the sign-in in English, with the app's name and the client ID visible, and then a report being emailed.
- A reason for the permission. For example: "The person picks drivers and clicks Email selected. The app sends each driver their weekly report from the person's own address. It never reads mail, so the narrower gmail.send is enough."

Google's list: [sensitive scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification).

## 5. Check it for real

The automated tests use a stand-in for Google. Before a release, try the real thing once:

1. **Settings > Email > Sign in with Google**, and finish in the browser.
2. **Send test email**, and look for it in the inbox.
3. Email one report to yourself with a hidden copy address filled in. Check that the pictures show, the PDF opens, and the hidden copy arrives without showing in the first email.
4. In your Google Account, under third-party connections, take away the app's access. Send another test: the app should say Google has signed it out.

## How it works

| File in `apps/desktop/src/main/mail/` | What it does                                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `googleAuth.ts`                       | The sign-in: system browser, a one-time server on 127.0.0.1, PKCE and `state`; and getting a new access token |
| `gmailApi.ts`                         | Sends a message with the Gmail API                                                                            |
| `googleProblem.ts`                    | The plain words for everything that can go wrong                                                              |
| `emailAccount.ts`                     | Chooses between Google and the app password, and keeps both sealed                                            |

- The refresh token is sealed by the computer's safe storage in the settings file. Access tokens are only in memory. No page ever gets either one.
- When Google ends the sign-in, sending stops until the person signs in again. The app does not quietly switch to the app password, because that could send from another address.
- **Sign out of Google** forgets the sign-in on that computer only. It does not cancel it at Google, because that would sign out the person's other computers too.
