#!/usr/bin/env node
/**
 * Twitter OAuth 1.0a Authorization Flow
 * Run this to get Access Token + Secret for a new account
 * 
 * Usage: node twitter_auth.mjs
 * 
 * Requires: API_KEY and API_SECRET env vars (or will prompt)
 */

import crypto from 'crypto';
import readline from 'readline';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const prompt = (q) => new Promise(resolve => rl.question(q, resolve));

// OAuth 1.0a helpers
function percentEncode(str) {
  return encodeURIComponent(str).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function generateNonce() {
  return crypto.randomBytes(16).toString('hex');
}

function generateSignature(method, url, params, consumerSecret, tokenSecret = '') {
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

async function makeOAuthRequest(method, url, consumerKey, consumerSecret, token = '', tokenSecret = '', extraParams = {}) {
  const oauthParams = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: generateNonce(),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_version: '1.0',
    ...extraParams
  };
  
  if (token) oauthParams.oauth_token = token;
  
  oauthParams.oauth_signature = generateSignature(method, url, oauthParams, consumerSecret, tokenSecret);
  
  const response = await fetch(url, {
    method,
    headers: {
      'Authorization': buildAuthHeader(oauthParams),
      'Content-Type': 'application/x-www-form-urlencoded'
    }
  });
  
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`Twitter API error: ${response.status} - ${text}`);
  }
  return Object.fromEntries(new URLSearchParams(text));
}

async function main() {
  console.log('\n🐦 Twitter OAuth Authorization\n');
  console.log('This will get Access Token + Secret for a new account.\n');
  
  // Get API credentials
  let apiKey = process.env.API_KEY || process.env.TWITTER_API_KEY;
  let apiSecret = process.env.API_SECRET || process.env.TWITTER_API_SECRET;
  
  if (!apiKey) {
    apiKey = await prompt('Enter API Key (Consumer Key): ');
  }
  if (!apiSecret) {
    apiSecret = await prompt('Enter API Secret (Consumer Secret): ');
  }
  
  console.log('\n⏳ Requesting authorization URL...\n');
  
  try {
    // Step 1: Get request token
    const requestToken = await makeOAuthRequest(
      'POST',
      'https://api.twitter.com/oauth/request_token',
      apiKey,
      apiSecret,
      '',
      '',
      { oauth_callback: 'oob' }
    );
    
    if (!requestToken.oauth_token) {
      throw new Error('Failed to get request token');
    }
    
    // Step 2: Direct user to authorize
    const authUrl = `https://api.twitter.com/oauth/authorize?oauth_token=${requestToken.oauth_token}`;
    
    console.log('📱 Open this URL in your browser (logged into the NEW account):\n');
    console.log(`   ${authUrl}\n`);
    console.log('After authorizing, Twitter will show you a PIN code.\n');
    
    const pin = await prompt('Enter the PIN: ');
    
    console.log('\n⏳ Exchanging for access token...\n');
    
    // Step 3: Exchange for access token
    const accessToken = await makeOAuthRequest(
      'POST',
      'https://api.twitter.com/oauth/access_token',
      apiKey,
      apiSecret,
      requestToken.oauth_token,
      requestToken.oauth_token_secret,
      { oauth_verifier: pin.trim() }
    );
    
    console.log('✅ SUCCESS!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log(`Account: @${accessToken.screen_name} (ID: ${accessToken.user_id})`);
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    console.log('ACCESS_TOKEN=' + accessToken.oauth_token);
    console.log('ACCESS_TOKEN_SECRET=' + accessToken.oauth_token_secret);
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('\nSave these somewhere safe! You\'ll need them to post as this account.\n');
    
  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
  
  rl.close();
}

main();
