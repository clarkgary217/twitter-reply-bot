#!/usr/bin/env python3
"""
Post a single tweet to @clarkknowsball.
Usage: python post_tweet.py "Your tweet text here"
       echo "Tweet text" | python post_tweet.py
       DRY_RUN=1 python post_tweet.py "Test tweet"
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

def main():
    # Get tweet text from args or stdin
    if len(sys.argv) > 1:
        tweet = " ".join(sys.argv[1:])
    else:
        tweet = sys.stdin.read().strip()
    
    if not tweet:
        print("Error: No tweet text provided", file=sys.stderr)
        sys.exit(1)
    
    if len(tweet) > 280:
        print(f"Warning: Tweet is {len(tweet)} chars, truncating to 280", file=sys.stderr)
        tweet = tweet[:277] + "..."
    
    print(f"Tweet ({len(tweet)} chars):")
    print(tweet)
    print()
    
    if os.getenv("DRY_RUN", "0") == "1":
        print("[DRY RUN] Not posting.")
        return
    
    client = tweepy.Client(
        consumer_key=os.environ["X_API_KEY"],
        consumer_secret=os.environ["X_API_SECRET"],
        access_token=os.environ["X_ACCESS_TOKEN"],
        access_token_secret=os.environ["X_ACCESS_SECRET"],
    )
    
    resp = client.create_tweet(text=tweet)
    print(f"✅ Posted: https://x.com/clarkknowsball/status/{resp.data['id']}")

if __name__ == "__main__":
    main()
