// 영어 화면 글자 (명세 HP-FE-05 FL-2). 내보내기 이름과 키는 copy.ko.js 와 같습니다(PENDING·DECIDED·SITE_FLAGS 는 언어와 무관해 ko 에만).
// 값은 copy-review-v3.md 0.2.0 의 "새 영어"(A부)·"영어"(B부) 칸 글자 그대로입니다. FE 가 영어를 새로 쓰지 않습니다.
// 제품 화면 글자(copy-review 4.07: home.hero.mock 의 head, host, confirmed, notFound, findingTitle, findingBody, exposed, chips, verdict, urgency, promptHead, copy, prompt 와 4.05 url)는
// 넣지 않습니다. 빠진 키는 copy.js 가 한국어 값을 씁니다. 메일 주소는 links.js 에서 받습니다.
import { UPLOAD_LIMIT_LABEL as LIM } from "./limits.js";
import { A1 } from "./copy.a1.js";

// 1.01~1.14
export const pages = {
  home: ["Saegyeol | Security made easier", A1["1.02"].en], // A-1 대표 승인 대기 (copy-review 1.02). 승인되면 copy.a1.js 한 곳만 바꿈
  product: ["Yeoul | Saegyeol", "Yeoul gives you a Korean report on the security vulnerabilities it finds in web services with confirmed ownership, along with a fix request to paste into your AI coding tool."],
  faq: ["FAQ | Saegyeol", "Common questions we get before a Yeoul check."],
  contact: ["Contact | Saegyeol", "Ask about a Yeoul check or other security work by email or with the form."],
  team: ["Team | Saegyeol", "The three rules Saegyeol works by, and our CEO."],
  privacy: ["Privacy Policy | Saegyeol", "Saegyeol's privacy policy. Available in Korean only."],
  terms: ["Terms of Use | Saegyeol", "Terms of use for the Saegyeol website. Available in Korean only."],
};

// 2.01~2.14
export const common = {
  skip: "Skip to content",
  brand: "Saegyeol",
  brandLabel: "Saegyeol home",
  logoAlt: "Saegyeol logo",
  navLabel: "Main menu",
  nav: { product: "Yeoul", faq: "FAQ", contact: "Contact" },
  themeToggle: "Dark mode",
  newWindow: "opens in a new window",
  langToggle: "한국어",
  langChanged: "Switched to English.",
  toastClose: "Close notification",
  koreanOnly: "This page is available in Korean only.",
};

// 3.01~3.05
export const closing = {
  title: "Have a service you want checked? Tell us.",
  body: "Send us the address and your question. We will first see whether Yeoul can check it.",
  primary: "Request a check",
  secondaryProduct: "About Yeoul",
  secondaryCompany: "About Saegyeol",
};

// 3.06~3.28
export const footer = {
  motto: "Think Better Act Smarter",
  business: [
    ["Company", "Saegyeol (새결)"],
    ["CEO", "Jihoo Hwang"],
    ["Business registration no.", "101-30-53151"],
    ["Address", "78 Jwadongsunhwan-ro 8beon-gil, Haeundae-gu, Busan, Republic of Korea"], // copy-review 3.10: 도로명주소 영문 표기와 외부 대조 안 함(외부 요청 금지)
  ],
  csLabel: "Contact",
  abuseLabel: "Report misuse or a security issue",
  groups: {
    yeoul: "Yeoul",
    company: "Saegyeol",
    quick: "Quick links",
  },
  links: {
    yeoulIntro: "About Yeoul",
    checks: "What Yeoul checks",
    adopt: "Ask about using Yeoul",
    faq: "FAQ",
    company: "About Saegyeol",
    contact: "Contact",
    team: "Team",
    instagram: "Instagram",
    mail: "Email",
  },
  instagramLabel: "Instagram (@saegyeol_official), opens in a new window",
  copyright: "© 2026 Saegyeol. All rights reserved.",
  privacy: "Privacy Policy",
  terms: "Terms of Use",
  legalSep: " · ",
};

