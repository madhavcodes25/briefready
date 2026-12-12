/**
 * 3 realistic demo presets for BriefReady.
 * Every `quote` below is an exact substring of `rawText` so quoteVerifier passes 100%.
 */
export const SAMPLE_PRESETS = [
  {
    id: "vague-whatsapp",
    label: "Vague WhatsApp",
    tag: "High Risk",
    rawText:
      "Hey, can you build a modern website for my bakery ASAP? Needs an online menu and a way for people to contact me.",
    sampleReply:
      "Target launch is June 15. Budget is $1,200. Let's use a click-to-WhatsApp button, and I will send all menu text and bakery photos by Friday.",
    mockAnalysis: {
      projectTitle: "Bakery Website",
      confirmed: [
        {
          id: "c1",
          category: "Deliverable",
          statement: "Website for a bakery business",
          quote: "website for my bakery",
        },
        {
          id: "c2",
          category: "Feature",
          statement: "Online menu displaying bakery items",
          quote: "an online menu",
        },
        {
          id: "c3",
          category: "Feature",
          statement: "Customer contact option",
          quote: "a way for people to contact me",
        },
      ],
      unclear: [
        {
          id: "u1",
          term: "modern",
          quote: "modern",
          whyUnclear: "Visual style is subjective and undefined.",
          assumptionTrap:
            "Builder designs a minimalist layout while client expects heavy animations or warm photography.",
        },
        {
          id: "u2",
          term: "ASAP",
          quote: "ASAP",
          whyUnclear: "No concrete launch date or milestone is given.",
          assumptionTrap:
            "Builder assumes 2 weeks while client expects delivery in 48 hours.",
        },
        {
          id: "u3",
          term: "a way for people to contact me",
          quote: "a way for people to contact me",
          whyUnclear: "Does not specify contact form, WhatsApp link, or plain phone/email.",
          assumptionTrap:
            "Builder builds a backend email form when the client only wanted a WhatsApp button.",
        },
      ],
      missing: [
        {
          id: "m1",
          field: "Budget",
          importance: "High",
          reason: "No price range stated; cannot align feature scope with cost.",
        },
        {
          id: "m2",
          field: "Deadline",
          importance: "High",
          reason: "No target launch date to schedule milestones.",
        },
        {
          id: "m3",
          field: "Content Ownership",
          importance: "High",
          reason: "Unclear who provides bakery photos, logo, and menu prices.",
        },
        {
          id: "m4",
          field: "Hosting & Domain",
          importance: "Medium",
          reason: "Unclear if client already owns a domain and hosting plan.",
        },
      ],
      briefFields: [
        {
          id: "bf1",
          label: "Project Scope",
          value: "Website for a bakery with an online menu and contact option",
          quote: "website for my bakery",
          provenance: "Client Quoted",
        },
        {
          id: "bf2",
          label: "Design Style",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
        {
          id: "bf3",
          label: "Deadline",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
        {
          id: "bf4",
          label: "Budget",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
        {
          id: "bf5",
          label: "Hosting & Domain",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
      ],
      deliverables: [
        {
          id: "d1",
          title: "Online Bakery Menu",
          quote: "an online menu",
          definitionOfDone:
            "Menu visible on the live website — To be confirmed: number of items and whether owner can edit prices.",
          completed: false,
        },
        {
          id: "d2",
          title: "Customer Contact Section",
          quote: "a way for people to contact me",
          definitionOfDone:
            "Working contact path live — To be confirmed: contact form, WhatsApp button, or phone/email display.",
          completed: false,
        },
      ],
      responsibilities: [
        {
          id: "r1",
          item: "Website Code & Layout",
          owner: "Builder",
          quote: "build a modern website",
        },
        {
          id: "r2",
          item: "Menu Text, Prices & Photos",
          owner: "TBC",
          quote: null,
        },
        {
          id: "r3",
          item: "Domain & Hosting",
          owner: "TBC",
          quote: null,
        },
        {
          id: "r4",
          item: "Final Sign-Off",
          owner: "TBC",
          quote: null,
        },
      ],
      clientQuestions: [
        {
          id: "q1",
          priority: "High",
          question: "What target launch date are you aiming for?",
          options: ["Within 1 week", "2–3 weeks", "Flexible / Next month"],
          resolvesField: "Deadline",
        },
        {
          id: "q2",
          priority: "High",
          question: "How should customers contact you from the website?",
          options: [
            "Click-to-WhatsApp button",
            "Contact form sent to email",
            "Display phone number & address only",
          ],
          resolvesField: "Contact Method",
        },
        {
          id: "q3",
          priority: "High",
          question: "Who will provide the menu text, pricing, and bakery photos?",
          options: [
            "I will send all text & photos",
            "I have text, need stock photos",
            "Need help creating both",
          ],
          resolvesField: "Content Ownership",
        },
        {
          id: "q4",
          priority: "Medium",
          question: "How should the online menu be updated later?",
          options: [
            "Static page (rarely changes)",
            "Simple admin panel to edit items/prices",
            "Embedded PDF menu",
          ],
          resolvesField: "Definition of Done",
        },
      ],
    },
  },

  {
    id: "contradictory-email",
    label: "Contradictory Email",
    tag: "Scope Clash",
    rawText:
      "Hi team, we need a simple 1-page site on a tight budget by next week. Also please include user login, a weekly blog, and Stripe payments so customers can buy subscriptions.",
    sampleReply:
      "1A - Launch 1-page site first, add login/blog/Stripe in Phase 2. Budget for Phase 1 is $900, and we want email & password login later.",
    mockAnalysis: {
      projectTitle: "Subscription Web App",
      confirmed: [
        {
          id: "c1",
          category: "Deliverable",
          statement: "Client initially requests a 1-page site",
          quote: "simple 1-page site",
        },
        {
          id: "c2",
          category: "Feature",
          statement: "User authentication / login required",
          quote: "user login",
        },
        {
          id: "c3",
          category: "Feature",
          statement: "Weekly blog capability",
          quote: "a weekly blog",
        },
        {
          id: "c4",
          category: "Feature",
          statement: "Stripe subscription billing integration",
          quote: "Stripe payments so customers can buy subscriptions",
        },
      ],
      unclear: [
        {
          id: "u1",
          term: "simple 1-page site",
          quote: "simple 1-page site",
          whyUnclear:
            "Contradicts multi-view requirements (user login, weekly blog, subscription billing).",
          assumptionTrap:
            "Quoting for a static landing page when full authentication, CMS, and recurring payments are expected.",
        },
        {
          id: "u2",
          term: "tight budget",
          quote: "tight budget",
          whyUnclear: "No numeric budget cap is stated.",
          assumptionTrap:
            "Work starts without knowing whether the budget covers basic MVP or full SaaS functionality.",
        },
        {
          id: "u3",
          term: "by next week",
          quote: "by next week",
          whyUnclear: "No exact calendar date or timezone specified.",
          assumptionTrap:
            "Ambiguous deadline for complex Stripe and auth testing.",
        },
      ],
      missing: [
        {
          id: "m1",
          field: "Budget",
          importance: "High",
          reason: "Exact ceiling needed to prioritize MVP vs. Phase 2 features.",
        },
        {
          id: "m2",
          field: "Content Ownership",
          importance: "Medium",
          reason: "Unclear who writes initial blog posts and pricing copy.",
        },
        {
          id: "m3",
          field: "Definition of Done",
          importance: "High",
          reason: "Unclear if subscription cancellation, password reset, and blog admin are required for launch.",
        },
      ],
      briefFields: [
        {
          id: "bf1",
          label: "Project Scope",
          value: "Site with user login, weekly blog, and Stripe subscriptions",
          quote: "Stripe payments so customers can buy subscriptions",
          provenance: "Client Quoted",
        },
        {
          id: "bf2",
          label: "Page Count",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
        {
          id: "bf3",
          label: "Deadline",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
        {
          id: "bf4",
          label: "Budget",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
        {
          id: "bf5",
          label: "Hosting & Domain",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
      ],
      deliverables: [
        {
          id: "d1",
          title: "User Login System",
          quote: "user login",
          definitionOfDone:
            "Users can sign in — To be confirmed: email/password vs. Google OAuth and password reset flow.",
          completed: false,
        },
        {
          id: "d2",
          title: "Weekly Blog",
          quote: "a weekly blog",
          definitionOfDone:
            "Published blog posts viewable — To be confirmed: CMS/editor needed for client self-publishing.",
          completed: false,
        },
        {
          id: "d3",
          title: "Stripe Subscriptions",
          quote: "Stripe payments so customers can buy subscriptions",
          definitionOfDone:
            "Checkout processes recurring plans — To be confirmed: number of tiers and customer billing portal.",
          completed: false,
        },
      ],
      responsibilities: [
        {
          id: "r1",
          item: "Development & Stripe Integration",
          owner: "Builder",
          quote: "Stripe payments so customers can buy subscriptions",
        },
        {
          id: "r2",
          item: "Stripe Account & Business Keys",
          owner: "TBC",
          quote: null,
        },
        {
          id: "r3",
          item: "Blog Content & Copy",
          owner: "TBC",
          quote: null,
        },
        {
          id: "r4",
          item: "Hosting & Domain",
          owner: "TBC",
          quote: null,
        },
      ],
      clientQuestions: [
        {
          id: "q1",
          priority: "High",
          question:
            "Login, blog, and Stripe subscriptions require multiple pages. How would you like to proceed for next week?",
          options: [
            "Launch 1-page site first, add login/blog/Stripe in Phase 2",
            "Build all features with an adjusted timeline & budget",
            "Prioritize Stripe checkout + login only, drop the blog",
          ],
          resolvesField: "Project Scope",
        },
        {
          id: "q2",
          priority: "High",
          question: "What is your exact budget range for this release?",
          options: ["Under $500", "$500–$1,500", "$1,500+"],
          resolvesField: "Budget",
        },
        {
          id: "q3",
          priority: "Medium",
          question: "Which login method do your users need?",
          options: [
            "Email & password",
            "Google Sign-In only",
            "Magic link via email",
          ],
          resolvesField: "User Login",
        },
      ],
      contradictions: [
        {
          id: "x1",
          title: "1-Page Site vs. Multi-View Web App",
          quoteA: "simple 1-page site",
          quoteB: "user login, a weekly blog, and Stripe payments so customers can buy subscriptions",
          explanation:
            "Authentication, a blog CMS, and recurring Stripe checkout require multiple protected views and backend state rather than a single static page.",
        },
        {
          id: "x2",
          title: "Tight Budget & 1-Week Timeline vs. Billing Stack",
          quoteA: "tight budget by next week",
          quoteB: "Stripe payments so customers can buy subscriptions",
          explanation:
            "Subscription checkout, webhooks, and account flows typically exceed a 1-week tight-budget build unless deferred to Phase 2.",
        },
      ],
      hiddenDependencies: [
        {
          id: "hd1",
          triggerFeature: "User Login System",
          quote: "user login",
          unsettledDecisions: [
            "Email/password vs. Google OAuth",
            "Password reset & email verification flow",
            "Protected routes & session expiry",
          ],
        },
        {
          id: "hd2",
          triggerFeature: "Stripe Subscription Billing",
          quote: "Stripe payments so customers can buy subscriptions",
          unsettledDecisions: [
            "Pricing tiers & billing intervals",
            "Customer portal for cancellations",
            "Webhook handling & failed-payment retries",
          ],
        },
        {
          id: "hd3",
          triggerFeature: "Weekly Blog",
          quote: "a weekly blog",
          unsettledDecisions: [
            "Self-serve CMS editor vs. developer markdown",
            "Categories, tags & SEO metadata",
          ],
        },
      ],
    },
  },

  {
    id: "detailed-brief",
    label: "Mostly Detailed Brief",
    tag: "Near Ready",
    rawText:
      "We need a 4-page portfolio site for our architecture studio (Home, Projects, About, Contact) built by May 20. Budget is $1,500. Contact page should have an inquiry form sent to hello@studio.com. We will provide all project photos, but still need to figure out domain and hosting.",
    mockAnalysis: {
      projectTitle: "Architecture Studio Portfolio",
      confirmed: [
        {
          id: "c1",
          category: "Deliverable",
          statement: "4-page portfolio website (Home, Projects, About, Contact)",
          quote:
            "4-page portfolio site for our architecture studio (Home, Projects, About, Contact)",
        },
        {
          id: "c2",
          category: "Timeline",
          statement: "Target completion date is May 20",
          quote: "by May 20",
        },
        {
          id: "c3",
          category: "Constraint",
          statement: "Fixed budget of $1,500",
          quote: "Budget is $1,500",
        },
        {
          id: "c4",
          category: "Feature",
          statement: "Contact page inquiry form routed to hello@studio.com",
          quote: "an inquiry form sent to hello@studio.com",
        },
        {
          id: "c5",
          category: "Responsibility",
          statement: "Client will supply all project photography",
          quote: "We will provide all project photos",
        },
      ],
      unclear: [
        {
          id: "u1",
          term: "figure out domain and hosting",
          quote: "figure out domain and hosting",
          whyUnclear: "Unclear whether client or builder will purchase and manage hosting.",
          assumptionTrap:
            "Launch stalls on May 20 because no domain registrar or hosting credentials exist.",
        },
      ],
      missing: [
        {
          id: "m1",
          field: "Copywriting Ownership",
          importance: "Medium",
          reason: "Photos are confirmed, but text for About and Project descriptions is not assigned.",
        },
        {
          id: "m2",
          field: "Definition of Done",
          importance: "Medium",
          reason: "Number of portfolio projects and revision rounds are not specified.",
        },
      ],
      briefFields: [
        {
          id: "bf1",
          label: "Project Scope",
          value: "4-page architecture studio portfolio (Home, Projects, About, Contact)",
          quote:
            "4-page portfolio site for our architecture studio (Home, Projects, About, Contact)",
          provenance: "Client Quoted",
        },
        {
          id: "bf2",
          label: "Deadline",
          value: "May 20",
          quote: "by May 20",
          provenance: "Client Quoted",
        },
        {
          id: "bf3",
          label: "Budget",
          value: "$1,500",
          quote: "Budget is $1,500",
          provenance: "Client Quoted",
        },
        {
          id: "bf4",
          label: "Contact Integration",
          value: "Inquiry form sent to hello@studio.com",
          quote: "an inquiry form sent to hello@studio.com",
          provenance: "Client Quoted",
        },
        {
          id: "bf5",
          label: "Hosting & Domain",
          value: "To be confirmed",
          quote: null,
          provenance: "TBC",
        },
      ],
      deliverables: [
        {
          id: "d1",
          title: "4-Page Portfolio Website",
          quote:
            "4-page portfolio site for our architecture studio (Home, Projects, About, Contact)",
          definitionOfDone:
            "All 4 pages responsive and live by May 20 — To be confirmed: total number of projects featured.",
          completed: false,
        },
        {
          id: "d2",
          title: "Contact Inquiry Form",
          quote: "an inquiry form sent to hello@studio.com",
          definitionOfDone:
            "Form submission delivers cleanly to hello@studio.com with spam protection.",
          completed: false,
        },
      ],
      responsibilities: [
        {
          id: "r1",
          item: "Website Design & Development",
          owner: "Builder",
          quote:
            "4-page portfolio site for our architecture studio (Home, Projects, About, Contact)",
        },
        {
          id: "r2",
          item: "Project Photography",
          owner: "Client",
          quote: "We will provide all project photos",
        },
        {
          id: "r3",
          item: "Written Copy (About & Descriptions)",
          owner: "TBC",
          quote: null,
        },
        {
          id: "r4",
          item: "Domain & Hosting Setup",
          owner: "TBC",
          quote: null,
        },
      ],
      clientQuestions: [
        {
          id: "q1",
          priority: "High",
          question: "How would you like to handle domain and hosting setup?",
          options: [
            "We will purchase domain/hosting and share access",
            "Recommend a free/low-cost host (e.g., Vercel/Netlify) and set it up for us",
            "We already have a domain, just need hosting",
          ],
          resolvesField: "Hosting & Domain",
        },
        {
          id: "q2",
          priority: "Medium",
          question: "Will you also provide the written copy for About and Project descriptions?",
          options: [
            "Yes, along with the photos",
            "We have rough bullets, need light editing",
            "No, we need copywriting included",
          ],
          resolvesField: "Copywriting Ownership",
        },
        {
          id: "q3",
          priority: "Low",
          question: "How many portfolio projects should be loaded for launch?",
          options: ["Up to 5 projects", "6–12 projects", "We want a CMS to add them ourselves"],
          resolvesField: "Definition of Done",
        },
      ],
    },
  },
];