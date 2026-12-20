# Telegram news

The site refreshes its news sources on requests, with a one-hour fetch cache. The public endpoint /api/property-news returns the same stories as /news.

The GitHub Actions workflow checks every 30 minutes and sends stories from the last 24 hours to @orient_luxury_uz. It skips stories from that channel and remembers sent story IDs. If Telegram or the channel preview is unavailable, the job stops and retries on the next scheduled run.

To enable delivery, add a repository Actions secret named TELEGRAM_BOT_TOKEN. The bot must be an administrator of @orient_luxury_uz with permission to post messages. Add the token in GitHub Settings → Secrets and variables → Actions. Never commit it. The workflow can also be run manually from Actions.
