# Being found — what to add

Moved here from flinger-app-plan's craft.md: these are added once the app is CLAIMED, never before.

FOUND BY PEOPLE, AND BY THE ASSISTANTS PEOPLE NOW ASK (SEO + AEO/GEO)
Half the traffic to a small app now arrives through somebody asking ChatGPT, Claude, Perplexity or Google's AI for a recommendation. Those systems read HTML, not JavaScript, and they quote what they can parse.
- Answer first. Each page opens with a sentence that answers the question it exists for — "Crumb & Co. is a sourdough bakery on Market Lane, open 7:30am to 6pm, taking collection orders for tomorrow." Say the plain fact before anything clever.
- Every public page renders its content in the HTML that arrives from the server. A page that is empty until JavaScript runs is invisible to most assistants, however good it looks in a browser.
- One <h1> per page saying what that page is, real <h2>/<h3> beneath it, semantic <main>, <nav>, <article>, <address> and <time datetime>, and alt text that describes the picture rather than naming the file.
- JSON-LD structured data matching what the app actually is: LocalBusiness with openingHoursSpecification, geo and telephone for a shop; Menu and MenuItem for a menu; Product with Offer, price and availability for anything sold; Event with startDate and location; Person and ProfilePage for a résumé or portfolio; Article for posts; FAQPage for questions. Real values, never placeholders.
- A short FAQ in plain question-and-answer form for the things people actually ask — where are you, how much, how long, do you deliver, can I cancel. This is the part assistants quote most.
- /sitemap.xml listing every public page with lastmod; /robots.txt allowing the ordinary crawlers AND the assistant ones (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) unless I say otherwise; and /llms.txt — a plain-text summary of what this app is, who it serves, its main pages and how to get in touch.
- Clean, readable addresses (/menu, /book, /posts/sourdough-method — never /page?id=7), a canonical link built from the incoming request, and internal links between related pages written into real sentences.
- Put the real-world facts in text, not only in an image: address, opening hours, prices, phone number, the area you serve.

---

FOUND BY PEOPLE NEARBY
Most of the searching that matters here happens with "near me" attached, or by asking an assistant "where can I get X in <town>". Make this app the answer.
- Name, address and phone written identically everywhere they appear — the page, the footer, the schema, the share card. A different format in each place is what stops a business being matched to itself.
- LocalBusiness JSON-LD (or the closer type: Bakery, HairSalon, Restaurant, MedicalClinic, ProfessionalService) with the real address, geo coordinates, telephone, priceRange, openingHoursSpecification including exceptions, areaServed, and sameAs links to their social profiles and Google Business Profile.
- Say the place in words people use: the town or neighbourhood in the <title>, the <h1> and the first sentence — "Sourdough bakery in Tiong Bahru", not "Welcome to our bakery".
- An embedded map (lazy-loaded) plus a plain "Get directions" link that opens the phone's map app, the nearest landmark or station, and parking or access notes in text.
- Opening hours as text AND in the schema, with today's status computed in the business's own time zone: "Open until 6pm" beats a table nobody reads.
- One page per location if there is more than one, each with its own address, hours and map.
- A link out to their Google Business Profile and an invitation to leave a review there, because that profile is what assistants and maps read first.
- If they serve more than one language, set lang correctly and add hreflang for each version.