// 4장 홈
export const home = {
  hero: {
    title: A1["4.01"].en, // A-1 대표 승인 대기 (copy-review 4.01). 승인되면 copy.a1.js 한 곳만 바꿈
    lead: A1["4.02"].en, // A-1 대표 승인 대기 (copy-review 4.02). 승인되면 copy.a1.js 한 곳만 바꿈
    cta: { primary: "Explore Yeoul", secondary: "Request a check" },
    // 목업 안 글자는 제품 화면이라 넣지 않음(4.07). 접근성 이름 4.09, 아래 설명 4.08 만
    mock: {
      note: "An example based on a Yeoul report screen. Yeoul's screens are in Korean. The address and numbers are made up.",
      label: "Example of a Yeoul report for non-experts: 1 confirmed issue. Issue 1, other users' data is visible. Urgency: fix now. Exposed data: name, phone number and email, all masked. Includes a fix request.",
    },
  },
  problem: {
    title: "Features ship in a day, but security checks often get skipped or aren't done properly.",
    body: "More teams build fast and ship right away. A feature can pass its tests and still show one person's data to someone else. You only find out if you check for it.",
    gaps: [
      ["no-owner", "No one owns security.", "In a small team, the person who builds a feature also ships and runs it. Security checks keep getting pushed to later."],
      ["pentest-cost", "Outside penetration tests cost a lot and take a long time.", "Booking a test and waiting for the report takes time, and the cost is hard on a small team. If you ship often, your code has changed by the time the results arrive."],
      ["missing-authz", "APIs without access checks go live as they are.", "APIs built with AI coding tools work fine. But the code that checks whether the person asking may see the data is easy to miss, and nothing on screen shows it."],
    ],
  },
  steps: {
    title: A1["4.15"].en, // A-1 대표 승인 대기 (copy-review 4.15). 승인되면 copy.a1.js 한 곳만 바꿈
    items: [
      ["1", "filecheck", "Prove you own it", "Add your service address and upload the check file Yeoul gives you. The check starts only after ownership is confirmed."],
      ["2", "search", "Automatic check, after your consent", "Review what will be checked and give your consent. Then Yeoul starts the check."],
      ["3", "filetext", "Report and fix request", "For each problem, the report says how urgent it is and gives you a fix request to paste into your AI coding tool."],
    ],
    checksTitle: "Four things Yeoul checks",
    checks: [
      ["Other users' data", "We check whether a signed-in user can see another user's information."],
      ["Admin access", "We check whether a regular user can reach admin pages or features."],
      ["Pages that open without a login", "We check whether pages or data that need a login open without one."],
      ["Database tampering through input", "We check whether values typed into input fields can be used to tamper with your database."],
    ],
    more: "See what Yeoul checks",
  },
  principles: {
    title: "Our reports keep what we confirmed apart from what we could not.",
    items: [
      ["minus", "We don't send test requests designed to change data", ""], // 4.27 영어 법률 리더 판단(12-11), 4.28 본문 삭제,
      ["ok", "We don't conclude on guesses", "A problem the AI only suspects is not marked as confirmed. We show confirmed problems separately from ones that need a closer look."],
      ["alert", "We also list what we could not check", "Anything we could not check, for example because of an account error, is marked \"Not checked\" in the report with the reason."],
    ],
  },
  company: {
    title: A1["4.31"].en, // A-1 (copy-review 4.31, 대표 확정 2026-12-10 18:17 두 줄). 승인되면 copy.a1.js 한 곳만 바꿈
    body: "Yeoul explores your service's weak spots and attack paths the way a real attacker would.",
    motto: "Think Better Act Smarter",
    ceo: {
      name: "Jihoo Hwang, CEO",
      sub: "See the CEO's portfolio (Notion)",
      label: "Jihoo Hwang, CEO portfolio (Notion, opens in a new window)",
    },
  },
  contact: {
    title: "Contact",
    body: "Send us the address of the service you want checked and your question. We will reply by email.",
    cta: "Contact us",
  },
};

// 5.01~5.03
export const contactInfo = {
  csLabel: "Contact",
  abuseLabel: "Report misuse or a security issue",
  typesLabel: "What you can ask about",
  types: "Yeoul checks, penetration testing and red teaming, anything else",
  abuseNote: "If you see check requests from Yeoul that you never agreed to, email {mail}. Tell us the host and what happened. We will look into it and stop checks on that host.",
};

