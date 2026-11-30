# App Privacy and Data Safety

Developer and publisher of record: Polarify Consulting Inc. (Canada).  
Chief executive officer: Ram K. Raman.  
App: Arxion. Bundle id: `io.arxion.app`.

Answer these from the app as built. Do not copy a template that claims analytics you did not add. Review them again if you later add accounts, crash reporting, or a model key in production. The public contact address stays `NEXT_PUBLIC_CONTACT_EMAIL`.

## What the app does with data

- Interests, theme, alerts, and saved papers stay in on-device storage (localStorage and IndexedDB). Settings can delete them. There is no account and no server profile.
- Search text is sent to the Arxion server, which queries arXiv and, for labs and authors, OpenAlex. Semantic Scholar is queried for citation counts on a paper page. These requests are not tied to an account.
- Arxion does not ship an analytics SDK, ad SDK, or tracking pixel.
- Daily reminders are scheduled on the device after the person opts in. There is no push server.
- If `AI_GATEWAY_API_KEY` or `OPENAI_API_KEY` is set, a requested reading sends the abstract (and Ask sends the retrieved abstracts) to that provider. If the keys are empty, no model is called.

## Apple App Privacy (nutrition label)

**Tracking:** No. `NSPrivacyTracking` is false in `ios/App/App/PrivacyInfo.xcprivacy`.

**Data collected by the developer:**

- If you ship **without** a model key and you do not log request bodies: choose **Data Not Collected**. Say so because queries are not stored as a user record. Mention in the privacy policy that queries are transmitted to fetch results.
- If you ship **with** a model key: declare **User Content** (search queries and paper text sent so a reading can be generated). Not linked to the user’s identity. Not used for tracking. Not used for third-party advertising. The model provider is the processor.

**Purposes you should not check:** advertising, analytics, product personalization on a server.

**Required-reason API:** UserDefaults, reason `CA92.1` (app functionality). The privacy manifest is in the Xcode target.

**Encryption:** `ITSAppUsesNonExemptEncryption` is false. The app uses HTTPS only. In App Store Connect, answer that the app does not use non-exempt encryption.

**Age rating:** research reader, no unrestricted web, no user-generated public content in this version. Complete the questionnaire yourself; do not leave it to a guess.

## Google Play Data safety

**Does your app collect or share any of the required user data types?**

- Without a model key and without server logs of queries: you can answer that collected data is not stored, and describe ephemeral network requests in the privacy policy. Play’s form still asks about data sent off the device. The accurate choice is: search queries are **collected in transit** to provide the feed, **not shared** with advertisers, **not linked** to identity, and **not retained** as a profile. If the form forces a type, use **App activity → In-app search history** with “data is processed ephemerally” if that control is offered, otherwise describe the cache as operational and short-lived.
- With a model key: also declare that paper text is sent to the model provider for the reading the person requested.

**Data types you should leave off:** location, contacts, photos, financial info, device identifiers collected by the app, crash logs, diagnostics, advertising ID.

**Security practices:** data is encrypted in transit (HTTPS). Users can delete on-device data in Settings. There is no account to delete.

**Advertising:** no.

**Families / Designed for children:** no.

## Privacy policy URL

Use the deployed origin plus `/privacy`. Set `NEXT_PUBLIC_CONTACT_EMAIL` first. The in-app terms are at `/terms`.

## Account deletion

Apple’s account-deletion rule applies when the app supports account creation. This version does not. The Settings screen deletes on-device data and says there is no account. If you add accounts later, add a server-side deletion control before submission.
