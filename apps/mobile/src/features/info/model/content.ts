export const SUPPORT_EMAIL = "support@marketplace.bg";
export const LAST_UPDATED = "9 June 2026";

export type InfoBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "bullets"; items: readonly InfoBullet[] };

export type InfoBullet = { lead?: string; text: string };

export type InfoSection = {
  title: string;
  blocks: readonly InfoBlock[];
};

export type InfoDocument = {
  id: "terms" | "privacy" | "prohibited-items";
  title: string;
  lead: string;
  lastUpdated: string | null;
  sections: readonly InfoSection[];
};

export type Faq = { question: string; answer: string };

const p = (text: string): InfoBlock => ({ kind: "paragraph", text });
const list = (...items: (string | InfoBullet)[]): InfoBlock => ({
  kind: "bullets",
  items: items.map((item) =>
    typeof item === "string" ? { text: item } : item,
  ),
});

export const faqs: readonly Faq[] = [
  {
    question: "How do I post a listing?",
    answer:
      "Tap Sell. If you're not logged in yet, you'll be asked to log in or create an account first. Then add a title, pick a category, set your price, write a short description and add up to five photos. Tap Publish and your listing goes live straight away.",
  },
  {
    question: "How do I edit or remove a listing I posted?",
    answer:
      "Open your own listing while logged in and you'll see Edit and Delete. Editing lets you change any detail or swap photos. Deleting removes the listing and its photos permanently.",
  },
  {
    question: "How do I contact a seller?",
    answer:
      "Open the listing and tap Message seller. Your conversation appears in Messages, where you can agree on the details of the sale.",
  },
  {
    question: "I forgot my password. What do I do?",
    answer:
      "On the login screen, tap Forgot password? and enter your email. We'll send you a secure link to set a new one. You can request the same email from Settings > Change password.",
  },
  {
    question: "How do I report a suspicious listing or user?",
    answer:
      "Use Report on the listing or on the user's profile. Our admins will look into it.",
  },
];

