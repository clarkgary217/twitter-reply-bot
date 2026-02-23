#!/usr/bin/env python3
"""
Reply to a tweet.
Usage: python reply_tweet.py <tweet_id> "Your reply text"
       DRY_RUN=1 python reply_tweet.py 123456789 "Test reply"
"""
import os
import sys
from pathlib import Path

# Load .env from script directory
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    for line in env_path.read_text().splitlines():
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

import tweepy

def extract_tweet_id(url_or_id: str) -> str:
    """Extract tweet ID from URL or return as-is if already an ID."""
    if "status/" in url_or_id:
        return url_or_id.split("status/")[1].split("?")[0].split("/")[0]
    return url_or_id

def main():
    if len(sys.argv) < 3:
        print("Usage: python reply_tweet.py <tweet_id_or_url> \"reply text\"", file=sys.stderr)
        sys.exit(1)
    
    tweet_id = extract_tweet_id(sys.argv[1])
    reply_text = " ".join(sys.argv[2:])
    
    if len(reply_text) > 280:
        print(f"Warning: Reply is {len(reply_text)} chars, truncating", file=sys.stderr)
        reply_text = reply_text[:277] + "..."
    
    print(f"Replying to: {tweet_id}")
    print(f"Reply ({len(reply_text)} chars):")
    print(reply_text)
    print()
    
    if os.getenv("DRY_RUN", "0") == "1":
        print("[DRY RUN] Not posting.")
        return
    
    client = tweepy.Client(
        consumer_key=os.environ["X_API_KEY"],
        consumer_secret=os.environ["X_API_SECRET"],
        access_token=os.environ["X_ACCESS_TOKEN"],
        access_token_secret=os.environ["X_ACCESS_TOKEN_SECRET"],
    )
    
    resp = client.create_tweet(text=reply_text, in_reply_to_tweet_id=tweet_id)
    print(f"✅ Replied: https://x.com/i/status/{resp.data['id']}")

if __name__ == "__main__":
    main()
