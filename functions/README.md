# Medical camp confirmation

The verification page reads the confirmation record directly from Realtime
Database. Its public rules expose only the deliberately limited confirmation
record, and allow a one-time `pending`/`confirmed` to `verified` transition with
link deactivation. The verification timestamp is recorded in the same atomic
transaction. No Cloud Functions are needed for this flow on Firebase's free
plan.

Deploy the site and database rules:

```powershell
firebase deploy --only hosting,database
```

On the free plan, WhatsApp confirmation uses the manual flow: open the prepared
`wa.me` message, attach the downloaded QR image, send it, then mark the
confirmation as sent in the admin modal.

The shared bilingual confirmation instructions are managed separately in the
Admin Portal's **Confirmation Message** tab. Saving there updates the
instructions used for future messages and on verification pages for existing
links.

The optional Cloud Functions in this folder support the WhatsApp Cloud API
sender, but require a Firebase Blaze billing account. If enabled later, configure
the Meta Cloud API phone number ID and access token, then deploy
`sendWhatsAppConfirmation`:

```powershell
firebase functions:secrets:set WHATSAPP_ACCESS_TOKEN
firebase deploy --only functions:sendWhatsAppConfirmation
```

Set `WHATSAPP_PHONE_NUMBER_ID` and optionally `WHATSAPP_GRAPH_API_VERSION` as
Firebase Functions parameters when prompted. The sender uploads a QR image and
delivers it with the confirmation text. If the sender function is not deployed
or the Cloud API credentials are unavailable, the admin interface saves the
confirmation and offers a WhatsApp deep link plus a downloadable QR image.
