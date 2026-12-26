export type Lang = 'en' | 'bm';

export const LANG_STORAGE_KEY = 'snapstudio_lang';

const DICT = {
  en: {
    navHub: 'URL Hub',
    navStudio: 'Video Studio',
    navMembership: 'Membership',
    navLibrary: 'Library',
    signIn: 'Sign in',
    signUp: 'Sign up',
    signOut: 'Sign out',
    extractor: 'Extractor',
    credits: 'credits',
    vipBadge: 'VIP',
    standardBadge: 'Standard',
    heroEyebrow: 'Tokenized URL Resolver + Multi-Platform Video Studio',
    heroTitle: 'One link in. Every social format out.',
    heroSubtitle:
      'Paste any TikTok, Instagram, Facebook, YouTube, RedNote, or Shopee link to inspect metadata, pull streams via your extractor API, or remake it into a safe-zone-ready video for all 6 platforms.',
    resolveBtn: 'Resolve',
    resolving: 'Resolving…',
    pasteBtn: 'Paste',
    membershipTitle: 'Credits & Annual VIP Membership',
    membershipSubtitle:
      'Pay per generation with no monthly subscription. 1 credit = RM0.10. Credits are automatically refunded if a video export fails.',
    vipLaunchTitle: 'Annual VIP Pass',
    vipLaunchSubtitle: 'Lower generation costs (standard is 20% above VIP) + 25% partner commission on every referral top-up.',
    vipUpgradeBtn: 'Upgrade to VIP',
    vipExtendBtn: 'Extend VIP +1 Year',
    vipActiveLabel: 'VIP Active',
    seatsLeft: 'launch seats left',
    regularPrice: 'Regular price',
    buyCreditsTitle: 'Buy Credit Packs',
    buyCreditsSub: 'Larger packs unlock bonus credits and lower sen-per-credit cost. Charged in MYR.',
    mostPopular: 'MOST POPULAR',
    gatewayLabel: 'Payment Gateway',
    buyBtn: 'Buy Credits',
    partnerTitle: 'Partner / Affiliate Programme',
    partnerSub: 'Earn 20% commission (25% for VIP members) on every credit top-up by people you invite.',
    copyLink: 'Copy link',
    copied: 'Copied',
    ledgerTitle: 'Credit Ledger',
    noTransactions: 'No transactions yet. Top up or export a video to see entries here.',
    noCommissions: 'Share your referral link to earn 20%–25% commission on every friend top-up.',
    autoRefundNote: 'Automatic credit refund if export fails.',
    insufficientCredits: 'Insufficient credits. Top up in Membership to continue.',
    signInRequiredForCheckout: 'Please sign in or create a free account (+10 starter credits) to buy credits or upgrade to VIP.',
    starterBonusNote: 'New accounts receive 10 free starter credits immediately.',
    exportCostLabel: 'Export cost',
    vipSavesLabel: 'VIP saves 20%',
  },
  bm: {
    navHub: 'Hab Pautan',
    navStudio: 'Studio Video',
    navMembership: 'Keahlian',
    navLibrary: 'Pustaka',
    signIn: 'Log masuk',
    signUp: 'Daftar',
    signOut: 'Log keluar',
    extractor: 'Pengekstrak',
    credits: 'kredit',
    vipBadge: 'VIP',
    standardBadge: 'Biasa',
    heroEyebrow: 'Penyelesai Pautan Bertoken + Studio Video Pelbagai Platform',
    heroTitle: 'Satu pautan masuk. Semua format sosial keluar.',
    heroSubtitle:
      'Tampal mana-mana pautan TikTok, Instagram, Facebook, YouTube, RedNote, atau Shopee untuk semak metadata atau hasilkan semula video zon selamat untuk kesemua 6 platform.',
    resolveBtn: 'Semak',
    resolving: 'Menyemak…',
    pasteBtn: 'Tampal',
    membershipTitle: 'Kredit & Keahlian VIP Tahunan',
    membershipSubtitle:
      'Bayar ikut janaan tanpa langganan bulanan. 1 kredit = RM0.10. Kredit dipulangkan automatik jika eksport gagal.',
    vipLaunchTitle: 'Pas VIP Tahunan',
    vipLaunchSubtitle: 'Kadar janaan lebih rendah (harga biasa 20% lebih tinggi daripada VIP) + komisen rakan 25% untuk setiap tambah nilai.',
    vipUpgradeBtn: 'Naik Taraf VIP',
    vipExtendBtn: 'Lanjutkan VIP +1 Tahun',
    vipActiveLabel: 'VIP Aktif',
    seatsLeft: 'slot pelancaran berbaki',
    regularPrice: 'Harga biasa',
    buyCreditsTitle: 'Beli Pakej Kredit',
    buyCreditsSub: 'Pakej lebih besar memberi kredit bonus dan kos sen per kredit lebih rendah. Dicaj dalam MYR.',
    mostPopular: 'PALING POPULAR',
    gatewayLabel: 'Gerbang Pembayaran',
    buyBtn: 'Beli Kredit',
    partnerTitle: 'Program Rakan / Afiliasi',
    partnerSub: 'Jana komisen 20% (25% untuk ahli VIP) bagi setiap tambah nilai rakan yang anda bawa.',
    copyLink: 'Salin pautan',
    copied: 'Disalin',
    ledgerTitle: 'Rekod Kredit',
    noTransactions: 'Belum ada transaksi. Tambah nilai atau eksport video untuk melihat rekod.',
    noCommissions: 'Kongsi pautan rujukan anda untuk jana komisen 20%–25% setiap tambah nilai.',
    autoRefundNote: 'Pemulangan kredit automatik jika eksport gagal.',
    insufficientCredits: 'Kredit tidak mencukupi. Sila tambah nilai di tab Keahlian.',
    signInRequiredForCheckout: 'Sila log masuk atau daftar akaun percuma (+10 kredit permulaan) untuk membeli kredit atau VIP.',
    starterBonusNote: 'Akaun baharu menerima 10 kredit permulaan percuma serta-merta.',
    exportCostLabel: 'Kos eksport',
    vipSavesLabel: 'VIP jimat 20%',
  },
} as const;

export type TranslationKey = keyof typeof DICT.en;

export function t(lang: Lang, key: TranslationKey): string {
  return DICT[lang][key] ?? DICT.en[key];
}

export function loadStoredLang(): Lang {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY) === 'bm' ? 'bm' : 'en';
  } catch {
    return 'en';
  }
}

export function storeLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
}
