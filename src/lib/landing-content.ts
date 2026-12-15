const english = {
  brand: "တောင်သူ့မိတ်ဆွေ",
  englishName: "A farmer’s companion",
  motto: "တောင်သူဘဝတိုးတက်ဖို့ နည်းပညာနဲ့လက်တွဲစို့",
  hero: {
    eyebrow: "Made for Myanmar’s farming community",
    title: ["Better farming.", "Growing together."],
    description: "Crop insights, useful knowledge, and local agricultural shops. Connected in one place.",
  },
  chapters: [
    { number: "01", eyebrow: "It starts in the field", title: "Every leaf\ntells a story.", description: "A closer look at your crops is the first step toward better care.", tag: "From your field" },
    { number: "02", eyebrow: "Knowledge within reach", title: "A little insight.\nA better next step.", description: "AI crop detection and farming knowledge help you understand what your plants need.", tag: "Crop insights · Farming knowledge" },
    { number: "03", eyebrow: "Support, connected", title: "Good things grow\nwith good connections.", description: "Farmers, local shops, and the agriculture department. One connected community.", tag: "From insight to action" },
  ],
  features: [
    { number: "01", icon: "scan", title: "Understand your crops", description: "Check plant photos with AI-assisted disease detection.", label: "Crop detection" },
    { number: "02", icon: "book", title: "Put knowledge to work", description: "Find agricultural guidance shared through the department.", label: "Farming knowledge" },
    { number: "03", icon: "shop", title: "Keep local support close", description: "Find agricultural shops and send orders from the farmer app.", label: "Local shop orders" },
  ],
  closing: { eyebrow: "Rooted in community. Growing with technology.", title: "The next chapter\nstarts together.", description: "Log in to your shop or agriculture department workspace." },
  labels: {
    purpose: "Our purpose", journey: "The journey", possibilities: "The possibilities", login: "Log in", follow: "Follow the journey",
    seed: "A small seed. A bigger possibility.", skip: "Skip story", storyFooter: "Rooted in the field. Connected by technology.",
    rooted: "Rooted in Myanmar", together: "Growing together", season: "A new season of possibilities", hands: "For the hands that grow our future.", scroll: "Scroll to grow",
    featureEyebrow: "Practical tools. Shared possibilities.", featureTitle: "A companion for", featureTitleLast: "every growing day.", featureIntro: "From understanding a leaf to finding local support.",
    workspaceLogin: "Log in to your workspace", footer: "For Myanmar’s farming community.", footerLogin: "Workspace login", reduce: "Reduce motion", enable: "Enable motion",
    pauseLabel: "Pause landing page animations", resumeLabel: "Resume landing page animations", skipPage: "Skip to project information", navLabel: "Main navigation", storyLabel: "From the field to a connected farming community",
  },
};

export type LandingCopy = typeof english;

