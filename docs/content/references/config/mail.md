<!--
SPDX-FileCopyrightText: 2027 The HedgeDoc developers (see AUTHORS file)

SPDX-License-Identifier: CC-BY-SA-4.0
-->

# Mail

HedgeDoc can send emails to users with a local account, so that they can confirm their email
address and reset a forgotten password. This is disabled until `HD_MAIL_HOST` is set.

| environment variable | default    | example                            | description                                                                                                        |
|----------------------|------------|------------------------------------|--------------------------------------------------------------------------------------------------------------------|
| `HD_MAIL_HOST`       | -          | `mail.example.com`                 | The address of the mail server. Emails are disabled if this is empty.                                              |
| `HD_MAIL_PORT`       | `587`      | `465`                              | The port of the mail server.                                                                                       |
| `HD_MAIL_ENCRYPTION` | `starttls` | `tls`                              | `starttls` (usually port 587), `tls` (usually port 465) or `none`. Use `none` only for a mail server for testing.  |
| `HD_MAIL_USERNAME`   | -          | `nodebook`                         | The username for the mail server.                                                                                  |
| `HD_MAIL_PASSWORD`   | -          |                                    | The password for the mail server. Put it in single quotes if it contains `#`, spaces or quotes.                    |
| `HD_MAIL_FROM`       | -          | `nodeBook <nodebook@example.com>`  | The sender of the emails. Required if `HD_MAIL_HOST` is set. Most mail servers only accept the address of the user. |

Email addresses are optional for users. An address is stored after the user opened the link that was
sent to it. Confirmation links work for three days, password reset links once and for one hour.
