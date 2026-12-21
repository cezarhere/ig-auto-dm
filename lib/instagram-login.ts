/**
 * Instagram Business Login (Instagram API with Instagram Login). client_id must be the
 * Instagram app ID from the Instagram product page, not the parent Meta app ID.
 * Also used to renew: signing in again replaces the stored token with a fresh 60-day one.
 */
export function startInstagramLogin() {
  window.location.href = `https://www.instagram.com/oauth/authorize?enable_fb_login=0&force_authentication=1&client_id=${process.env.NEXT_PUBLIC_INSTAGRAM_APP_ID}&redirect_uri=${process.env.NEXT_PUBLIC_INSTAGRAM_REDIRECT_URI}&response_type=code&scope=instagram_business_basic%2Cinstagram_business_manage_messages%2Cinstagram_business_manage_comments`
}
