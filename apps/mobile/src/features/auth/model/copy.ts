export const SUPPORT_EMAIL = "support@marketplace.bg";

export const authCopy = {
  loginTitle: "Welcome back",
  loginSubtitle: "Log in to your account.",
  registerTitle: "Create an account",
  registerSubtitle: "Buy and sell anything, locally.",
  agree: "By creating an account, you agree to our Terms and Privacy Policy.",
  badCredentials: "Incorrect email or password. Please try again.",
  googleHint:
    "Signed up with Google? Use Continue with Google, or reset your password.",
  notVerified: "Please verify your email before logging in.",
  resend: "Resend verification email",
  resent: "Verification email sent. Check your inbox.",
  emailTaken:
    "An account with this email already exists. Try logging in instead.",
  emailNotSent:
    "Your account was created, but we couldn't send the email. Tap Resend.",
  turnstileWait: "Please wait for the human verification to finish.",
  turnstileUnavailable:
    "Human verification isn't available right now, so you can't continue. Please try again later.",
  turnstileFailed: "Verification failed. Please try again.",
  turnstileUnreachable:
    "Couldn't reach the verification service. Please try again.",
  googleFailed: "Google sign-in didn't work. Please try again.",
  googleUnverified:
    "Your Google email isn't verified yet. Verify it with Google, then try again.",
  appleFailed: "Apple sign-in didn't work. Please try again.",
  appleUnverified:
    "Your Apple email isn't verified yet. Verify it with Apple, then try again.",
  continueWithApple: "Continue with Apple",
  continueWithGoogle: "Continue with Google",
  checkEmailTitle: "Check your email",
  checkEmailBody: (email: string) =>
    `We sent a link to ${email}. Open it on this device to finish.`,
  checkEmailNoAddress: "We sent you a link. Open it on this device to finish.",
  openMail: "Open Mail",
  resendEmail: "Resend email",
  backToLogin: "Back to log in",
  verifyChecking: "Verifying your email…",
  verifySwitchTitle: "Switch accounts?",
  verifySwitchBody: (email: string | null) =>
    `You're logged in${email ? ` as ${email}` : ""}. Verifying this email logs you out and into the account the link belongs to.`,
  verifySwitchConfirm: "Verify and switch",
  verifySwitchCancel: "Stay logged in",
  verifyDone: "Your email is verified. Taking you in…",
  verifyInvalid: "This verification link is invalid or has expired.",
  sendNewLink: "Send a new link",
  forgotTitle: "Forgot password",
  forgotBody: "We'll email you a reset link.",
  forgotSent: (email: string) =>
    `If an account exists for ${email}, a password reset link is on its way. Check your inbox and spam folder.`,
  forgotSendFailed:
    "We couldn't send the email right now. Please try again later.",
  sendResetLink: "Send reset link",
  rememberedIt: "Remembered it?",
  resetTitle: "Set a new password",
  resetInvalid:
    "This reset link is invalid or has expired. Request a new one to continue.",
  resetDone: "Your password has been updated. Log in with your new password.",
  requestNewLink: "Request a new link",
  savePassword: "Save password",
  newHere: "New here?",
  haveAccount: "Already have an account?",
  forgotPassword: "Forgot password?",
  or: "or",
  offlineAction: "You're offline. Try again when you're connected.",
  offlineFull: "You're offline. Connect to the internet and try again.",
  genericError: "Something went wrong. Please try again.",
  rateLimited: (message: string, clock: string) =>
    `${message} Try again in ${clock}.`,
  rateLimitedDefault: "Too many attempts.",
  tryAgainIn: (clock: string) => `Try again in ${clock}`,
  close: "Close",
} as const;