// 7장 여울
export const yeoul = {
  hero: {
    title: "We find security vulnerabilities and give you a report that shows how to fix them.",
    lead: "Made for teams that build with AI coding tools. Paste the fix request from the report into your AI coding tool. It says where to fix and how to check the fix afterward.",
    cta: { primary: "Request a check", secondary: "See the steps" },
    // 이미지 이름: yeoul-consent.png 의 대체 글(alt, copy-review 7.04)
    shotDesc: "Yeoul's consent screen before a check, showing the four items to be checked. This screen is an example, in Korean.",
    shotNote: "An example screen made with a practice service.",
  },
  flow: {
    title: "A check goes through six steps.",
    label: "Check steps",
    items: [
      ["01", "globe", "Add your address", "Add the address of the web service to check."],
      ["02", "filecheck", "Prove ownership", "Just upload one ownership check file to your service. The check starts after ownership is confirmed."],
      ["03", "clipboard", "Consent before the check", "Add test accounts, then agree item by item to the check items, the request limits and how your service might be affected."],
      ["04", "search", "Automatic check", "Yeoul looks through your service with the test accounts and checks the four items. You can follow each item as waiting, running or done."],
      ["05", "filetext", "Report", "You get the results in two reports: one for experts and one for non-experts."],
      ["06", "refresh", "Check again", "After fixing, press \"고친 뒤 다시 확인\" (Check again after fixing) in the report, then \"2차 검증 시작\" (Start second check) on the next screen. We check that problem again to see whether it is fixed."],
    ],
  },
  prep: {
    title: "Prepare test accounts before the check.",
    p1: "We don't use real member accounts. Please add up to three test accounts for the check, each with a different access level.",
    p2: "Each account needs a small setup step. We show you how inside Yeoul after you sign up.",
    p3: "With too few accounts, some items can't be checked. Those items are marked \"Not checked\" in the report, with the reason.",
    listLabel: "Test accounts",
    accounts: "Add up to three accounts with different access levels, such as a regular account and an admin account.",
  },
  checks: {
    title: "Yeoul checks four items.",
    head: { no: "No.", item: "Item", how: "What we check" },
    items: [
      ["1", "Can one user see another user's data?", null, "We check whether one user can see another user's information."],
      ["2", "Can a regular user reach admin features?", "Privilege escalation", "We check whether a regular user can get into admin pages or features. We never run admin features."],
      ["3", "Does anything open without a login?", null, "We check whether information that needs a login can be seen without one."],
      ["4", "Can input fields be used to tamper with the database?", "SQL injection", "We check whether values typed into input fields can be used to tamper with your database. Your error logs and alerts may go up during this check, so this is written on the consent screen ahead of time."],
    ],
    note: "Results only cover what we checked. Even when we find nothing, we never call an item \"safe.\"",
  },
  limits: {
    title: "The check's scope is set before it starts.", // 7.25: 목록이 세 항목이 되어 조정자 지침(12-11)대로 뜻을 맞춤
    items: [
      "We only send requests to services with confirmed ownership, and never outside the address you registered.",
      "For admin features, we only check whether they can be reached. We never run them.",
      "If the service returns server errors three or more times during a check, Yeoul stops the check automatically." /* 7.31 대표 결정 12-11 09:23 */,
    ],
  },
  verdict: {
    title: "Each result is one of four kinds.",
    body: "Every problem gets one of the labels below.",
    head: { verdict: "Result", meaning: "Meaning" },
    label: "Results and what they mean",
    items: [
      ["confirmed", "Confirmed", "We saw the problem really happen."],
      ["review", "Needs review", "There are signs of a problem, but not enough proof to confirm it."],
      ["notfound", "Not found", "We did not find the problem in this check."],
      ["unchecked", "Not checked", "We could not check this item, for example because there were not enough test accounts. The reason is in the report."],
    ],
    note: "Admin access results show as \"Possible,\" \"Not possible\" or \"Not checked.\"",
  },
  report: {
    title: "There are two reports: one for experts and one for non-experts.",
    cards: [
      // [이미지 이름, 대체 글(copy-review 7.42), 카드 제목·본문(7.43)]. 이미지 이름: yeoul-report-expert.png
      ["yeoul-report-expert.png", "Yeoul's expert report screen, showing the issue type, the kind of data exposed (masked), the cause and how to fix it. The request path and steps to reproduce are masked. The screen is in Korean.", "Expert report", "The report for developers. For each problem it lists the result, the issue type, the request path, the kind of data exposed (masked), a one-line way to reproduce it, the cause and how to fix it."], // 이미지 이름: yeoul-report-expert.png
      // 이미지 이름: yeoul-report-nonexpert.png (대체 글 copy-review 7.44, 카드 7.45)
      ["yeoul-report-nonexpert.png", "Yeoul's report for non-experts, showing urgency \"fix now,\" the kind of data exposed and the first line of the fix request. The screen is in Korean.", "Report for non-experts", "For people who don't work with code. It explains what the problem is, how urgent it is (fix now, this week), what kind of data was exposed, and gives a fix request to paste into your AI coding tool."], // 이미지 이름: yeoul-report-nonexpert.png
    ],
    maskNote: "Some parts of these example screens are masked.",
    promptParts: [
      ["What's in the fix request", "Where to fix, and how to check that the fix worked."],
      ["What we leave out", "We don't include your service's raw responses or real members' personal data."],
    ],
    pii: "The report only names the kinds of personal data exposed. Every value is fully masked, and on screen it reads like \"이름 (값 전체를 가렸습니다)\" (Name, value fully hidden). Before the check, you choose whether we keep a masked copy of responses or keep nothing.",
  },
  verify: {
    badge: "Free re-check",
    title: "After you fix a problem, you can have it checked again for free.",
    p1: "Yeoul checks again whether your fix worked. Each report comes with a set number of re-checks and a deadline.",
    p2: "Press \"고친 뒤 다시 확인\" (Check again after fixing) in the report, and we check just that problem again.",
    p3: "A problem we could not check again is never marked as fixed.",
  },
  pricing: {
    title: "Thinking about using Yeoul?",
    cta: "Talk to us",
  },
};

