export type SupportedSite = {
  id: string;
  label: string;
  description: string;
  domains: string[];
};

const msnDomains = ["www.msn.com", "msn.com"];
export const msnOrigins = msnDomains.map(domain => `https://${domain}/*`);

export const supportedSites: SupportedSite[] = [
  {
    id: "google-search",
    label: "Google Search",
    description: "Search result pages on Google.",
    domains: ["www.google.com", "www.google.co.uk"]
  },
  {
    id: "google-news",
    label: "Google News",
    description: "News feeds and topic pages.",
    domains: ["news.google.com"]
  },
  {
    id: "bbc",
    label: "BBC",
    description: "BBC Sport and related BBC pages.",
    domains: ["www.bbc.co.uk", "www.bbc.com"]
  },
  {
    id: "the-guardian",
    label: "The Guardian",
    description: "Guardian sport and article lists.",
    domains: ["www.theguardian.com"]
  },
  {
    id: "msn",
    label: "MSN",
    description: "MSN news, sport, entertainment and story feeds.",
    domains: msnDomains
  },
  {
    id: "youtube",
    label: "YouTube",
    description: "Video lists, search, and recommendations.",
    domains: ["www.youtube.com"]
  }
];