export const terms: InfoDocument = {
  id: "terms",
  title: "Terms & Conditions",
  lead: "The rules for using MarketPlace. By creating an account or using the platform, you agree to these terms.",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      title: "1. Introduction",
      blocks: [
        p(
          'These Terms & Conditions govern your access to and use of MarketPlace (the "Platform"), a consumer-to-consumer listings service operated by [Company Name], registered in the Republic of Bulgaria with company number [UIC / EIK]. In these terms, "we", "us" and "our" refer to the operator of MarketPlace, and "you" refers to any person who accesses or uses the Platform.',
        ),
        p(
          "If you do not agree with any part of these terms, please do not use the Platform.",
        ),
      ],
    },
    {
      title: "2. Eligibility",
      blocks: [
        p(
          "You must be at least 18 years old and able to enter into a legally binding contract to use MarketPlace. By using the Platform you confirm that you meet these requirements and that the information you provide about yourself is accurate.",
        ),
      ],
    },
    {
      title: "3. Your account",
      blocks: [
        p(
          "You are responsible for keeping your login details confidential and for all activity that takes place under your account. Notify us immediately if you believe your account has been accessed without your permission. You may close your account at any time from your profile.",
        ),
      ],
    },
    {
      title: "4. Listings and content",
      blocks: [
        p(
          "When you post a listing you are responsible for the accuracy of its title, description, price, photos and any other information. Listings must describe a real item that you own and are entitled to sell, and must comply with all applicable laws of the Republic of Bulgaria and the European Union. You must not post listings that:",
        ),
        list(
          "offer illegal, stolen, counterfeit or unsafe goods;",
          "relate to weapons, drugs, tobacco, alcohol or other restricted or age-controlled products;",
          "contain misleading, fraudulent or spam content;",
          "infringe the intellectual property or privacy rights of others; or",
          "are offensive, discriminatory or otherwise unlawful.",
        ),
      ],
    },
    {
      title: "5. The role of MarketPlace",
      blocks: [
        p(
          "MarketPlace is a venue that allows private individuals to advertise and discover items. We are not a party to any agreement between a buyer and a seller, we do not take ownership of any item, and we do not process payments or handle delivery. Any transaction is concluded solely between the buyer and the seller, who are responsible for agreeing the terms of the sale, payment and hand-over.",
        ),
      ],
    },
    {
      title: "6. Fees",
      blocks: [
        p(
          "Browsing, registering and posting listings on MarketPlace are currently free of charge. If we introduce paid features in the future, we will make the applicable fees clear before you choose to use them.",
        ),
      ],
    },
    {
      title: "7. Licence to your content",
      blocks: [
        p(
          "You retain ownership of the content you upload. By posting a listing you grant us a non-exclusive, royalty-free licence to host, store, display and reproduce that content for the purpose of operating and promoting the Platform. This licence ends when you delete the relevant content, except where it must be retained to comply with the law.",
        ),
      ],
    },
    {
      title: "8. Acceptable use",
      blocks: [
        p(
          "You agree not to misuse the Platform, including by attempting to access it through unauthorised means, interfering with its normal operation, scraping data, or using it to harass other users or to send unsolicited communications.",
        ),
      ],
    },
    {
      title: "9. Disclaimers",
      blocks: [
        p(
          'The Platform is provided on an "as is" and "as available" basis. We do not guarantee that listings are accurate, that items are as described, or that the Platform will be uninterrupted or error-free. We do not verify the identity of users and cannot guarantee the conduct of any buyer or seller.',
        ),
      ],
    },
    {
      title: "10. Limitation of liability",
      blocks: [
        p(
          "To the fullest extent permitted by Bulgarian law, we will not be liable for any loss or damage arising from transactions between users, from the conduct of any user, or from your inability to use the Platform. Nothing in these terms limits any liability that cannot be excluded under applicable law.",
        ),
      ],
    },
    {
      title: "11. Suspension and termination",
      blocks: [
        p(
          "We may suspend or remove listings, or suspend or terminate accounts, where we reasonably believe these terms or the law have been breached, or to protect the safety of our users.",
        ),
      ],
    },
    {
      title: "12. Changes to these terms",
      blocks: [
        p(
          'We may update these terms from time to time. When we do, we will revise the "Last updated" date above. Significant changes will be brought to your attention where appropriate. Continuing to use the Platform after changes take effect means you accept the updated terms.',
        ),
      ],
    },
    {
      title: "13. Governing law and disputes",
      blocks: [
        p(
          "These terms are governed by the laws of the Republic of Bulgaria. Any disputes that cannot be resolved amicably will be subject to the jurisdiction of the competent Bulgarian courts. If you are a consumer, you may also have the right to use the European Commission's online dispute resolution platform.",
        ),
      ],
    },
  ],
};

