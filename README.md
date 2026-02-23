# xbot - AI-Powered X/Twitter Reply Bot

An automated reply bot that monitors sports news accounts on X and posts contextual, AI-generated replies. Built for engagement farming with a sports betting angle.

## How It Works

1. **Monitor targets** - Scans a list of sports news accounts for recent tweets
2. **Filter for high-leverage** - Only replies to newsworthy content (star players, big trades, line-moving news)
3. **Generate reply** - Uses an AI agent (Claude via OpenClaw) to write contextual replies following a style playbook
4. **Dedup & post** - Tracks replied tweets to avoid duplicates, posts via X API

## Setup

### Prerequisites

- Python 3.10+
- Node.js 18+
- X API credentials (Elevated access for posting)
- [bird CLI](https://github.com/openclaw/bird) for fetching tweets (or modify to use X API directly)

### Installation

```bash
cd xbot
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Configuration

Create a `.env` file with your X API credentials:

```env
X_API_KEY=your_consumer_key
X_API_SECRET=your_consumer_secret
X_ACCESS_TOKEN=your_access_token
X_ACCESS_TOKEN_SECRET=your_access_token_secret
```

For multiple accounts, create additional env files (e.g., `.env.secondaccount`).

## Usage

### Post a single tweet

```bash
# Python version (uses tweepy)
python post_tweet.py "Your tweet here"

# Node.js version (supports images)
node post_tweet.mjs --text "Your tweet" --image /path/to/image.png

# Dry run (no actual posting)
DRY_RUN=1 python post_tweet.py "Test"
```

### Post a thread

```bash
python post_thread.py "Tweet 1" "Tweet 2" "Tweet 3"
python post_thread.py thread.txt  # One tweet per line
```

### Reply to a tweet

```bash
python reply_tweet.py <tweet_id_or_url> "Your reply"
python reply_tweet.py https://x.com/user/status/123456 "Nice take"
```

### Authorize a new account

```bash
node twitter_auth.mjs
```

## Files

| File | Purpose |
|------|---------|
| `post_tweet.py` | Post single tweets (Python/tweepy) |
| `post_tweet.mjs` | Post tweets with images (Node.js) |
| `post_thread.py` | Post threaded content |
| `reply_tweet.py` | Reply to specific tweets |
| `twitter_auth.mjs` | OAuth flow for new accounts |
| `tweet_playbook.md` | Style guide for AI content generation |
| `reply_targets.txt` | Accounts to monitor for replies |
| `.replied_ids` | Dedup tracker (auto-generated) |

## AI Integration

This is designed to work with an AI agent that:

1. Fetches recent tweets from target accounts
2. Filters using the high-leverage rules in `tweet_playbook.md`
3. Generates replies matching the playbook voice/tone
4. Calls the posting scripts

Example cron job prompt (for OpenClaw):
```
Scan reply_targets.txt accounts for tweets < 60 min old.
Apply high-leverage filter from tweet_playbook.md.
Generate 2-3 replies. Post via reply_tweet.py.
Add posted IDs to .replied_ids.
```

## High-Leverage Filter

Only reply to tweets about **big news** to maximize engagement:

✅ **Reply to:**
- Star player news (All-Stars, All-NBA, top 50-75 players)
- Major injuries/returns
- 40+ point games, triple-doubles, historic performances
- Trades involving rotation players or better
- Coaching hires/fires, playoff implications

❌ **Skip:**
- 10-day contracts
- G-League call-ups
- Two-way signings
- Minor injury updates
- Practice squad moves

## License

MIT
