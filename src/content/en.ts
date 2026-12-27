// All interface text lives here so other languages can be added later.
// Email text lives in supabase/templates.
export const en = {
  appName: "Car Rental",
  tagline: "Post a rental request and compare offers from verified local agencies.",
  nav: { signIn: "Sign in", signUp: "Create account", signOut: "Sign out" },
  fields: {
    fullName: "Full name",
    email: "Email",
    password: "Password",
    newPassword: "New password",
    accountType: "Account type",
    customer: "I want to rent a car",
    agency: "I represent a rental agency",
  },
  signUp: {
    title: "Create account",
    submit: "Create account",
    checkEmail: "Check your email for a link to confirm your account.",
    haveAccount: "Already have an account?",
  },
  signIn: {
    title: "Sign in",
    submit: "Sign in",
    forgot: "Forgot your password?",
    noAccount: "No account yet?",
  },
  forgot: {
    title: "Reset your password",
    submit: "Send reset link",
    sent: "If an account exists for that email, a reset link is on its way.",
  },
  reset: { title: "Choose a new password", submit: "Save password" },
  errors: {
    name: "Enter your name (up to 100 characters).",
    email: "Enter a valid email address.",
    password: "Use 8 to 72 characters with at least one letter and one number.",
    accountType: "Choose an account type.",
    credentials: "Email or password is incorrect, or the email is not confirmed yet.",
    link: "That link is invalid or has expired. Request a new one.",
    accountExists:
      "An account with this email already exists. Sign in, or reset your password. Each email can have only one account, so use a different email for a separate customer or agency account.",
    generic: "Something went wrong. Please try again.",
  },
  areas: {
    customer: { title: "Customer area", body: "Your requests and bookings will appear here." },
    agency: {
      title: "Agency area",
      body: "Your offers and bookings will appear here.",
      noAgency: "No agency is linked to your account yet.",
      status: {
        pending: "Waiting for approval",
        approved: "Approved",
        rejected: "Rejected",
        suspended: "Suspended",
      },
      memberRole: { owner: "Owner", staff: "Staff" },
    },
    admin: { title: "Admin area", body: "Agency approvals will appear here." },
  },
} as const;
