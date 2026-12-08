export type Lang = "en" | "hi";

type Entry = { en: string; hi: string };

export const DICT: Record<string, Entry> = {
  nav_platform: { en: "Platform", hi: "प्लेटफ़ॉर्म" },
  nav_capabilities: { en: "Capabilities", hi: "क्षमताएँ" },
  nav_coverage: { en: "Coverage", hi: "कवरेज" },
  nav_security: { en: "Security", hi: "सुरक्षा" },
  nav_pricing: { en: "Pricing", hi: "मूल्य" },
  nav_login: { en: "Login", hi: "लॉगिन" },
  nav_cta: { en: "Request access", hi: "एक्सेस लें" },
  trust_label: { en: "Sourced directly from", hi: "सीधे स्रोत से" },
  hero_h1: { en: "Government contracting,", hi: "सरकारी ठेकेदारी," },
  hero_h1b: { en: "made legible.", hi: "अब स्पष्ट।" },
  hero_sub: {
    en: "Every central and state tender in one place. TenderSathi reads the notice, checks it against your credentials, and tells you whether the bid is worth your time.",
    hi: "हर केंद्रीय और राज्य निविदा एक ही जगह। TenderSathi सूचना पढ़ता है, आपकी योग्यताओं से मिलाता है, और बताता है कि बोली लगाना सार्थक है या नहीं।",
  },
  hero_cta1: { en: "Start free", hi: "निःशुल्क शुरू करें" },
  hero_cta2: { en: "See the platform", hi: "प्लेटफ़ॉर्म देखें" },
  platform_h2: { en: "Four screens, one decision", hi: "चार स्क्रीन, एक निर्णय" },
  platform_sub: {
    en: "Find it, read it, qualify for it, file it. Move through the workspace below.",
    hi: "खोजें, पढ़ें, योग्यता जाँचें, दाखिल करें। नीचे कार्यक्षेत्र देखें।",
  },
  flow_h2: { en: "From portal crawl to submitted bid", hi: "पोर्टल क्रॉल से जमा की गई बोली तक" },
  flow_sub: {
    en: "An audited path, with every step time-stamped and attributable.",
    hi: "हर चरण समय-मुद्रित और उत्तरदायी — एक ऑडिट योग्य रास्ता।",
  },
  cap_h2: { en: "The work your team does by hand, done overnight", hi: "जो काम आपकी टीम हाथ से करती है, वह रातोंरात" },
  cap_sub: {
    en: "Six modules that replace portal-by-portal searching and manual NIT reading.",
    hi: "छह मॉड्यूल जो पोर्टल-दर-पोर्टल खोज और मैनुअल NIT पढ़ने की जगह लेते हैं।",
  },
  cov_h2: { en: "34 portals. One index.", hi: "34 पोर्टल। एक सूची।" },
  cov_sub: {
    en: "Central and state repositories are crawled directly at source. Every record carries an integrity hash and a timestamp, so an auditor can trace any notice back to the portal it came from.",
    hi: "केंद्रीय और राज्य भंडार सीधे स्रोत से क्रॉल किए जाते हैं। हर रिकॉर्ड पर इंटीग्रिटी हैश और टाइमस्टैम्प होता है, ताकि ऑडिटर किसी भी सूचना को उसके पोर्टल तक ट्रेस कर सके।",
  },
  sec_h2: { en: "Held to the standard your clients audit against", hi: "उसी मानक पर जिस पर आपके ग्राहक ऑडिट करते हैं" },
  sec_sub: {
    en: "Balance sheets, solvency letters and JV agreements are the most sensitive documents your firm holds. They are treated that way.",
    hi: "बैलेंस शीट, सॉल्वेंसी पत्र और JV अनुबंध आपकी फर्म के सबसे संवेदनशील दस्तावेज़ हैं। उन्हें वैसा ही माना जाता है।",
  },
  price_h2: { en: "Priced per bid team, not per seat", hi: "प्रति सीट नहीं, प्रति बोली टीम मूल्य" },
  price_sub: {
    en: "Start free on central portals. Move up when state coverage and AI audits earn their keep.",
    hi: "केंद्रीय पोर्टल पर निःशुल्क शुरू करें। राज्य कवरेज और AI ऑडिट की ज़रूरत पड़ने पर आगे बढ़ें।",
  },
  faq_h2: { en: "Before you ask sales", hi: "सेल्स से पूछने से पहले" },
  cta_h2: { en: "Stop reading tenders.", hi: "निविदाएँ पढ़ना बंद करें।" },
  cta_h2b: { en: "Start winning them.", hi: "उन्हें जीतना शुरू करें।" },
  cta_sub: {
    en: "Free on central portals, no card required. Book a walkthrough if you would rather see it on your own bids first.",
    hi: "केंद्रीय पोर्टल पर निःशुल्क, कार्ड की ज़रूरत नहीं। अपनी बोलियों पर देखना चाहें तो डेमो बुक करें।",
  },
};

export function t(key: keyof typeof DICT, lang: Lang): string {
  const entry = DICT[key];
  if (!entry) return "";
  return lang === "hi" ? entry.hi : entry.en;
}
