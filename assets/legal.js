// IconRealms legal documents: Terms of Service, Terms of Sale and Privacy Policy.
// Shared by the browser (window.IconRealmsLegal) and the server pre-render (require).
// Edit the text here; names, links and dates come from config.js (brand, discord, legal).
(function () {
  function build(config) {
    const brand = config.brand || {};
    const legal = config.legal || {};
    const NAME = brand.name || "IconRealms";
    const SITE = String(brand.siteUrl || "https://iconrealms.net").replace(/\/$/, "");
    const HOST = SITE.replace(/^https?:\/\//, "");
    const IP = brand.serverAddress || "play.iconrealms.net";
    const DISCORD = (config.discord && config.discord.invite) || `${SITE}/community/`;
    const EMAIL = legal.contactEmail || "";
    const UPDATED = legal.lastUpdated || "December 12, 2026";
    const OPERATOR = legal.operator || `the ${NAME} team`;
    const discordLink = `<a href="${DISCORD}" target="_blank" rel="noopener">our Discord server</a>`;
    const contact = `${discordLink} (open a support ticket)${EMAIL ? ` or by email at <a href="mailto:${EMAIL}">${EMAIL}</a>` : ""}`;
    const link = (path, label) => `<a href="${SITE}${path}">${label}</a>`;
    const TOS = link("/terms/", "Terms of Service");
    const TOSALE = link("/terms-of-sale/", "Terms of Sale");
    const PRIVACY = link("/privacy/", "Privacy Policy");
    const ul = (items) => `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;

    const terms = {
      title: "Terms of Service",
      path: "/terms/",
      updated: UPDATED,
      intro: `<p>These Terms of Service (the “Terms”) are a binding agreement between you and ${OPERATOR} (“${NAME}”, “we”, “us” or “our”). They govern your use of the ${NAME} Minecraft server network (including <strong>${IP}</strong> and every gamemode server connected to it), the website at <strong>${HOST}</strong>, our forums, profiles, direct messages, store, Discord server and any other service we run (together, the “Services”).</p>
        <p><strong>By joining our Minecraft servers, creating an account, or otherwise using the Services, you agree to these Terms, our ${TOSALE} and our ${PRIVACY}. If you do not agree, do not use the Services.</strong></p>`,
      sections: [
        ["about", "Who we are", `
          <p>${NAME} is an independent, community-run Minecraft server network. <strong>${NAME} is not an official Minecraft product and is not approved by, affiliated with, or endorsed by Mojang AB or Microsoft Corporation.</strong> “Minecraft” is a trademark of Mojang AB. Your use of Minecraft itself is governed by the Minecraft End User License Agreement and Microsoft’s terms, which you must also follow while playing on ${NAME}.</p>`],
        ["eligibility", "Eligibility and age", `
          <p>You must be at least <strong>13 years old</strong> to create a website account, post on the forums, send direct messages or make a purchase. If you live in a country where a higher age is required to consent to the processing of personal data (for example 16 in some parts of the European Union), you must meet that age or have permission from a parent or legal guardian.</p>
          <p>If you are under 18 (or the age of majority where you live), you confirm that a parent or legal guardian has reviewed and agreed to these Terms on your behalf, and that you have their permission before making any purchase. Parents and guardians are responsible for the activity of the minors in their care.</p>
          <p>You may not use the Services if you have previously been permanently banned from them, unless we have expressly lifted that ban.</p>`],
        ["accounts", "Accounts and account linking", `
          ${ul([
            `Website accounts are linked to a Minecraft Java Edition account, usually by running <code>/register</code> on our hub server. You may only link an account you own and control.`,
            `You are responsible for everything that happens on your Minecraft and ${NAME} accounts. Keep your password private, do not reuse it from other sites, and tell us immediately if you think someone else has access.`,
            `Do not share, lend, sell, trade or buy ${NAME} accounts, ranks or website accounts. Accounts and everything attached to them are personal and non-transferable.`,
            `You must give accurate information, including a working email address you control.`,
            `We may refuse, reclaim or rename any username or display name that is offensive, impersonates someone else, or infringes another person’s rights.`
          ])}`],
        ["rules", "Server rules", `
          <p>Each server, gamemode, forum board and our Discord may have its own rules, posted in-game, in the ${link("/forums/?board=rules", "Rules forum board")} or in Discord. Those rules form part of these Terms. Where a gamemode rule specifically allows something (for example duplicating items on a dupe gamemode), that rule applies to that gamemode only.</p>
          <p>Staff may give reasonable instructions to keep the Services fair and safe. You agree to follow them. If you disagree with a staff decision, use the appeal process rather than arguing in public chat.</p>`],
        ["conduct", "Prohibited conduct", `
          <p>You must not, and must not help or encourage anyone else to:</p>
          ${ul([
            `<strong>Cheat:</strong> use hacked or modified clients, cheat mods, macros, auto-clickers, x-ray (mods, resource packs or exploits), kill-aura, fly, reach, baritone-style automation, or any tool that gives an unfair advantage, except mods we explicitly allow.`,
            `<strong>Exploit:</strong> abuse bugs, glitches, duplication methods or unintended mechanics that are not allowed by the gamemode’s rules. Report them to staff instead; we may reward helpful reports.`,
            `<strong>Evade punishments:</strong> use alternate accounts, VPNs or other means to get around a ban, mute or restriction.`,
            `<strong>Trade for real money:</strong> sell, buy or trade in-game items, currency, ranks, accounts or services for real money, cryptocurrency, gift cards or anything of value outside the official ${NAME} store (“real-money trading”).`,
            `<strong>Scam or steal:</strong> scam other players, break agreed trades, phish for passwords or personal information, or impersonate staff, ${NAME}, Mojang or Microsoft.`,
            `<strong>Harass:</strong> bully, threaten, stalk, harass, or encourage self-harm in anyone; post hate speech or slurs targeting race, ethnicity, religion, sex, gender identity, sexual orientation, disability or any similar characteristic.`,
            `<strong>Share harmful content:</strong> post or build sexual, pornographic or sexually suggestive content, extreme gore, content that sexualises minors (which we report to the authorities), or content promoting violence, terrorism, illegal drugs or self-harm.`,
            `<strong>Dox or invade privacy:</strong> share anyone’s personal information (real name, address, phone number, photos, IP address, school, etc.) without their consent.`,
            `<strong>Attack the Services:</strong> launch or threaten denial-of-service (DDoS) attacks, scan or probe our systems, attempt to access accounts, servers, admin tools or data you are not authorised to access, or interfere with the Services’ normal operation.`,
            `<strong>Automate or scrape:</strong> run bots or scripts against the website or servers, or scrape data, without our written permission.`,
            `<strong>Spam or advertise:</strong> flood chat, forums or direct messages, or advertise other servers, Discords, websites or services without permission.`,
            `<strong>Break the law:</strong> use the Services for anything illegal, or to infringe anyone else’s intellectual property or other rights.`
          ])}`],
        ["content", "Your content", `
          <p>“User Content” means anything you post, upload, build or send through the Services, including chat messages, builds, forum threads and replies, images and videos, profile bios and direct messages.</p>
          ${ul([
            `You keep ownership of your User Content. By posting it, you give ${NAME} a worldwide, non-exclusive, royalty-free, transferable and sublicensable licence to host, store, copy, display, reproduce, modify (for example to resize images or compress videos), publish and distribute it in connection with running and promoting the Services. This licence continues for content that others have reshared or that is kept in backups or for legal reasons, but otherwise ends when the content is deleted.`,
            `Builds and structures you create on our servers live on our worlds and may be kept, moved, reset, featured or deleted at our discretion.`,
            `You confirm you own or have permission to share everything you upload, and that it does not break these Terms or anyone’s rights.`,
            `Uploaded images and videos are publicly accessible to anyone with the link, even if the post they were attached to is later deleted. Do not upload anything private.`,
            `We are not obliged to monitor User Content, but we may review, hide, edit or remove any of it, and keep copies as evidence, at any time and for any reason, including to enforce these Terms.`
          ])}`],
        ["messages", "Direct messages, chat and moderation", `
          <p>Direct messages, in-game chat, commands and server console output are not end-to-end encrypted. They are stored on our systems and may be reviewed by authorised staff to investigate reports, prevent abuse, enforce these Terms or comply with the law. Do not send passwords or sensitive personal information through the Services.</p>`],
        ["virtual-items", "Virtual items, currency and progress", `
          <p>The Services include virtual items such as ranks, kits, keys, crates, in-game currency, cosmetics, items, levels, statistics and other progress (“Virtual Items”), whether earned in-game or purchased.</p>
          ${ul([
            `Virtual Items are a limited, personal, non-transferable, revocable licence to use a feature of the Services. You do not own them, and they are not your property.`,
            `Virtual Items have <strong>no monetary value</strong>, are not currency or a store of value, and cannot be redeemed or exchanged for real money or anything of value, by us or anyone else.`,
            `We may change, rebalance, limit, reset or remove Virtual Items, gamemodes, economies or progress at any time, for example to fix bugs, roll back exploits, rebalance gameplay or start a new season.`,
            `Purchases are additionally governed by our ${TOSALE}.`
          ])}`],
        ["enforcement", "Enforcement and appeals", `
          <p>If we believe you have broken these Terms or any rules, we may, with or without warning and at our discretion: warn you; mute, kick, jail or temporarily or permanently ban you from some or all of the Services; remove or reset items, currency, ranks, builds or progress (including purchased items); delete or hide your content; restrict your access to the store; or report the conduct to the authorities where required or appropriate. Punishments may apply to every account we reasonably believe belongs to you.</p>
          <p>Punishments for breaking the rules do not entitle you to a refund. You may appeal a punishment once through ${discordLink}. Appeals are reviewed by staff, and the decision of the ${NAME} administration on an appeal is final.</p>`],
        ["availability", "Availability and changes to the Services", `
          <p>We run ${NAME} on a best-effort basis. The Services may be unavailable, laggy, reset, rolled back or interrupted at any time, for example for maintenance, updates, crashes, attacks or problems with our hosting providers. We may add, change, suspend or permanently discontinue any part of the Services, including gamemodes, worlds and the website, at any time. We are not liable for any loss of progress, items or access that results.</p>`],
        ["third-parties", "Third-party services and links", `
          <p>The Services rely on and link to third parties, including Mojang/Microsoft (Minecraft accounts), Stripe (payments), Discord, Cloudflare, mc-heads.net (player avatars), and partner sites listed on our ${link("/resources/", "Resources page")}. Those services are run by others, have their own terms and privacy policies, and we are not responsible for their content, availability or practices.</p>`],
        ["ip", "Our intellectual property", `
          <p>Except for User Content and Mojang/Microsoft materials, the Services and everything in them, including the ${NAME} name and logo, website design and code, plugins, configurations, custom builds, maps, textures, text and graphics, are owned by or licensed to ${NAME}. You may not copy, reproduce, redistribute, sell or create derivative works from them, or claim them as your own, without our written permission. You may share screenshots and videos of yourself playing on ${NAME} (including monetised content on platforms like YouTube or Twitch) as long as you do not misrepresent your relationship with us.</p>`],
        ["copyright", "Copyright complaints", `
          <p>If you believe content on the Services infringes your copyright, contact us via ${contact} with: your contact details; a description of the copyrighted work; the exact location (URL) of the infringing material; a statement that you have a good-faith belief the use is not authorised; and a statement, under penalty of perjury, that your notice is accurate and that you are the owner or are authorised to act for the owner. We will remove infringing material and may ban repeat infringers.</p>`],
        ["disclaimers", "Disclaimers", `
          <p>THE SERVICES ARE PROVIDED <strong>“AS IS” AND “AS AVAILABLE”</strong>, WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS, IMPLIED OR STATUTORY, INCLUDING ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE AND NON-INFRINGEMENT. WE DO NOT PROMISE THAT THE SERVICES WILL BE UNINTERRUPTED, SECURE, ERROR-FREE, OR FREE OF HARMFUL COMPONENTS, OR THAT DATA, ITEMS OR PROGRESS WILL NOT BE LOST. Players and other users are responsible for what they say and do; we are not responsible for the conduct of any user.</p>
          <p>Some jurisdictions do not allow certain warranties to be excluded, so some of these exclusions may not apply to you. Nothing in these Terms limits any rights you have under consumer protection law that cannot be waived by contract.</p>`],
        ["liability", "Limitation of liability", `
          <p>TO THE FULLEST EXTENT PERMITTED BY LAW, ${NAME.toUpperCase()}, ITS OWNERS, ADMINISTRATORS, STAFF AND VOLUNTEERS WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, EXEMPLARY OR PUNITIVE DAMAGES, OR FOR ANY LOSS OF DATA, VIRTUAL ITEMS, PROGRESS, PROFITS, GOODWILL OR OPPORTUNITY, ARISING OUT OF OR RELATING TO THE SERVICES OR THESE TERMS, EVEN IF WE WERE ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.</p>
          <p>OUR TOTAL LIABILITY FOR ALL CLAIMS RELATING TO THE SERVICES IS LIMITED TO THE GREATER OF (A) THE AMOUNT YOU PAID US IN THE 6 MONTHS BEFORE THE EVENT GIVING RISE TO THE CLAIM, OR (B) US$25.</p>
          <p>These limits do not apply to liability that cannot be limited by law, such as liability for death or personal injury caused by negligence, or for fraud.</p>`],
        ["indemnity", "Indemnity", `
          <p>To the extent permitted by law, you agree to defend, indemnify and hold harmless ${NAME} and its owners, staff and volunteers from any claims, damages, losses, liabilities and expenses (including reasonable legal fees) arising from your User Content, your misuse of the Services, or your breach of these Terms or of anyone else’s rights.</p>`],
        ["termination", "Termination", `
          <p>You may stop using the Services at any time and may ask us to delete your website account (see our ${PRIVACY}). We may suspend or terminate your access to all or part of the Services at any time, including if you break these Terms or we discontinue the Services. Sections that by their nature should survive termination (including Your content, Virtual items, Our intellectual property, Disclaimers, Limitation of liability, Indemnity and Governing law) survive.</p>`],
        ["changes", "Changes to these Terms", `
          <p>We may update these Terms from time to time. When we do, we will change the “Last updated” date above and, for significant changes, give notice on the website, in-game or on Discord. Changes apply from the date they are posted. If you keep using the Services after a change, you accept the updated Terms; if you do not agree, you must stop using the Services.</p>`],
        ["law", "Governing law and disputes", `
          <p>Before bringing any formal claim, you agree to contact us first via ${contact} and give us at least 30 days to try to resolve the issue informally. Most problems can be solved quickly this way.</p>
          <p>These Terms are governed by the laws of the place where ${NAME}’s operator is based, without regard to its conflict-of-law rules. If you are a consumer, you also benefit from any mandatory protections of the laws of the country where you live, and you may bring proceedings in your local courts where the law gives you that right.</p>`],
        ["general", "General", `
          ${ul([
            `These Terms, together with the ${TOSALE}, the ${PRIVACY} and any posted rules, are the entire agreement between you and us about the Services.`,
            `If any part of these Terms is found unenforceable, the rest stays in effect and the unenforceable part is limited to the minimum extent necessary.`,
            `If we do not enforce a right or provision, that is not a waiver of it.`,
            `You may not transfer your rights or obligations under these Terms. We may transfer ours, for example if ${NAME} changes ownership.`,
            `Headings are for convenience only. “Including” means “including without limitation”.`
          ])}`],
        ["contact", "Contact us", `<p>Questions about these Terms? Contact us via ${contact}.</p>`]
      ]
    };

    const sale = {
      title: "Terms of Sale & Refund Policy",
      path: "/terms-of-sale/",
      updated: UPDATED,
      intro: `<p>These Terms of Sale apply to every purchase made on the ${link("/store/", `${NAME} Store`)} (the “Store”). They form part of, and should be read together with, our ${TOS} and ${PRIVACY}. <strong>By completing a purchase you agree to these Terms of Sale.</strong></p>
        <p class="legal-summary"><strong>In short:</strong> you are buying digital perks for the ${NAME} Minecraft servers. They are delivered automatically in-game to your linked account, have no cash value, and are non-refundable once delivered — but if something goes wrong on our side (nothing delivered, a double charge, a charge you didn’t make), contact us and we will fix it or refund you.</p>`,
      sections: [
        ["seller", "Seller and payment processing", `
          <p>The Store is operated by ${OPERATOR}. Payments are processed securely by <strong>Stripe</strong>. We never see or store your full card number; Stripe handles your payment details under its own terms and privacy policy. Charges may appear on your statement under a name connected to ${NAME} or its operator.</p>
          <p>${NAME} is not affiliated with Mojang AB or Microsoft. Purchases are made with ${NAME}, not with Mojang or Microsoft, and they are not responsible for them. Money you spend helps cover the costs of running and developing the server.</p>`],
        ["eligibility", "Who can buy", `
          ${ul([
            `You need a ${NAME} website account linked to your Minecraft Java Edition account.`,
            `You must be at least 18, or have the permission of a parent or legal guardian who agrees to these Terms of Sale and is responsible for the purchase.`,
            `You must be authorised to use the payment method you provide.`,
            `You may not purchase if you are banned from the Store or the Services, or if purchasing would break the law where you live.`
          ])}`],
        ["products", "What you are buying", `
          <p>Everything sold in the Store is digital content for use on the ${NAME} servers: for example ranks, kits, crate keys, in-game currency, cosmetics and other perks (“Packages”). The description in the Store tells you which server (gamemode) each Package is for and what it includes.</p>
          ${ul([
            `A Package gives you a <strong>limited, personal, non-transferable, revocable licence</strong> to use those features on the stated server. You do not acquire ownership of any virtual item.`,
            `Packages and virtual items have <strong>no real-world monetary value</strong> and cannot be sold, traded, transferred to another account, or exchanged for cash or credit, except where we expressly allow it in-game.`,
            `Unless the description says otherwise, a rank or permanent perk lasts for as long as that server or gamemode is offered. Seasonal items, currency, keys, kits and other consumables may be used up, and may reset when a season, map or economy is reset.`,
            `Gameplay changes over time. We may adjust, rebalance or replace what a Package includes to keep the game fair and working, and we will try to give equivalent value where we remove a permanent perk you paid for.`
          ])}`],
        ["prices", "Prices, currency and taxes", `
          <p>Prices are shown in US dollars (USD). Sales tax, VAT or GST may be added at checkout depending on where you live, and the total is shown before you pay. Your bank may charge currency conversion or foreign transaction fees, which we do not control. We may change prices at any time, but changes do not affect orders already paid. If a Package is listed at an obviously incorrect price because of an error, we may cancel the order and refund you in full.</p>`],
        ["ordering", "Placing an order", `
          <p>Before paying, check that the Package, the server and the Minecraft username shown at checkout are correct. Packages are delivered to the account you are logged in with; <strong>we are not responsible for purchases delivered to the wrong account because the wrong account was used</strong>, although we will try to help where we reasonably can. Your order is accepted once your payment is confirmed. We may refuse or cancel any order (and refund it) if we suspect fraud, abuse or a breach of our Terms.</p>`],
        ["delivery", "Delivery", `
          ${ul([
            `Packages are delivered automatically by our server plugin after payment is confirmed, usually within a minute.`,
            `Many Packages require you to be online on the server they belong to; if you are offline, they are delivered the next time you join that server.`,
            `If you have not received your Package within <strong>1 hour</strong> of joining the correct server, contact us via ${contact} with your order ID (shown on your purchase receipt and in the Store under “My orders”). Please report delivery problems within <strong>30 days</strong> of purchase.`,
            `If we cannot deliver a Package because of a problem on our side and cannot fix it within a reasonable time, we will refund you.`
          ])}`],
        ["refunds", "Refunds and your right to cancel", `
          <p><strong>All sales are final once a Package has been delivered</strong>, except as described below or where the law requires otherwise. Because Packages are digital content supplied immediately, <strong>by completing your purchase you expressly request immediate delivery and acknowledge that you lose any statutory right of withdrawal (“cooling-off period”) once delivery begins</strong>, where the law allows this (for example in the EU and UK).</p>
          <p>We will give you a full refund if:</p>
          ${ul([
            `you were charged but the Package was never delivered and we cannot deliver it;`,
            `you were charged more than once for the same order; or`,
            `the purchase was made without your permission using your payment method (please also secure your account and payment method).`
          ])}
          <p>We may, at our discretion, offer a refund or replacement in other cases, such as an obvious purchase mistake reported promptly before the Package is used. To request a refund, contact us via ${contact} within <strong>14 days</strong> of the purchase with your order ID. Approved refunds go back to the original payment method and normally arrive within 5–10 business days, depending on your bank. When a refund is issued, the related items are removed.</p>
          <p>No refunds are given for: changing your mind after delivery; items already used, spent or opened; losing items or progress through gameplay, trades, scams or seasonal resets; being muted, kicked or banned for breaking our rules; or the server or a gamemode being changed, reset or closed, except where required by law. Nothing in this section affects any rights you have under consumer law that cannot be excluded.</p>`],
        ["chargebacks", "Chargebacks and payment disputes", `
          <p>If you have a problem with a purchase, please contact us first — we can resolve almost every issue faster than your bank. If you open a chargeback or payment dispute instead, we may suspend the related account(s) and remove purchased items while the dispute is open. If the dispute is found in your favour, or is fraudulent or made in bad faith, we may permanently ban the related account(s) from the Store and the Services. Accounts banned for a chargeback can usually be restored by withdrawing the dispute or paying the amount owed.</p>`],
        ["fraud", "Fraud and misuse", `
          <p>We and Stripe use automated and manual checks to prevent fraud. We may cancel, refuse or reverse orders and remove items that we reasonably believe were bought fraudulently, with stolen payment details, through an exploit, or in breach of our Terms. Reselling Packages, or purchasing on behalf of other players in exchange for real money or items, is real-money trading and is not allowed.</p>`],
        ["bans", "Bans and rule breaking", `
          <p>Buying a Package does not exempt you from the rules. If you are punished or banned for breaking our ${TOS} or server rules, you may lose access to purchased items, and you are not entitled to a refund.</p>`],
        ["gifts", "Gifts and transfers", `
          <p>Unless the Store offers a specific gift option, Packages are delivered to the purchasing account only and cannot be moved to another account later. If you lose access to your Minecraft account, contact us; we may, at our discretion and with proof of ownership, move ranks to a new account you own.</p>`],
        ["closure", "If a server or the network closes", `
          <p>We intend to keep ${NAME} running, but we cannot guarantee any server or gamemode will be available forever. If a gamemode or the network closes, Packages for it will stop working. Except where required by law, this does not entitle you to a refund, although we will try to give notice and may offer equivalent perks on another gamemode where possible.</p>`],
        ["receipts", "Receipts and records", `
          <p>Stripe may email you a receipt, and your orders are listed in the Store under “My orders” while logged in. We keep order records (username, Package, amount, date, payment reference and delivery status) as described in our ${PRIVACY}, including for tax, accounting and dispute purposes.</p>`],
        ["changes", "Changes to these Terms of Sale", `
          <p>We may update these Terms of Sale from time to time. The version in effect when you paid applies to that purchase, except for changes required by law.</p>`],
        ["contact", "Contact us", `<p>For anything about a purchase, contact us via ${contact}. Please include your Minecraft username and order ID.</p>`]
      ]
    };

    const privacy = {
      title: "Privacy Policy",
      path: "/privacy/",
      updated: UPDATED,
      intro: `<p>This Privacy Policy explains what personal information ${OPERATOR} (“${NAME}”, “we”, “us”) collects when you play on our Minecraft servers (including <strong>${IP}</strong>), use <strong>${HOST}</strong>, our forums, store or Discord (the “Services”), how we use and share it, and the choices and rights you have. ${NAME} is the controller of the personal information described here. We do not sell your personal information.</p>`,
      sections: [
        ["collect", "Information we collect", `
          <h3>Information you give us</h3>
          ${ul([
            `<strong>Account details:</strong> your Minecraft username and UUID, the email address you register with, and your password, which we store only as a salted cryptographic hash (we never store or see your actual password).`,
            `<strong>Content:</strong> forum threads and replies, images and videos you upload, your profile bio, friends, followers and friend requests, and direct messages.`,
            `<strong>Support and reports:</strong> what you send us in tickets, appeals and reports.`,
            `<strong>Purchases:</strong> the Package, server, price, your username, email address and order status. Card and payment details are collected directly by Stripe — we only receive a payment reference, the amount, and limited information such as the country used for tax.`
          ])}
          <h3>Information collected automatically</h3>
          ${ul([
            `<strong>Gameplay data:</strong> your rank, which server you are on, online status and last-seen time, join and leave times, playtime and gameplay statistics (such as kills, deaths, balances and levels), chat messages and commands, and actions logged by our server plugins for anti-cheat and moderation.`,
            `<strong>Connection data:</strong> your IP address, which our Minecraft servers record in their logs when you connect and which our network provider (Cloudflare) and web server process when you visit the website, along with your browser type, device information, pages requested and timestamps.`,
            `<strong>Cookies and local storage:</strong> see “Cookies and similar technologies” below.`
          ])}
          <h3>Information from third parties</h3>
          ${ul([
            `<strong>Mojang/Microsoft:</strong> your public Minecraft profile (username, UUID and skin) when you connect.`,
            `<strong>Stripe:</strong> payment status, fraud-risk signals and dispute information about your purchases.`,
            `<strong>Discord:</strong> information you share with us in our Discord server, such as your Discord username and messages in tickets.`
          ])}`],
        ["use", "How we use your information", `
          ${ul([
            `To provide the Services: run the servers, link your Minecraft account to the website, log you in, show your public profile and statistics, run the forums and messaging, and deliver your purchases.`,
            `To keep the Services safe and fair: detect and prevent cheating, fraud, ban evasion, spam, attacks and abuse; investigate reports; and enforce our ${TOS}.`,
            `To process payments, refunds and disputes, and to keep financial records required for tax and accounting.`,
            `To communicate with you about your account, purchases, support requests and important changes. We do not send marketing emails.`,
            `To understand and improve the Services, for example by looking at player counts and which gamemodes are popular.`,
            `To comply with legal obligations and respond to lawful requests.`
          ])}`],
        ["legal-bases", "Legal bases (EEA, UK and similar laws)", `
          ${ul([
            `<strong>Contract:</strong> to provide the Services and purchases you ask for.`,
            `<strong>Legitimate interests:</strong> to keep the Services secure, prevent cheating and fraud, moderate the community and improve the Services. You can object to this processing (see “Your rights”).`,
            `<strong>Legal obligation:</strong> to keep financial records and respond to lawful requests.`,
            `<strong>Consent:</strong> where we ask for it. You may withdraw consent at any time.`
          ])}`],
        ["public", "What is public", `
          <p>Some information is visible to everyone, including people without an account: your Minecraft username, skin/avatar, rank, profile bio, online status and the server you are on, last-seen time, gameplay statistics, friends and followers, forum posts and replies, and images and videos you upload (which anyone with the link can open). Supporters may be shown on our ${link("/supporters/", "Supporters page")}. Please think before you post: anything public may be copied by others.</p>`],
        ["sharing", "How we share information", `
          <p>We share personal information only as follows:</p>
          ${ul([
            `<strong>Service providers</strong> that process it on our behalf: our server and VPS hosting providers (including PulsedMC for game servers), Cloudflare (network delivery and security) and Stripe (payments and fraud prevention).`,
            `<strong>Services that load content in your browser:</strong> player avatars are loaded from mc-heads.net, fonts from Google Fonts, and the Discord widget from Discord. These services receive your IP address and browser information when your browser loads that content.`,
            `<strong>Staff:</strong> authorised ${NAME} staff can access account, gameplay, chat, log and message data where needed to moderate and support the Services. Administrators can view live server console logs, which may include IP addresses of connecting players.`,
            `<strong>Legal and safety:</strong> when we believe in good faith it is required by law, or needed to protect the rights, safety or property of ${NAME}, our players or the public — for example to report child sexual abuse material or credible threats.`,
            `<strong>Business transfers:</strong> if ${NAME} is transferred to a new owner, your information may be transferred as part of that, subject to this policy.`
          ])}
          <p>We do <strong>not</strong> sell your personal information or share it for cross-context behavioural advertising, and we do not use advertising trackers.</p>`],
        ["cookies", "Cookies and similar technologies", `
          ${ul([
            `<strong>Login cookie</strong> (<code>iconrealms_session</code>): strictly necessary; keeps you signed in for up to 30 days. It is cleared when you log out.`,
            `<strong>Local storage</strong>: remembers preferences such as your light/dark theme and, for staff, admin panel settings. It never leaves your browser.`,
            `<strong>Stripe</strong>: when you open checkout, Stripe may set its own cookies for fraud prevention and to process the payment.`,
            `<strong>Cloudflare</strong>: may set strictly necessary security cookies to protect the website from attacks.`
          ])}
          <p>We do not use analytics or advertising cookies. Because all cookies we use are strictly necessary, we do not show a cookie banner. You can block or delete cookies in your browser settings, but you will not be able to log in without the login cookie.</p>`],
        ["retention", "How long we keep information", `
          ${ul([
            `<strong>Account and profile data:</strong> while your account exists. When you ask us to delete it, we delete or anonymise it within 30 days, except as described below.`,
            `<strong>Forum posts and uploads:</strong> until you or staff delete them, or your account is deleted. Content that others have quoted or reshared may remain.`,
            `<strong>Direct messages:</strong> while either participant’s account exists.`,
            `<strong>Purchase records:</strong> as long as needed for tax, accounting, refund and chargeback purposes (typically up to 7 years).`,
            `<strong>Server and website logs:</strong> typically up to 90 days, unless needed longer to investigate abuse or a security issue.`,
            `<strong>Moderation records:</strong> records of bans and serious violations, including identifiers such as UUIDs and IP addresses, may be kept for as long as needed to prevent ban evasion.`,
            `<strong>Backups:</strong> our databases are backed up daily and backups are kept for up to 30 days before being overwritten.`
          ])}`],
        ["security", "Security", `
          <p>We use reasonable technical and organisational measures to protect your information, including HTTPS encryption, salted password hashing, access limited to authorised staff, and separate restricted service accounts on our servers. No service is completely secure, so please use a unique password and tell us right away if you think your account has been compromised.</p>`],
        ["rights", "Your rights and choices", `
          <p>Depending on where you live, you may have the right to:</p>
          ${ul([
            `access the personal information we hold about you and get a copy of it;`,
            `correct inaccurate information;`,
            `delete your information (“right to be forgotten”);`,
            `object to, or ask us to restrict, certain processing;`,
            `receive your information in a portable format;`,
            `withdraw consent where we rely on it; and`,
            `complain to your local data protection authority.`
          ])}
          <p><strong>California residents:</strong> you have the right to know what personal information we collect, use and disclose, to request deletion and correction, and not to be discriminated against for exercising your rights. We do not sell or share personal information as those terms are defined under the CCPA/CPRA.</p>
          <p>To make a request, contact us via ${contact} from the account concerned. We may need to verify that you own the account (for example by asking you to run a command in-game). We respond within 30 days (45 days where California law applies). We will not treat you differently for exercising your rights. Some information may have to be kept even after a deletion request, such as purchase records required by law or records needed to enforce a ban.</p>`],
        ["children", "Children", `
          <p>The website and its account, forum, messaging and store features are not intended for children under 13 (or the higher age of digital consent where you live), and we do not knowingly collect personal information from them through those features. If you believe a child has given us personal information, contact us and we will delete it. Players under 18 should have a parent or guardian’s permission before using the Services or making purchases.</p>`],
        ["international", "International transfers", `
          <p>We and our service providers may process your information in countries other than where you live, including the United States, whose data protection laws may differ from yours. Where required, we rely on appropriate safeguards such as the European Commission’s Standard Contractual Clauses used by our providers.</p>`],
        ["changes", "Changes to this policy", `
          <p>We may update this Privacy Policy from time to time. We will change the “Last updated” date above and, for significant changes, give notice on the website, in-game or on Discord.</p>`],
        ["contact", "Contact us", `<p>For privacy questions or requests, contact us via ${contact}.</p>`]
      ]
    };

    return { terms, sale, privacy };
  }

  function render(doc, { tag = "article", className = "panel prose legal" } = {}) {
    return `
      <${tag} class="${className}">
        <header class="legal-head">
          <h1>${doc.title}</h1>
          <p class="muted">Last updated ${doc.updated}</p>
        </header>
        ${doc.intro}
        <nav class="legal-toc" aria-label="Contents">
          <strong>Contents</strong>
          <ol>${doc.sections.map(([id, heading]) => `<li><a href="${doc.path}#${id}">${heading}</a></li>`).join("")}</ol>
        </nav>
        ${doc.sections.map(([id, heading, html], index) => `<section id="${id}" class="legal-section"><h2>${index + 1}. ${heading}</h2>${html}</section>`).join("")}
      </${tag}>`;
  }

  const api = { build, render };
  if (typeof window !== "undefined") window.IconRealmsLegal = api;
  if (typeof module !== "undefined") module.exports = api;
})();
