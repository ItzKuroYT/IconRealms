const IconRealmsConfig = {
  brand: {
    name: "IconRealms",
    serverAddress: "play.iconrealms.net",
    minecraftVersion: "1.20+",
    siteUrl: "https://iconrealms.net",
    tagline: "A Minecraft server network with custom gens, box PvP, kits and dupe survival. Join at play.iconrealms.net.",
    logo: "assets/logo.png?v=ir2",
    favicon: "assets/favicon-32.png?v=ir2",
    lightBanner: "assets/banner-light.webp",
    darkBanner: "assets/banner-dark.webp",
    // Old Tebex store, no longer linked (the website has its own store now).
    tebexUrl: "https://icongens.tebex.io"
  },
  api: {
    // Empty = same origin. The site and API are both served from iconrealms.net.
    baseUrl: ""
  },
  administrators: ["TheStickBoy", "ItzKuro_", "ItsBurb_", "Noobie_LOL"],
  discord: {
    guildId: "1457983897936855199",
    // Paste a permanent invite link here (e.g. "https://discord.gg/xxxx") to make the header button open Discord directly.
    invite: "https://discord.gg/7ABNMDjkFE",
    theme: "dark"
  },
  nav: [
    ["Home", "./"],
    ["News", "news/"],
    ["Forums", "forums/"],
    ["Gamemodes", "gamemodes/"],
    ["Community", "community/"],
    ["Staff", "staff/"],
    ["Supporters", "supporters/"],
    ["Resources", "resources/"],
    ["Store", "store/"]
  ],
  // Used by the Terms of Service, Terms of Sale and Privacy Policy (assets/legal.js).
  legal: {
    operator: "the IconRealms team",
    // Optional support email shown on the legal pages next to the Discord link.
    contactEmail: "",
    lastUpdated: "December 12, 2026"
  },
  // Resources page: partner projects and hosting.
  resources: [
    {
      title: "Our projects",
      intro: "Other sites made by the IconRealms team.",
      items: [
        { name: "Icon Listing", url: "https://minecraftlisting.org", logo: "assets/partner-iconlisting.webp", tag: "Server list", description: "Find the best Minecraft servers for Java and Bedrock: SMP, PvP, Survival, Lifesteal and more. Server owners can list and advertise their server for free." },
        { name: "IconBuilds", url: "https://minestore.org", logo: "assets/partner-iconbuilds.webp", tag: "Server resources", description: "Download Minecraft Skripts, plugins, builds, server setups, configurations, texture packs, custom models and Discord bot setups." }
      ]
    },
    {
      title: "Hosting",
      intro: "The host that powers the IconRealms servers.",
      items: [
        { name: "PulsedMC", url: "https://pulsedmc.net", logo: "assets/partner-pulsedmc.webp", tag: "Game server hosting", description: "Game server hosting for Minecraft, Rust, FiveM and more. IconRealms runs on PulsedMC." }
      ]
    }
  ],
  home: {
    welcome: "WELCOME TO ICONREALMS!!",
    headline: "A New Adventure Awaits",
    intro: "Explore custom game modes, collect unique rewards, level up your journey, and create your own story on IconRealms."
  },
  newsPage: {
    kicker: "Updates",
    title: "News",
    emptyText: "No newsletters yet."
  },
  contentFeeds: {
    homeLatest: {
      boardIds: ["announcements"],
      includeAnnouncements: true,
      includeNewsletterFlag: false,
      limit: 1
    },
    newsPage: {
      boardIds: ["newsletter"],
      includeAnnouncements: false,
      includeNewsletterFlag: true,
      limit: 20
    },
    notifications: {
      boardIds: ["announcements", "rules"],
      includeAnnouncements: true,
      includeNewsletterFlag: false
    }
  },
  supporters: {
    title: "Supporters",
    intro: "Thank you to the players helping IconRealms grow.",
    podium: [
      { username: "iSkiiX", spent: "177.31 USD" },
      { username: "XxANIExX", spent: "166.41 USD" },
      { username: "Carrotts4all", spent: "76.92 USD" }
    ],
    customersTitle: "Here's some of our other customers",
    customers: [
      "Prutorm",
      "Ryan_cat_lover",
      "RakeAMake4",
      "LaMamanDreed",
      "DiegoooCS",
      "Phasha",
      "WreckingShark",
      "Rewnsot1",
      "SirFire96",
      "TroyCast",
      "Speedy9815",
      "Mercssses",
      "KaraToga",
      "CalCaroots",
      "XantisDK",
      "InfectedZomWolf",
      "Username_20",
      "AwesomedivxFTW",
      "qc3r",
      "AmyLovesCoffee",
      "ITzOV3R",
      "vAngels_",
      "Szkocja_",
      "WobbIed",
      "KiJuBeDumb"
    ]
  },
  gamemodes: [
    {
      id: "icongens",
      name: "IconGens",
      tag: "Released",
      description: "Farming and gens.",
      serverName: "IconGens",
      ip: "icongens.pulsedmc.net"
    },
    {
      id: "iconminez",
      name: "IconMinez",
      tag: "In planning",
      description: "Box PVP and mining",
      serverName: "IconMinez",
      ip: "iconminez.minehut.gg"
    },
    {
      id: "iconkits",
      name: "IconKits",
      tag: "In planning",
      description: "Randomkit PvP.",
      serverName: "IconKits",
      ip: "play.iconrealms.net"
    },
    {
      id: "icondupe",
      name: "IconDupe",
      tag: "In planning",
      description: "Survival where duping is part of the game.",
      serverName: "IconDupe",
      ip: "icondupe.pulsedmc.net"
    },
    {
      id: "icongamez",
      name: "IconGamez",
      tag: "Conceptual planning",
      description: "Minigames like Hypixel.",
      serverName: "IconGamez",
      ip: "play.iconrealms.net"
    }
  ],
  profileStats: [
    { key: "prestige", label: "Prestige", gamemodeId: "icongens" },
    { key: "multiplier", label: "Multiplier", gamemodeId: "icongens" },
    { key: "balance", label: "Balance", gamemodeId: "icongens" },
    { key: "genSlots", label: "Gen Slots", gamemodeId: "icongens" },
    { key: "credits", label: "Credits", gamemodeId: "icongens" },
    { key: "ac", label: "AC", gamemodeId: "icongens" },
    { key: "fc", label: "FC", gamemodeId: "icongens" },
    { key: "mc", label: "MC", gamemodeId: "icongens" },
    // Stats without a gamemodeId show for every gamemode (sent by the IconStats plugin on each sub server).
    { key: "kills", label: "Kills" },
    { key: "deaths", label: "Deaths" },
    { key: "kdr", label: "K/D" },
    { key: "mobKills", label: "Mob Kills" },
    { key: "playtime", label: "Playtime" },
    { key: "firstJoined", label: "First Joined" }

  ],
  staffRanks: [
    ["Owner", "#ff0000"],
    ["Manager", "#f97316"],
    ["Lead Developer", "#ff7ab8"],
    ["Developer", "#ff4fa3"],
    ["Lead Builder", "#e58a2f"],
    ["Builder", "#cc6f00"],
    ["Sr Admin", "#ff1f1f"],
    ["Admin", "#ff1f1f"],
    ["Jr Admin", "#ff4f7b"],
    ["Sr Mod", "#8e44ad"],
    ["Mod", "#b084cc"],
    ["Jr Mod", "#c8a2d8"],
    ["Helper", "#39ff5a"],
    ["Trainee", "#20e6e6"]

  ],
  defaultStaff: [
    { username: "ItzKuro_", rank: "Owner", bio: "", friends: [] },
    { username: "TheStickBoy", rank: "Owner", bio: "", friends: [] },
    { username: "ItsBurb_", rank: "Manager", bio: "", friends: [] },
    { username: "FireAngel18", rank: "Lead Developer", bio: "", friends: [] },
    { username: "Prutorm", rank: "Developer", bio: "", friends: [] },
    { username: "TyllerTheGamer", rank: "Developer", bio: "", friends: [] },
    { username: "OtterMC_YT", rank: "Developer", bio: "", friends: [] },
    { username: "Noobie_LOL", rank: "Sr Admin", bio: "", friends: [] },
    { username: "szvocja_", rank: "Jr Admin", bio: "", friends: [] },
    { username: "WreckingShark", rank: "Sr Mod", bio: "", friends: [] },
    { username: "TroyCast", rank: "Mod", bio: "", friends: [] },
    { username: "Japans2good", rank: "Mod", bio: "", friends: [] },
    { username: "Carrotts4all", rank: "Lead Builder", bio: "", friends: [] }
  ],
  forumCategories: [
    { id: "news", name: "News" },
    { id: "gamemodes", name: "Gamemodes" },
    { id: "community", name: "Community" }
  ],
  forumBoards: [
    { id: "announcements", categoryId: "news", name: "Announcements", description: "Official announcement posts", locked: true },
    { id: "newsletter", categoryId: "news", name: "Newsletter", description: "Website news posts shown on the News page", locked: true },
    { id: "rules", categoryId: "news", name: "Rules", description: "Server and community rules", locked: true },
    { id: "icongens", categoryId: "gamemodes", name: "IconGens", description: "Farming and gens discussion", locked: false },
    { id: "iconminez", categoryId: "gamemodes", name: "IconMinez", description: "BoxPVP and mining", locked: false },
    { id: "iconkits", categoryId: "gamemodes", name: "IconKits", description: "Randomkit PvP", locked: false },
    { id: "icondupe", categoryId: "gamemodes", name: "IconDupe", description: "Dupe survival discussion", locked: false },
    { id: "icongamez", categoryId: "gamemodes", name: "IconGamez", description: "Minigames concept planning", locked: false },
    { id: "general", categoryId: "community", name: "General", description: "Talk about anything server related", locked: false },
    { id: "media", categoryId: "community", name: "Media", description: "Share your IconRealms media", locked: false },
    { id: "suggestions", categoryId: "community", name: "Suggestions", description: "Discuss ideas for IconRealms", locked: false }
  ]
};

if (typeof window !== "undefined") window.IconRealmsConfig = IconRealmsConfig;
if (typeof module !== "undefined") module.exports = IconRealmsConfig;