const burmese: LandingCopy = {
  ...english,
  englishName: "တောင်သူများအတွက် မိတ်ဆွေ",
  hero: {
    eyebrow: "မြန်မာ့တောင်သူများအတွက် နည်းပညာအဖော်",
    title: ["တောင်သူဘဝတိုးတက်ဖို့", "နည်းပညာနဲ့လက်တွဲစို့"],
    description: "သီးနှံရောဂါ စစ်ဆေးမှု၊ စိုက်ပျိုးရေးအသိပညာနှင့် အနီးအနားရှိ ဆေးဆိုင်များကို တစ်နေရာတည်းတွင် ချိတ်ဆက်ထားပါသည်။",
  },
  chapters: [
    { number: "01", eyebrow: "လယ်ကွင်းမှ အစပြုမယ်", title: "သီးနှံကို နားလည်ဖို့\nအနီးကပ် လေ့လာစို့။", description: "သီးနှံကို သေချာလေ့လာခြင်းက ပိုမိုကောင်းမွန်စွာ ပြုစုနိုင်ဖို့ ပထမခြေလှမ်းပါ။", tag: "သင့်လယ်ကွင်းမှ" },
    { number: "02", eyebrow: "လက်လှမ်းမီတဲ့ အသိပညာ", title: "အသိပညာနဲ့\nရှေ့ဆက်ကြစို့။", description: "AI ရောဂါစစ်ဆေးမှုနှင့် စိုက်ပျိုးရေးအသိပညာက သင့်သီးနှံအတွက် လိုအပ်သည်များကို နားလည်စေပါသည်။", tag: "သီးနှံအချက်အလက် · စိုက်ပျိုးရေးအသိပညာ" },
    { number: "03", eyebrow: "အကူအညီများ ချိတ်ဆက်ပေးမယ်", title: "လက်တွဲညီညီနဲ့\nအတူတိုးတက်မယ်။", description: "တောင်သူများ၊ ဒေသခံဆေးဆိုင်များနှင့် စိုက်ပျိုးရေးဦးစီးဌာနတို့ကို တစ်နေရာတည်းတွင် ချိတ်ဆက်ပေးထားပါသည်။", tag: "သိရှိမှုမှ လက်တွေ့လုပ်ဆောင်မှုဆီသို့" },
  ],
  features: [
    { number: "01", icon: "scan", title: "သီးနှံအခြေအနေကို နားလည်မယ်", description: "သီးနှံဓာတ်ပုံများကို AI အကူအညီဖြင့် ရောဂါစစ်ဆေးနိုင်ပါသည်။", label: "သီးနှံရောဂါစစ်ဆေးခြင်း" },
    { number: "02", icon: "book", title: "အသိပညာကို လက်တွေ့အသုံးချမယ်", description: "ဦးစီးဌာနမှ မျှဝေထားသည့် စိုက်ပျိုးရေးလမ်းညွှန်များကို ဖတ်ရှုနိုင်ပါသည်။", label: "စိုက်ပျိုးရေးအသိပညာ" },
    { number: "03", icon: "shop", title: "ဒေသခံဆိုင်များနဲ့ ချိတ်ဆက်မယ်", description: "ဆေးဆိုင်များကို ရှာဖွေပြီး တောင်သူအက်ပ်မှ အမှာစာများ ပေးပို့နိုင်ပါသည်။", label: "ဒေသခံဆေးဆိုင်များ" },
  ],
  closing: { eyebrow: "တောင်သူများအတွက် နည်းပညာနဲ့ အတူတိုးတက်မယ်", title: "အနာဂတ်စိုက်ပျိုးရေးကို\nအတူတည်ဆောက်စို့။", description: "ဆေးဆိုင် သို့မဟုတ် စိုက်ပျိုးရေးဦးစီးဌာန လုပ်ငန်းခွင်သို့ ဝင်ရောက်ပါ။" },
  labels: {
    purpose: "ရည်ရွယ်ချက်", journey: "ခရီးစဉ်", possibilities: "လုပ်ဆောင်ချက်များ", login: "ဝင်ရန်", follow: "ခရီးစဉ်ကို ကြည့်ရန်",
    seed: "မျိုးစေ့ငယ်မှ ပိုမိုကောင်းမွန်တဲ့ အနာဂတ်ဆီ", skip: "ကျော်ကြည့်ရန်", storyFooter: "လယ်ကွင်းမှ စတင်ကာ နည်းပညာနဲ့ ချိတ်ဆက်မယ်။",
    rooted: "မြန်မာ့မြေပေါ်မှာ အမြစ်တွယ်", together: "အတူတူ ရှေ့ဆက်မယ်", season: "အခွင့်အလမ်းသစ်တွေ စတင်မယ်", hands: "အနာဂတ်ကို စိုက်ပျိုးနေသူများအတွက်။", scroll: "ဆက်ကြည့်ရန်",
    featureEyebrow: "လက်တွေ့အသုံးဝင်တဲ့ နည်းပညာများ", featureTitle: "နေ့စဉ် စိုက်ပျိုးရေးအတွက်", featureTitleLast: "သင့်ရဲ့ မိတ်ဆွေ။", featureIntro: "သီးနှံကို နားလည်ဖို့ကနေ အနီးအနားက အကူအညီ ရရှိဖို့အထိ။",
    workspaceLogin: "လုပ်ငန်းခွင်သို့ ဝင်ရောက်ရန်", footer: "မြန်မာ့တောင်သူများအတွက်။", footerLogin: "လုပ်ငန်းခွင် ဝင်ရောက်ရန်", reduce: "လှုပ်ရှားမှု လျှော့ရန်", enable: "လှုပ်ရှားမှု ဖွင့်ရန်",
    pauseLabel: "လှုပ်ရှားမှုများ ရပ်ရန်", resumeLabel: "လှုပ်ရှားမှုများ ပြန်ဖွင့်ရန်", skipPage: "စီမံကိန်းအကြောင်းသို့ ကျော်ရန်", navLabel: "ပင်မ လမ်းညွှန်", storyLabel: "လယ်ကွင်းမှ ချိတ်ဆက်ထားသော တောင်သူအသိုက်အဝန်းဆီသို့",
  },
};

export const landingCopy = { en: english, my: burmese };
