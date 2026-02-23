#!/usr/bin/env node
/**
 * Post a tweet with optional image to any configured account
 * 
 * Usage: 
 *   node post_tweet.mjs --env .env.oddsjamhoops --text "Tweet text" --image /path/to/image.png
 *   node post_tweet.mjs --env .env --text "Tweet text"  # for @clarkknowsball
 */

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

// Parse args
const args = process.argv.slice(2);
let envFile = '.env';
let text = '';
let imagePath = '';

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--env' && args[i + 1]) envFile = args[++i];
  else if (args[i] === '--text' && args[i + 1]) text = args[++i];
  else if (args[i] === '--image' && args[i + 1]) imagePath = args[++i];
}

if (!text) {
  console.error('Usage: node post_tweet.mjs --env .env.oddsjamhoops --text "Tweet" [--image /path/to/image]');
  process.exit(1);
}

// Load env file
const envPath = path.join(process.cwd(), envFile);
const envContent = fs.readFileSync(envPath, 'utf-8');
const env = {};
for (const line of envContent.split('\n')) {
  const match = line.match(/^([^#=]+)=(.*)$/);
  if (match) env[match[1].trim()] = match[2].trim();
}

const API_KEY = env.X_API_KEY;
const API_SECRET = env.X_API_SECRET;
const ACCESS_TOKEN = env.X_ACCESS_TOKEN;
const ACCESS_SECRET = env.X_ACCESS_TOKEN_SECRET;

// OAuth helpers
function percentEncode(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function generateNonce() {
  return crypto.randomBytes(16).toString('hex');
}

function generateSignature(method, url, params, consumerSecret, tokenSecret) {
  const sortedParams = Object.keys(params).sort().map(k => `${percentEncode(k)}=${percentEncode(params[k])}`).join('&');
  const baseString = `${method}&${percentEncode(url)}&${percentEncode(sortedParams)}`;
  const signingKey = `${percentEncode(consumerSecret)}&${percentEncode(tokenSecret)}`;
  return crypto.createHmac('sha1', signingKey).update(baseString).digest('base64');
}

function buildAuthHeader(params) {
  const parts = Object.keys(params).filter(k => k.startsWith('oauth_')).sort()
    .map(k => `${percentEncode(k)}="${percentEncode(params[k])}"`);
  return `OAuth ${parts.join(', ')}`;
}

async function oauthRequest(method, url, body = null, extraParams = {}) {
  const oauthParams = {
    oauth_consumer_key: API_KEY,
    oauth_nonce: generateNonce(),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: ACCESS_TOKEN,
    oauth_version: '1.0',
    ...extraParams
  };
  
  const allParams = { ...oauthParams };
  if (body && typeof body === 'object' && !(body instanceof Buffer)) {
    Object.assign(allParams, body);
  }
  
  oauthParams.oauth_signature = generateSignature(method, url, allParams, API_SECRET, ACCESS_SECRET);
  
  const headers = { 'Authorization': buildAuthHeader(oauthParams) };
  
  const fetchOpts = { method, headers };
  if (body) {
    if (body instanceof Buffer) {
      headers['Content-Type'] = 'application/octet-stream';
      fetchOpts.body = body;
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      fetchOpts.body = new URLSearchParams(body).toString();
    }
  }
  
  const response = await fetch(url, fetchOpts);
  const responseText = await response.text();
  
  if (!response.ok) {
    throw new Error(`API error ${response.status}: ${responseText}`);
  }
  
  try {
    return JSON.parse(responseText);
  } catch {
    return Object.fromEntries(new URLSearchParams(responseText));
  }
}

async function uploadMedia(imagePath) {
  const imageData = fs.readFileSync(imagePath);
  const base64Data = imageData.toString('base64');
  const mimeType = imagePath.endsWith('.png') ? 'image/png' : 'image/jpeg';
  
  // INIT
  const initResult = await oauthRequest('POST', 'https://upload.twitter.com/1.1/media/upload.json', {
    command: 'INIT',
    total_bytes: imageData.length.toString(),
    media_type: mimeType
  });
  
  const mediaId = initResult.media_id_string;
  
  // APPEND (chunked)
  const chunkSize = 5 * 1024 * 1024; // 5MB chunks
  let segmentIndex = 0;
  for (let i = 0; i < base64Data.length; i += chunkSize) {
    const chunk = base64Data.slice(i, i + chunkSize);
    await oauthRequest('POST', 'https://upload.twitter.com/1.1/media/upload.json', {
      command: 'APPEND',
      media_id: mediaId,
      media_data: chunk,
      segment_index: segmentIndex.toString()
    });
    segmentIndex++;
  }
  
  // FINALIZE
  await oauthRequest('POST', 'https://upload.twitter.com/1.1/media/upload.json', {
    command: 'FINALIZE',
    media_id: mediaId
  });
  
  return mediaId;
}

async function postTweet(text, mediaId = null) {
  const body = { text };
  if (mediaId) {
    body.media = { media_ids: [mediaId] };
  }
  
  const oauthParams = {
    oauth_consumer_key: API_KEY,
    oauth_nonce: generateNonce(),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: ACCESS_TOKEN,
    oauth_version: '1.0'
  };
  
  const url = 'https://api.twitter.com/2/tweets';
  oauthParams.oauth_signature = generateSignature('POST', url, oauthParams, API_SECRET, ACCESS_SECRET);
  
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': buildAuthHeader(oauthParams),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body)
  });
  
  const result = await response.json();
  
  if (!response.ok) {
    throw new Error(`Tweet failed: ${JSON.stringify(result)}`);
  }
  
  return result;
}

async function main() {
  try {
    let mediaId = null;
    
    if (imagePath) {
      console.log('📤 Uploading image...');
      mediaId = await uploadMedia(imagePath);
      console.log('✅ Image uploaded, media_id:', mediaId);
    }
    
    console.log('📝 Posting tweet...');
    const result = await postTweet(text, mediaId);
    
    console.log('✅ Tweet posted!');
    console.log(`https://x.com/i/status/${result.data.id}`);
    
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

main();
