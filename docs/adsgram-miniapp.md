# AdsGram / Daily Bonus
Deploy after CI and AdsGram moderation. Configure these server environment variables:
- ADSGRAM_ENTRY_BLOCK_ID: approved interstitial ID (int-123).
- ADSGRAM_REWARD_BLOCK_ID: approved rewarded ID (digits).
- ADSGRAM_REWARD_SECRET: randomly generated URL-safe secret (at least 32 characters; use openssl rand -hex 32). Never expose it to clients or logs.
Reward URL in AdsGram: https://YOUR_HOST/api/mini/daily/adsgram/YOUR_SECRET?userid=[userId]
Entry ads are attempted once on normal entry; errors never block navigation. Rewarded ads are optional, and are disabled unless the reward block and secret are configured. The browser cannot credit a reward. The server uses an outstanding claim, 10-minute expiry, daily cap of 3, atomic treasury debit/user credit/history and 2-minute cooldown. AdsGram documents only user ID in the callback, not a signed unique impression ID; a delayed duplicate arriving during another pending claim cannot be distinguished. Keep rewarded ads disabled until you have verified callback delivery, replay behavior and eligibility with AdsGram; protect callback URL secrecy and redact it from access logs. Test/debug ads do not send callbacks. No live ads or payments are tested by CI.
Free spin shares the bot /daily claim date and treasury settlement ID, with six equally likely payouts 5k–30k. Ads use five equally likely payouts 20k–100k. Limits reset at midnight Asia/Yangon. The existing game wheel is separate and unchanged. Insufficient treasury or database outage prevents payouts. 
