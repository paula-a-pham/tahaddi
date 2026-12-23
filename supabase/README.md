# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Email texts

`templates/` holds the Arabic emails (activation and new password). They are set by hand in Supabase → Authentication → Emails → Templates; the subject is in the comment at the top of each file. Paste the whole file. The font is Cairo from Google Fonts; Gmail shows Tahoma instead.