// 7.56
export const NOWRAP_PHRASES = ["\"Not checked (outside host)\"", "\"Not checked\"", "\"고친 뒤 다시 확인\""];

// 8.01~8.05
export const faq = {
  title: "Questions we often get before a check.",
  items: [
    ["own", "Can you check a service I don't run?", "No. We only send requests to services whose ownership is confirmed with the check file."],
    ["store", "Does Yeoul store real member data?", "Before the check, you choose whether we keep only a masked copy of responses or keep nothing. The report only shows what kinds of data were exposed, and every value is fully masked."],
    ["domain", "What if my database or API server is on another domain?", "Yeoul only sends requests to the host you registered. Data or features on servers at other domains are marked \"Not checked (outside host).\""],
    ["stop", "What if something goes wrong with my service during the check?", "If server errors happen three or more times, Yeoul stops the check automatically. You can also ask us to stop a check from Yeoul's contact screen."],
  ],
};

// 6장 문의
export const contact = {
  title: "Send us your request by email or with this form.",
  lead: "Write the address of the service you want checked and your question. We will reply by email.",
  form: {
    label: "Check request form",
    name: { label: "Name", placeholder: "Your name" },
    email: { label: "Email", placeholder: "you@example.com" },
    message: { label: "Message", placeholder: "The address of the service you want checked, and your question." },
    messageHelp: "Don't include tokens or passwords, including test account passwords.",
    file: {
      label: "Attachment (optional)",
      empty: "Choose a file or drag it here",
      formats: `PDF, PPT, DOC, ZIP, PNG, JPG (up to ${LIM})`,
      overNote: (mail) => `For files over ${LIM}, email them to ${mail}.`,
      selected: (name, kb) => `${name} (${kb} KB)`,
      remove: "Remove attachment",
    },
    privacyBefore: "To reply, we collect your name, email, message and any attachment. We keep them for 3 years from the day we receive them. Details are in our ",
    privacyLink: "Privacy Policy",
    privacyAfter: " (Korean only).",
    sendTo: (mail) => `Sent to ${mail}`,
    submit: "Send",
    sending: "Sending",
    success: "Your message has been sent. We will reply by email.",
    error: {
      general: "We couldn't take your message right now. Try again shortly, or send it by email.",
      network: "We couldn't send your message. Check your connection and try again, or send it by email.",
      rateLimit: "You sent several messages in a short time, so the form is blocked for a moment. Try again shortly, or send it by email directly.",
      fileSize: `The file is over ${LIM}. Please send larger files by email.`,
      fileType: "Only PDF, PPT, DOC, ZIP, PNG and JPG files can be sent here. Please send other types by email.",
      fileMismatch: "The file's extension doesn't match its real type. Save it again in its original format, or send it by email.",
      emailFormat: "That email doesn't look right. Enter the full address with @ and a domain, like you@example.com.",
      nameRequired: "Please enter your name.",
      emailRequired: "Please enter your email.",
      messageRequired: "Please enter a message.",
      nameLength: "Names can be up to 100 characters.",
      messageShort: "Please write at least 4 characters.",
      messageLong: "Messages can be up to 5,000 characters. Shorten it, or send the rest by email.",
    },
  },
};

// 8.06~8.14
export const team = {
  title: "How Saegyeol works.",
  lead: "Saegyeol is a security startup that does red teaming and penetration testing. We build our checking service, Yeoul, by the three rules below.",
  motto: "Think Better Act Smarter",
  values: [
    { no: "01", title: "We write down only what we have confirmed", body: A1["8.10"].en }, // A-1 대표 승인 대기 (copy-review 8.10). 승인되면 copy.a1.js 한 곳만 바꿈
    { no: "02", title: "Clear even if you don't code", body: "We make a separate report for non-experts so anyone can see what the problem is and how soon to fix it. It comes with a fix request to hand to your AI coding tool." },
    { no: "03", title: "Our checks must not become a new leak", body: "We only send check requests to services with confirmed ownership, and we mask personal data in responses before storing anything. You can also choose, before the check, to keep no responses at all." },
  ],
  membersTitle: "About the CEO",
  members: [
    { id: "ceo", name: "Jihoo Hwang", role: "CEO", bio: "Founded Saegyeol and runs the checks in person.", sub: "See portfolio (Notion)", label: "Jihoo Hwang, CEO portfolio (Notion, opens in a new window)" },
  ],
};

// 6.21
export const toast = {
  mailAction: "Send by email",
};
