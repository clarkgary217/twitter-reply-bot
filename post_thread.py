#!/usr/bin/env python3
"""
Post a thread to X/Twitter.
Usage: python post_thread.py tweets.txt
       python post_thread.py "Tweet 1" "Tweet 2" "Tweet 3"
       DRY_RUN=1 python post_thread.py tweets.txt

File format: One tweet per line (blank lines ignored)
"""
import os
import sys
import time
from pathlib import Path

# Load .env from script directory
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    for line in env_path.read_text().splitlines():
        if "=" in line and not line.startswith("#"):
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

import tweepy

def main():
    tweets = []
    
    # Check if first arg is a file
    if len(sys.argv) > 1:
        if Path(sys.argv[1]).exists():
            content = Path(sys.argv[1]).read_text()
            tweets = [t.strip() for t in content.split("\n") if t.strip()]
        else:
            tweets = [t.strip() for t in sys.argv[1:] if t.strip()]
    else:
        content = sys.stdin.read()
        tweets = [t.strip() for t in content.split("\n") if t.strip()]
    
    if len(tweets) < 2:
        print("Error: Need at least 2 tweets for a thread", file=sys.stderr)
        sys.exit(1)
    
    # Validate lengths
    for i, t in enumerate(tweets):
        if len(t) > 280:
            print(f"Warning: Tweet {i+1} is {len(t)} chars, truncating", file=sys.stderr)
            tweets[i] = t[:277] + "..."
    
    print(f"Thread ({len(tweets)} tweets):")
    for i, t in enumerate(tweets, 1):
        print(f"\n[{i}] ({len(t)} chars)")
        print(t)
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
    
    # Post first tweet
    resp = client.create_tweet(text=tweets[0])
    root_id = resp.data["id"]
    prev_id = root_id
    print(f"✅ Posted 1/{len(tweets)}")
    
    # Post replies
    for i, t in enumerate(tweets[1:], 2):
        time.sleep(1)  # Small delay between tweets
        resp = client.create_tweet(text=t, in_reply_to_tweet_id=prev_id)
        prev_id = resp.data["id"]
        print(f"✅ Posted {i}/{len(tweets)}")
    
    print(f"\n🧵 Thread: https://x.com/i/status/{root_id}")

if __name__ == "__main__":
    main()