export const privacy: InfoDocument = {
  id: "privacy",
  title: "Privacy Policy",
  lead: "How MarketPlace collects, uses and protects your personal data, in line with the EU General Data Protection Regulation (GDPR).",
  lastUpdated: LAST_UPDATED,
  sections: [
    {
      title: "1. Who we are",
      blocks: [
        p(
          `MarketPlace is operated by [Company Name], registered in the Republic of Bulgaria with company number [UIC / EIK] and registered address [Company address, Bulgaria]. For the purposes of the GDPR, we are the data controller responsible for your personal data. You can reach us at ${SUPPORT_EMAIL}.`,
        ),
      ],
    },
    {
      title: "2. Information we collect",
      blocks: [
        p("We collect the following categories of data:"),
        list(
          {
            lead: "Account data",
            text: "your name, email address and the password you set when registering.",
          },
          {
            lead: "Profile data",
            text: "optional details such as your city and profile picture.",
          },
          {
            lead: "Listing data",
            text: "the titles, descriptions, prices, locations and photos you publish.",
          },
          {
            lead: "Technical data",
            text: "limited information generated as you use the Platform, such as your approximate location and basic device or browser information.",
          },
        ),
      ],
    },
    {
      title: "3. How we use your data",
      blocks: [
        p("We use your personal data to:"),
        list(
          "publish your listings and make them searchable by other users;",
          "allow buyers and sellers to connect with one another;",
          "keep the Platform secure and prevent fraud and abuse; and",
          "respond to your enquiries and comply with our legal obligations.",
        ),
      ],
    },
    {
      title: "4. Legal bases for processing",
      blocks: [
        p(
          "We process your data on the basis of the performance of our contract with you (providing the Platform), our legitimate interests (keeping the service safe and functional), your consent (where we ask for it, such as for an optional profile photo), and compliance with our legal obligations.",
        ),
      ],
    },
    {
      title: "5. Sharing your data",
      blocks: [
        p(
          "Some of your data is visible to other users by design — for example your name, city, profile picture and the listings you publish. We also share data with trusted service providers who process it on our behalf, including our database provider (Neon), backend hosting (Render), file storage (Cloudflare R2), email delivery (Google), human verification (Cloudflare Turnstile), and sign-in providers you choose to use (Google Sign-In, Sign in with Apple). We may disclose data where required by law or to protect our users. We do not sell your personal data.",
        ),
      ],
    },
    {
      title: "6. Storage, security and retention",
      blocks: [
        p(
          "Your data is stored using our infrastructure provider on servers that may be located within the European Union. We apply appropriate technical and organisational measures to protect it. We keep your data for as long as your account is active, and delete or anonymise it when it is no longer needed, unless we are required to retain it by law.",
        ),
      ],
    },
    {
      title: "7. Your rights",
      blocks: [
        p(
          `Under the GDPR you have the right to access your data, to have it corrected or erased, to restrict or object to its processing, to receive it in a portable format, and to withdraw any consent you have given. To exercise these rights, contact us at ${SUPPORT_EMAIL}. You can also delete your account at any time in Settings.`,
        ),
        p(
          "You also have the right to lodge a complaint with the Bulgarian supervisory authority, the Commission for Personal Data Protection (Комисия за защита на личните данни), if you believe your data has been handled improperly.",
        ),
      ],
    },
    {
      title: "8. Cookies and local storage",
      blocks: [
        p(
          "We use cookies, browser storage and secure on-device storage that are necessary to keep you signed in and to remember your preferences. We do not use these technologies for advertising.",
        ),
      ],
    },
    {
      title: "9. Children's privacy",
      blocks: [
        p(
          "MarketPlace is not intended for anyone under 18, and we do not knowingly collect data from minors. If you believe a minor has provided us with personal data, please contact us so we can remove it.",
        ),
      ],
    },
    {
      title: "10. Changes to this policy",
      blocks: [
        p(
          'We may update this policy from time to time. When we do, we will revise the "Last updated" date above and, where appropriate, let you know of significant changes.',
        ),
      ],
    },
  ],
};

export const prohibitedItems: InfoDocument = {
  id: "prohibited-items",
  title: "What you can't sell",
  lead: "Keep MarketPlace safe for everyone. Listings that break these rules are removed, and repeat offenders may be suspended.",
  lastUpdated: null,
  sections: [
    {
      title: "Never allowed",
      blocks: [
        list(
          {
            lead: "Firearms and ammunition",
            text: "including replicas, parts and accessories that make a weapon work.",
          },
          {
            lead: "Drugs and controlled substances",
            text: "including prescription medicines and drug paraphernalia.",
          },
          {
            lead: "Tobacco and vapes",
            text: "including e-cigarettes, refills and nicotine products.",
          },
          {
            lead: "Alcohol",
            text: "and other age-restricted products.",
          },
          {
            lead: "Illegal, stolen, counterfeit or unsafe goods",
            text: "including recalled products and fake branded items.",
          },
        ),
      ],
    },
    {
      title: "Not allowed in listings",
      blocks: [
        list(
          "Misleading, fraudulent or spam content.",
          "Anything that infringes someone else's intellectual property or privacy.",
          "Offensive, discriminatory or otherwise unlawful content.",
        ),
      ],
    },
    {
      title: "See something that breaks these rules?",
      blocks: [
        p(
          "Report a listing that breaks these rules: open it and tap Report. Our admins review every report.",
        ),
      ],
    },
  ],
};

export const infoDocuments = { terms, privacy, prohibitedItems } as const;
